-- STAGING ONLY: do not run against production until the purchase and refund tests pass.
-- Service-role-only financial data; clients may claim one referral and read the rollout state.
begin;
create table if not exists public.permit_billing_config (
  id boolean primary key default true check (id),
  enabled boolean not null default false
);
-- Independent launch switch for general referral enrollment; default off.
alter table public.permit_billing_config add column if not exists referral_enrollment_enabled boolean not null default false;
insert into public.permit_billing_config (id, enabled) values (true, false) on conflict do nothing;
-- Dedicated synthetic TestFlight accounts only; never a regular customer.
-- Empty by default. Only service-role/admin can enroll or expire a tester.
-- Retain these IDs to exclude test accounts from referral accounting permanently.
create table if not exists public.permit_billing_sandbox_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  expires_at timestamptz not null
);
create table if not exists public.permit_billing_grandfathered (
  user_id uuid primary key references auth.users(id) on delete cascade
);
-- Capture existing accounts once before launch. Guard with an explicit migration marker.
create table if not exists public.permit_billing_migrations (name text primary key);
do $$
begin
  if not exists (select 1 from public.permit_billing_migrations where name = 'grandfather_v1') then
    insert into public.permit_billing_grandfathered select id from auth.users on conflict do nothing;
    insert into public.permit_billing_migrations values ('grandfather_v1');
  end if;
end $$;
create table if not exists public.permit_referral_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9_-]{4,32}$'),
  partner_name text not null,
  referrer_user_id uuid references auth.users(id) on delete set null,
  active boolean not null default false
);
create table if not exists public.permit_referral_enrollments (
  user_id uuid primary key references auth.users(id) on delete cascade,
  terms_version text not null,
  accepted_at timestamptz not null default now(),
  code_id uuid not null unique references public.permit_referral_codes(id)
);
create table if not exists public.permit_referral_claims (
  buyer_id uuid primary key references auth.users(id) on delete cascade,
  code_id uuid not null references public.permit_referral_codes(id),
  claimed_at timestamptz not null default now()
);
create table if not exists public.permit_billing_events (
  event_id text primary key,
  buyer_id uuid not null,
  event_type text not null,
  product_id text,
  transaction_id text,
  original_transaction_id text,
  purchased_at timestamptz,
  currency text,
  price_cents bigint,
  cancel_reason text,
  received_at timestamptz not null default now()
);
create index if not exists permit_billing_events_buyer_idx on public.permit_billing_events (buyer_id);
create table if not exists public.permit_referral_commissions (
  buyer_id uuid primary key,
  code_id uuid not null references public.permit_referral_codes(id),
  event_id text not null unique references public.permit_billing_events(event_id),
  transaction_id text not null unique,
  original_transaction_id text,
  amount_cents integer not null check (amount_cents = 1500),
  currency text not null default 'USD' check (currency = 'USD'),
  status text not null default 'pending_review' check (status in ('pending_review','approved','paid','void','needs_review')),
  refund_review boolean not null default false,
  created_at timestamptz not null default now()
);
-- Receipt references are internal-only. A paid record must have an audited,
-- positive settlement and a confirmed payout reference; neither sends money.
alter table public.permit_referral_commissions add column if not exists settlement_reference text;
alter table public.permit_referral_commissions add column if not exists settlement_net_cents bigint;
alter table public.permit_referral_commissions add column if not exists settled_at timestamptz;
alter table public.permit_referral_commissions add column if not exists payout_reference text;
alter table public.permit_referral_commissions add column if not exists paid_at timestamptz;
alter table public.permit_referral_commissions add column if not exists attribution_review boolean not null default false;
create unique index if not exists permit_referral_payout_ref_unique on public.permit_referral_commissions(payout_reference) where payout_reference is not null;
do $$ begin
  if not exists (select 1 from pg_constraint where conname='permit_referral_paid_requires_audit' and conrelid='public.permit_referral_commissions'::regclass) then
    alter table public.permit_referral_commissions add constraint permit_referral_paid_requires_audit check (
      status not in ('approved','paid') or
      (settlement_reference is not null and length(trim(settlement_reference))>0 and settlement_net_cents is not null and settlement_net_cents>amount_cents and settled_at is not null
       and (status<>'paid' or (payout_reference is not null and length(trim(payout_reference))>0 and paid_at is not null))))
    not valid; -- enforce for new/updated rows while allowing audit of any historical staging records
  end if;
end $$;
-- No direct client grants, including SELECT. Expose minimal owner state through RPC.
do $$
declare t text;
begin
  foreach t in array array['permit_billing_config','permit_billing_sandbox_accounts','permit_billing_grandfathered','permit_billing_migrations','permit_referral_codes','permit_referral_enrollments','permit_referral_claims','permit_billing_events','permit_referral_commissions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

create or replace function public.permit_billing_state()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); live boolean; test_account boolean; sandbox_enabled boolean;
begin
  if uid is null then raise exception 'Sign in required'; end if;
  live := coalesce((select enabled from public.permit_billing_config where id), false);
  test_account := exists(select 1 from public.permit_billing_sandbox_accounts where user_id=uid);
  sandbox_enabled := test_account and not live and exists(
    select 1 from public.permit_billing_sandbox_accounts where user_id=uid and expires_at>now());
  if test_account then
    return jsonb_build_object('enabled',sandbox_enabled,'sandboxTester',sandbox_enabled,
      'grandfathered',false,'referralClaimed',false,'shareCode',null,
      'referralEnrollmentEnabled',false,'referralEnrolled',false,
      'referralClaimCount',0,'referralPendingCents',0,'referralPaidCents',0);
  end if;
  return jsonb_build_object(
    'enabled', live,
    'sandboxTester', false,
    'grandfathered', exists(select 1 from public.permit_billing_grandfathered where user_id = uid),
    'referralClaimed', exists(select 1 from public.permit_referral_claims where buyer_id = uid),
    'shareCode', (select code from public.permit_referral_codes where referrer_user_id = uid and active order by code limit 1),
    'referralEnrollmentEnabled', coalesce((select enabled and referral_enrollment_enabled from public.permit_billing_config where id), false),
    'referralEnrolled', exists(select 1 from public.permit_referral_codes where referrer_user_id = uid),
    'referralClaimCount', (select count(*) from public.permit_referral_claims c join public.permit_referral_codes r on r.id=c.code_id where r.referrer_user_id=uid),
    'referralPendingCents', (select coalesce(sum(c.amount_cents),0) from public.permit_referral_commissions c join public.permit_referral_codes r on r.id=c.code_id where r.referrer_user_id=uid and c.status in ('pending_review','needs_review','approved')),
    'referralPaidCents', (select coalesce(sum(c.amount_cents),0) from public.permit_referral_commissions c join public.permit_referral_codes r on r.id=c.code_id where r.referrer_user_id=uid and c.status='paid')
  );
end $$;
revoke all on function public.permit_billing_state() from public, anon;
grant execute on function public.permit_billing_state() to authenticated;

-- Users can opt in and get a personal code without an office workflow. This is
-- deliberately gated separately from billing. No payout is made here.
create or replace function public.permit_enroll_referrer(p_terms_version text, p_agree boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); existing public.permit_referral_codes%rowtype; new_id uuid; new_code text;
begin
  if uid is null then raise exception 'Sign in required'; end if;
  if exists(select 1 from public.permit_billing_sandbox_accounts where user_id=uid) then raise exception 'Sandbox account cannot participate in referrals'; end if;
  if not coalesce((select enabled and referral_enrollment_enabled from public.permit_billing_config where id),false) then
    raise exception 'Referral enrollment is not open';
  end if;
  if p_agree is distinct from true or p_terms_version is distinct from '2026-12-pilot-v1' then
    raise exception 'Review and accept the current referral terms';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
  select * into existing from public.permit_referral_codes where referrer_user_id=uid order by active desc,code limit 1;
  if found then
    if not existing.active then raise exception 'Referral program participation is paused'; end if;
    insert into public.permit_referral_enrollments(user_id,terms_version,code_id) values(uid,p_terms_version,existing.id) on conflict(user_id) do nothing;
    return existing.code;
  end if;
  new_code := 'PT-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
  insert into public.permit_referral_codes(code,partner_name,referrer_user_id,active)
    values(new_code,'Self-enrolled operator',uid,true) returning id into new_id;
  insert into public.permit_referral_enrollments(user_id,terms_version,code_id) values(uid,p_terms_version,new_id);
  return new_code;
end $$;
revoke all on function public.permit_enroll_referrer(text,boolean) from public,anon;
grant execute on function public.permit_enroll_referrer(text,boolean) to authenticated;

create or replace function public.permit_claim_referral(p_code text)
returns text language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); partner public.permit_referral_codes%rowtype;
begin
  if uid is null then raise exception 'Sign in required'; end if;
  if exists(select 1 from public.permit_billing_sandbox_accounts where user_id=uid) then raise exception 'Sandbox account cannot participate in referrals'; end if;
  if not coalesce((select enabled from public.permit_billing_config where id), false) then raise exception 'Referrals not available yet'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  if exists(select 1 from public.permit_referral_claims where buyer_id = uid) then return 'already_claimed'; end if;
  if exists(select 1 from public.permit_billing_events where buyer_id = uid and coalesce(price_cents,0) > 0) then
    raise exception 'Referral codes are for new paying customers';
  end if;
  select * into partner from public.permit_referral_codes where code = upper(trim(p_code)) and active;
  if not found or partner.referrer_user_id is null or partner.referrer_user_id = uid then raise exception 'Code not available'; end if;
  insert into public.permit_referral_claims (buyer_id, code_id) values (uid, partner.id);
  return 'claimed';
end $$;
revoke all on function public.permit_claim_referral(text) from public, anon;
grant execute on function public.permit_claim_referral(text) to authenticated;

-- Invoke only from the authenticated RevenueCat webhook (never from app clients).
-- No automatic payouts. An eligible sale remains pending until the actual Apple
-- settlement, buyer identity, attribution and refunds are manually reconciled.
create or replace function public.permit_record_billing_event(
  p_event_id text, p_buyer_id uuid, p_event_type text, p_product_id text,
  p_transaction_id text, p_original_transaction_id text, p_purchased_at timestamptz,
  p_currency text, p_price_cents bigint, p_cancel_reason text
) returns void language plpgsql security definer set search_path = '' as $$
declare claim public.permit_referral_claims%rowtype; inserted integer;
begin
  -- Synthetic testers can never create actual billing events or commissions.
  if exists(select 1 from public.permit_billing_sandbox_accounts where user_id=p_buyer_id) then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_buyer_id::text, 0));
  insert into public.permit_billing_events(event_id,buyer_id,event_type,product_id,transaction_id,
     original_transaction_id,purchased_at,currency,price_cents,cancel_reason)
  values(p_event_id,p_buyer_id,p_event_type,p_product_id,p_transaction_id,
     p_original_transaction_id,p_purchased_at,p_currency,p_price_cents,p_cancel_reason)
  on conflict(event_id) do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then return; end if;
  -- A previously paid subscriber may claim a code before a delayed webhook arrives.
  -- Flag any commission already created and block later rewards on that claim.
  if coalesce(p_price_cents,0)>0 and p_purchased_at is not null and exists(
    select 1 from public.permit_referral_claims where buyer_id=p_buyer_id and claimed_at>p_purchased_at
  ) then
    update public.permit_referral_commissions set attribution_review=true,
      status=case when status='paid' then 'paid' else 'needs_review' end where buyer_id=p_buyer_id;
  end if;
  if (p_event_type = 'CANCELLATION' and p_cancel_reason = 'CUSTOMER_SUPPORT') or p_event_type = 'REFUND_REVERSED' then
    update public.permit_referral_commissions set refund_review = true,
      status = case when status = 'paid' then 'paid' else 'needs_review' end
      where transaction_id = p_transaction_id or original_transaction_id = p_original_transaction_id;
  end if;
  if p_event_type not in ('INITIAL_PURCHASE','RENEWAL') or
     p_product_id is distinct from 'com.notfahren12.foodtruckpermittracker.pro.annual' or
     p_currency is distinct from 'USD' or coalesce(p_price_cents,0) < 4999 or
     p_transaction_id is null or p_purchased_at is null then return; end if;
  select * into claim from public.permit_referral_claims where buyer_id = p_buyer_id and claimed_at <= p_purchased_at;
  if not found then return; end if;
  if not exists (select 1 from public.permit_referral_codes where id=claim.code_id and referrer_user_id is not null) then return; end if;
  if exists (select 1 from public.permit_billing_events where buyer_id=p_buyer_id and coalesce(price_cents,0)>0 and purchased_at<claim.claimed_at) then return; end if;
  -- A delayed initial purchase after a refund notification is still flagged.
  insert into public.permit_referral_commissions (buyer_id,code_id,event_id,transaction_id,original_transaction_id, amount_cents, refund_review)
  values (p_buyer_id,claim.code_id,p_event_id,p_transaction_id,p_original_transaction_id,1500,
    exists(select 1 from public.permit_billing_events where
      (transaction_id = p_transaction_id or original_transaction_id = p_original_transaction_id)
      and ((event_type = 'CANCELLATION' and cancel_reason = 'CUSTOMER_SUPPORT') or event_type='REFUND_REVERSED')))
  on conflict do nothing;
end $$;
revoke all on function public.permit_record_billing_event(text,uuid,text,text,text,text,timestamptz,text,bigint,text) from public, anon, authenticated;
grant execute on function public.permit_record_billing_event(text,uuid,text,text,text,text,timestamptz,text,bigint,text) to service_role;
-- Service-role reconciliation helpers. The operator supplies externally verified
-- references from settlement and actual payout. Client attempts are denied.
create or replace function public.permit_approve_referral(p_buyer_id uuid,p_settlement_reference text,p_net_settled_cents bigint)
returns text language plpgsql security definer set search_path='' as $$
declare c public.permit_referral_commissions%rowtype;
begin
  select * into c from public.permit_referral_commissions where buyer_id=p_buyer_id for update;
  if not found or c.status <> 'pending_review' or c.refund_review or c.attribution_review then raise exception 'Referral is not eligible for approval'; end if;
  if p_net_settled_cents is null or p_net_settled_cents<=c.amount_cents or length(coalesce(trim(p_settlement_reference),'')) not between 1 and 200 then raise exception 'Confirmed positive net settlement is required'; end if;
  update public.permit_referral_commissions set status='approved',settlement_reference=trim(p_settlement_reference),settlement_net_cents=p_net_settled_cents,settled_at=now() where buyer_id=p_buyer_id;
  return 'approved';
end $$;
revoke all on function public.permit_approve_referral(uuid,text,bigint) from public,anon,authenticated;
grant execute on function public.permit_approve_referral(uuid,text,bigint) to service_role;
create or replace function public.permit_mark_referral_paid(p_buyer_id uuid,p_payout_reference text)
returns text language plpgsql security definer set search_path='' as $$
declare c public.permit_referral_commissions%rowtype;
begin
  select * into c from public.permit_referral_commissions where buyer_id=p_buyer_id for update;
  if not found or length(coalesce(trim(p_payout_reference),'')) not between 1 and 200 then raise exception 'Actual payout reference required'; end if;
  if c.status='paid' and c.payout_reference=trim(p_payout_reference) then return 'already_paid'; end if;
  if c.status<>'approved' or c.refund_review or c.attribution_review then raise exception 'Referral must be approved and free of refund holds'; end if;
  update public.permit_referral_commissions set status='paid',payout_reference=trim(p_payout_reference),paid_at=now() where buyer_id=p_buyer_id;
  return 'paid';
end $$;
revoke all on function public.permit_mark_referral_paid(uuid,text) from public,anon,authenticated;
grant execute on function public.permit_mark_referral_paid(uuid,text) to service_role;
commit;
