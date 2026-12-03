import { StyleSheet, Text, View } from 'react-native';
import { colors, tint } from '../../constants/colors';
import { getStatusToneKey } from '../../lib/compliance';
import { DocumentStatus, RequirementStatus } from '../../types/models';

type StatusBadgeProps = {
  status: RequirementStatus | DocumentStatus;
  /** Text to show instead of the status name (the color still comes from status). */
  label?: string;
};

export function StatusBadge({ label, status }: StatusBadgeProps) {
  const key = getStatusToneKey(status);

  return (
    <View style={[styles.badge, { backgroundColor: tint(key, 0.12), borderColor: tint(key, 0.3) }]}>
      <Text style={[styles.label, { color: colors[key] }]}>{label ?? status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignSelf: 'flex-start',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
  },
});
