// Isolated in-memory PostgreSQL tests; never connect to a live workspace.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const { PGlite } = await import(process.env.PGLITE_MODULE ?? '@electric-sql/pglite');
const db = new PGlite();
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create table public.workspaces(owner_id uuid primary key,data jsonb not null);
alter table public.workspaces enable row level security;
create policy workspace_owners on public.workspaces using (true) with check(true);
grant select,insert,update on public.workspaces to authenticated;
create table public.permit_billing_sandbox_accounts(user_id uuid primary key,expires_at timestamptz not null);`);
const sql=await readFile(new URL('../supabase/city-research.sql',import.meta.url),'utf8');
await db.exec(sql); await db.exec(sql);
const uid=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const place=(id,type,state,county,city)=>({id,type,state,county,city,active:true,irrelevant:'private note'});
const data={user:{email:'private@example.invalid'},business:{address:'PRIVATE'},jurisdictions:[
 place('a','city','AL','Shelby','Alabaster'),place('b','county','AL','Shelby'),place('cached','city','AL','Jefferson','Birmingham'),
 place('d','city','AL','Jefferson','Hoover'),place('archived','city','AL','Jefferson','Trussville'),
 place('bad','city','AL','Shelby','private@example.com'),place('fake','city','ZZ','','Madeup')],
 businessJurisdictionIds:['a','b','bad','fake'],
 trucks:[{id:'live',active:true,placeIds:['d']},{id:'arch',active:false,placeIds:['archived']}],
 truckJurisdictionIds:{arch:['archived']},documents:[{notes:'private'}]};
await db.exec('set role authenticated');
await db.query('insert into public.workspaces values($1,$2::jsonb)',[uid(1),JSON.stringify(data)]);
await assert.rejects(db.query('select * from public.permit_place_research_queue'));
await assert.rejects(db.query('select public.permit_collect_place_demand($1::jsonb)',[JSON.stringify(data)]));
await db.exec('reset role');
const rows=async()=> (await db.query('select place_key,status,city,county from public.permit_place_research_queue order by place_key')).rows;
assert.deepEqual((await rows()).map(r=>r.place_key),['city|AL|jefferson|hoover','city|AL|shelby|alabaster','county|AL|shelby|']);
await db.exec("update public.permit_place_research_queue set status='published' where place_key='city|AL|shelby|alabaster'");
const variant=structuredClone(data);variant.jurisdictions[0].city='  aLaBaStEr  ';variant.user.email='other@example.invalid';
await db.query('insert into public.workspaces values($1,$2::jsonb)',[uid(2),JSON.stringify(variant)]);
assert.equal((await rows()).length,3);assert.equal((await rows()).find(r=>r.city==='Alabaster').status,'published');
const next=structuredClone(data);next.jurisdictions.push(place('new','city','TN','Davidson','Nashville'));next.businessJurisdictionIds.push('new');
await db.query('update public.workspaces set data=$2::jsonb where owner_id=$1',[uid(1),JSON.stringify(next)]);
assert((await rows()).some(r=>r.place_key==='city|TN|davidson|nashville'));
await db.query('insert into public.permit_billing_sandbox_accounts values($1,now()-interval \'1 day\')',[uid(3)]);
const synthetic=structuredClone(next);synthetic.jurisdictions.push(place('test','city','AL','Shelby','Calera'));synthetic.businessJurisdictionIds.push('test');
await db.query('insert into public.workspaces values($1,$2::jsonb)',[uid(3),JSON.stringify(synthetic)]);
assert(!(await rows()).some(r=>r.city==='Calera'));
await db.query('insert into public.workspaces values($1,$2::jsonb)',[uid(4),JSON.stringify({jurisdictions:{},businessJurisdictionIds:{},trucks:'invalid'})]);
assert.equal((await rows()).length,4);
assert.equal((await db.query('select count(*)::int as n from public.workspaces')).rows[0].n,4);
assert(!JSON.stringify(await rows()).includes('private'));
console.log('City queue: selected places only, county and fixed unit, dedupe, status preserved, new city captured, test exclusions, malformed JSON tolerated, authenticated access denied, no personal data.');
await db.close();
