import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NavHeader } from '../../components/ui/NavHeader';
import { Screen } from '../../components/ui/Screen';
import { colors } from '../../constants/colors';
import { useAppState } from '../../core/AppProvider';
import { formatDate, formatDateTime } from '../../lib/dates';
import { getDocumentStatus, isDone } from '../../lib/compliance';
import { Ionicons } from '@expo/vector-icons';

export function EventDetailScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { data } = useAppState();

  const event = data.events.find((item) => item.id === route.params.eventId);

  if (!event) {
    return (
      <Screen header={<NavHeader onBack={() => navigation.goBack()} title="Event" />}>
        <Text style={{ color: colors.textSecondary }}>Event not found.</Text>
      </Screen>
    );
  }

  const organizer = data.contacts.find((item) => item.id === event.organizerContactId);
  const eventRequirements = data.requirements.filter((item) => item.eventId === event.id);
  const assignedTrucks = data.trucks.filter((truck) => event.assignedTruckIds.includes(truck.id));
  const onSameDay = event.endTime === event.startTime || formatDate(event.endTime) === formatDate(event.startTime);

  // Is each thing the organizer asked for on file, and still good on the event day?
  const eventDay = new Date(event.startTime).getTime();
  type ReadyItem = { key: string; label: string; ok: boolean; detail: string; requirementId?: string };
  const readiness: ReadyItem[] = event.requiredDocuments.map((type) => {
    const linkedRequirementIds = data.requirements.filter((item) => item.requiredDocumentType === type).map((item) => item.id);
    const doc = data.documents
      .filter(
        (item) =>
          item.isCurrent &&
          (item.documentType === type || (item.requirementId && linkedRequirementIds.includes(item.requirementId))) &&
          (!item.truckId || event.assignedTruckIds.includes(item.truckId)),
      )
      .sort((left, right) => (right.expirationDate ?? '').localeCompare(left.expirationDate ?? ''))[0];
    const requirement = data.requirements.find(
      (item) => item.requiredDocumentType === type && (!item.truckId || event.assignedTruckIds.includes(item.truckId)),
    );
    const expiresFirst = doc?.expirationDate ? new Date(doc.expirationDate).getTime() < eventDay : false;
    const ok = !!doc && !expiresFirst && getDocumentStatus(doc) !== 'Expired';
    const detail = !doc
      ? 'Not on file yet'
      : expiresFirst
        ? `Expires ${formatDate(doc.expirationDate)}, before the event`
        : doc.expirationDate
          ? `On file, good through ${formatDate(doc.expirationDate)}`
          : 'On file';
    return { key: type, label: type === 'Certificate' ? 'Fire inspection certificate' : type, ok, detail, requirementId: requirement?.id };
  });
  const tempPermit = event.temporaryPermitRequired ? data.requirements.find((item) => item.category === 'Event') : undefined;
  if (event.temporaryPermitRequired) {
    readiness.push({
      key: 'temp',
      label: 'Temporary event food permit',
      ok: !!tempPermit && isDone(tempPermit),
      detail: tempPermit && isDone(tempPermit) ? 'Done' : 'Apply with the county health department before the event',
      requirementId: tempPermit?.id,
    });
  }
  const readyCount = readiness.filter((item) => item.ok).length;

  return (
    <Screen header={<NavHeader onBack={() => navigation.goBack()} subtitle={event.status} title={event.name} />}>
      <View style={styles.card}>
        <Text style={styles.value}>
          {onSameDay ? formatDateTime(event.startTime) : `${formatDateTime(event.startTime)} to ${formatDateTime(event.endTime)}`}
        </Text>
        {event.location ? <Text style={styles.value}>{event.location}</Text> : null}
        {assignedTrucks.length ? <Text style={styles.value}>{assignedTrucks.map((truck) => truck.name).join(', ')}</Text> : null}
        {event.setupTime ? <Text style={styles.value}>Load-in: {event.setupTime}</Text> : null}
        {event.arrivalInstructions ? (
          <>
            <Text style={styles.label}>Arrival</Text>
            <Text style={styles.value}>{event.arrivalInstructions}</Text>
          </>
        ) : null}
        {event.powerWaterRules ? (
          <>
            <Text style={styles.label}>Power and water</Text>
            <Text style={styles.value}>{event.powerWaterRules}</Text>
          </>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          {readiness.length && readyCount === readiness.length ? 'Ready for this event' : `What the organizer needs (${readyCount} of ${readiness.length} ready)`}
        </Text>
        {readiness.map((item) => (
          <Pressable
            accessibilityRole="button"
            key={item.key}
            onPress={() =>
              item.ok
                ? item.requirementId && navigation.navigate('RequirementDetail', { requirementId: item.requirementId })
                : item.key === 'temp'
                  ? item.requirementId && navigation.navigate('RequirementDetail', { requirementId: item.requirementId })
                  : navigation.navigate('UploadDocument', item.requirementId ? { requirementId: item.requirementId } : undefined)
            }
            style={styles.readyRow}
          >
            <Ionicons color={item.ok ? colors.success : colors.warning} name={item.ok ? 'checkmark-circle' : 'alert-circle'} size={22} />
            <View style={{ flex: 1 }}>
              <Text style={styles.readyTitle}>{item.label}</Text>
              <Text style={styles.value}>{item.detail}</Text>
            </View>
            {!item.ok && item.key !== 'temp' ? <Text style={styles.link}>Scan</Text> : null}
          </Pressable>
        ))}
        {eventRequirements.map((requirement) => (
          <Pressable key={requirement.id} onPress={() => navigation.navigate('RequirementDetail', { requirementId: requirement.id })}>
            <Text style={styles.link}>{requirement.title}</Text>
          </Pressable>
        ))}
      </View>

      {organizer ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Organizer contact</Text>
          <Text style={styles.value}>{organizer.organization}</Text>
          <Text style={styles.value}>{organizer.name}</Text>
          <Text style={styles.value}>{organizer.phone}</Text>
          <Text style={styles.value}>{organizer.email}</Text>
        </View>
      ) : null}

      <Pressable onPress={() => navigation.navigate('Packet', { eventId: event.id })} style={styles.primaryButton}>
        <Text style={styles.primaryButtonText}>Vendor packet to send the organizer</Text>
      </Pressable>
      <Pressable onPress={() => navigation.navigate('EditEvent', { eventId: event.id })} style={styles.secondaryButton}>
        <Text style={styles.secondaryButtonText}>Edit event</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 24,
    padding: 18,
    gap: 8,
  },
  cardTitle: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  label: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  value: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  link: {
    color: colors.info,
    fontSize: 14,
    fontWeight: '700',
    paddingVertical: 2,
  },
  readyRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  readyTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  secondaryButton: { borderRadius: 18, borderWidth: 1, borderColor: colors.border, paddingVertical: 14, alignItems: 'center' },
  secondaryButtonText: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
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
});
