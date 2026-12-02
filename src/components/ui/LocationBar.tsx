import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { createContext, useContext } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../../constants/colors';
import { useAppState } from '../../core/AppProvider';
import { unitIcon } from '../forms/TruckForm';

/** True inside the main tabs when the location bar already covers the top safe area. */
export const LocationBarContext = createContext(false);
export const useLocationBarShown = () => useContext(LocationBarContext);

/**
 * Always-visible switcher across the top of every tab when a business has more than one truck,
 * trailer or restaurant. Picking one puts the whole app "in" that location until you switch.
 */
export function LocationBar() {
  const navigation = useNavigation<any>();
  const { data, selectedTruckId, setSelectedTruckId, getTruckCompliance } = useAppState();
  const units = data.trucks.filter((truck) => truck.active);

  return (
    <SafeAreaView edges={['top']} style={styles.wrap}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <Chip active={selectedTruckId === 'all'} icon="apps-outline" label="Everything" onPress={() => setSelectedTruckId('all')} />
        {units.map((unit) => {
          const score = getTruckCompliance(unit.id).score;
          return (
            <Chip
              active={selectedTruckId === unit.id}
              dot={score < 50 ? colors.danger : score < 85 ? colors.warning : colors.success}
              icon={unitIcon(unit.kind)}
              key={unit.id}
              label={unit.name}
              onPress={() => setSelectedTruckId(unit.id)}
            />
          );
        })}
        <Pressable
          accessibilityLabel="Add a truck, trailer or location"
          accessibilityRole="button"
          onPress={() => navigation.navigate('EditTruck', {})}
          style={[styles.chip, styles.add]}
        >
          <Ionicons color={colors.textSecondary} name="add" size={18} />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

type ChipProps = {
  active: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  dot?: string;
  onPress: () => void;
};

function Chip({ active, dot, icon, label, onPress }: ChipProps) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Ionicons color={active ? colors.textPrimary : colors.textSecondary} name={icon} size={16} />
      <Text numberOfLines={1} style={[styles.label, active && styles.labelActive]}>
        {label}
      </Text>
      {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.background, borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  row: { paddingHorizontal: 16, paddingVertical: 10, gap: 8, alignItems: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    maxWidth: 200,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  add: { paddingHorizontal: 10 },
  label: { color: colors.textSecondary, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  labelActive: { color: colors.textPrimary },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
