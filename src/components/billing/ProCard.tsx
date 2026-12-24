import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../../constants/colors';
import { useAppState } from '../../core/AppProvider';
import { billingBuildEnabled, billingState, claimReferral, enrollReferrer, loadPlans, purchasePlan, redeemOffer, restorePlan, verifiedAccess, type BillingState, type Plan, type VerifiedAccess } from '../../lib/monetization/client';

const PRIVACY = 'https://nahtanathan.github.io/foodtruckapp/privacy.html';
const TERMS = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

export function ProCard({userId}:{userId:string}) {
  const { refreshBillingAccess } = useAppState();
  const [state,setState] = useState<BillingState|null>(null);
  const [access,setAccess] = useState<VerifiedAccess|null>(null);
  const [plans,setPlans] = useState<Plan[]>([]);
  const [code,setCode] = useState('');
  const [accepted,setAccepted] = useState(false);
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const refresh = useCallback(async () => {
    setNotice(''); setBusy(true);
    try {
      const result = await billingState(userId); setState(result);
      if (!result.enabled) { setPlans([]); setAccess(null); return; }
      // Verify canonical server status BEFORE showing any paid path.
      const verified = await verifiedAccess(userId);
      setAccess(verified); setPlans(await loadPlans(userId)); void refreshBillingAccess();
    } catch {
      setPlans([]); setAccess(null); setNotice('Subscriptions are not available right now. Your existing permits remain available.');
    } finally { setBusy(false); }
  },[userId,refreshBillingAccess]);
  useEffect(()=>{ if (billingBuildEnabled) void refresh(); },[refresh]);
  if (!billingBuildEnabled) return null;
  if (!state || !state.enabled) return null; // No paywall while state is unresolved or disabled.
  const action = async (task:()=>Promise<void>) => {
    if (busy) return;
    setBusy(true);setNotice('');
    try {await task();}
    catch(err){setNotice(err instanceof Error ? err.message : 'Could not complete the request. Refresh or Restore before buying again.');}
    finally {setBusy(false);}
  };
  return <View style={s.card}>
    <Text style={s.title}>Permit Tracker Pro</Text>
    {state?.sandboxTester ? <Text style={s.meta}>Sandbox test account. Only use Apple TestFlight or an approved sandbox build. No real referral payouts.</Text> : null}
    {state?.grandfathered ? <Text style={s.meta}>Your existing free access is preserved.</Text> : null}
    <Text style={s.meta}>Pro supports up to two active units. Free supports one. Saved documents, reminders, inspection packets and previously created units remain accessible.</Text>
    {busy ? <ActivityIndicator color={colors.info}/> : null}
    {access?.proActive ? <Text style={s.active}>Pro subscription active</Text> : null}
    {state?.enabled && (state.referralEnrollmentEnabled || state.referralEnrolled || state.shareCode) ? <View style={s.referralBox}>
      <Text style={s.referralTitle}>Refer a friend</Text>
      <Text style={s.reward}>$15 per qualifying referral</Text>
      <Text style={s.meta}>When an eligible new customer uses your code before their first paid annual subscription, you may earn $15 after payment settles and the referral is reviewed. No reward for downloads or reviews.</Text>
      {state.shareCode ? <>
        <View style={s.codeBox}><Text style={s.meta}>Your personal code</Text><Text selectable style={s.codeValue}>{state.shareCode}</Text></View>
        <Pressable accessibilityRole="button" disabled={busy} onPress={()=>void Share.share({
          message: 'I use Food Truck Permit Tracker to organize permits. Download it here: https://apps.apple.com/us/app/food-truck-permit-tracker/id6768163301 and enter referral code ' + state.shareCode + ' before your first purchase. I may earn a commission if you buy an eligible annual plan.'
        }).catch(()=>setNotice('Could not open sharing.'))} style={s.button}><Text style={s.buttonText}>Share with a friend</Text></Pressable>
      </> : state.referralEnrolled ? <Text style={s.meta}>Your referral code is paused. Contact support for help.</Text> : <>
        <Text style={s.meta}>Pilot terms: U.S. residents age 18+ only. One reward per new buyer whose first eligible paid annual subscription is at least $49.99 USD. No self-referrals, spam, fake accounts, compensated ratings or reviews, refunds or chargebacks. Tell friends you may earn a commission. Rewards depend on cleared proceeds, eligibility and any required identity/tax information. No automatic payment or guaranteed income; program may pause for new referrals.</Text>
        <Pressable accessibilityRole="checkbox" accessibilityState={{checked:accepted,disabled:busy}} disabled={busy} onPress={()=>setAccepted(v=>!v)} style={s.agree}>
          <View style={[s.checkbox,accepted && s.checkboxChecked]}><Text style={s.checkText}>{accepted?'✓':''}</Text></View>
          <Text style={[s.meta,{flex:1}]}>I am 18 or older, live in the U.S., and agree to the pilot referral terms.</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{disabled:busy||!accepted}} disabled={busy||!accepted} onPress={()=>void action(async()=>{setState(await enrollReferrer(userId,accepted));setAccepted(false);setNotice('Your referral code is ready.');})} style={[s.button,(busy||!accepted)&&{opacity:0.5}]}><Text style={s.buttonText}>Get my referral code</Text></Pressable>
      </>}
      {state.referralEnrolled || state.shareCode ? <>
        <View style={s.stats}>
          <View style={s.stat}><Text style={s.statAmount}>{state.referralClaimCount}</Text><Text style={s.statLabel}>Code uses</Text></View>
          <View style={s.stat}><Text style={s.statAmount}>${(state.referralPendingCents/100).toFixed(2)}</Text><Text style={s.statLabel}>Under review</Text></View>
          <View style={s.stat}><Text style={s.statAmount}>${(state.referralPaidCents/100).toFixed(2)}</Text><Text style={s.statLabel}>Paid</Text></View>
        </View>
        <Text style={s.meta}>Code uses are not sales. Pending amounts are not available for withdrawal; payments are reviewed manually.</Text>
      </> : null}
    </View>:null}

    {state?.enabled && !state.sandboxTester && !state.referralClaimed && !access?.proActive ? <View style={{gap:8}}>
      <Text style={s.meta}>Were you referred? Enter the code before your first purchase (optional). The referrer may receive a commission; it does not unlock paid features.</Text>
      <TextInput accessibilityLabel="Referral code" autoCapitalize="characters" autoCorrect={false} maxLength={32} onChangeText={setCode} placeholder="Referral code" placeholderTextColor={colors.textMuted} value={code} style={s.input}/>
      <Pressable accessibilityRole="button" disabled={busy || !code.trim()} onPress={()=>void action(async()=>{setState(await claimReferral(userId,code));setCode('');setNotice('Referral recorded.');})} style={s.button}><Text style={s.buttonText}>Apply referral code</Text></Pressable>
    </View> : state?.referralClaimed ? <Text style={s.meta}>Referral recorded.</Text> : null}
    {state?.enabled && access && !access.proActive ? plans.map(plan=>
      <Pressable accessibilityRole="button" disabled={busy || !!code.trim()} key={plan.kind}
        onPress={()=>void action(async()=>{
          const result=await purchasePlan(userId,plan);
          if (!result.cancelled){setAccess(result.access);void refreshBillingAccess();setNotice(result.access.proActive?'Subscription verified.':'Purchase is processing. Refresh or Restore before trying again.');}
        })} style={s.button}><Text style={s.buttonText}>{plan.kind==='annual'?'Annual':'Monthly'} • {plan.price}/{plan.kind==='annual'?'year':'month'}</Text></Pressable>) : null}
    {state?.enabled && access ? <>
      <Text style={s.meta}>Auto-renews until canceled. Apple shows the final price and renewal terms before purchase. Manage or cancel in your Apple Account.</Text>
      <Pressable accessibilityRole="button" disabled={busy} onPress={()=>void action(async()=>{setAccess(await restorePlan(userId));void refreshBillingAccess();setNotice('Subscription status refreshed.');})}><Text style={s.link}>Restore purchases</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={()=>void Linking.openURL('https://apps.apple.com/account/subscriptions')}><Text style={s.link}>Manage subscription</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={busy} onPress={()=>void action(async()=>{await redeemOffer(userId);setNotice('After redeeming, refresh your subscription status.');})}><Text style={s.link}>Redeem Apple offer code</Text></Pressable>
    </>:null}
    <Pressable accessibilityRole="button" disabled={busy} onPress={()=>void refresh()}><Text style={s.link}>Refresh subscription status</Text></Pressable>
    <Pressable accessibilityRole="link" onPress={()=>void Linking.openURL(PRIVACY)}><Text style={s.link}>Privacy policy</Text></Pressable>
    <Pressable accessibilityRole="link" onPress={()=>void Linking.openURL(TERMS)}><Text style={s.link}>Terms of use</Text></Pressable>
    {notice ? <Text accessibilityLiveRegion="polite" style={s.meta}>{notice}</Text> : null}
  </View>;
}
const s = StyleSheet.create({
  card:{backgroundColor:colors.surface,borderColor:colors.border,borderWidth:1,borderRadius:24,padding:18,gap:12},
  title:{color:colors.textPrimary,fontSize:19,fontWeight:'800'},
  meta:{color:colors.textSecondary,fontSize:14,lineHeight:20},
  active:{color:colors.success,fontWeight:'700',fontSize:15},
  input:{borderColor:colors.border,borderWidth:1,borderRadius:14,padding:12,color:colors.textPrimary},
  button:{padding:15,backgroundColor:colors.primary,borderRadius:16,alignItems:'center'},
  buttonText:{color:colors.onPrimary,fontWeight:'700',fontSize:15},
  referralBox:{borderColor:colors.border,borderWidth:1,backgroundColor:colors.surfaceAlt,borderRadius:18,padding:14,gap:12},
  referralTitle:{color:colors.textPrimary,fontSize:17,fontWeight:'800'},
  reward:{color:colors.info,fontSize:22,fontWeight:'800'},
  codeBox:{padding:12,borderRadius:12,backgroundColor:colors.backgroundElevated,borderColor:colors.border,borderWidth:1,gap:4},
  codeValue:{color:colors.textPrimary,fontSize:17,fontWeight:'800',letterSpacing:1},
  stats:{flexDirection:'row',flexWrap:'wrap',gap:6},
  stat:{flexGrow:1,flexBasis:78,padding:8,borderRadius:12,backgroundColor:colors.backgroundElevated},
  statAmount:{color:colors.textPrimary,fontSize:15,fontWeight:'800'},
  statLabel:{color:colors.textSecondary,fontSize:11},
  agree:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:6},
  checkbox:{height:26,width:26,borderWidth:1,borderColor:colors.border,borderRadius:7,alignItems:'center',justifyContent:'center',backgroundColor:colors.backgroundElevated},
  checkboxChecked:{backgroundColor:colors.primary,borderColor:colors.primary},
  checkText:{color:colors.onPrimary,fontWeight:'800'},
  link:{color:colors.info,fontWeight:'700',fontSize:14,paddingVertical:5},
});
