import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useToast } from '../../components/ui/Toast';
import { buildPacket, getEventExpiryCheck, packetDateLabel, packetDocumentStatus, packetEventLabel, packetRequirementStatus, sharePacket } from '../../lib/packet';
import { NavHeader } from '../../components/ui/NavHeader';
import { Screen } from '../../components/ui/Screen';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { colors } from '../../constants/colors';
import { useAppState } from '../../core/AppProvider';

/** A one-page readiness packet: what an inspector or event organizer will ask for, and whether it's on file. */
export function PacketScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { data, selectedTruckId } = useAppState();
  const toast = useToast();
  const [sharing, setSharing] = useState(false);

  const packet = buildPacket(data, {
    eventId: route.params?.eventId,
    truckId: route.params?.truckId ?? (selectedTruckId !== 'all' ? selectedTruckId : undefined),
  });
  const { event, truckIds, requirements, docFor } = packet;
  const share = async () => {
    setSharing(true);
    try {
      await sharePacket(data, packet);
    } catch (problem) {
      toast(problem instanceof Error ? problem.message : 'Could not make the packet.', 'error');
    } finally {
      setSharing(false);
    }
  };

  return (
    <Screen
      header={
        <NavHeader
          onBack={() => navigation.goBack()}
          subtitle={event ? packetEventLabel(event) : 'Inspection readiness'}
          title={event ? `${event.name} packet` : 'Compliance packet'}
        />
      }
    >
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" disabled={sharing} onPress={() => void share()} style={styles.shareButton}>
          {sharing ? <ActivityIndicator color={colors.onPrimary} /> : <Ionicons color={colors.onPrimary} name="share-outline" size={18} />}
          <Text style={styles.shareText}>{Platform.OS === 'web' ? 'Print / PDF' : 'Send packet'}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('ShowPermits', { truckId: truckIds.length === 1 ? truckIds[0] : undefined })}
          style={styles.showButton}
        >
          <Ionicons color={colors.textPrimary} name="id-card-outline" size={18} />
          <Text style={styles.showText}>Show permits</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.business}>{data.business.legalName}</Text>
        <Text style={styles.meta}>
          {data.trucks
            .filter((truck) => truckIds.includes(truck.id))
            .map((truck) => [truck.name, truck.licensePlate].filter(Boolean).join(' • '))
            .join('\n')}
        </Text>
        {event ? <Text style={styles.meta}>{event.location}</Text> : null}
        {event ? <Text style={styles.meta}>Today's status is separate from the event expiry check. Verify event-local dates and review all copies and vehicle IDs before sharing.</Text> : null}
        <Text style={styles.score}>
          {requirements.length} checklist entries • {new Set(requirements.map((req) => docFor(req.id)?.id).filter(Boolean)).size} linked documents
        </Text>
      </View>

      {requirements.map((requirement) => {
        const document = docFor(requirement.id);
        const truck = data.trucks.find((item) => item.id === requirement.truckId);
        const expiryCheck = event ? getEventExpiryCheck(event, requirement, document) : null;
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
                  ? `On file: ${document.title}${document.expirationDate ? ` (expires ${packetDateLabel(document.expirationDate)})` : ''}`
                  : 'No document on file'}
              </Text>
              {expiryCheck ? <Text style={[styles.meta, expiryCheck.result !== 'after' && styles.eventWarning]}>{expiryCheck.label}</Text> : null}
            </View>
            <StatusBadge
              status={document ? packetDocumentStatus(document) : packetRequirementStatus(requirement)}
              label={!document && ['Valid', 'Complete'].includes(packetRequirementStatus(requirement)) ? 'Marked done' : undefined}
            />
          </Pressable>
        );
      })}

      <Text style={styles.meta}>The packet identifies missing and incomplete copies. iPhone exports up to 15 pages per PDF; web may not render PDFs. Keep the full original available.</Text>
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
  eventWarning: { color: colors.warning, fontWeight: '700' },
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
  actions: { flexDirection: 'row', gap: 10 },
  shareButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: 18,
    paddingVertical: 15,
  },
  shareText: { color: colors.onPrimary, fontSize: 15, fontWeight: '700' },
  showButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    paddingVertical: 15,
  },
  showText: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  rowTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
});
