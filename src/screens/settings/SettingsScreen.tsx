import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Disclaimer } from '../../components/ui/Disclaimer';
import { Screen } from '../../components/ui/Screen';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { colors } from '../../constants/colors';
import { useAppState } from '../../core/AppProvider';
import { isSupabaseConfigured } from '../../lib/supabase/client';

export function SettingsScreen() {
  const navigation = useNavigation<any>();
  const { data, reopenOnboarding, isDemo, signOut, accountEmail, saveError, updateBusiness } = useAppState();
  const remindersOn = data.business.emailRemindersEnabled !== false;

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

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Business profile</Text>
        <Text style={styles.value}>{data.business.legalName}</Text>
        <Text style={styles.meta}>{data.business.address}</Text>
        <Text style={styles.meta}>Plan: {data.business.planTier}</Text>
        <Text style={styles.meta}>Quiet hours: {data.business.quietHours}</Text>
      </View>

      <SectionHeader title="Management" caption="Trucks, contacts, events and paperwork." />
      <SettingsLink label="Manage Trucks" onPress={() => navigation.navigate('ManageTrucks')} />
      <SettingsLink label="Contacts" onPress={() => navigation.navigate('Contacts')} />
      <SettingsLink label="Events" onPress={() => navigation.navigate('Events')} />
      <SettingsLink label="Readiness Packet" onPress={() => navigation.navigate('Packet')} helper="Printable list of everything on file." />

      <SectionHeader title="Reminders" caption="Expiration alerts at 60, 30, 14, 7 and 1 day out." />
      <View style={styles.card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={styles.value}>Email reminders</Text>
          <Switch
            onValueChange={(value) => updateBusiness({ emailRemindersEnabled: value })}
            thumbColor={colors.textPrimary}
            trackColor={{ false: colors.border, true: colors.success }}
            value={remindersOn}
          />
        </View>
        <Text style={styles.meta}>
          {remindersOn ? `Sent to ${accountEmail ?? data.user.email} each morning something is coming due.` : 'Off. You can still see everything expiring on the Dashboard.'}
        </Text>
      </View>

      <SectionHeader title="Account" caption="Where your data lives." />
      <View style={styles.card}>
        <Text style={styles.meta}>Cloud sync: {isSupabaseConfigured() ? 'On' : 'Off (demo mode)'}</Text>
      </View>

      {saveError ? <Text style={[styles.meta, { color: colors.danger }]}>Sync problem: {saveError}</Text> : null}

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
        <Pressable onPress={() => void signOut()} style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>Sign out{accountEmail ? ` (${accountEmail})` : ''}</Text>
        </Pressable>
      )}

      <Disclaimer />
    </Screen>
  );
}

function SettingsLink({ helper, label, onPress }: { label: string; onPress: () => void; helper?: string }) {
  return (
    <Pressable onPress={onPress} style={styles.linkCard}>
      <Text style={styles.linkLabel}>{label}</Text>
      {helper ? <Text style={styles.linkHelper}>{helper}</Text> : null}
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
