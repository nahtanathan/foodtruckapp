import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ActionCard } from '../../components/cards/ActionCard';
import { ComplianceScoreCard } from '../../components/cards/ComplianceScoreCard';
import { AppointmentRow } from '../../components/lists/AppointmentRow';
import { RequirementRow } from '../../components/lists/RequirementRow';
import { Screen } from '../../components/ui/Screen';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { TruckSwitcher } from '../../components/ui/TruckSwitcher';
import { colors } from '../../constants/colors';
import { useAppState } from '../../core/AppProvider';
import {
  calculateComplianceScore,
  getHighestRiskTruck,
  getMissingItems,
  getOverdueItems,
  getUpcomingItems,
  needsExpirationDate,
  sortByPriority,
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
  const expiringSoon = getUpcomingItems(scopedRequirements.filter((item) => item.expirationDate), 30).slice(0, 3);
  const overdueItems = getOverdueItems(scopedRequirements).slice(0, 3);
  const upcomingAppointments = getUpcomingItems(scopedAppointments, 14).slice(0, 3);
  const highestRisk = getHighestRiskTruck(data.trucks, data.requirements, data.documents, data.inspectionResults);

  // Most urgent first: expired/overdue, then expiring soon, then missing paperwork (what stops you operating first),
  // then things marked done that still need a date so we can remind you.
  const missingByPriority = sortByPriority(getMissingItems(scopedRequirements));
  const undated = sortByPriority(scopedRequirements.filter(needsExpirationDate));
  const nextAction = [...overdueItems, ...expiringSoon, ...missingByPriority, ...undated][0];
  const upNext = missingByPriority.filter((item) => item !== nextAction).slice(0, 3);
  const activeTrucks = data.trucks.filter((truck) => truck.active);
  const nextIsUndated = !!nextAction && undated.includes(nextAction);
  const nextActionReason = nextAction
    ? overdueItems.includes(nextAction)
      ? 'This has expired. Renew it and upload the new copy.'
      : expiringSoon.includes(nextAction)
        ? `Due ${formatDate(nextAction.dueDate ?? nextAction.expirationDate)}. Get it handled now.`
        : nextIsUndated
          ? "You have this, but we don't know when it expires. Scan it and we'll remind you before it runs out."
          : nextAction.requiredDocumentType
            ? `Have it? Scan it and we'll fill in the dates. Don't have it yet? Tap Details to see who to call.`
            : "Tap I have this if it's already done, or Details to see who to contact."
    : '';
  const remaining = getMissingItems(scopedRequirements).length + overdueItems.length;

  return (
    <Screen>
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>{data.business.name}</Text>
        <Text style={styles.title}>Dashboard</Text>
        <Text style={styles.subtitle}>
          {remaining
            ? `${remaining} item${remaining === 1 ? '' : 's'} still need attention. Start with the one below.`
            : "You're all caught up. We'll flag anything before it expires."}
        </Text>
        <TruckSwitcher
          onSelect={setSelectedTruckId}
          selectedTruckId={selectedTruckId}
          trucks={data.trucks}
        />
      </View>

      {!activeTrucks.length ? (
        <Pressable accessibilityRole="button" onPress={() => navigation.navigate('EditTruck', {})} style={styles.card}>
          <Text style={styles.cardEyebrow}>Add your truck</Text>
          <Text style={styles.cardTitle}>Add your truck or trailer</Text>
          <Text style={styles.cardBody}>Health permits, fire inspections and tags are per truck. Add yours to see them.</Text>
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
            {nextAction.requiredDocumentType || overdueItems.includes(nextAction) ? (
              <Pressable
                onPress={() => navigation.navigate('UploadDocument', { requirementId: nextAction.id })}
                style={styles.ctaPrimary}
              >
                <Text style={styles.ctaPrimaryText}>{nextIsUndated ? 'Scan it' : 'Upload proof'}</Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() =>
                  updateRequirement(nextAction.id, { status: 'Complete', lastCompletedDate: new Date().toISOString() })
                }
                style={styles.ctaPrimary}
              >
                <Text style={styles.ctaPrimaryText}>I have this</Text>
              </Pressable>
            )}
            <Pressable
              onPress={() => navigation.navigate('RequirementDetail', { requirementId: nextAction.id })}
              style={styles.ctaSecondary}
            >
              <Text style={styles.ctaSecondaryText}>Details</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <ComplianceScoreCard
        breakdown={breakdown}
        subtitle={selectedTruck ? `${selectedTruck.name} readiness` : 'Company-wide readiness'}
      />

      <View style={styles.actionGrid}>
        <ActionCard icon="cloud-upload-outline" label="Add Document" onPress={() => navigation.navigate('UploadDocument')} />
        <ActionCard icon="calendar-outline" label="Schedule Appointment" onPress={() => navigation.navigate('EditAppointment')} />
        <ActionCard icon="briefcase-outline" label="Readiness Packet" onPress={() => navigation.navigate('Packet')} />
        <ActionCard icon="flag-outline" label="Add Event" onPress={() => navigation.navigate('EditEvent')} />
      </View>


      {selectedTruckId === 'all' && data.trucks.filter((truck) => truck.active).length > 1 && highestRisk.truck && highestRisk.score < 100 ? (
        <Pressable
          onPress={() => setSelectedTruckId(highestRisk.truck!.id)}
          style={styles.card}
        >
          <Text style={styles.cardEyebrow}>Highest-risk truck</Text>
          <Text style={styles.cardTitle}>{highestRisk.truck.name}</Text>
          <Text style={styles.cardBody}>This truck has the most open items. Tap to see only its checklist.</Text>
          <Text style={styles.cardMeta}>Current score: {highestRisk.score}</Text>
        </Pressable>
      ) : null}

      {overdueItems.length ? <SectionHeader title="Expired" caption="Renew these first." /> : null}
      {overdueItems.map((requirement) => (
        <RequirementRow
          key={requirement.id}
          onPress={() => navigation.navigate('RequirementDetail', { requirementId: requirement.id })}
          requirement={requirement}
          truckLabel={data.trucks.find((truck) => truck.id === requirement.truckId)?.name}
        />
      ))}

      {expiringSoon.length ? <SectionHeader title="Expiring in the next 30 days" /> : null}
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
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 30,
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
  ctaPrimaryText: { color: colors.textPrimary, fontWeight: '800' },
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
    borderRadius: 24,
    padding: 18,
    gap: 10,
  },
  cardEyebrow: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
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
