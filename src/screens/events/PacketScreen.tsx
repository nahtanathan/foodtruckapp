import { sortByPriority } from '../../lib/compliance';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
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

  const requirements = sortByPriority(
    data.requirements.filter(
      (requirement) =>
        requirement.status !== 'Not Applicable' && (!requirement.truckId || truckIds.includes(requirement.truckId)),
    ),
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

      <PrimaryButton
        label={Platform.OS === 'web' ? 'Print or save as PDF' : 'Share as PDF'}
        onPress={async () => {
          if (Platform.OS === 'web') {
            window.print();
            return;
          }
          const escape = (value: string) => value.replace(/[&<>]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char]!);
          const rows = requirements
            .map((requirement) => {
              const document = docFor(requirement.id);
              const status = document ? getDocumentStatus(document) : getRequirementStatus(requirement);
              return `<tr><td>${escape(requirement.title)}</td><td>${escape(
                document ? document.title : 'Not on file',
              )}</td><td>${document?.expirationDate ? formatDate(document.expirationDate) : requirement.expirationDate ? formatDate(requirement.expirationDate) : ''}</td><td>${status}</td></tr>`;
            })
            .join('');
          const html = `<html><body style="font-family:-apple-system,Helvetica;padding:24px">
            <h2 style="margin:0">${escape(data.business.legalName)}</h2>
            <p style="color:#555">${escape(event ? `${event.name} • ${formatDateTime(event.startTime)}` : 'Compliance readiness packet')}<br/>
            Prepared ${formatDate(new Date().toISOString())} • ${ready} of ${requirements.length} items ready</p>
            <table style="width:100%;border-collapse:collapse;font-size:12px" border="1" cellpadding="6">
            <tr style="background:#eee"><th align="left">Requirement</th><th align="left">Document</th><th align="left">Expires</th><th align="left">Status</th></tr>
            ${rows}</table></body></html>`;
          const { uri } = await Print.printToFileAsync({ html });
          if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
        }}
      />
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
