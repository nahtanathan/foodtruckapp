import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NavHeader } from '../../components/ui/NavHeader';
import { Screen } from '../../components/ui/Screen';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { colors } from '../../constants/colors';
import { useAppState } from '../../core/AppProvider';
import { Ionicons } from '@expo/vector-icons';
import { unitIcon } from '../../components/forms/TruckForm';
import { confirmAction } from '../../components/forms/FormFields';

export function ManageTrucksScreen() {
  const navigation = useNavigation<any>();
  const { data, getTruckCompliance, setSelectedTruckId, saveTruck, removeTruck } = useAppState();

  return (
    <Screen header={<NavHeader onBack={() => navigation.goBack()} subtitle="Add, edit, archive or remove" title="Trucks & locations" />}>
      <Pressable onPress={() => navigation.navigate('EditTruck', {})} style={styles.primaryButton}>
        <Text style={styles.primaryButtonText}>Add truck, trailer or location</Text>
      </Pressable>

      <SectionHeader title="Trucks" caption="Archive a truck you sold or parked; remove one added by mistake." />
      {data.trucks.map((truck) => {
        const score = getTruckCompliance(truck.id).score;
        return (
          <View key={truck.id} style={styles.card}>
            <View style={styles.headerRow}>
              <View style={styles.copy}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons color={colors.textSecondary} name={unitIcon(truck.kind)} size={18} />
                  <Text style={styles.title}>{truck.name}</Text>
                </View>
                <Text style={styles.meta}>
                  {(truck.kind === 'restaurant'
                    ? [truck.address || data.jurisdictions.find((place) => truck.placeIds?.includes(place.id) && place.type === 'city')?.name, truck.active ? null : 'Archived']
                    : [truck.unitNumber, truck.licensePlate, truck.active ? null : 'Archived']
                  )
                    .filter(Boolean)
                    .join(' • ') || (truck.kind === 'restaurant' ? 'No address yet' : 'No unit or plate yet')}
                </Text>
              </View>
              <StatusBadge status={truck.fireInspectionStatus} />
            </View>

            <Text style={styles.meta}>
              Jurisdictions: {(data.truckJurisdictionIds[truck.id] ?? []).length} • Score: {score}
            </Text>

            <View style={styles.actionRow}>
              <Pressable onPress={() => navigation.navigate('EditTruck', { truckId: truck.id })} style={styles.secondaryAction}>
                <Text style={styles.secondaryActionText}>Edit</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setSelectedTruckId(truck.id);
                  navigation.navigate('MainTabs', { screen: 'Checklist' });
                }}
                style={styles.secondaryAction}
              >
                <Text style={styles.secondaryActionText}>View Checklist</Text>
              </Pressable>
              <Pressable onPress={() => saveTruck({ active: !truck.active }, truck.id)} style={styles.secondaryAction}>
                <Text style={styles.secondaryActionText}>{truck.active ? 'Archive' : 'Restore'}</Text>
              </Pressable>
              {!data.documents.some((document) => document.truckId === truck.id) &&
              !data.appointments.some((appointment) => appointment.truckId === truck.id) ? (
                <Pressable
                  onPress={() =>
                    confirmAction(`Remove ${truck.name}? Use this for a truck added by mistake. Its checklist items are removed too.`, () =>
                      removeTruck(truck.id),
                    )
                  }
                  style={styles.secondaryAction}
                >
                  <Text style={[styles.secondaryActionText, { color: colors.danger }]}>Remove</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '800',
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 24,
    padding: 18,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  copy: {
    flex: 1,
    gap: 4,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  meta: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  secondaryAction: {
    backgroundColor: colors.backgroundElevated,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  secondaryActionText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
});
