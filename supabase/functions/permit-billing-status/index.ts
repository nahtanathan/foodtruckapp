// Read canonical RevenueCat entitlement for the authenticated Supabase account.
// No user ID can be supplied by the caller. Never trust client-supplied planTier.
import { createClient } from 'npm:@supabase/supabase-js@2';
const PRODUCTS = new Set(['com.notfahren12.foodtruckpermittracker.pro.monthly','com.notfahren12.foodtruckpermittracker.pro.annual']);
Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed',{status:405});
  const token = req.headers.get('Authorization')?.replace(/^Bearer /i,'');
  if (!token) return new Response('Unauthorized',{status:401});
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!);
  const {data:{user},error} = await db.auth.getUser(token);
  if (error || !user) return new Response('Unauthorized',{status:401});
  const key = Deno.env.get('PERMIT_RC_SERVER_API_KEY');
  if (!key) return new Response('Billing not configured',{status:503});
  try {
    const res = await fetch('https://api.revenuecat.com/v1/subscribers/'+encodeURIComponent(user.id),{
      headers:{Authorization:'Bearer '+key}, signal:AbortSignal.timeout(10000)
    });
    if (!res.ok) return new Response('Subscription status unavailable',{status:503});
    const {subscriber} = await res.json();
    const e = subscriber?.entitlements?.pro;
    const sub = subscriber?.subscriptions?.[e?.product_identifier];
    const expires = Date.parse(e?.expires_date ?? '');
    const grace = Date.parse(e?.grace_period_expires_date ?? sub?.grace_period_expires_date ?? '');
    const active = subscriber?.original_app_user_id === user.id &&
      PRODUCTS.has(e?.product_identifier) &&
      (expires > Date.now() || grace > Date.now()) &&
      !!sub && (sub.is_sandbox === false || (sub.is_sandbox === true && Deno.env.get('PERMIT_BILLING_ALLOW_SANDBOX') === 'true')) &&
      !sub.refunded_at;
    return Response.json({proActive:!!active,expiresAt:active ? new Date(Math.max(expires || 0, grace || 0)).toISOString() : null});
  } catch { return new Response('Subscription status unavailable',{status:503}); }
});
