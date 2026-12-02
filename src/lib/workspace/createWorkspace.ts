import { mockData } from '../../data/mockData';
import { AppSeed, Jurisdiction, QuestionnaireAnswers, Truck } from '../../types/models';
import { buildRequirements } from '../rules/engine';
import { withStates } from '../rules/places';
import { getRules } from '../rules/store';

export const launchJurisdictions: Jurisdiction[] = mockData.jurisdictions;

export const emptyQuestionnaire: QuestionnaireAnswers = {
  usePropane: false,
  useGenerator: false,
  fryFood: false,
  hoodSystem: false,
  fireSuppressionSystem: false,
  multipleCities: false,
  temporaryEvents: false,
  commissaryKitchen: false,
  employees: false,
  prepackagedOnly: false,
  eventPermits: false,
  insuranceCoiForEvents: false,
};

export type OnboardingInput = {
  userId: string;
  email: string;
  fullName: string;
  phone: string;
  businessName: string;
  /** Optional: setup now adds the first truck as its own step. */
  truckName?: string;
  /** Counties and cities picked in setup (states are added automatically). */
  places: Jurisdiction[];
  questionnaire: QuestionnaireAnswers;
};

export function newId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function createTruck(businessId: string, values: Partial<Truck>): Truck {
  return {
    id: newId('truck'),
    businessId,
    name: values.name?.trim() || 'My Truck',
    unitNumber: values.unitNumber ?? '',
    vin: values.vin ?? '',
    licensePlate: values.licensePlate ?? '',
    photoUrl: values.photoUrl ?? '',
    notes: values.notes ?? '',
    active: values.active ?? true,
    createdAt: new Date().toISOString(),
    fireInspectionStatus: 'Unknown',
    healthInspectionStatus: 'Unknown',
    fireSuppressionTag: '',
    extinguisherTag: '',
    propaneSetupNotes: '',
    generatorSetupNotes: '',
    kind: values.kind ?? 'truck',
    ...(values.address ? { address: values.address } : {}),
    ...(values.placeIds ? { placeIds: values.placeIds } : {}),
  };
}

/** Adds places not already listed (by id). */
export function mergePlaces(existing: Jurisdiction[], added: Jurisdiction[]) {
  return [...existing, ...added.filter((place) => !existing.some((item) => item.id === place.id))];
}

export function createWorkspace(input: OnboardingInput): AppSeed {
  const now = new Date().toISOString();
  const businessId = newId('business');
  const firstTrucks = input.truckName?.trim() ? [createTruck(businessId, { name: input.truckName.trim() })] : [];
  const places = withStates(input.places);
  const placeIds = places.map((place) => place.id);

  return {
    user: {
      id: input.userId,
      email: input.email,
      fullName: input.fullName,
      phone: input.phone,
      createdAt: now,
    },
    business: {
      id: businessId,
      ownerUserId: input.userId,
      name: input.businessName,
      legalName: input.businessName,
      phone: input.phone,
      email: input.email,
      address: '',
      createdAt: now,
      planTier: 'Free',
      quietHours: '9:30 PM - 6:30 AM',
      notificationsEnabled: true,
    },
    members: [
      { id: newId('member'), businessId, userId: input.userId, role: 'Owner', status: 'active', createdAt: now },
    ],
    trucks: firstTrucks,
    jurisdictions: mergePlaces(launchJurisdictions, places),
    businessJurisdictionIds: placeIds,
    truckJurisdictionIds: Object.fromEntries(firstTrucks.map((truck) => [truck.id, placeIds])),
    questionnaire: input.questionnaire,
    requirementTemplates: [],
    requirements: buildRequirements(getRules(), businessId, firstTrucks.map((truck) => ({ id: truck.id, kind: 'mobile' as const })), places, input.questionnaire),
    documents: [],
    appointments: [],
    events: [],
    contacts: [],
    notifications: [],
    inspectionResults: [],
  };
}
