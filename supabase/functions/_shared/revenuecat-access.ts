// RevenueCat v2 project-scoped IDs, verified in the Permit Tracker dashboard.
// These are public identifiers, never an API credential.
export const RC_PROJECT = 'proj457a3f9f';
export const RC_PRO_ENTITLEMENT = 'entl220eb0e2c9';
const PRODUCTS = new Set(['prod9f528e7f79','prod2fcc3f5bcd']);
export type VerifiedAccess = { proActive: boolean; expiresAt: string | null };
const NO_ACCESS: VerifiedAccess = {proActive:false,expiresAt:null};
type Obj = Record<string, unknown>;
const obj = (value: unknown): Obj | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Obj : null;

/** Trust only canonical subscription access, the exact product and entitlement,
 * and the authenticated original and current account. Never grant a referral here. */
export function selectVerifiedPro(items: unknown[], userId: string, environment: 'production' | 'sandbox', now=Date.now()): VerifiedAccess {
  let found=false, expiry=0;
  for (const item of items) {
    const sub=obj(item);
    if (!sub || sub.object!=='subscription' || sub.customer_id!==userId ||
        sub.original_customer_id!==userId || sub.store!=='app_store' ||
        sub.environment!==environment || typeof sub.product_id!=='string' || !PRODUCTS.has(sub.product_id) ||
        sub.gives_access!==true || sub.ownership!=='purchased') continue;
    const ent=obj(sub.entitlements);
    if (!ent || !Array.isArray(ent.items) || !ent.items.some(e=>{
      const v=obj(e);return v?.id===RC_PRO_ENTITLEMENT && v.lookup_key==='pro' && v.state==='active' && v.project_id===RC_PROJECT;
    })) continue;
    // RevenueCat gives_access includes legitimate grace periods; do not invent
    // a future expiry when the store's normal period has already ended.
    const end=Math.max(...[sub.ends_at,sub.current_period_ends_at].filter((v): v is number =>
      typeof v==='number' && Number.isFinite(v) && v>now && v<8.64e15),0);
    if (end===0 && sub.status!=='in_grace_period') continue;
    found=true;expiry=Math.max(expiry,end);
  }
  return found ? {proActive:true,expiresAt:expiry?new Date(expiry).toISOString():null} : NO_ACCESS;
}

/** Only request lists for the signed-in UUID, and never follow an arbitrary URL. */
export async function readRevenueCatAccess(fetcher: typeof fetch,key:string,userId:string,environment:'production'|'sandbox'):Promise<VerifiedAccess> {
  const path='/v2/projects/'+RC_PROJECT+'/customers/'+encodeURIComponent(userId)+'/subscriptions';
  const url=new URL('https://api.revenuecat.com'+path);
  url.searchParams.set('environment',environment);
  url.searchParams.set('limit','100');
  const items: unknown[]=[];
  const seen=new Set<string>();
  const signal=AbortSignal.timeout(10000);
  for(let page=0;page<10;page++){
    const res=await fetcher(url.toString(),{headers:{Authorization:'Bearer '+key},signal,redirect:'error'});
    if(res.status===404 && page===0)return NO_ACCESS;
    if(!res.ok)throw Error('Subscription lookup failed');
    const body=obj(await res.json());
    if(!body || body.object!=='list' || !Array.isArray(body.items) || !('next_page' in body))throw Error('Invalid subscription response');
    items.push(...body.items);
    if(body.next_page===null)return selectVerifiedPro(items,userId,environment);
    if(typeof body.next_page!=='string')throw Error('Invalid next page');
    const next=new URL(body.next_page,'https://api.revenuecat.com');
    const cursor=next.searchParams.get('starting_after');
    if(next.origin!=='https://api.revenuecat.com'||next.pathname!==path||!cursor||seen.has(cursor))throw Error('Invalid pagination');
    seen.add(cursor);
    url.searchParams.set('starting_after',cursor);
  }
  throw Error('Subscription lookup exceeded page limit');
}
