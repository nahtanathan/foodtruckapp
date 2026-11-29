import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Disclaimer } from '../../components/ui/Disclaimer';
import { Screen } from '../../components/ui/Screen';
import { colors, gradients } from '../../constants/colors';
import { supabase } from '../../lib/supabase/client';

type Mode = 'signIn' | 'signUp';

export function AuthScreen() {
  const [mode, setMode] = useState<Mode>('signUp');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'info' } | null>(null);

  const submit = async () => {
    if (!supabase) return;
    if (!email.trim() || password.length < 6) {
      setMessage({ text: 'Enter your email and a password of at least 6 characters.', tone: 'error' });
      return;
    }
    setBusy(true);
    setMessage(null);
    const credentials = { email: email.trim(), password };
    const { data, error } =
      mode === 'signUp'
        ? await supabase.auth.signUp({
            ...credentials,
            options: Platform.OS === 'web' ? { emailRedirectTo: window.location.origin } : undefined,
          })
        : await supabase.auth.signInWithPassword(credentials);
    setBusy(false);
    if (error) {
      setMessage({ text: error.message, tone: 'error' });
      return;
    }
    if (mode === 'signUp' && !data.session) {
      setMessage({ text: 'Check your email for a link to confirm your account, then sign in.', tone: 'info' });
      setMode('signIn');
    }
  };

  return (
    <Screen padded>
      <LinearGradient colors={gradients.hero} style={styles.hero}>
        <View style={styles.heroIcon}>
          <Ionicons color={colors.textPrimary} name="restaurant" size={28} />
        </View>
        <Text style={styles.heroTitle}>Food Truck Permit Tracker</Text>
        <Text style={styles.heroBody}>
          Every permit, inspection, renewal and event document for your trucks, with reminders before anything expires.
        </Text>
      </LinearGradient>

      <View style={styles.card}>
        <View style={styles.tabs}>
          {(['signUp', 'signIn'] as const).map((value) => (
            <Pressable
              key={value}
              onPress={() => {
                setMode(value);
                setMessage(null);
              }}
              style={[styles.tab, mode === value && styles.tabActive]}
            >
              <Text style={[styles.tabText, mode === value && styles.tabTextActive]}>
                {value === 'signUp' ? 'Create account' : 'Sign in'}
              </Text>
            </Pressable>
          ))}
        </View>

        <TextInput
          accessibilityLabel="Email"
          autoCapitalize="none"
          autoComplete="email"
          inputMode="email"
          onChangeText={setEmail}
          placeholder="Email"
          placeholderTextColor={colors.textMuted}
          style={styles.input}
          value={email}
        />
        <TextInput
          accessibilityLabel="Password"
          autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
          onChangeText={setPassword}
          onSubmitEditing={submit}
          placeholder="Password"
          placeholderTextColor={colors.textMuted}
          secureTextEntry
          style={styles.input}
          value={password}
        />

        {message ? (
          <Text style={[styles.message, { color: message.tone === 'error' ? colors.danger : colors.info }]}>
            {message.text}
          </Text>
        ) : null}

        <Pressable disabled={busy} onPress={submit} style={[styles.button, busy && { opacity: 0.6 }]}>
          {busy ? (
            <ActivityIndicator color={colors.textPrimary} />
          ) : (
            <Text style={styles.buttonText}>{mode === 'signUp' ? 'Create account' : 'Sign in'}</Text>
          )}
        </Pressable>
      </View>

      <Disclaimer />
    </Screen>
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
  tabs: { flexDirection: 'row', backgroundColor: colors.backgroundElevated, borderRadius: 16, padding: 4 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center' },
  tabActive: { backgroundColor: colors.surfaceMuted },
  tabText: { color: colors.textMuted, fontWeight: '700' },
  tabTextActive: { color: colors.textPrimary },
  input: {
    backgroundColor: colors.backgroundElevated,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 16,
    fontSize: 15,
  },
  message: { fontSize: 13, lineHeight: 18 },
  button: { backgroundColor: colors.primary, borderRadius: 18, paddingVertical: 16, alignItems: 'center' },
  buttonText: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
});
