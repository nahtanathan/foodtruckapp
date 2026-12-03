import DateTimePicker from '@react-native-community/datetimepicker';
import { createElement } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, raw } from '../../constants/colors';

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
          'aria-label': label,
          value,
          onChange: (event: { target: { value: string } }) => onChange(event.target.value),
          style: webInputStyle,
        })
      ) : value ? (
        <View style={styles.nativeRow}>
          <DateTimePicker
            display="compact"
            mode={mode}
            onChange={(_event, picked) => {
              if (picked) onChange(mode === 'date' ? dateToText(picked) : timeToText(picked));
            }}
            themeVariant="dark"
            value={textToDate(value, mode)}
          />
          <Pressable hitSlop={10} onPress={() => onChange('')}>
            <Text style={styles.clear}>Clear</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          onPress={() => onChange(mode === 'date' ? todayText() : timeToText(new Date()))}
          style={styles.input}
        >
          <Text style={{ color: colors.textMuted, fontSize: 15 }}>{mode === 'date' ? 'Tap to pick a date' : 'Tap to pick a time'}</Text>
        </Pressable>
      )}
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const webInputStyle = {
  backgroundColor: colors.surface,
  border: `1px solid ${raw('borderSoft')}`,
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
  nativeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  clear: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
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

function dateToText(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function timeToText(date: Date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function textToDate(value: string, mode: 'date' | 'time') {
  const parsed = mode === 'date' ? new Date(`${value}T12:00:00`) : new Date(`2000-01-01T${value}:00`);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export function todayText() {
  return dateToText(new Date());
}

export function addDaysText(dateText: string, days: number) {
  const base = new Date(`${dateText}T12:00:00`);
  if (Number.isNaN(base.getTime())) return '';
  base.setDate(base.getDate() + days);
  return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`;
}
