import type { AppSeed, Jurisdiction, QuestionnaireAnswers, Requirement, Truck } from '../../types/models';
import { countyLabel, stateName } from './places';
import type { Rule, RuleCondition } from './types';

export type RuleInstance = { key: string; rule: Rule; place?: Jurisdiction };

function conditionMet(condition: RuleCondition, answers: QuestionnaireAnswers) {
  if (condition === 'cooks') return answers.usePropane || answers.hoodSystem || answers.fryFood || answers.useGenerator;
  return !!answers[condition];
}

function matchesPlace(rule: Rule, place: Jurisdiction) {
  if (rule.level !== place.type) return false;
  if (rule.state && rule.state !== place.state) return false;
  if (rule.county && rule.county.toLowerCase() !== (place.county ?? '').toLowerCase()) return false;
  if (rule.city && rule.city.toLowerCase() !== (place.city ?? '').toLowerCase()) return false;
  return true;
}

/** Which rules apply to this business, after more specific rules replace the general ones. */
export function selectRules(rules: Rule[], places: Jurisdiction[], answers: QuestionnaireAnswers): RuleInstance[] {
  const live = rules.filter(
    (rule) => rule.status === 'published' && (!rule.when?.length || rule.when.some((condition) => conditionMet(condition, answers))),
  );
  const states = [...new Set(places.map((place) => place.state))];
  const instances: RuleInstance[] = [];

  for (const place of places) {
    for (const rule of live) {
      if (rule.level !== 'business' && matchesPlace(rule, place)) instances.push({ key: `${rule.id}@${place.id}`, rule, place });
    }
  }
  for (const rule of live) {
    if (rule.level !== 'business') continue;
    if (rule.state && !states.includes(rule.state)) continue;
    const place = places.find((item) => item.type === 'state' && (!rule.state || item.state === rule.state));
    instances.push({ key: rule.id, rule, place });
  }

  // A specific rule replaces the general one for the same place; business-wide rules are replaced everywhere.
  const levelOf = new Map(rules.map((rule) => [rule.id, rule.level]));
  const dropped = new Set<string>();
  for (const instance of instances) {
    for (const replacedId of instance.rule.replaces ?? []) {
      dropped.add(levelOf.get(replacedId) === 'business' ? replacedId : `${replacedId}@${instance.place?.id}`);
    }
  }
  return instances.filter((instance) => !dropped.has(instance.key) && !dropped.has(instance.rule.id));
}

export function renderText(text: string, place?: Jurisdiction) {
  const state = place?.state ?? '';
  return text
    .replace(/\{stateCode\}/g, state)
    .replace(/\{state\}/g, state ? stateName(state) : 'your state')
    .replace(/\{county\}/g, place?.county ? countyLabel(state, place.county) : 'your county')
    .replace(/\{city\}/g, place?.city ?? 'your city')
    .replace(/\{place\}/g, place?.name ?? '');
}

/** The rule-owned fields of a requirement. Status, dates and notes belong to the user and are never overwritten. */
function ruleFields(instance: RuleInstance) {
  const { rule, place } = instance;
  return {
    title: renderText(rule.title, place),
    description: renderText(rule.description, place),
    category: rule.category,
    appliesTo: rule.appliesTo,
    sourceAgency: renderText(rule.sourceAgency, place),
    sourceContact: rule.sourceContact,
    sourceUrl: rule.sourceUrl ?? place?.website,
    requiredDocumentType: rule.requiredDocumentType,
    renewalIntervalDays: rule.renewalIntervalDays,
    lastVerifiedAt: rule.verifiedOn,
    jurisdictionId: rule.level === 'business' ? undefined : place?.id,
    ruleKey: instance.key,
    ruleVersion: rule.version,
  };
}

let counter = 0;
function newRequirementId() {
  counter += 1;
  return `req_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** A truck, trailer or restaurant that gets its own permits. Restaurants use their own city/county. */
export type Unit = { id: string; kind: 'mobile' | 'fixed'; places?: Jurisdiction[] };

export function unitsOf(trucks: Truck[], jurisdictions: Jurisdiction[]): Unit[] {
  return trucks
    .filter((truck) => truck.active)
    .map((truck) => ({
      id: truck.id,
      kind: truck.kind === 'restaurant' ? ('fixed' as const) : ('mobile' as const),
      places:
        truck.kind === 'restaurant'
          ? (truck.placeIds ?? [])
              .map((id) => jurisdictions.find((place) => place.id === id))
              .filter((place): place is Jurisdiction => !!place)
          : undefined,
    }));
}

/** Every checklist slot the rules call for: business-wide items once, per-unit items for each unit. */
export function desiredItems(rules: Rule[], places: Jurisdiction[], answers: QuestionnaireAnswers, units: Unit[]) {
  const business = selectRules(rules, places, answers)
    .filter((instance) => instance.rule.appliesTo === 'business')
    .map((instance) => ({ instance, truckId: undefined as string | undefined }));
  const perUnit = units.flatMap((unit) =>
    selectRules(rules, unit.kind === 'fixed' && unit.places?.length ? unit.places : places, answers)
      .filter((instance) => instance.rule.appliesTo === 'truck' && (instance.rule.units ?? ['mobile']).includes(unit.kind))
      .map((instance) => ({ instance, truckId: unit.id as string | undefined })),
  );
  return [...business, ...perUnit];
}

export function buildRequirements(
  rules: Rule[],
  businessId: string,
  units: Unit[],
  places: Jurisdiction[],
  answers: QuestionnaireAnswers,
): Requirement[] {
  const now = new Date().toISOString();
  return desiredItems(rules, places, answers, units).map(({ instance, truckId }) => ({
    id: newRequirementId(),
    businessId,
    truckId,
    status: 'Missing' as const,
    notes: '',
    createdAt: now,
    updatedAt: now,
    ...ruleFields(instance),
  }));
}

export type SyncChange = { kind: 'added' | 'updated' | 'removed'; title: string };

const isDone = (status: Requirement['status']) => status === 'Valid' || status === 'Complete';

/**
 * Brings an existing checklist in line with the current rules: adds new items, refreshes the
 * wording/contacts of changed rules, and retires items that no longer apply. Progress is kept.
 */
export function syncRequirements(data: AppSeed, rules: Rule[]): { requirements: Requirement[]; changes: SyncChange[] } {
  const places = data.businessJurisdictionIds
    .map((id) => data.jurisdictions.find((place) => place.id === id))
    .filter((place): place is Jurisdiction => !!place);
  const units = unitsOf(data.trucks, data.jurisdictions);
  const changes: SyncChange[] = [];
  const now = new Date().toISOString();

  const requirements = data.requirements.map((item) => ({ ...item }));
  const archivedIds = new Set(data.trucks.filter((truck) => !truck.active).map((truck) => truck.id));
  const claimed = new Set<string>(); // requirement ids matched to a desired slot

  const desired = desiredItems(rules, places, data.questionnaire, units);

  for (const { instance, truckId } of desired) {
    const fields = ruleFields(instance);
    const ruleIdOf = (key?: string) => key?.split('@')[0];
    const free = (item: Requirement) => !claimed.has(item.id) && !item.eventId && !(item.truckId && archivedIds.has(item.truckId));
    const match =
      // 1. Same rule, same truck.
      requirements.find((item) => free(item) && item.ruleKey === instance.key && item.truckId === truckId) ??
      // 2. Same rule but it moved between business-wide and per-truck.
      requirements.find((item) => free(item) && item.ruleKey === instance.key && !desired.some((d) => d.instance.key === instance.key && d.truckId === item.truckId)) ??
      // 3. Made from a general rule this one now replaces.
      requirements.find(
        (item) =>
          free(item) &&
          !!item.ruleKey &&
          (instance.rule.replaces ?? []).includes(ruleIdOf(item.ruleKey)!) &&
          (item.truckId === truckId || instance.rule.appliesTo === 'business') &&
          (!item.jurisdictionId || item.jurisdictionId === instance.place?.id),
      ) ??
      // 4. Made before rules had ids: match by title.
      requirements.find((item) => free(item) && !item.ruleKey && item.title === fields.title && item.truckId === truckId) ??
      requirements.find((item) => free(item) && !item.ruleKey && item.title === fields.title);

    if (match) {
      claimed.add(match.id);
      const changed =
        match.ruleKey !== fields.ruleKey ||
        (match.ruleVersion ?? 0) < instance.rule.version ||
        match.truckId !== truckId;
      if (changed) {
        const wasNewer = match.ruleKey === fields.ruleKey && (match.ruleVersion ?? 0) < instance.rule.version;
        Object.assign(match, fields, { truckId, updatedAt: now });
        if (match.status === 'Not Applicable' && match.notes === 'No longer required by current rules.') match.status = 'Missing';
        if (wasNewer) changes.push({ kind: 'updated', title: fields.title });
      }
      continue;
    }
    const created: Requirement = {
      id: newRequirementId(),
      businessId: data.business.id,
      truckId,
      status: 'Missing',
      notes: '',
      createdAt: now,
      updatedAt: now,
      ...fields,
    };
    requirements.push(created);
    claimed.add(created.id);
    changes.push({ kind: 'added', title: fields.title });
  }

  // Items from rules that no longer apply: retire them unless they're already done.
  // Archived trucks keep their items untouched so restoring a truck brings everything back as it was.
  const archived = new Set(data.trucks.filter((truck) => !truck.active).map((truck) => truck.id));
  for (const item of requirements) {
    if (claimed.has(item.id) || !item.ruleKey || item.status === 'Not Applicable') continue;
    if (item.truckId && archived.has(item.truckId)) continue;
    if (!isDone(item.status)) {
      item.status = 'Not Applicable';
      item.notes = 'No longer required by current rules.';
      item.updatedAt = now;
      changes.push({ kind: 'removed', title: item.title });
    }
  }

  return { requirements, changes };
}
