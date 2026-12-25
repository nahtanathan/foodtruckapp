import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { colors, tint } from '../../constants/colors';
import { ComplianceBreakdown } from '../../lib/compliance';

type ComplianceScoreCardProps = {
  subtitle: string;
  breakdown: ComplianceBreakdown;
};

export function ComplianceScoreCard({ breakdown, subtitle }: ComplianceScoreCardProps) {
  const toneKey = breakdown.score >= 85 ? 'success' : breakdown.score >= 70 ? 'warning' : 'danger';
  const tone = colors[toneKey];
  const { width, fontScale } = useWindowDimensions();
  // At larger accessibility sizes let the badge occupy its own row instead
  // of squeezing the label. Keep enough room for all four characters in 100%.
  const stacked = width < 300 || fontScale > 1.35;
  const badgeWidth = Math.min(Math.max(100, Math.ceil(100 * fontScale)), Math.max(100, width - 84));

  return (
    <View style={styles.card}>
      <View style={[styles.header, stacked && styles.headerStacked]}>
        <View style={[styles.headerCopy, stacked && styles.headerCopyStacked]}>
          <Text style={styles.eyebrow}>Checklist readiness</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        <View testID="readiness-badge" style={[styles.scoreBubble, { width: badgeWidth, borderColor: tint(toneKey, 0.3), backgroundColor: tint(toneKey, 0.1) }]}>
          <Text testID="readiness-value" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.scoreValue, { color: tone }]}>{breakdown.score}%</Text>
        </View>
      </View>

      <View style={styles.grid}>
        <Metric
          color={breakdown.overdueItems + breakdown.failedItems ? colors.danger : colors.textPrimary}
          label="Open issues"
          value={breakdown.missingItems + breakdown.unknownItems + breakdown.overdueItems + breakdown.failedItems}
        />
        <Metric color={breakdown.expiringSoonItems ? colors.warning : colors.textPrimary} label="Due soon" value={breakdown.expiringSoonItems} />
        <Metric color={colors.success} label="On track" value={breakdown.validItems} />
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
    borderRadius: 20,
    backgroundColor: colors.surface,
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
  headerStacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 12 },
  headerCopy: { flex: 1, minWidth: 0 },
  headerCopyStacked: { flex: 0, alignSelf: 'stretch' },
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
    minHeight: 78,
    paddingHorizontal: 8,
    paddingVertical: 12,
    flexShrink: 0,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  scoreValue: {
    fontSize: 28,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    width: '100%',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  metric: {
    flex: 1,
    minWidth: 76,
    backgroundColor: colors.backgroundElevated,
    borderRadius: 12,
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
