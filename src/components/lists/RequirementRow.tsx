import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../constants/colors';
import { getRequirementStatus } from '../../lib/compliance';
import { formatDate } from '../../lib/dates';
import { Requirement } from '../../types/models';
import { StatusBadge } from '../ui/StatusBadge';

type RequirementRowProps = {
  requirement: Requirement;
  onPress: () => void;
  truckLabel?: string;
};

export function RequirementRow({ onPress, requirement, truckLabel }: RequirementRowProps) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.row}>
      <View style={styles.copy}>
        <Text style={styles.title}>{requirement.title}</Text>
        <View style={styles.metaRow}>
          <StatusBadge status={getRequirementStatus(requirement)} />
          <Text numberOfLines={1} style={[styles.meta, { flexShrink: 1 }]}>
          {[
            truckLabel ?? (requirement.appliesTo === 'business' ? 'Whole business' : undefined),
            requirement.expirationDate
              ? `Expires ${formatDate(requirement.expirationDate)}`
              : requirement.dueDate
                ? `Due ${formatDate(requirement.dueDate)}`
                : undefined,
          ]
            .filter(Boolean)
            .join(' · ') || requirement.category}
          </Text>
        </View>
      </View>
      <Ionicons color={colors.textMuted} name="chevron-forward" size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    backgroundColor: colors.surface,
    borderColor: colors.borderSoft,
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  copy: {
    flex: 1,
    gap: 8,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  meta: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
