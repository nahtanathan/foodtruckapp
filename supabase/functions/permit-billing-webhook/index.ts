// Deploy ONLY to staging first. Verify the JWT gateway is disabled for this
// webhook only; the server checks the dedicated authorization secret below.
import { createClient } from 'npm:@supabase/supabase-js@2';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PRODUCTS = new Set(['com.notfahren12.foodtruckpermittracker.pro.monthly','com.notfahren12.foodtruckpermittracker.pro.annual']);
const EVENTS = new Set(['INITIAL_PURCHASE','RENEWAL','CANCELLATION','REFUND_REVERSED','EXPIRATION','BILLING_ISSUE','UNCANCELLATION']);
const ok = () => new Response('OK');
function equal(a: string, b: string) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}
Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', {status:405});
  const secret = Deno.env.get('PERMIT_RC_WEBHOOK_SECRET');
  const appId = Deno.env.get('PERMIT_RC_APP_ID');
  if (!secret || !appId || !equal(request.headers.get('Authorization') ?? '', 'Bearer ' + secret))
    return new Response('Unauthorized', {status:401});
  let event: Record<string, unknown>;
  try { event = (await request.json()).event; if (!event || typeof event !== 'object') throw Error(); }
  catch { return new Response('Invalid JSON', {status:400}); }
  if (event.app_id !== appId || event.environment !== 'PRODUCTION' || event.store !== 'APP_STORE') return ok();
  if (typeof event.type !== 'string' || !EVENTS.has(event.type) || typeof event.product_id !== 'string' || !PRODUCTS.has(event.product_id)) return ok();
  if (typeof event.id !== 'string' || event.id.length > 256 ||
      typeof event.app_user_id !== 'string' || !UUID.test(event.app_user_id)) return ok();
  const price = typeof event.price_in_purchased_currency === 'number' && Number.isFinite(event.price_in_purchased_currency)
    ? Math.round(event.price_in_purchased_currency * 100) : null;
  const date = typeof event.purchased_at_ms === 'number' ? new Date(event.purchased_at_ms) : null;
  const val = (key: string) => typeof event[key] === 'string' && (event[key] as string).length <= 256 ? event[key] as string : null;
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { error } = await db.rpc('permit_record_billing_event',{
    p_event_id:event.id, p_buyer_id:event.app_user_id, p_event_type:event.type, p_product_id:event.product_id,
    p_transaction_id:val('transaction_id'), p_original_transaction_id:val('original_transaction_id'),
    p_purchased_at:date && Number.isFinite(date.getTime()) ? date.toISOString() : null,
    p_currency:val('currency'), p_price_cents:price, p_cancel_reason:val('cancel_reason')
  });
  if (error) return new Response('Unable to record event; retry', {status:503});
  return ok();
});
