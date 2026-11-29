import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Disclaimer } from '../../components/ui/Disclaimer';
import { Screen } from '../../components/ui/Screen';
import { colors, gradients } from '../../constants/colors';
import { useAppState } from '../../core/AppProvider';
import { emptyQuestionnaire, launchJurisdictions } from '../../lib/workspace/createWorkspace';
import { QuestionnaireAnswers } from '../../types/models';

const questions: Array<[keyof QuestionnaireAnswers, string]> = [
  ['usePropane', 'We cook with propane'],
  ['useGenerator', 'We run a generator'],
  ['fryFood', 'We fry food'],
  ['hoodSystem', 'We have a hood system'],
  ['fireSuppressionSystem', 'We have a fire suppression system'],
  ['commissaryKitchen', 'We use a commissary kitchen'],
  ['temporaryEvents', 'We work festivals or temporary events'],
  ['insuranceCoiForEvents', 'Events ask us for insurance certificates'],
  ['employees', 'We have employees'],
  ['prepackagedOnly', 'We only sell prepackaged food'],
];

export function OnboardingScreen() {
  const navigation = useNavigation<any>();
  const { isDemo, completeOnboarding, finishOnboarding, saveError, accountEmail } = useAppState();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [truckName, setTruckName] = useState('');
  const [jurisdictionIds, setJurisdictionIds] = useState<string[]>(['jur_1']);
  const [answers, setAnswers] = useState<QuestionnaireAnswers>(emptyQuestionnaire);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleJurisdiction = (id: string) =>
    setJurisdictionIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));

  const submit = async () => {
    if (!businessName.trim() || !truckName.trim()) {
      setError('Add your business name and your first truck.');
      return;
    }
    if (!jurisdictionIds.some((id) => id !== 'jur_1')) {
      setError('Pick at least one county or city where you operate.');
      return;
    }
    setError(null);
    setBusy(true);
    await finishOnboarding({
      fullName: fullName.trim(),
      phone: phone.trim(),
      businessName: businessName.trim(),
      truckName: truckName.trim(),
      jurisdictionIds,
      questionnaire: { ...answers, multipleCities: jurisdictionIds.length > 3, eventPermits: answers.temporaryEvents },
    });
    setBusy(false);
  };

  return (
    <Screen padded>
      <LinearGradient colors={gradients.hero} style={styles.hero}>
        <View style={styles.heroIcon}>
          <Ionicons color={colors.textPrimary} name="restaurant" size={28} />
        </View>
        <Text style={styles.heroTitle}>Set up your business</Text>
        <Text style={styles.heroBody}>
          Answer a few questions and we'll build your permit and inspection checklist for Central Alabama.
          {accountEmail ? `\nSigned in as ${accountEmail}` : ''}
        </Text>
      </LinearGradient>

      {isDemo ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Preview mode</Text>
          <Text style={styles.cardCaption}>Nothing is saved in this preview. Set up a business below, or look around with sample data.</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              completeOnboarding();
              navigation.replace('MainTabs');
            }}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryButtonText}>Continue to Dashboard with sample data</Text>
          </Pressable>
        </View>
      ) : null}
      {(
        <>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Your business</Text>
            <Field label="Your name" onChangeText={setFullName} value={fullName} />
            <Field label="Phone" onChangeText={setPhone} value={phone} />
            <Field label="Business name" onChangeText={setBusinessName} value={businessName} />
            <Field label="First truck or trailer name" onChangeText={setTruckName} value={truckName} />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Where do you operate?</Text>
            <View style={styles.chipGrid}>
              {launchJurisdictions.map((jurisdiction) => {
                const on = jurisdictionIds.includes(jurisdiction.id);
                return (
                  <Pressable
                    key={jurisdiction.id}
                    onPress={() => toggleJurisdiction(jurisdiction.id)}
                    style={[styles.chip, on ? styles.chipOn : styles.chipOff]}
                  >
                    <Text style={[styles.chipText, { color: on ? colors.success : colors.textSecondary }]}>
                      {jurisdiction.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Your setup</Text>
            {questions.map(([key, label]) => (
              <View key={key} style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>{label}</Text>
                <Switch
                  onValueChange={(value) => setAnswers((current) => ({ ...current, [key]: value }))}
                  thumbColor={colors.textPrimary}
                  trackColor={{ false: colors.border, true: colors.success }}
                  value={answers[key]}
                />
              </View>
            ))}
          </View>
        </>
      )}

      <Disclaimer />

      {error || saveError ? <Text style={styles.error}>{error ?? saveError}</Text> : null}

      <Pressable disabled={busy} onPress={submit} style={[styles.primaryButton, busy && { opacity: 0.6 }]}>
        {busy ? (
          <ActivityIndicator color={colors.textPrimary} />
        ) : (
          <Text style={styles.primaryButtonText}>Build my checklist</Text>
        )}
      </Pressable>
    </Screen>
  );
}

function Field({ label, onChangeText, value }: { label: string; value: string; onChangeText: (value: string) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        onChangeText={onChangeText}
        placeholderTextColor={colors.textMuted}
        style={styles.input}
        value={value}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 28, padding: 24, borderWidth: 1, borderColor: colors.border, gap: 14 },
  heroIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { color: colors.textPrimary, fontSize: 28, fontWeight: '800' },
  heroBody: { color: colors.textSecondary, fontSize: 15, lineHeight: 22 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 24,
    padding: 18,
    gap: 12,
  },
  cardTitle: { color: colors.textPrimary, fontSize: 18, fontWeight: '700' },
  cardCaption: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  fieldLabel: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  input: {
    backgroundColor: colors.backgroundElevated,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    fontSize: 15,
  },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
  chipOn: { backgroundColor: `${colors.success}14`, borderColor: `${colors.success}35` },
  chipOff: { backgroundColor: `${colors.border}44`, borderColor: colors.border },
  chipText: { fontSize: 13, fontWeight: '700' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  toggleLabel: { color: colors.textPrimary, fontSize: 14, fontWeight: '600', flex: 1 },
  error: { color: colors.danger, fontSize: 13 },
  primaryButton: { backgroundColor: colors.primary, borderRadius: 20, paddingVertical: 18, alignItems: 'center' },
  secondaryButton: { borderRadius: 16, borderWidth: 1, borderColor: colors.info, paddingVertical: 12, alignItems: 'center' },
  secondaryButtonText: { color: colors.info, fontSize: 14, fontWeight: '700' },
  primaryButtonText: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
});
