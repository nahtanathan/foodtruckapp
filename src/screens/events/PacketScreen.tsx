import { useNavigation, useRoute } from '@react-navigation/native';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/forms/FormFields';
import { NavHeader } from '../../components/ui/NavHeader';
import { Screen } from '../../components/ui/Screen';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { colors } from '../../constants/colors';
import { useAppState } from '../../core/AppProvider';
import { getDocumentStatus, getRequirementStatus } from '../../lib/compliance';
import { formatDate, formatDateTime } from '../../lib/dates';

/** A one-page readiness packet: what an inspector or event organizer will ask for, and whether it's on file. */
export function PacketScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { data } = useAppState();

  const event = data.events.find((item) => item.id === route.params?.eventId);
  const truckIds: string[] = event ? event.assignedTruckIds : route.params?.truckId ? [route.params.truckId] : data.trucks.map((truck) => truck.id);

  const requirements = data.requirements.filter(
    (requirement) =>
      requirement.status !== 'Not Applicable' && (!requirement.truckId || truckIds.includes(requirement.truckId)),
  );
  const currentDocs = data.documents.filter(
    (document) => document.isCurrent && (!document.truckId || truckIds.includes(document.truckId)),
  );
  const docFor = (requirementId: string) => currentDocs.find((document) => document.requirementId === requirementId);
  const ready = requirements.filter((requirement) => {
    const status = getRequirementStatus(requirement);
    return status === 'Valid' || status === 'Complete' || status === 'Expiring Soon';
  }).length;

  return (
    <Screen
      header={
        <NavHeader
          onBack={() => navigation.goBack()}
          subtitle={event ? formatDateTime(event.startTime) : 'Inspection readiness'}
          title={event ? `${event.name} packet` : 'Compliance packet'}
        />
      }
    >
      <View style={styles.card}>
        <Text style={styles.business}>{data.business.legalName}</Text>
        <Text style={styles.meta}>
          {data.trucks
            .filter((truck) => truckIds.includes(truck.id))
            .map((truck) => [truck.name, truck.licensePlate].filter(Boolean).join(' • '))
            .join('\n')}
        </Text>
        {event ? <Text style={styles.meta}>{event.location}</Text> : null}
        <Text style={styles.score}>
          {ready} of {requirements.length} items ready
        </Text>
      </View>

      {requirements.map((requirement) => {
        const document = docFor(requirement.id);
        const truck = data.trucks.find((item) => item.id === requirement.truckId);
        return (
          <Pressable
            key={requirement.id}
            onPress={() => navigation.navigate('RequirementDetail', { requirementId: requirement.id })}
            style={styles.row}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.rowTitle}>{requirement.title}</Text>
              <Text style={styles.meta}>
                {truck ? `${truck.name} • ` : ''}
                {document
                  ? `On file: ${document.title}${document.expirationDate ? ` (expires ${formatDate(document.expirationDate)})` : ''}`
                  : 'No document on file'}
              </Text>
            </View>
            <StatusBadge status={document ? getDocumentStatus(document) : getRequirementStatus(requirement)} />
          </Pressable>
        );
      })}

      {Platform.OS === 'web' ? <PrimaryButton label="Print or save as PDF" onPress={() => window.print()} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 18,
    gap: 6,
  },
  business: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' },
  meta: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  score: { color: colors.success, fontSize: 15, fontWeight: '700', marginTop: 6 },
  row: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
});
