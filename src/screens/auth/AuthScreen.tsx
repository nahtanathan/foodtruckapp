import { useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Disclaimer } from '../../components/ui/Disclaimer';
import { Screen } from '../../components/ui/Screen';
import { colors } from '../../constants/colors';
import { supabase } from '../../lib/supabase/client';

type Mode = 'signIn' | 'signUp';

export function AuthScreen() {
  const [mode, setMode] = useState<Mode>('signUp');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'info' } | null>(null);

  const submit = async () => {
    if (!supabase || busy) return;
    if (!email.trim() || password.length < 6) {
      setMessage({ text: 'Enter your email and a password of at least 6 characters.', tone: 'error' });
      return;
    }
    setBusy(true);
    setMessage(null);
    const credentials = { email: email.trim(), password };
    try {
      const { data, error } = mode === 'signUp'
        ? await supabase.auth.signUp({ ...credentials, options: Platform.OS === 'web' ? { emailRedirectTo: window.location.origin } : undefined })
        : await supabase.auth.signInWithPassword(credentials);
      if (error) {
        setMessage({ text: error.message, tone: 'error' });
        return;
      }
      if (mode === 'signUp' && !data.session) {
        setMessage({ text: 'Check your email for a link to confirm your account, then sign in.', tone: 'info' });
        setMode('signIn');
      }
    } catch {
      setMessage({ text: 'Unable to connect. Check your connection and try again.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen padded>
      <View style={styles.hero}>
        <View style={styles.brandRow}>
          <Image source={require('../../../assets/icon.png')} accessible={false} style={styles.brandIcon} />
          <Text style={styles.brandName}>PERMIT TRACKER</Text>
        </View>
        <Text style={styles.heroTitle}>Stay ready for every inspection.</Text>
        <Text style={styles.heroBody}>
          Every permit, inspection, renewal and event document for your trucks, with reminders before anything expires.
        </Text>
      </View>

      <View style={styles.card}>
        <View style={styles.tabs}>
          {(['signUp', 'signIn'] as const).map((value) => (
            <Pressable
              key={value}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === value, disabled: busy }}
              disabled={busy}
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
          editable={!busy}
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
          editable={!busy}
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
          <Text accessibilityLiveRegion="polite" style={[styles.message, { color: message.tone === 'error' ? colors.danger : colors.info }]}>
            {message.text}
          </Text>
        ) : null}

        <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy, busy }} disabled={busy} onPress={submit} style={[styles.button, busy && { opacity: 0.6 }]}>
          {busy ? (
            <ActivityIndicator color={colors.onPrimary} />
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
  hero: { paddingVertical: 22, gap: 14 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandIcon: { width: 46, height: 46, borderRadius: 11 },
  brandName: { color: colors.textPrimary, fontWeight: '800', fontSize: 13, letterSpacing: 1.2 },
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
  buttonText: { color: colors.onPrimary, fontSize: 16, fontWeight: '800' },
});
