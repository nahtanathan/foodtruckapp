import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '../../components/ui/Screen';
import { colors, tint } from '../../constants/colors';
import { useAppState } from '../../core/AppProvider';
import { sortByPriority, requiresProofOrDate } from '../../lib/compliance';

/** Right after setup: tick off everything you already have in one go instead of one item at a time. */
export function QuickStartScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  // Opened for one truck (after adding a truck later), or for the whole business right after setup.
  const forTruckId: string | undefined = route.params?.truckId;
  const { data, markHave, clearJustOnboarded } = useAppState();
  const forTruck = data.trucks.find((truck) => truck.id === forTruckId);
  const archived = new Set(data.trucks.filter((truck) => !truck.active).map((truck) => truck.id));
  const items = useMemo(
    () =>
      sortByPriority(
        data.requirements.filter(
          (item) =>
            item.status !== 'Not Applicable' &&
            !item.eventId &&
            (forTruckId ? item.truckId === forTruckId : !item.truckId || !archived.has(item.truckId)),
        ),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.requirements, data.trucks, forTruckId],
  );
  const [have, setHave] = useState<string[]>([]);

  const finish = (ids: string[]) => {
    markHave(ids);
    if (forTruckId) {
      navigation.goBack();
      return;
    }
    navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
    clearJustOnboarded();
  };
  const truckName = (id?: string) => data.trucks.find((truck) => truck.id === id)?.name;

  return (
    <Screen padded>
      <View style={{ gap: 8 }}>
        <Text style={styles.title}>{forTruck ? `What does ${forTruck.name} already have?` : 'What do you already have?'}</Text>
        <Text style={styles.subtitle}>
          Select what you already have. Permits needing proof or dates stay on your checklist until you add them.
        </Text>
      </View>

      {items.map((item) => {
        const on = have.includes(item.id);
        const truck = truckName(item.truckId);
        return (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            key={item.id}
            onPress={() => setHave((current) => (on ? current.filter((id) => id !== item.id) : [...current, item.id]))}
            style={[styles.row, on && styles.rowOn]}
          >
            <Ionicons color={on ? colors.success : colors.textMuted} name={on ? 'checkmark-circle' : 'ellipse-outline'} size={26} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.rowTitle}>{item.title}</Text>
              {truck && !forTruckId ? <Text style={styles.rowMeta}>{truck}</Text> : null}
              {on && requiresProofOrDate(item) ? <Text style={styles.rowMeta}>Add proof or expiration date next</Text> : null}
            </View>
          </Pressable>
        );
      })}

      <Pressable accessibilityRole="button" onPress={() => finish(have)} style={styles.primary}>
        <Text style={styles.primaryText}>
          {have.length ? `Done, I have ${have.length} of ${items.length}` : "I'm starting from scratch"}
        </Text>
      </Pressable>
      <Text style={styles.hint}>Next, scan your permits or enter the real expiration dates so your reminders are accurate.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.textPrimary, fontSize: 28, fontWeight: '800' },
  subtitle: { color: colors.textSecondary, fontSize: 15, lineHeight: 22 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowOn: { borderColor: tint('success', 0.4), backgroundColor: tint('success', 0.07) },
  rowTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  rowMeta: { color: colors.textSecondary, fontSize: 12 },
  primary: { backgroundColor: colors.primary, borderRadius: 20, paddingVertical: 18, alignItems: 'center' },
  primaryText: { color: colors.onPrimary, fontSize: 16, fontWeight: '800' },
  hint: { color: colors.textMuted, fontSize: 13, textAlign: 'center' },
});
