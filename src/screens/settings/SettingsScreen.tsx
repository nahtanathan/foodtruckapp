import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ProCard } from '../../components/billing/ProCard';
import { FeedbackBox } from '../../components/forms/FeedbackBox';
import { Disclaimer } from '../../components/ui/Disclaimer';
import { Screen } from '../../components/ui/Screen';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { AppearancePref, colors, tint } from '../../constants/colors';
import { loadAppearance, setAppearance } from '../../lib/appearance';
import { useAppState } from '../../core/AppProvider';
import { formatRenewalFee, summarizeRenewalBudget } from '../../lib/permitBudget';
import { isSupabaseConfigured } from '../../lib/supabase/client';
import { confirmAction } from '../../components/forms/FormFields';
import { phoneRemindersSupported, requestReminderPermission } from '../../lib/notifications';

import { hasEmailReminderConsent } from '../../../supabase/functions/_shared/email-reminder-policy';

const EMAIL_REMINDERS_LIVE = process.env.EXPO_PUBLIC_EMAIL_REMINDERS_LIVE === 'true';

export function SettingsScreen() {
  const navigation = useNavigation<any>();
  const { data, reopenOnboarding, isDemo, signOut, accountEmail, saveError, updateBusiness, deleteAccount, userId } = useAppState();
  const budget = summarizeRenewalBudget(data.requirements, data.trucks);
  const remindersOn = hasEmailReminderConsent(data.business.emailRemindersEnabled);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <Screen>
      <View style={styles.hero}>
        <Text style={styles.title}>Settings</Text>
        <Text style={styles.subtitle}>Your profile, business details, trucks and account.</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Account profile</Text>
        <Text style={styles.value}>{data.user.fullName}</Text>
        <Text style={styles.meta}>{data.user.email}</Text>
        <Text style={styles.meta}>{data.user.phone}</Text>
      </View>

      <Pressable accessibilityRole="button" onPress={() => navigation.navigate('EditBusiness')} style={styles.card}>
        <Text style={styles.sectionTitle}>Your business</Text>
        <Text style={styles.value}>{data.business.name}</Text>
        <Text style={styles.meta}>
          {data.jurisdictions
            .filter((item) => data.businessJurisdictionIds.includes(item.id) && item.id !== 'jur_1')
            .map((item) => item.name.replace(', AL', ''))
            .join(', ')}
        </Text>
        <Text style={[styles.meta, { color: colors.info, fontWeight: '700' }]}>Edit details or where you operate</Text>
      </Pressable>

      <SectionHeader title="Management" caption="Trucks, contacts, events and paperwork." />
      <SettingsLink label="Trucks & locations" onPress={() => navigation.navigate('ManageTrucks')} />
      <SettingsLink label="Contacts" onPress={() => navigation.navigate('Contacts')} />
      <SettingsLink label="Events" onPress={() => navigation.navigate('Events')} />
      <SettingsLink label="Inspection packet" onPress={() => navigation.navigate('Packet')} helper="Printable list of everything on file." />

      {!isDemo && userId ? <ProCard key={userId} userId={userId}/> : null}

      <SectionHeader title="Permit budget" caption="Next application and renewal fees across active units." />
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{formatRenewalFee(budget.totalCents)} in entered estimates</Text>
        <Text style={styles.meta}>{budget.known} of {budget.total} fees entered • {budget.unknown} unknown</Text>
        <Text style={styles.meta}>Enter an agency-quoted amount in each requirement. This is not an annual total or a complete official cost estimate.</Text>
      </View>

      <SectionHeader title="Appearance" caption="System follows your phone's light or dark setting." />
      <AppearancePicker />

      <SectionHeader title="Notes for the team" caption="Bugs, confusing spots, ideas, or a rule that's wrong where you work." />
      <FeedbackBox kind="note" placeholder="What should we fix or add?" title="Send a note" />

      <SectionHeader title="Reminders" caption="Alerts 30, 14, 7 and 1 day before anything expires." />
      <View style={styles.card}>
        {phoneRemindersSupported ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <Text style={[styles.value, { flex: 1, minWidth: 0 }]}>Phone notifications</Text>
              <Switch
                onValueChange={async (value) => {
                  if (value && !(await requestReminderPermission())) {
                    setNotice('Notifications are blocked. Turn them on in iPhone Settings → Notifications.');
                    return;
                  }
                  setNotice(null);
                  updateBusiness({ notificationsEnabled: value });
                }}
                thumbColor="#FFFFFF"
                trackColor={{ false: colors.border, true: colors.success }}
                value={data.business.notificationsEnabled !== false}
              />
            </View>
            {notice ? <Text style={[styles.meta, { color: colors.warning }]}>{notice}</Text> : null}
          </>
        ) : null}
        {/* Sending stays off until both rollout gates are enabled. Existing opt-ins can always be revoked. */}
        {(EMAIL_REMINDERS_LIVE || remindersOn) ? (
          <>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Text style={[styles.value, { flex: 1, minWidth: 0 }]}>Email reminders</Text>
          <Switch
            onValueChange={(value) => { if (!value || EMAIL_REMINDERS_LIVE) updateBusiness({ emailRemindersEnabled: value }); }}
            thumbColor="#FFFFFF"
            trackColor={{ false: colors.border, true: colors.success }}
            value={remindersOn}
          />
        </View>
        <Text style={styles.meta}>
          {remindersOn ? (EMAIL_REMINDERS_LIVE ? `Email reminders opted in for ${accountEmail ?? data.user.email}.` : 'You previously opted in. Email reminders are not available on this build; you can turn them off here.') : 'Off. You can still see everything expiring on the Dashboard.'}
        </Text>
          </>
        ) : phoneRemindersSupported ? null : (
          <Text style={styles.meta}>Get reminders on your phone with the iPhone app. Until then, the Dashboard shows everything coming due.</Text>
        )}
      </View>

      <SectionHeader title="Account" caption="Where your data lives." />
      <View style={styles.card}>
        <Text style={styles.meta}>Cloud sync: {isSupabaseConfigured() ? 'On' : 'Off (demo mode)'}</Text>
      </View>

      {saveError ? <Text style={[styles.meta, { color: colors.danger }]}>Sync problem: {saveError}</Text> : null}
      {notice && notice.startsWith('Could not') ? <Text style={[styles.meta, { color: colors.danger }]}>{notice}</Text> : null}

      {isDemo ? (
        <Pressable
          onPress={() => {
            reopenOnboarding();
            navigation.navigate('Onboarding');
          }}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryButtonText}>Preview Onboarding Again</Text>
        </Pressable>
      ) : (
        <>
          <Pressable onPress={() => void signOut()} style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>Sign out{accountEmail ? ` (${accountEmail})` : ''}</Text>
          </Pressable>
          <Pressable
            onPress={() =>
              confirmAction(
                'Permanently delete your account, trucks, checklist and every uploaded document? This cannot be undone.',
                async () => {
                  const problem = await deleteAccount();
                  if (problem) setNotice(`Could not delete account: ${problem}`);
                },
              )
            }
            style={styles.secondaryButton}
          >
            <Text style={[styles.secondaryButtonText, { color: colors.danger }]}>Delete account</Text>
          </Pressable>
        </>
      )}

      <Disclaimer />
    </Screen>
  );
}

const APPEARANCE_OPTIONS: { value: AppearancePref; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'system', label: 'System', icon: 'phone-portrait-outline' },
  { value: 'light', label: 'Light', icon: 'sunny-outline' },
  { value: 'dark', label: 'Dark', icon: 'moon-outline' },
];

function AppearancePicker() {
  const [pref, setPref] = useState<AppearancePref>('system');
  useEffect(() => {
    void loadAppearance().then(setPref);
  }, []);
  return (
    <View accessibilityRole="radiogroup" style={styles.segment}>
      {APPEARANCE_OPTIONS.map((option) => {
        const on = option.value === pref;
        return (
          <Pressable
            accessibilityLabel={`${option.label} appearance`}
            accessibilityRole="radio"
            aria-checked={on}
                  accessibilityState={{ checked: on }}
            key={option.value}
            onPress={() => {
              if (on) return;
              setPref(option.value);
              void setAppearance(option.value);
            }}
            style={[styles.segmentItem, on && styles.segmentItemOn]}
          >
            <Ionicons color={on ? colors.textPrimary : colors.textMuted} name={option.icon} size={17} />
            <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function SettingsLink({ helper, label, onPress }: { label: string; onPress: () => void; helper?: string }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.linkCard, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.linkLabel}>{label}</Text>
        {helper ? <Text style={styles.linkHelper}>{helper}</Text> : null}
      </View>
      <Ionicons color={colors.textMuted} name="chevron-forward" size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: 10,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 30,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 24,
    padding: 18,
    gap: 8,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  value: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  meta: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  linkCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: 20,
    padding: 16,
    gap: 6,
  },
  linkLabel: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  linkHelper: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 5,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 15,
  },
  segmentItemOn: {
    backgroundColor: tint('info', 0.14),
  },
  segmentText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  segmentTextOn: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: colors.info,
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: colors.info,
    fontSize: 15,
    fontWeight: '700',
  },
});
