import { createElement } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../../constants/colors';

type Props = {
  label: string;
  /** "YYYY-MM-DD" for dates, "HH:MM" (24h) for times, or "" when empty. */
  value: string;
  onChange: (value: string) => void;
  mode?: 'date' | 'time';
  hint?: string;
};

/**
 * Uses the browser's or phone's own date/time picker on web, so nobody has to type dates.
 * Values are always "YYYY-MM-DD" or "HH:MM".
 */
export function DateField({ hint, label, mode = 'date', onChange, value }: Props) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {Platform.OS === 'web' ? (
        createElement('input', {
          type: mode,
          value,
          onChange: (event: { target: { value: string } }) => onChange(event.target.value),
          style: webInputStyle,
        })
      ) : (
        <TextInput
          inputMode="numeric"
          onChangeText={onChange}
          placeholder={mode === 'date' ? 'YYYY-MM-DD' : 'HH:MM'}
          placeholderTextColor={colors.textMuted}
          style={styles.input}
          value={value}
        />
      )}
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const webInputStyle = {
  backgroundColor: colors.surface,
  border: `1px solid ${colors.border}`,
  color: colors.textPrimary,
  padding: '12px 14px',
  borderRadius: 16,
  fontSize: 15,
  fontFamily: 'inherit',
  colorScheme: 'dark',
  width: '100%',
  boxSizing: 'border-box' as const,
};

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  hint: { color: colors.info, fontSize: 12 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    fontSize: 15,
  },
});

export function todayText() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function addDaysText(dateText: string, days: number) {
  const base = new Date(`${dateText}T12:00:00`);
  if (Number.isNaN(base.getTime())) return '';
  base.setDate(base.getDate() + days);
  return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`;
}
