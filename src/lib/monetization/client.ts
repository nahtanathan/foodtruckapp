import { Platform } from 'react-native';
import type { PurchasesPackage } from 'react-native-purchases';
import { supabase } from '../supabase/client';

export const ANNUAL_PRODUCT = 'com.notfahren12.foodtruckpermittracker.pro.annual';
export const MONTHLY_PRODUCT = 'com.notfahren12.foodtruckpermittracker.pro.monthly';
const PUBLIC_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY;
export const billingBuildEnabled = Platform.OS === 'ios' &&
  process.env.EXPO_PUBLIC_PERMIT_BILLING_LIVE === 'true' && !!PUBLIC_KEY;

export const REFERRAL_TERMS_VERSION = '2026-12-pilot-v1';
export type BillingState = {
  enabled: boolean; sandboxTester: boolean; grandfathered: boolean; referralClaimed: boolean; shareCode: string | null;
  referralEnrollmentEnabled: boolean; referralEnrolled: boolean; referralClaimCount: number;
  referralPendingCents: number; referralPaidCents: number;
};
const nonnegativeInteger = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : 0;
export type VerifiedAccess = { proActive: boolean; expiresAt: string | null };
export type Plan = { kind: 'monthly' | 'annual'; price: string; package: PurchasesPackage };

async function assertIdentity(userId: string) {
  if (!supabase || !billingBuildEnabled) throw new Error('Billing is not available on this build.');
  const {data,error} = await supabase.auth.getSession();
  if (error || data.session?.user.id !== userId) throw new Error('Sign in again before continuing.');
  return supabase;
}
export async function billingState(userId: string): Promise<BillingState> {
  const db = await assertIdentity(userId);
  const {data,error} = await db.rpc('permit_billing_state');
  if (error || !data || typeof data.enabled !== 'boolean') throw new Error('Billing is not ready yet.');
  return {enabled:data.enabled,sandboxTester:data.sandboxTester===true,grandfathered:!!data.grandfathered,referralClaimed:!!data.referralClaimed,
    shareCode:typeof data.shareCode==='string' ? data.shareCode : null,
    referralEnrollmentEnabled:data.referralEnrollmentEnabled===true,referralEnrolled:data.referralEnrolled===true,
    referralClaimCount:nonnegativeInteger(data.referralClaimCount),referralPendingCents:nonnegativeInteger(data.referralPendingCents),referralPaidCents:nonnegativeInteger(data.referralPaidCents)};
}
export async function verifiedAccess(userId: string): Promise<VerifiedAccess> {
  const db = await assertIdentity(userId);
  const {data,error} = await db.functions.invoke('permit-billing-status',{method:'POST',body:{}});
  if (error || !data || typeof data.proActive !== 'boolean') throw new Error('Could not verify your subscription. Try Restore or refresh later.');
  await assertIdentity(userId);
  return {proActive:data.proActive,expiresAt:typeof data.expiresAt==='string' ? data.expiresAt : null};
}
export async function claimReferral(userId: string, code: string) {
  const db = await assertIdentity(userId);
  if (!/^[A-Z0-9_-]{4,32}$/.test(code.trim().toUpperCase())) throw new Error('Enter a valid referral code.');
  const {error} = await db.rpc('permit_claim_referral',{p_code:code.trim().toUpperCase()});
  if (error) throw new Error(error.message);
  return billingState(userId);
}

export async function enrollReferrer(userId: string, accepted: boolean) {
  const db=await assertIdentity(userId);
  if (!accepted) throw new Error('Review and accept the referral terms first.');
  const {error}=await db.rpc('permit_enroll_referrer',{p_terms_version:REFERRAL_TERMS_VERSION,p_agree:true});
  if(error)throw new Error(error.message);
  return billingState(userId);
}

// Purchases is a singleton. Serialise SDK calls and recheck the Supabase account
// before each purchase, so switching users can't accidentally purchase under the old ID.
let queue: Promise<unknown> = Promise.resolve();
function withPurchases<T>(userId: string, task: (sdk: typeof import('react-native-purchases').default) => Promise<T>): Promise<T> {
  const job = queue.then(async () => {
    const state = await billingState(userId);
    if (!state.enabled) throw new Error('Subscriptions are not available yet.');
    const sdk = (require('react-native-purchases') as typeof import('react-native-purchases')).default;
    if (!(await sdk.isConfigured())) sdk.configure({apiKey:PUBLIC_KEY!,appUserID:userId});
    else if (await sdk.getAppUserID() !== userId) await sdk.logIn(userId);
    await assertIdentity(userId);
    return task(sdk);
  });
  queue = job.catch(() => undefined);
  return job;
}
export function loadPlans(userId: string): Promise<Plan[]> {
  return withPurchases(userId, async sdk => {
    const {current} = await sdk.getOfferings();
    const plans: Plan[] = [];
    for (const pack of current?.availablePackages ?? []) {
      const id = pack.product.identifier;
      if (id !== ANNUAL_PRODUCT && id !== MONTHLY_PRODUCT) continue;
      const kind = id === ANNUAL_PRODUCT ? 'annual' : 'monthly';
      if (!plans.some(p=>p.kind===kind)) plans.push({kind,price:pack.product.priceString,package:pack});
    }
    return plans.sort((a,b) => a.kind === b.kind ? 0 : a.kind==='annual' ? -1 : 1);
  });
}
export function purchasePlan(userId: string, plan: Plan) {
  return withPurchases(userId, async sdk => {
    // A stale/foreign package never reaches StoreKit.
    if (![ANNUAL_PRODUCT,MONTHLY_PRODUCT].includes(plan.package.product.identifier)) throw new Error('Plan not available.');
    try { await sdk.purchasePackage(plan.package); }
    catch (err) {
      if (typeof err === 'object' && err && 'userCancelled' in err && err.userCancelled) return {cancelled:true as const};
      throw err;
    }
    // Don't report an active subscription unless the server confirms it.
    return {cancelled:false as const,access:await verifiedAccess(userId)};
  });
}
export function restorePlan(userId: string) {
  return withPurchases(userId, async sdk => {
    await sdk.restorePurchases();
    return verifiedAccess(userId);
  });
}
export function redeemOffer(userId: string) {
  return withPurchases(userId,sdk=>sdk.presentCodeRedemptionSheet());
}
