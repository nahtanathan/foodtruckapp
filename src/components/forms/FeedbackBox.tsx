import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../../constants/colors';
import { useToast } from '../ui/Toast';
import { FeedbackInput, sendFeedback } from '../../lib/feedback';

type Props = Omit<FeedbackInput, 'message'> & {
  title: string;
  placeholder: string;
  /** Start collapsed behind a link. */
  collapsedLabel?: string;
};

export function FeedbackBox({ collapsedLabel, placeholder, title, ...context }: Props) {
  const toast = useToast();
  const [open, setOpen] = useState(!collapsedLabel);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)} style={{ paddingVertical: 6, alignSelf: 'center' }}>
        <Text style={styles.link}>{collapsedLabel}</Text>
      </Pressable>
    );
  }

  const send = async () => {
    setBusy(true);
    setError(null);
    const problem = await sendFeedback({ ...context, message });
    setBusy(false);
    if (problem) return setError(problem);
    setMessage('');
    if (collapsedLabel) setOpen(false);
    toast('Sent. Thanks, we review every note.');
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      <TextInput
        accessibilityLabel={title}
        multiline
        onChangeText={setMessage}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        style={styles.input}
        value={message}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable accessibilityRole="button" disabled={busy} onPress={send} style={[styles.button, busy && { opacity: 0.6 }]}>
        {busy ? <ActivityIndicator color={colors.textPrimary} /> : <Text style={styles.buttonText}>Send</Text>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 20, padding: 16, gap: 10 },
  title: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
  input: {
    minHeight: 90,
    textAlignVertical: 'top',
    backgroundColor: colors.backgroundElevated,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    padding: 12,
    borderRadius: 14,
    fontSize: 15,
  },
  error: { color: colors.danger, fontSize: 13 },
  button: { backgroundColor: colors.primary, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  buttonText: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  link: { color: colors.info, fontSize: 14, fontWeight: '600' },
});
