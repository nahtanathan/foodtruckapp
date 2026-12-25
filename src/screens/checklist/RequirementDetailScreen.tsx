import { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { DateField } from '../../components/forms/DateField';
import { Disclaimer } from '../../components/ui/Disclaimer';
import { NavHeader } from '../../components/ui/NavHeader';
import { Screen } from '../../components/ui/Screen';
import { FeedbackBox } from '../../components/forms/FeedbackBox';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { colors, tint } from '../../constants/colors';
import { useAppState } from '../../core/AppProvider';
import { getRequirementStatus, requiresProofOrDate, statusForExpiry } from '../../lib/compliance';
import { formatDate, parseCalendarDate } from '../../lib/dates';
import { formatRenewalFee, parseRenewalFee } from '../../lib/permitBudget';

export function RequirementDetailScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { data, updateRequirement } = useAppState();
  const [expiration, setExpiration] = useState('');
  const [showProof, setShowProof] = useState(!!route.params?.confirmPossession);
  const [dateError, setDateError] = useState('');
  const [feeInput, setFeeInput] = useState('');

  const requirement = data.requirements.find((item) => item.id === route.params.requirementId);

  if (!requirement) {
    return (
      <Screen header={<NavHeader onBack={() => navigation.goBack()} title="Requirement" />}>
        <Text style={{ color: colors.textSecondary }}>Requirement not found.</Text>
      </Screen>
    );
  }

  const relatedDocuments = data.documents.filter(
    (document) =>
      document.isCurrent &&
      (document.requirementId === requirement.id ||
        (!document.requirementId && document.documentType === requirement.requiredDocumentType && document.truckId === requirement.truckId)),
  );
  const relatedAppointments = data.appointments.filter((appointment) => appointment.requirementId === requirement.id);
  const truck = data.trucks.find((item) => item.id === requirement.truckId);

  return (
    <Screen header={<NavHeader onBack={() => navigation.goBack()} subtitle={truck?.name ?? 'Business-wide requirement'} title={requirement.title} />}>
      <View style={styles.summary}>
        <StatusBadge status={getRequirementStatus(requirement)} />
        <Text style={styles.summaryText}>{requirement.description}</Text>
      </View>
      {!requirement.lastVerifiedAt && requirement.ruleKey ? (
        <View style={styles.generalNote}>
          <Text style={styles.generalNoteText}>
            General guidance: we haven't researched this exact rule for your area yet. Check with {requirement.sourceAgency}, and tell
            us what they say so we can fix it for everyone.
          </Text>
        </View>
      ) : null}

      {requirement.category === 'Fire Inspection' || requirement.category === 'Health Inspection' ? (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            navigation.navigate('InspectionPrep', {
              truckId: requirement.truckId,
              focus: requirement.category === 'Fire Inspection' ? 'fire' : 'health',
            })
          }
          style={styles.generalNote}
        >
          <Text style={[styles.generalNoteText, { fontWeight: '700' }]}>Inspection coming up? Walk through the prep list</Text>
        </Pressable>
      ) : null}

      <View style={styles.actions}>
        <Pressable
          onPress={() => navigation.navigate('UploadDocument', { requirementId: requirement.id })}
          style={[styles.actionButton, styles.primaryAction]}
        >
          <Text style={[styles.actionText, { color: colors.onPrimary }]}>{requirement.requiredDocumentType ? 'Scan or upload proof' : 'Upload proof'}</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            if (requiresProofOrDate(requirement)) {
              setShowProof(true);
              return;
            }
            updateRequirement(requirement.id, { status: 'Complete', lastCompletedDate: new Date().toISOString() });
          }}
          style={styles.actionButton}
        >
          <Text style={styles.actionText}>I have this</Text>
        </Pressable>
        <Pressable
          onPress={() => navigation.navigate('EditAppointment', { requirementId: requirement.id })}
          style={styles.actionButton}
        >
          <Text style={styles.actionText}>Schedule inspection</Text>
        </Pressable>
      </View>
      {showProof ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Confirm the permit you have</Text>
          <Text style={styles.emptyText}>Scan or upload your issued proof, or enter its actual expiration date below. We won't mark it complete from this button alone.</Text>
          <Pressable accessibilityRole="button" style={[styles.actionButton, styles.primaryAction]} onPress={() => navigation.navigate('UploadDocument', { requirementId: requirement.id })}>
            <Text style={[styles.actionText, { color: colors.onPrimary }]}>Scan or upload permit</Text>
          </Pressable>
          <Text style={styles.emptyText}>No photo handy? Pick the expiration date printed on your permit in the next section.</Text>
        </View>
      ) : null}
      <View style={styles.linkRow}>
        <Pressable accessibilityRole="button" onPress={() => updateRequirement(requirement.id, { status: 'In Progress' })}>
          <Text style={styles.linkText}>I'm working on it</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => updateRequirement(requirement.id, { status: 'Not Applicable' })}>
          <Text style={styles.linkText}>Doesn't apply to me</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Expiration date</Text>
        <DateField
          label={requirement.expirationDate ? `Currently ${formatDate(requirement.expirationDate)}` : 'Not set yet'}
          onChange={setExpiration}
          value={expiration}
        />
        {dateError ? <Text accessibilityLiveRegion="polite" style={{ color: colors.danger }}>{dateError}</Text> : null}
        <Pressable accessibilityRole="button"
          onPress={() => {
            const parsed = parseCalendarDate(expiration);
            if (!parsed) {
              setDateError('Choose the actual expiration date from your permit.');
              return;
            }
            updateRequirement(requirement.id, {
              expirationDate: parsed,
              status: statusForExpiry(parsed),
            });
            setDateError('');
            setShowProof(false);
            setExpiration('');
          }}
          style={styles.actionButton}
        >
          <Text style={styles.actionText}>Save expiration date</Text>
        </Pressable>
      </View>

      <DetailCard
        rows={[
          ['Applies to', truck?.name ?? (requirement.appliesTo === 'business' ? 'Whole business' : 'Each truck')],
          ['Jurisdiction', data.jurisdictions.find((item) => item.id === requirement.jurisdictionId)?.name ?? 'Multi-jurisdiction / direct agency'],
          ['Source agency', requirement.sourceAgency],
          ['Contact info', requirement.sourceContact ?? 'Not listed'],
          ['Last verified', formatDate(requirement.lastVerifiedAt)],
          ['Required document', requirement.requiredDocumentType ?? 'No document linked'],
          ['Notes', requirement.notes],
        ]}
        title="Requirement detail"
      />

      {requirement.sourceUrl && /^https?:\/\//i.test(requirement.sourceUrl) ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(requirement.sourceUrl!).catch(() => Alert.alert('Could not open the source', 'Check the address with the issuing office.'))}
          style={styles.actionButton}
        >
          <Text style={[styles.actionText, { color: colors.info }]}>Open agency / source website</Text>
        </Pressable>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Permit budget</Text>
        <Text style={styles.emptyText}>
          {requirement.estimatedRenewalFeeCents == null
            ? 'Next fee: not entered'
            : 'Next fee estimate: ' + formatRenewalFee(requirement.estimatedRenewalFeeCents)}
          {'\n'}Use the amount quoted by the agency. This is your estimate, not an official fee.
        </Text>
        <TextInput
          accessibilityLabel="Estimated permit fee in dollars"
          keyboardType="decimal-pad"
          onChangeText={setFeeInput}
          placeholder="e.g. 100.00"
          placeholderTextColor={colors.textMuted}
          style={styles.dateInput}
          value={feeInput}
        />
        <Pressable
          accessibilityRole="button"
          disabled={!feeInput.trim()}
          onPress={() => {
            try {
              updateRequirement(requirement.id, { estimatedRenewalFeeCents: parseRenewalFee(feeInput) });
              setFeeInput('');
            } catch (error) {
              Alert.alert('Check the amount', error instanceof Error ? error.message : 'Enter a dollar amount.');
            }
          }}
          style={[styles.actionButton, !feeInput.trim() && { opacity: 0.5 }]}
        >
          <Text style={styles.actionText}>Save fee estimate</Text>
        </Pressable>
        {requirement.estimatedRenewalFeeCents != null ? (
          <Pressable accessibilityRole="button" onPress={() => { updateRequirement(requirement.id, { estimatedRenewalFeeCents: undefined }); setFeeInput(''); }}>
            <Text style={styles.linkText}>Clear estimate</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Linked documents</Text>
        {relatedDocuments.length ? null : <Text style={styles.emptyText}>Nothing uploaded yet.</Text>}
        {relatedDocuments.map((document) => (
          <Pressable
            key={document.id}
            onPress={() => navigation.navigate('DocumentDetail', { documentId: document.id })}
            style={styles.row}
          >
            <Text style={styles.rowTitle}>{document.title}</Text>
            <Text style={styles.rowMeta}>{document.documentType}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Related appointments</Text>
        {relatedAppointments.length ? (
          relatedAppointments.map((appointment) => (
            <Pressable
              key={appointment.id}
              onPress={() => navigation.navigate('AppointmentDetail', { appointmentId: appointment.id })}
              style={styles.row}
            >
              <Text style={styles.rowTitle}>{appointment.title}</Text>
              <Text style={styles.rowMeta}>{formatDate(appointment.startTime)}</Text>
            </Pressable>
          ))
        ) : (
          <Text style={styles.emptyText}>No appointment is linked yet.</Text>
        )}
      </View>

      <Disclaimer />
      <FeedbackBox
        collapsedLabel="Something wrong or out of date? Suggest a fix"
        kind="fix"
        place={data.jurisdictions.find((item) => item.id === requirement.jurisdictionId)?.name}
        placeholder="What's different? For example: fee is now $350, renews every January, new phone number."
        requirementTitle={requirement.title}
        ruleKey={requirement.ruleKey}
        title="Suggest a fix"
      />
    </Screen>
  );
}

function DetailCard({ rows, title }: { title: string; rows: Array<[string, string]> }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {rows.map(([label, value]) => (
        <View key={label} style={styles.detailRow}>
          <Text style={styles.detailLabel}>{label}</Text>
          <Text style={styles.detailValue}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  summary: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 12,
  },
  summaryText: {
    color: colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 14,
  },
  cardTitle: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  detailRow: {
    gap: 4,
  },
  detailLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  detailValue: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  row: {
    backgroundColor: colors.backgroundElevated,
    borderRadius: 18,
    padding: 14,
    gap: 4,
  },
  rowTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  rowMeta: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  dateInput: {
    backgroundColor: colors.backgroundElevated,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    fontSize: 15,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  generalNote: { borderWidth: 1, borderColor: tint('warning', 0.4), backgroundColor: tint('warning', 0.07), borderRadius: 16, padding: 14 },
  generalNoteText: { color: colors.textPrimary, fontSize: 14, lineHeight: 20 },
  primaryAction: { minWidth: '100%', backgroundColor: colors.primary, borderColor: colors.primary },
  linkRow: { flexDirection: 'row', justifyContent: 'center', gap: 24 },
  linkText: { color: colors.info, fontSize: 14, fontWeight: '600', paddingVertical: 6 },
  actionButton: {
    flex: 1,
    minWidth: '47%',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    paddingVertical: 14,
    alignItems: 'center',
  },
  actionText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
});
