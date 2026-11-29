import { useState } from 'react';
import { isDone, sortByPriority } from '../../lib/compliance';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ProgressCard } from '../../components/cards/ProgressCard';
import { RequirementRow } from '../../components/lists/RequirementRow';
import { FilterChip } from '../../components/ui/FilterChip';
import { Screen } from '../../components/ui/Screen';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { TruckSwitcher } from '../../components/ui/TruckSwitcher';
import { colors } from '../../constants/colors';
import { checklistSegments } from '../../constants/statuses';
import { useAppState } from '../../core/AppProvider';

const segmentCategoryMap = {
  All: [] as string[],
  Startup: ['Startup', 'City License', 'Commissary', 'Tax/Revenue', 'Vehicle'],
  'Fire Inspection': ['Fire Inspection', 'Equipment'],
  'Health Inspection': ['Health Inspection', 'County Requirement'],
  Renewal: ['Renewal', 'Insurance'],
  Event: ['Event'],
};
const segments = ['All', ...checklistSegments] as const;
type Segment = (typeof segments)[number];

export function ChecklistScreen() {
  const navigation = useNavigation<any>();
  const { data, scopedRequirements, selectedTruckId, setSelectedTruckId } = useAppState();
  const [segment, setSegment] = useState<Segment>('All');
  const [showLawNote, setShowLawNote] = useState(false);

  const filteredRequirements = sortByPriority(
    segment === 'All'
      ? scopedRequirements
      : scopedRequirements.filter((requirement) => (segmentCategoryMap[segment] as readonly string[]).includes(requirement.category)),
  );
  const todo = filteredRequirements.filter((item) => !isDone(item));
  const done = filteredRequirements.filter((item) => isDone(item));
  const completed = done.length;
  const truckLabel = (id?: string) => data.trucks.find((truck) => truck.id === id)?.name;

  return (
    <Screen>
      <View style={styles.hero}>
        <Text style={styles.title}>Checklist</Text>
        <Text style={styles.subtitle}>Everything you need to operate legally, most important first.</Text>
        <TruckSwitcher
          onSelect={setSelectedTruckId}
          selectedTruckId={selectedTruckId}
          trucks={data.trucks}
        />
      </View>

      <View style={styles.segmentRow}>
        {segments.map((item) => (
          <FilterChip key={item} active={item === segment} label={item} onPress={() => setSegment(item)} />
        ))}
      </View>

      <ProgressCard completed={completed} label={segment === 'All' ? 'Done so far' : `${segment} done`} total={filteredRequirements.length} />

      {new Date() < new Date('2027-07-01T00:00:00') ? (
        <Pressable accessibilityRole="button" onPress={() => setShowLawNote((value) => !value)} style={styles.tipCard}>
          <Text style={styles.tipTitle}>Alabama rules change Jan 1, 2027 {showLawNote ? '▴' : '▾'}</Text>
          {showLawNote ? (
            <Text style={styles.tipBody}>
              Under Act 2026-398, one health inspection from your commissary's county and one fire inspection will be
              accepted statewide, so cities and counties can't require their own repeat inspections. City business
              licenses and local rules still apply.
            </Text>
          ) : null}
        </Pressable>
      ) : null}

      {todo.length ? <SectionHeader title={`To do (${todo.length})`} caption="Top of the list is what stops you operating first." /> : null}
      {todo.map((requirement) => (
        <RequirementRow
          key={requirement.id}
          onPress={() => navigation.navigate('RequirementDetail', { requirementId: requirement.id })}
          requirement={requirement}
          truckLabel={truckLabel(requirement.truckId)}
        />
      ))}

      {done.length ? <SectionHeader title={`Done (${done.length})`} /> : null}
      {done.map((requirement) => (
        <RequirementRow
          key={requirement.id}
          onPress={() => navigation.navigate('RequirementDetail', { requirementId: requirement.id })}
          requirement={requirement}
          truckLabel={truckLabel(requirement.truckId)}
        />
      ))}

      {!filteredRequirements.length ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>Nothing here for this truck.</Text>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: 10,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 30,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
  },
  segmentRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tipCard: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 8,
  },
  tipTitle: {
    color: colors.info,
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  tipBody: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
});
