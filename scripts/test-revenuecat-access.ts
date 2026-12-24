import assert from 'node:assert/strict';
import {RC_PROJECT,RC_PRO_ENTITLEMENT,selectVerifiedPro,readRevenueCatAccess} from '../supabase/functions/_shared/revenuecat-access';
const user='f8e2b8f0-37f4-427c-a02b-f3f7efe7baba',other='e2f07f00-0000-4000-8000-000000000000', now=Date.now(), future=now+3600000;
const base={object:'subscription',customer_id:user,original_customer_id:user,store:'app_store',environment:'production',product_id:'prod2fcc3f5bcd',gives_access:true,ownership:'purchased',status:'active',ends_at:future,current_period_ends_at:future,entitlements:{items:[{id:RC_PRO_ENTITLEMENT,lookup_key:'pro',state:'active',project_id:RC_PROJECT}]}};
const allow=(s:unknown,e:'production'|'sandbox'='production')=>selectVerifiedPro([s],user,e,now).proActive;
assert.equal(allow(base),true);
assert.equal(allow({...base,product_id:'prod9f528e7f79'}),true);
for(const change of [{customer_id:other},{original_customer_id:other},{environment:'sandbox'},{store:'stripe'},{product_id:'prodother'},{gives_access:false},{ownership:'family_shared'},{entitlements:{items:[]}},{entitlements:{items:[{id:'entlwrong',lookup_key:'pro',state:'active',project_id:RC_PROJECT}]}},{status:'active',ends_at:now-1,current_period_ends_at:now-1}])assert.equal(allow({...base,...change}),false,JSON.stringify(change));
assert.equal(allow({...base,environment:'sandbox'},'sandbox'),true);
assert.equal(allow(base,'sandbox'),false);
assert.deepEqual(selectVerifiedPro([{...base,status:'in_grace_period',ends_at:now-1,current_period_ends_at:now-1}],user,'production',now),{proActive:true,expiresAt:null});
assert.deepEqual(selectVerifiedPro([],user,'production'),{proActive:false,expiresAt:null});
const list=(items:unknown[],next_page:string|null=null)=>Response.json({object:'list',items,next_page});
let calls:string[]=[];
const path='/v2/projects/'+RC_PROJECT+'/customers/'+user+'/subscriptions';
async function integration(){
const f=(async (url:string,init:RequestInit)=>{
  assert.equal(init.redirect,'error'); assert.equal((init.headers as Record<string,string>).Authorization,'Bearer synthetic');
  calls.push(url);
  return calls.length===1?list([],path+'?starting_after=first'):list([base]);
}) as typeof fetch;
assert.equal((await readRevenueCatAccess(f,'synthetic',user,'production')).proActive,true);
assert.equal(calls.length,2);assert.equal(new URL(calls[1]!).searchParams.get('environment'),'production');
const noCustomer=(async()=>new Response('',{status:404})) as typeof fetch;
assert.equal((await readRevenueCatAccess(noCustomer,'synthetic',user,'production')).proActive,false);
for(const bad of ['https://evil.example'+path+'?starting_after=x','/v2/projects/other/customers/'+user+'/subscriptions?starting_after=x',path+'?limit=12']) {
 const ff=(async()=>list([],bad)) as typeof fetch;
 await assert.rejects(readRevenueCatAccess(ff,'synthetic',user,'production'));
}
for(const response of [new Response('',{status:403}),Response.json({items:[]})]){
 await assert.rejects(readRevenueCatAccess((async()=>response) as typeof fetch,'synthetic',user,'production'));
}
console.log('RevenueCat V2 access: exact identity, SKU/entitlement, store, environment, grace, pagination and denied responses passed');
}
void integration();
