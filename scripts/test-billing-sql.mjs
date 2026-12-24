// Run against an isolated in-memory Postgres-compatible PGlite instance only.
// Supply PGLITE_MODULE=file:///absolute/path/to/@electric-sql/pglite/dist/index.js
// or install @electric-sql/pglite in a disposable test directory.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const {PGlite}=await import(process.env.PGLITE_MODULE ?? '@electric-sql/pglite');
const db=new PGlite();
const old='00000000-0000-4000-8000-000000000001';
const partner='00000000-0000-4000-8000-000000000002';
const buyer='00000000-0000-4000-8000-000000000003';
const other='00000000-0000-4000-8000-000000000004';
const late='00000000-0000-4000-8000-000000000005';
const annual='com.notfahren12.foodtruckpermittracker.pro.annual';
const sql=await readFile(new URL('../supabase/monetization.sql',import.meta.url),'utf8');
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to authenticated, anon, service_role;
insert into auth.users values ('${old}'),('${partner}');`);
await db.exec(sql);
await db.exec(`insert into auth.users values ('${buyer}'),('${other}'),('${late}');`);
await db.exec(sql); // idempotent; later accounts must not be grandfathered
await db.exec(`update public.permit_billing_config set enabled=true; insert into public.permit_referral_codes(code,partner_name,referrer_user_id,active) values('GEORGE1','Pilot partner','${partner}',true);`);
const login=async uid=>{await db.exec(`reset role; set role authenticated; select set_config('request.jwt.claim.sub','${uid}',false);`)};
const state=async()=> (await db.query('select public.permit_billing_state() as state')).rows[0].state;
await login(old);assert.equal((await state()).grandfathered,true);
await login(partner);assert.equal((await state()).shareCode,'GEORGE1');
await assert.rejects(db.query("select public.permit_claim_referral('GEORGE1')"));
await login(buyer);assert.equal((await state()).grandfathered,false);assert.equal((await state()).shareCode,null);
await assert.rejects(db.query('select * from public.permit_referral_codes'));
await assert.rejects(db.query('select * from public.permit_referral_commissions'));
await assert.rejects(db.query('select public.permit_record_billing_event($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)', ['forged',buyer,'INITIAL_PURCHASE',annual,'ft','ot',new Date().toISOString(),'USD',5999,null]));
assert.equal((await db.query("select public.permit_claim_referral('george1') as result")).rows[0].result,'claimed');
assert.equal((await db.query("select public.permit_claim_referral('GEORGE1') as result")).rows[0].result,'already_claimed');
await login(other);await db.query("select public.permit_claim_referral('GEORGE1')");
await db.exec('reset role; set role service_role');
const record=async (id,uid,type,price,tx,orig,reason=null,date=new Date(Date.now()+1000).toISOString())=>db.query('select public.permit_record_billing_event($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[id,uid,type,annual,tx,orig,date,'USD',price,reason]);
await record('sale',buyer,'INITIAL_PURCHASE',5999,'tx1','orig1');
await record('sale',buyer,'INITIAL_PURCHASE',5999,'tx1','orig1');
await record('renewal',buyer,'RENEWAL',5999,'tx2','orig1');
await record('trial',other,'INITIAL_PURCHASE',0,'trial1','orig2');
await record('refund-before-sale',other,'CANCELLATION',0,'tx3','orig2','CUSTOMER_SUPPORT');
await record('conversion',other,'RENEWAL',5999,'tx3','orig2');
await record('paid-before-claim',late,'INITIAL_PURCHASE',5999,'tx4','orig4');
await record('refund',buyer,'CANCELLATION',0,'tx1','orig1','CUSTOMER_SUPPORT');
const {rows}=await db.query('select buyer_id,amount_cents,refund_review,status from public.permit_referral_commissions order by buyer_id');
assert.equal(rows.length,2);assert.equal(rows[0].amount_cents,1500);assert.equal(rows[0].refund_review,true);assert.equal(rows[0].status,'needs_review');assert.equal(rows[1].refund_review,true);
await login(late);await assert.rejects(db.query("select public.permit_claim_referral('GEORGE1')"));
await db.close();console.log('Billing SQL: grandfathering, privacy, authentication, self-referral, duplicate redemptions, paid conversion, refund hold, and late claims passed.');
