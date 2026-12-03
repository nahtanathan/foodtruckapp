import { StyleSheet, Text, View } from 'react-native';
import { colors, tint } from '../../constants/colors';
import { ComplianceBreakdown } from '../../lib/compliance';

type ComplianceScoreCardProps = {
  subtitle: string;
  breakdown: ComplianceBreakdown;
};

export function ComplianceScoreCard({ breakdown, subtitle }: ComplianceScoreCardProps) {
  const toneKey = breakdown.score >= 85 ? 'success' : breakdown.score >= 70 ? 'warning' : 'danger';
  const tone = colors[toneKey];

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>Readiness</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        <View style={[styles.scoreBubble, { borderColor: tint(toneKey, 0.3), backgroundColor: tint(toneKey, 0.1) }]}>
          <Text style={[styles.scoreValue, { color: tone }]}>{breakdown.score}%</Text>
        </View>
      </View>

      <View style={styles.grid}>
        <Metric
          color={breakdown.overdueItems + breakdown.failedItems ? colors.danger : colors.textPrimary}
          label="To do"
          value={breakdown.missingItems + breakdown.unknownItems + breakdown.overdueItems + breakdown.failedItems}
        />
        <Metric color={breakdown.expiringSoonItems ? colors.warning : colors.textPrimary} label="Due soon" value={breakdown.expiringSoonItems} />
        <Metric color={colors.success} label="Done" value={breakdown.validItems} />
      </View>
    </View>
  );
}

function Metric({ color, label, value }: { color?: import('react-native').ColorValue; label: string; value: number }) {
  return (
    <View style={styles.metric}>
      <Text style={[styles.metricValue, color ? { color } : null]}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 28,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 18,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 16,
  },
  eyebrow: {
    color: colors.textSecondary,
    fontSize: 12,
    letterSpacing: 0.2,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    marginTop: 6,
  },
  scoreBubble: {
    width: 78,
    height: 78,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  scoreValue: {
    fontSize: 30,
    fontWeight: '800',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  metric: {
    width: '30%',
    minWidth: 84,
    backgroundColor: colors.backgroundElevated,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    gap: 4,
  },
  metricValue: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  metricLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
});
