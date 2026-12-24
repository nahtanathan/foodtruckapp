// Verify via RevenueCat's read-only V2 credential for the authenticated
// Supabase account; do not trust client-provided identity or access state.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { readRevenueCatAccess } from '../_shared/revenuecat-access.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed',{status:405});
  const token = req.headers.get('Authorization')?.replace(/^Bearer /i,'');
  if (!token) return new Response('Unauthorized',{status:401});
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!,{
    global:{headers:{Authorization:'Bearer '+token}}
  });
  const {data:{user},error} = await db.auth.getUser(token);
  if (error || !user) return new Response('Unauthorized',{status:401});
  const {data:state,error:stateError}=await db.rpc('permit_billing_state');
  if(stateError||state?.enabled!==true)return new Response('Billing not available',{status:503});
  const key = Deno.env.get('PERMIT_RC_SERVER_API_KEY');
  if (!key) return new Response('Billing not configured',{status:503});
  try {
    // The user cannot select an environment from the HTTP body. Only the
    // private operator-maintained, expiring test allowlist may select sandbox.
    if(state.sandboxTester===true && Deno.env.get('PERMIT_BILLING_ALLOW_SANDBOX')!=='true')
      return new Response('Sandbox verification disabled',{status:503});
    const environment=state.sandboxTester===true?'sandbox':'production';
    return Response.json(await readRevenueCatAccess(fetch,key,user.id,environment));
  } catch { return new Response('Subscription status unavailable',{status:503}); }
});
