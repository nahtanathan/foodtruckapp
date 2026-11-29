import { mockData } from '../../data/mockData';
import {
  AppSeed,
  AppliesTo,
  DocumentType,
  Jurisdiction,
  QuestionnaireAnswers,
  Requirement,
  RequirementCategory,
  Truck,
} from '../../types/models';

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
  truckName: string;
  jurisdictionIds: string[];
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
  };
}

type Draft = {
  title: string;
  description: string;
  category: RequirementCategory;
  appliesTo: AppliesTo;
  sourceAgency: string;
  jurisdiction?: Jurisdiction;
  requiredDocumentType?: DocumentType;
  renewalIntervalDays?: number;
};

const VERIFY_NOTE = 'Confirm the exact requirement, fee and timeline with the agency.';

// Starter checklist built from the operator's answers. These are common requirements, not legal advice;
// each one tells the operator to confirm details with the listed agency.
export function buildStarterRequirements(
  businessId: string,
  truckIds: string[],
  jurisdictionIds: string[],
  answers: QuestionnaireAnswers,
): Requirement[] {
  const selected = launchJurisdictions.filter((jurisdiction) => jurisdictionIds.includes(jurisdiction.id));
  const businessDrafts: Draft[] = [];
  const truckDrafts: Draft[] = [];

  for (const jurisdiction of selected) {
    if (jurisdiction.type === 'state') {
      businessDrafts.push({
        title: 'Alabama sales tax account',
        description: `Register to collect and file sales tax on food sales. ${VERIFY_NOTE}`,
        category: 'Tax/Revenue',
        appliesTo: 'business',
        sourceAgency: 'Alabama Department of Revenue',
        jurisdiction,
      });
    }
    if (jurisdiction.type === 'county') {
      truckDrafts.push({
        title: `${jurisdiction.name} food service permit`,
        description: `Health department permit to sell food from the truck in ${jurisdiction.name}. Usually requires a plan review and inspection. ${VERIFY_NOTE}`,
        category: 'Health Inspection',
        appliesTo: 'truck',
        sourceAgency: `${jurisdiction.county} County health department`,
        jurisdiction,
        requiredDocumentType: 'Health Permit',
      });
    }
    if (jurisdiction.type === 'city') {
      businessDrafts.push({
        title: `${jurisdiction.city} business license`,
        description: `City business license to operate in ${jurisdiction.city}. ${VERIFY_NOTE}`,
        category: 'City License',
        appliesTo: 'business',
        sourceAgency: `City of ${jurisdiction.city}`,
        jurisdiction,
        requiredDocumentType: 'Business License',
      });
      if (answers.usePropane || answers.hoodSystem || answers.fryFood || answers.useGenerator) {
        truckDrafts.push({
          title: `${jurisdiction.city} fire inspection`,
          description: `Fire department inspection of cooking equipment, propane and extinguishers before operating in ${jurisdiction.city}. ${VERIFY_NOTE}`,
          category: 'Fire Inspection',
          appliesTo: 'truck',
          sourceAgency: `${jurisdiction.city} Fire Department`,
          jurisdiction,
          requiredDocumentType: 'Certificate',
        });
      }
    }
  }

  if (answers.commissaryKitchen) {
    businessDrafts.push({
      title: 'Commissary agreement',
      description: `Signed agreement with a licensed commissary kitchen. Health departments commonly require one. ${VERIFY_NOTE}`,
      category: 'Commissary',
      appliesTo: 'business',
      sourceAgency: 'County health department',
      requiredDocumentType: 'Commissary Agreement',
    });
  }
  if (answers.insuranceCoiForEvents || answers.temporaryEvents) {
    businessDrafts.push({
      title: 'General liability insurance (COI)',
      description: 'Keep a current certificate of insurance. Most event organizers ask for one naming them as additional insured.',
      category: 'Insurance',
      appliesTo: 'business',
      sourceAgency: 'Your insurance provider',
      requiredDocumentType: 'Insurance COI',
    });
  }
  if (answers.temporaryEvents || answers.eventPermits) {
    businessDrafts.push({
      title: 'Temporary event permits',
      description: `Many events need a separate temporary food permit from the county health department. Track one per event. ${VERIFY_NOTE}`,
      category: 'Event',
      appliesTo: 'business',
      sourceAgency: 'County health department / event organizer',
    });
  }

  truckDrafts.push({
    title: 'Fire extinguisher annual tag',
    description: 'Extinguishers should be serviced and tagged by a licensed company, typically every year.',
    category: 'Equipment',
    appliesTo: 'truck',
    sourceAgency: 'Licensed fire equipment company',
    requiredDocumentType: 'Fire Tag',
    renewalIntervalDays: 365,
  });
  if (answers.fireSuppressionSystem || answers.hoodSystem) {
    truckDrafts.push({
      title: 'Hood fire suppression system inspection',
      description: 'Suppression systems over cooking equipment are typically inspected and tagged every 6 months.',
      category: 'Fire Inspection',
      appliesTo: 'truck',
      sourceAgency: 'Licensed fire suppression company',
      requiredDocumentType: 'Fire Tag',
      renewalIntervalDays: 182,
    });
  }
  if (answers.usePropane) {
    truckDrafts.push({
      title: 'Propane system check',
      description: 'Leak test, secured cylinders and proper hoses. Fire inspectors usually check this.',
      category: 'Equipment',
      appliesTo: 'truck',
      sourceAgency: 'Propane supplier / fire department',
    });
  }
  truckDrafts.push({
    title: 'Vehicle registration and tag',
    description: 'Keep registration current for the truck or trailer.',
    category: 'Vehicle',
    appliesTo: 'truck',
    sourceAgency: 'Alabama Department of Revenue, Motor Vehicle Division',
    renewalIntervalDays: 365,
  });

  const now = new Date().toISOString();
  const toRequirement = (draft: Draft, truckId?: string): Requirement => ({
    id: newId('req'),
    businessId,
    truckId,
    jurisdictionId: draft.jurisdiction?.id,
    title: draft.title,
    description: draft.description,
    category: draft.category,
    status: 'Missing',
    notes: '',
    createdAt: now,
    updatedAt: now,
    appliesTo: draft.appliesTo,
    sourceAgency: draft.sourceAgency,
    sourceContact: draft.jurisdiction?.phone,
    sourceUrl: draft.jurisdiction?.website,
    requiredDocumentType: draft.requiredDocumentType,
    renewalIntervalDays: draft.renewalIntervalDays,
  });

  return [
    ...businessDrafts.map((draft) => toRequirement(draft)),
    ...truckIds.flatMap((truckId) => truckDrafts.map((draft) => toRequirement(draft, truckId))),
  ];
}

export function createWorkspace(input: OnboardingInput): AppSeed {
  const now = new Date().toISOString();
  const businessId = newId('business');
  const truck = createTruck(businessId, { name: input.truckName });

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
      notificationsEnabled: false,
    },
    members: [
      { id: newId('member'), businessId, userId: input.userId, role: 'Owner', status: 'active', createdAt: now },
    ],
    trucks: [truck],
    jurisdictions: launchJurisdictions,
    businessJurisdictionIds: input.jurisdictionIds,
    truckJurisdictionIds: { [truck.id]: input.jurisdictionIds },
    questionnaire: input.questionnaire,
    requirementTemplates: [],
    requirements: buildStarterRequirements(businessId, [truck.id], input.jurisdictionIds, input.questionnaire),
    documents: [],
    appointments: [],
    events: [],
    contacts: [],
    notifications: [],
    inspectionResults: [],
  };
}
