import { colors } from '../../constants/colors';
import { DocumentRecord, DocumentStatus, InspectionResult, Requirement, RequirementStatus, Truck } from '../../types/models';
import { getDaysUntilExpiration, isPast, isWithinDays } from '../dates';

export type ComplianceBreakdown = {
  score: number;
  missingItems: number;
  overdueItems: number;
  expiringSoonItems: number;
  unknownItems: number;
  failedItems: number;
  validItems: number;
};

export function getRequirementStatus(requirement: Requirement): RequirementStatus {
  if (requirement.status === 'Not Applicable') return 'Not Applicable';
  if (needsExpirationDate(requirement)) return 'Needs Review';
  if (requirement.status === 'Complete' && requirement.expirationDate) {
    const daysUntilExpiration = getDaysUntilExpiration(requirement.expirationDate);
    if (daysUntilExpiration !== null && daysUntilExpiration < 0) return 'Expired';
    if (daysUntilExpiration !== null && daysUntilExpiration <= 30) return 'Expiring Soon';
    return 'Valid';
  }

  if (requirement.expirationDate && isPast(requirement.expirationDate)) {
    return 'Expired';
  }

  if (requirement.expirationDate && isWithinDays(requirement.expirationDate, 30)) {
    return 'Expiring Soon';
  }

  return requirement.status;
}

export function getDocumentStatus(document: DocumentRecord): DocumentStatus {
  if (!document.expirationDate) {
    return document.status;
  }

  const daysUntilExpiration = getDaysUntilExpiration(document.expirationDate);
  if (daysUntilExpiration === null) {
    return document.status;
  }

  if (daysUntilExpiration < 0) return 'Expired';
  if (daysUntilExpiration <= 30) return 'Expiring Soon';
  return 'Valid';
}

export function calculateComplianceScore(
  requirements: Requirement[],
  documents: DocumentRecord[],
  inspectionResults: InspectionResult[] = [],
): ComplianceBreakdown {
  let earned = 0;
  let possible = 0;
  let missingItems = 0;
  let overdueItems = 0;
  let expiringSoonItems = 0;
  let unknownItems = 0;
  let failedItems = 0;
  let validItems = 0;

  // Score = share of applicable requirements that are in good shape, with partial credit for work in progress.
  requirements.forEach((requirement) => {
    const status = getRequirementStatus(requirement);
    if (status === 'Not Applicable') return;
    possible += 1;
    switch (status) {
      case 'Valid':
      case 'Complete':
        validItems += 1;
        earned += 1;
        break;
      case 'Expiring Soon':
        expiringSoonItems += 1;
        earned += 0.75;
        break;
      case 'In Progress':
      case 'Submitted':
      case 'Waiting':
      case 'Appointment Needed':
        expiringSoonItems += status === 'Appointment Needed' ? 1 : 0;
        earned += 0.4;
        break;
      case 'Unknown':
      case 'Needs Review':
        unknownItems += 1;
        earned += 0.2;
        break;
      case 'Missing':
        missingItems += 1;
        break;
      case 'Expired':
      case 'Rejected':
        overdueItems += 1;
        break;
      case 'Failed':
      case 'Reinspection Needed':
        failedItems += 1;
        break;
    }
  });

  // Documents not tied to a checklist item still show up in the counts.
  documents
    .filter((document) => document.isCurrent && !document.requirementId)
    .forEach((document) => {
      const status = getDocumentStatus(document);
      if (status === 'Expired') overdueItems += 1;
      else if (status === 'Expiring Soon') expiringSoonItems += 1;
      else if (status === 'Valid') validItems += 1;
    });

  const openFailures = inspectionResults.filter(
    (result) => result.result === 'Failed' || result.result === 'Reinspection Needed',
  ).length;

  const base = possible ? (earned / possible) * 100 : 100;
  const score = Math.round(Math.max(0, Math.min(100, base - openFailures * 5)));

  return {
    score,
    missingItems,
    overdueItems,
    expiringSoonItems,
    unknownItems,
    failedItems,
    validItems,
  };
}

export function getUpcomingItems<T extends { dueDate?: string; expirationDate?: string; startTime?: string }>(
  items: T[],
  withinDays = 30,
) {
  return items.filter((item) => {
    const relevantDate = item.dueDate ?? item.expirationDate ?? item.startTime;
    const diff = getDaysUntilExpiration(relevantDate);
    return diff !== null && diff >= 0 && diff <= withinDays;
  });
}

export function getOverdueItems<T extends { dueDate?: string; expirationDate?: string }>(items: T[]) {
  return items.filter((item) => isPast(item.dueDate ?? item.expirationDate));
}

export function getMissingItems(requirements: Requirement[]) {
  return requirements.filter((requirement) => {
    const status = getRequirementStatus(requirement);
    return status === 'Missing' || status === 'Unknown' || status === 'Appointment Needed';
  });
}

/** Complete actionable queue. Display limits belong to the screen, never the count. */
export function buildDashboardQueue(requirements: Requirement[]) {
  const urgent = sortByPriority(requirements.filter((r) => {
    const status = getRequirementStatus(r);
    return ['Expired', 'Failed', 'Rejected', 'Reinspection Needed'].includes(status)
      || (!isDone(r) && status !== 'Not Applicable' && isPast(r.dueDate));
  }));
  const urgentIds = new Set(urgent.map((r) => r.id));
  const dueSoon = sortByPriority(requirements.filter((r) => !urgentIds.has(r.id) && getRequirementStatus(r) !== 'Not Applicable' && (getRequirementStatus(r) === 'Expiring Soon' || (!isDone(r) && getUpcomingItems([r], 30).length > 0))));
  const dueIds = new Set(dueSoon.map((r) => r.id));
  const missing = sortByPriority(requirements.filter((r) => !urgentIds.has(r.id) && !dueIds.has(r.id) && !needsExpirationDate(r) && ['Missing', 'Unknown', 'Appointment Needed', 'Needs Review'].includes(getRequirementStatus(r))));
  const missingIds = new Set(missing.map((r) => r.id));
  const undated = sortByPriority(requirements.filter((r) => !urgentIds.has(r.id) && !dueIds.has(r.id) && !missingIds.has(r.id) && needsExpirationDate(r)));
  const ordered = [...urgent, ...dueSoon, ...missing, ...undated];
  return { urgent, dueSoon, missing, undated, ordered, total: new Set(ordered.map((r) => r.id)).size };
}

export function getHighestRiskTruck(
  trucks: Truck[],
  requirements: Requirement[],
  documents: DocumentRecord[],
  inspectionResults: InspectionResult[] = [],
) {
  return trucks.filter((truck) => truck.active).reduce<{ truck: Truck | null; score: number }>(
    (current, truck) => {
      const truckRequirements = requirements.filter((requirement) => requirement.truckId === truck.id);
      const truckDocuments = documents.filter((document) => document.truckId === truck.id);
      const truckInspections = inspectionResults.filter((result) => result.truckId === truck.id);
      const score = calculateComplianceScore(truckRequirements, truckDocuments, truckInspections).score;

      if (current.truck === null || score < current.score) {
        return { truck, score };
      }

      return current;
    },
    { truck: null, score: 101 },
  );
}

export function getStatusToneKey(status: RequirementStatus | DocumentStatus): 'success' | 'warning' | 'danger' | 'info' {
  if (status === 'Valid' || status === 'Complete') return 'success';
  if (status === 'Expiring Soon' || status === 'Appointment Needed' || status === 'Waiting') return 'warning';
  if (
    status === 'Expired' ||
    status === 'Failed' ||
    status === 'Rejected' ||
    status === 'Reinspection Needed' ||
    status === 'Missing'
  ) {
    return 'danger';
  }
  return 'info';
}

export function getStatusTone(status: RequirementStatus | DocumentStatus) {
  return colors[getStatusToneKey(status)];
}

// What stops a truck from operating comes first: health permit, then fire, then city permission, and so on.
const CATEGORY_RANK: Record<string, number> = {
  'Health Inspection': 0,
  'County Requirement': 0,
  'Fire Inspection': 1,
  'City License': 2,
  Commissary: 3,
  Insurance: 4,
  Vehicle: 5,
  Equipment: 6,
  Event: 7,
  Startup: 8,
  'Tax/Revenue': 8,
  Renewal: 9,
};

export function requirementPriority(requirement: Requirement) {
  return CATEGORY_RANK[requirement.category] ?? 10;
}

export function sortByPriority<T extends Requirement>(requirements: T[]) {
  return [...requirements].sort((left, right) => requirementPriority(left) - requirementPriority(right));
}

export function isDone(requirement: Requirement) {
  const status = getRequirementStatus(requirement);
  return status === 'Valid' || status === 'Complete' || status === 'Not Applicable';
}

export function requiresProofOrDate(requirement: Requirement) {
  return !!requirement.requiredDocumentType || !!requirement.renewalIntervalDays;
}

/** Possession alone is not completion when dated evidence is required. */
export function possessionPatch(requirement: Requirement, now = new Date().toISOString()): Partial<Requirement> {
  if (requiresProofOrDate(requirement)) {
    // Keep an already dated, valid item intact. Never replace a renewal date with a guess.
    if (requirement.expirationDate && isDone(requirement)) return {};
    return { status: 'Needs Review' };
  }
  return { status: 'Complete', lastCompletedDate: now };
}

/** A recurring item reported complete but lacking a real expiration needs review. */
export function needsExpirationDate(requirement: Requirement) {
  return ['Complete', 'Valid', 'Needs Review'].includes(requirement.status) &&
    !!requirement.renewalIntervalDays && !requirement.expirationDate;
}

export function statusForExpiry(expirationDate?: string, recurring = false): RequirementStatus {
  if (!expirationDate) return recurring ? 'Needs Review' : 'Complete';
  const days = getDaysUntilExpiration(expirationDate);
  return days === null || !Number.isFinite(days) ? 'Needs Review' : days < 0 ? 'Expired' : days <= 30 ? 'Expiring Soon' : 'Valid';
}

/** Needs a document on file: not done yet, or marked done without a copy saved against it. */
export function needsCopy(requirement: Requirement, documents: DocumentRecord[]) {
  if (!requirement.requiredDocumentType || requirement.status === 'Not Applicable') return false;
  const hasCopy = documents.some((document) => document.isCurrent && document.requirementId === requirement.id);
  return !hasCopy && (!isDone(requirement) || requirement.status === 'Complete' || needsExpirationDate(requirement));
}
