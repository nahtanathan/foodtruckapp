-- Admin-only place demand queue. No user IDs, addresses, names, contact details,
-- permit files, or raw workspace data are stored. Deploy only to FoodTruckApp
-- after review. The trigger does not send email or block workspace saves.
begin;

create table if not exists public.permit_place_research_queue (
  place_key text primary key,
  level text not null check (level in ('city', 'county')),
  state text not null check (state ~ '^[A-Z]{2}$'),
  county text not null default '',
  city text not null default '',
  first_requested_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending','researching','needs_review','published','covered','invalid')),
  reviewed_at timestamptz,
  research_note text,
  check ((level='city' and city <> '') or (level='county' and county <> '' and city=''))
);
alter table public.permit_place_research_queue enable row level security;
revoke all on public.permit_place_research_queue from public, anon, authenticated;
grant select, insert, update on public.permit_place_research_queue to service_role;

-- Extract only selected service areas, including a restaurant's own location.
-- A workspace carries old and launch-list jurisdictions too: never queue those
-- unless they are actually selected. Treat all client JSON as untrusted.
create or replace function public.permit_collect_place_demand(workspace jsonb)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare added integer;
begin
  with selected(id) as (
    select id from jsonb_array_elements_text(case when jsonb_typeof(workspace->'businessJurisdictionIds')='array' then workspace->'businessJurisdictionIds' else '[]'::jsonb end) b(id)
    union
    select loc.id
      from jsonb_array_elements(case when jsonb_typeof(workspace->'trucks')='array' then workspace->'trucks' else '[]'::jsonb end) t
      cross join lateral jsonb_array_elements_text(case when jsonb_typeof(t->'placeIds')='array' then t->'placeIds' else '[]'::jsonb end) loc(id)
      where t->'active'='true'::jsonb
    union
    select loc.id
      from jsonb_array_elements(case when jsonb_typeof(workspace->'trucks')='array' then workspace->'trucks' else '[]'::jsonb end) t
      cross join lateral jsonb_array_elements_text(case when jsonb_typeof(workspace->'truckJurisdictionIds'->(t->>'id'))='array' then workspace->'truckJurisdictionIds'->(t->>'id') else '[]'::jsonb end) loc(id)
      where t->'active'='true'::jsonb
  ), normalized as (
    select p->>'type' level, upper(trim(p->>'state')) state,
      regexp_replace(trim(coalesce(p->>'county','')), '[[:space:]]+', ' ', 'g') county,
      regexp_replace(trim(coalesce(p->>'city','')), '[[:space:]]+', ' ', 'g') city
      from jsonb_array_elements(case when jsonb_typeof(workspace->'jurisdictions')='array' then workspace->'jurisdictions' else '[]'::jsonb end) p
      where p->>'id' in (select id from selected)
        and coalesce(p->'active','true'::jsonb)='true'::jsonb
  ), clean as (
    select level,state,county,case when level='county' then '' else city end city
      from normalized
      where level in ('city','county')
        and state = any(array['AL','AK','AZ','AR','CA','CO','CT','DE','DC','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'])
        and (county='' or (char_length(county) between 1 and 80 and county ~ '^[[:alpha:]][[:alpha:] .''-]*$'))
        and ((level='county' and county<>'') or (level='city' and char_length(city) between 1 and 80 and city ~ '^[[:alpha:]][[:alpha:] .''-]*$'))
  )
  insert into public.permit_place_research_queue(place_key,level,state,county,city)
    select distinct on (level,state,lower(county),lower(city))
      level || '|' || state || '|' || lower(county) || '|' || lower(city),level,state,county,city
    from clean
    order by level,state,lower(county),lower(city)
    limit 100
    on conflict (place_key) do nothing;
  get diagnostics added = row_count;
  return added;
end $$;
revoke all on function public.permit_collect_place_demand(jsonb) from public, anon, authenticated;
grant execute on function public.permit_collect_place_demand(jsonb) to service_role;

create or replace function public.permit_capture_place_demand()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- The existing approved sandbox allowlist permanently identifies test accounts.
  if exists(select 1 from public.permit_billing_sandbox_accounts where user_id=new.owner_id) then return new; end if;
  if tg_op='UPDATE' then
    if (new.data->'jurisdictions',new.data->'businessJurisdictionIds',new.data->'truckJurisdictionIds',new.data->'trucks')
      is not distinct from
       (old.data->'jurisdictions',old.data->'businessJurisdictionIds',old.data->'truckJurisdictionIds',old.data->'trucks') then return new; end if;
  end if;
  perform public.permit_collect_place_demand(new.data);
  return new;
exception when others then
  -- A research feature must never prevent a customer from saving their workspace.
  raise warning 'Permit place research capture failed; code %',sqlstate;
  return new;
end $$;
revoke all on function public.permit_capture_place_demand() from public, anon, authenticated;

drop trigger if exists permit_place_research_capture on public.workspaces;
create trigger permit_place_research_capture after insert or update of data on public.workspaces
for each row execute function public.permit_capture_place_demand();

commit;
