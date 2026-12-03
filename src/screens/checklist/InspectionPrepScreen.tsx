import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { unitIcon } from '../../components/forms/TruckForm';
import { NavHeader } from '../../components/ui/NavHeader';
import { Screen } from '../../components/ui/Screen';
import { colors, tint } from '../../constants/colors';
import { useAppState } from '../../core/AppProvider';
import { getDocumentStatus, getRequirementStatus } from '../../lib/compliance';
import { allItemIds, PrepFocus, prepSections } from '../../lib/inspectionPrep';
import { buildPacket } from '../../lib/packet';

const FOCUS: { value: PrepFocus; label: string }[] = [
  { value: 'fire', label: 'Fire' },
  { value: 'health', label: 'Health' },
  { value: 'both', label: 'Both' },
];

type Saved = { checked: string[]; updatedAt: string };
const storageKey = (unitId: string, focus: PrepFocus) => `inspection-prep-v1:${unitId}:${focus}`;

/** A walk-through to do before the inspector shows up, saved per unit so it can be done in pieces. */
export function InspectionPrepScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { data, selectedTruckId } = useAppState();
  const activeUnits = data.trucks.filter((truck) => truck.active);
  const [unitId, setUnitId] = useState<string | undefined>(
    route.params?.truckId ?? (selectedTruckId !== 'all' ? selectedTruckId : activeUnits[0]?.id),
  );
  const [focus, setFocus] = useState<PrepFocus>(route.params?.focus ?? 'both');
  const unit = data.trucks.find((truck) => truck.id === unitId);

  const sections = useMemo(() => prepSections(unit?.kind, focus), [unit?.kind, focus]);
  const ids = useMemo(() => allItemIds(sections), [sections]);
  const [checked, setChecked] = useState<string[]>([]);
  const key = storageKey(unitId ?? 'business', focus);

  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(key)
      .then((raw) => {
        if (!live) return;
        const saved: Saved | null = raw ? JSON.parse(raw) : null;
        setChecked(saved?.checked ?? []);
      })
      .catch(() => live && setChecked([]));
    return () => {
      live = false;
    };
  }, [key]);

  const save = (next: string[]) => {
    setChecked(next);
    void AsyncStorage.setItem(key, JSON.stringify({ checked: next, updatedAt: new Date().toISOString() } satisfies Saved)).catch(
      () => undefined,
    );
  };
  const toggle = (id: string) => save(checked.includes(id) ? checked.filter((item) => item !== id) : [...checked, id]);

  const done = ids.filter((id) => checked.includes(id)).length;
  const allDone = done === ids.length && ids.length > 0;

  // Paperwork the inspector will ask for, straight from what's on file.
  const packet = buildPacket(data, { truckId: unitId });
  const relevant = packet.requirements.filter((requirement) =>
    focus === 'both'
      ? true
      : focus === 'fire'
        ? requirement.category === 'Fire Inspection' || requirement.category === 'Equipment'
        : requirement.category === 'Health Inspection' || requirement.category === 'Commissary' || requirement.category === 'Startup',
  );
  const problems = relevant.filter((requirement) => {
    const document = packet.docFor(requirement.id);
    const status = document ? getDocumentStatus(document) : getRequirementStatus(requirement);
    return !document || status === 'Expired' || status === 'Missing';
  });

  return (
    <Screen header={<NavHeader onBack={() => navigation.goBack()} subtitle="Walk through before the inspector arrives" title="Inspection prep" />}>
      {activeUnits.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {activeUnits.map((truck) => {
            const on = truck.id === unitId;
            return (
              <Pressable
                accessibilityLabel={truck.name}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                key={truck.id}
                onPress={() => setUnitId(truck.id)}
                style={[styles.chip, on && styles.chipOn]}
              >
                <Ionicons color={on ? colors.onPrimary : colors.textSecondary} name={unitIcon(truck.kind)} size={15} />
                <Text style={[styles.chipText, on && { color: colors.onPrimary }]}>{truck.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      <View accessibilityRole="radiogroup" style={styles.segment}>
        {FOCUS.map((option) => {
          const on = option.value === focus;
          return (
            <Pressable
              accessibilityLabel={`${option.label} inspection`}
              accessibilityRole="radio"
              aria-checked={on}
                  accessibilityState={{ checked: on }}
              key={option.value}
              onPress={() => setFocus(option.value)}
              style={[styles.segmentItem, on && styles.segmentItemOn]}
            >
              <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.progressCard}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Text style={styles.progressTitle}>{allDone ? 'Ready for the inspector' : 'Checked so far'}</Text>
          <Text style={styles.progressCount}>
            {done}/{ids.length}
          </Text>
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${ids.length ? (done / ids.length) * 100 : 0}%` }]} />
        </View>
        {done > 0 ? (
          <Pressable accessibilityRole="button" onPress={() => save([])} hitSlop={8}>
            <Text style={styles.reset}>Start over</Text>
          </Pressable>
        ) : null}
      </View>

      <Pressable accessibilityRole="button" onPress={() => navigation.navigate('ShowPermits', { truckId: unitId })} style={styles.paperwork}>
        <Ionicons
          color={problems.length ? colors.danger : colors.success}
          name={problems.length ? 'alert-circle' : 'checkmark-circle'}
          size={22}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.paperworkTitle}>
            {problems.length ? `${problems.length} paperwork item${problems.length === 1 ? '' : 's'} missing or expired` : 'Paperwork is on file'}
          </Text>
          <Text style={styles.paperworkText} numberOfLines={2}>
            {problems.length ? problems.map((item) => item.title).join(', ') : 'Open Show permits when the inspector asks.'}
          </Text>
        </View>
        <Ionicons color={colors.textMuted} name="chevron-forward" size={18} />
      </Pressable>

      {sections.map((section) => (
        <View key={section.id} style={{ gap: 10 }}>
          <Text style={styles.sectionTitle}>{section.title}</Text>
          <View style={styles.list}>
            {section.items.map((item, index) => {
              const id = `${section.id}:${item.id}`;
              const on = checked.includes(id);
              return (
                <Pressable
                  accessibilityLabel={item.text}
                  accessibilityRole="checkbox"
                  aria-checked={on}
                  accessibilityState={{ checked: on }}
                  key={id}
                  onPress={() => toggle(id)}
                  style={[styles.item, index > 0 && styles.itemDivider]}
                >
                  <View style={[styles.box, on && styles.boxOn]}>
                    {on ? <Ionicons color="#FFFFFF" name="checkmark" size={16} /> : null}
                  </View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={[styles.itemText, on && styles.itemTextDone]}>{item.text}</Text>
                    {item.detail ? <Text style={styles.itemDetail}>{item.detail}</Text> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}

      <Text style={styles.footnote}>
        A general prep list based on common fire and food-safety checks. It isn't an official checklist; your inspector may look at more.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.textSecondary, fontSize: 14, fontWeight: '700' },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 5,
    gap: 4,
  },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 15 },
  segmentItemOn: { backgroundColor: tint('info', 0.14) },
  segmentText: { color: colors.textSecondary, fontSize: 14, fontWeight: '600' },
  segmentTextOn: { color: colors.textPrimary, fontWeight: '700' },
  progressCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 24,
    padding: 18,
    gap: 12,
  },
  progressTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: '700' },
  progressCount: { color: colors.success, fontSize: 17, fontWeight: '800' },
  track: { height: 8, borderRadius: 4, backgroundColor: tint('textPrimary', 0.08), overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.success },
  reset: { color: colors.info, fontSize: 14, fontWeight: '700' },
  paperwork: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 16,
  },
  paperworkTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  paperworkText: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  sectionTitle: { color: colors.textPrimary, fontSize: 20, fontWeight: '800', marginTop: 4 },
  list: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 24,
    paddingHorizontal: 16,
  },
  item: { flexDirection: 'row', gap: 14, paddingVertical: 14, alignItems: 'flex-start' },
  itemDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderSoft },
  box: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  boxOn: { backgroundColor: colors.success, borderColor: colors.success },
  itemText: { color: colors.textPrimary, fontSize: 15, lineHeight: 21, fontWeight: '600' },
  itemTextDone: { color: colors.textMuted },
  itemDetail: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  footnote: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
});
