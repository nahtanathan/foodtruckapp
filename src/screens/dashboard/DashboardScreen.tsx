import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ActionCard } from '../../components/cards/ActionCard';
import { ComplianceScoreCard } from '../../components/cards/ComplianceScoreCard';
import { AppointmentRow } from '../../components/lists/AppointmentRow';
import { RequirementRow } from '../../components/lists/RequirementRow';
import { Screen } from '../../components/ui/Screen';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { colors } from '../../constants/colors';
import { useAppState } from '../../core/AppProvider';
import {
  buildDashboardQueue,
  calculateComplianceScore,
  getHighestRiskTruck,
  getRequirementStatus,
  needsExpirationDate,
  requiresProofOrDate,
  getUpcomingItems,
} from '../../lib/compliance';
import { formatDate } from '../../lib/dates';

export function DashboardScreen() {
  const navigation = useNavigation<any>();
  const {
    data,
    scopedAppointments,
    scopedDocuments,
    scopedInspectionResults,
    scopedRequirements,
    selectedTruck,
    selectedTruckId,
    setSelectedTruckId,
    updateRequirement,
  } = useAppState();

  const breakdown = calculateComplianceScore(scopedRequirements, scopedDocuments, scopedInspectionResults);
  const queue = buildDashboardQueue(scopedRequirements);
  const expiringSoon = queue.dueSoon.slice(0, 3);
  const overdueItems = queue.urgent.slice(0, 3);
  const upcomingAppointments = getUpcomingItems(scopedAppointments, 14).slice(0, 3);
  const highestRisk = getHighestRiskTruck(data.trucks, data.requirements, data.documents, data.inspectionResults);

  // Most urgent first: expired/overdue, then expiring soon, then missing paperwork (what stops you operating first),
  // then things marked done that still need a date so we can remind you.
  const nextAction = queue.ordered[0];
  const upNext = queue.missing.filter((item) => item !== nextAction).slice(0, 3);
  const activeTrucks = data.trucks.filter((truck) => truck.active);
  const nextIsUndated = !!nextAction && needsExpirationDate(nextAction);
  const canMarkHave = !!nextAction && queue.missing.includes(nextAction) && getRequirementStatus(nextAction) !== 'Needs Review' && !nextAction.requiredDocumentType;
  const nextActionReason = nextAction
    ? overdueItems.includes(nextAction)
      ? getRequirementStatus(nextAction) === 'Expired'
        ? 'This has expired. Renew it and upload the new copy.'
        : 'Review this outstanding item and confirm the next step with its issuing agency.'
      : expiringSoon.includes(nextAction)
        ? (nextAction.dueDate || nextAction.expirationDate ? `Due ${formatDate(nextAction.expirationDate ?? nextAction.dueDate)}. Get it handled now.` : 'Review the renewal date and next steps.')
        : nextIsUndated
          ? "We don't know when this expires. Scan it or enter the actual expiration date so we can remind you."
          : nextAction.requiredDocumentType
            ? `Have it? Scan it and we'll fill in the dates. Don't have it yet? Tap Details to see who to call.`
            : canMarkHave ? "Tap I have this if it's already done, or Details to see who to contact." : "Open Details to review and update this item."
    : '';
  const remaining = queue.total;

  return (
    <Screen>
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>{data.business.name}</Text>
        <Text style={styles.title}>Dashboard</Text>
        <Text style={styles.subtitle}>
          {!activeTrucks.length
            ? 'Start by adding the unit you operate.'
            : remaining
            ? `${remaining} checklist action${remaining === 1 ? '' : 's'} remain${remaining === 1 ? 's' : ''}. Start with the priority below.`
            : "No urgent checklist actions right now. Review your checklist for pending items."}
        </Text>
      </View>

      {activeTrucks.length > 0 ? (
        <View style={styles.actionGrid}>
          <ActionCard prominent icon="id-card-outline" label="Show permits" onPress={() => navigation.navigate('ShowPermits')} />
          <ActionCard icon="scan-outline" label="Scan a document" onPress={() => navigation.navigate('UploadDocument')} />
        </View>
      ) : null}

      {!activeTrucks.length ? (
        <Pressable accessibilityRole="button" onPress={() => navigation.navigate('EditTruck', {})} style={styles.card}>
          <Text style={styles.cardEyebrow}>Add your first unit</Text>
          <Text style={styles.cardTitle}>Add your truck, trailer or restaurant</Text>
          <Text style={styles.cardBody}>Health permits, fire inspections and tags belong to each one. Add yours to see them.</Text>
        </Pressable>
      ) : null}

      {nextAction ? (
        <View style={styles.card}>
          <Text style={styles.cardEyebrow}>Do this next</Text>
          <Text style={styles.cardTitle}>{nextAction.title}</Text>
          {nextAction.truckId && activeTrucks.length > 1 ? (
            <Text style={styles.cardBody}>For {activeTrucks.find((truck) => truck.id === nextAction.truckId)?.name}</Text>
          ) : null}
          <Text style={styles.cardBody}>{nextActionReason}</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
            {requiresProofOrDate(nextAction) ? (
              <Pressable
                onPress={() => navigation.navigate('RequirementDetail', { requirementId: nextAction.id, confirmPossession: true })}
                style={styles.ctaPrimary}
              >
                <Text style={styles.ctaPrimaryText}>{nextIsUndated ? 'Add date or scan' : 'I have this'}</Text>
              </Pressable>
            ) : canMarkHave ? (
              <Pressable
                onPress={() =>
                  updateRequirement(nextAction.id, { status: 'Complete', lastCompletedDate: new Date().toISOString() })
                }
                style={styles.ctaPrimary}
              >
                <Text style={styles.ctaPrimaryText}>I have this</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => navigation.navigate('RequirementDetail', { requirementId: nextAction.id })}
              style={styles.ctaSecondary}
            >
              <Text style={styles.ctaSecondaryText}>Details</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {scopedRequirements.some((item) => getRequirementStatus(item) !== 'Not Applicable') ? (
        <ComplianceScoreCard breakdown={breakdown} subtitle={selectedTruck ? selectedTruck.name : 'Whole business'} />
      ) : null}

      <SectionHeader title="Quick actions" />
      <View style={styles.actionGrid}>
        <ActionCard icon="calendar-outline" label="Book an inspection" onPress={() => navigation.navigate('EditAppointment')} />
        <ActionCard icon="checkbox-outline" label="Inspection prep" onPress={() => navigation.navigate('InspectionPrep')} />
        <ActionCard icon="share-outline" label="Send packet" onPress={() => navigation.navigate('Packet')} />
        <ActionCard icon="flag-outline" label="Plan an event" onPress={() => navigation.navigate('EditEvent')} />
      </View>

      {selectedTruckId === 'all' && data.trucks.filter((truck) => truck.active).length > 1 && highestRisk.truck && highestRisk.score < 100 ? (
        <Pressable
          onPress={() => setSelectedTruckId(highestRisk.truck!.id)}
          style={styles.card}
        >
          <Text style={styles.cardEyebrow}>Needs the most work</Text>
          <Text style={styles.cardTitle}>{highestRisk.truck.name} · {highestRisk.score}% ready</Text>
          <Text style={styles.cardBody}>Tap to work on just this one.</Text>
        </Pressable>
      ) : null}

      {overdueItems.length ? <SectionHeader title="Urgent attention" caption="Review expired or unresolved items first." /> : null}
      {overdueItems.map((requirement) => (
        <RequirementRow
          key={requirement.id}
          onPress={() => navigation.navigate('RequirementDetail', { requirementId: requirement.id })}
          requirement={requirement}
          truckLabel={data.trucks.find((truck) => truck.id === requirement.truckId)?.name}
        />
      ))}

      {expiringSoon.length ? <SectionHeader title="Due in the next 30 days" /> : null}
      {expiringSoon.map((requirement) => (
        <RequirementRow
          key={requirement.id}
          onPress={() => navigation.navigate('RequirementDetail', { requirementId: requirement.id })}
          requirement={requirement}
          truckLabel={data.trucks.find((truck) => truck.id === requirement.truckId)?.name}
        />
      ))}

      {upNext.length ? (
        <SectionHeader
          title="After that"
          caption="Your list, most important first."
          actionLabel="See all"
          onPressAction={() => navigation.navigate('Checklist')}
        />
      ) : null}
      {upNext.map((requirement) => (
        <RequirementRow
          key={requirement.id}
          onPress={() => navigation.navigate('RequirementDetail', { requirementId: requirement.id })}
          requirement={requirement}
          truckLabel={data.trucks.find((truck) => truck.id === requirement.truckId)?.name}
        />
      ))}

      {upcomingAppointments.length ? (
        <SectionHeader title="Coming up" caption="Inspections and visits in the next 2 weeks." actionLabel="Open calendar" onPressAction={() => navigation.navigate('Calendar')} />
      ) : null}
      {upcomingAppointments.map((appointment) => (
        <AppointmentRow
          key={appointment.id}
          appointment={appointment}
          onPress={() => navigation.navigate('AppointmentDetail', { appointmentId: appointment.id })}
          truckLabel={data.trucks.find((truck) => truck.id === appointment.truckId)?.name}
        />
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: 10,
  },
  eyebrow: {
    color: colors.success,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 32,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  ctaPrimary: { flex: 1, backgroundColor: colors.primary, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  ctaPrimaryText: { color: colors.onPrimary, fontWeight: '800' },
  ctaSecondary: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  ctaSecondaryText: { color: colors.textPrimary, fontWeight: '700' },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 18,
    gap: 10,
  },
  cardEyebrow: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  cardTitle: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  cardBody: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  cardMeta: {
    color: colors.info,
    fontSize: 13,
    fontWeight: '600',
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
