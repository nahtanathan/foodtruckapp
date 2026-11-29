-- Food Truck Permit Tracker: database setup
-- Paste this whole file into Supabase > SQL Editor > New query, then click Run.
-- Safe to run more than once.

-- Each account gets one workspace: its business, trucks, checklist, documents list, events and contacts.
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users (id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.workspaces enable row level security;

drop policy if exists "Owners read their workspace" on public.workspaces;
create policy "Owners read their workspace" on public.workspaces
  for select using (auth.uid() = owner_id);

drop policy if exists "Owners create their workspace" on public.workspaces;
create policy "Owners create their workspace" on public.workspaces
  for insert with check (auth.uid() = owner_id);

drop policy if exists "Owners update their workspace" on public.workspaces;
create policy "Owners update their workspace" on public.workspaces
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "Owners delete their workspace" on public.workspaces;
create policy "Owners delete their workspace" on public.workspaces
  for delete using (auth.uid() = owner_id);

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists workspaces_touch on public.workspaces;
create trigger workspaces_touch before update on public.workspaces
  for each row execute function public.touch_updated_at();

-- Private file storage for permits, certificates and photos.
-- Files live under a folder named after the user's id, and only that user can reach them.
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

drop policy if exists "Users read own files" on storage.objects;
create policy "Users read own files" on storage.objects
  for select using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users upload own files" on storage.objects;
create policy "Users upload own files" on storage.objects
  for insert with check (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users update own files" on storage.objects;
create policy "Users update own files" on storage.objects
  for update using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users delete own files" on storage.objects;
create policy "Users delete own files" on storage.objects
  for delete using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
