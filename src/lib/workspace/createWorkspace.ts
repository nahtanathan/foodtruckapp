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
  sourceContact?: string;
  sourceUrl?: string;
  /** Set when the details were checked against the agency's own published material. */
  verifiedOn?: string;
};

const VERIFY_NOTE = 'Confirm the exact requirement, fee and timeline with the agency.';

// Local rules for the Central Alabama launch area, checked against agency material on the date below.
const CHECKED = '2026-11-29T12:00:00.000Z';
const STATE_LAW_2027 =
  'Starting Jan 1, 2027 (Alabama Act 2026-398), one health inspection from your commissary county and one fire inspection are recognized statewide.';

function countyHealthDrafts(jurisdiction: Jurisdiction): Draft[] {
  if (jurisdiction.id === 'jur_2') {
    return [
      {
        title: 'Jefferson County mobile food permit',
        description: `Annual mobile food unit permit from the Jefferson County Department of Health (Food & Lodging). Requires a plan review, an approved commissary and an inspection. ${STATE_LAW_2027}`,
        category: 'Health Inspection',
        appliesTo: 'truck',
        sourceAgency: 'Jefferson County Department of Health, Food & Lodging',
        sourceContact: '(205) 930-1260 · food.lodging@jcdh.org',
        sourceUrl: 'https://jcdh.org/SitePages/Misc/MobileFoodUnits.aspx',
        jurisdiction,
        requiredDocumentType: 'Health Permit',
        renewalIntervalDays: 365,
        verifiedOn: CHECKED,
      },
    ];
  }
  if (jurisdiction.id === 'jur_3') {
    return [
      {
        title: 'Shelby County mobile food permit',
        description: `Permit from the Shelby County Health Department. Submit the mobile food unit plan review packet and fee, then call at least two weeks before opening to schedule the pre-operational inspection. ${STATE_LAW_2027}`,
        category: 'Health Inspection',
        appliesTo: 'truck',
        sourceAgency: 'Shelby County Health Department, Environmental Services',
        sourceContact: '(205) 685-4178',
        sourceUrl: 'https://alabamapublichealth.gov/shelby/environmental-services.html',
        jurisdiction,
        requiredDocumentType: 'Health Permit',
        renewalIntervalDays: 365,
        verifiedOn: CHECKED,
      },
    ];
  }
  return [
    {
      title: `${jurisdiction.name} food service permit`,
      description: `County health department permit to sell food from the truck. Alabama requires approval in each county you operate in. ${STATE_LAW_2027} ${VERIFY_NOTE}`,
      category: 'Health Inspection',
      appliesTo: 'truck',
      sourceAgency: `${jurisdiction.county} County health department`,
      jurisdiction,
      requiredDocumentType: 'Health Permit',
      renewalIntervalDays: 365,
    },
  ];
}

type CityRule = { business: (j: Jurisdiction) => Draft[]; truck: (j: Jurisdiction) => Draft[] };

const CITY_RULES: Record<string, CityRule> = {
  // Birmingham: fire inspection first, then JCDH permit, BDOT vendor permit, then business license.
  jur_4: {
    business: (jurisdiction) => [
      {
        title: 'Birmingham mobile food vendor permit',
        description:
          'Permit from the Birmingham Department of Transportation. Apply with your fire inspection certificate, Jefferson County health permit, signed conditions form and proof of insurance. Permits expire December 31.',
        category: 'City License',
        appliesTo: 'business',
        sourceAgency: 'City of Birmingham, Department of Transportation',
        sourceContact: '(205) 254-2450 · food.truck@birminghamal.gov',
        sourceUrl: 'https://www.birminghamal.gov/transportation',
        jurisdiction,
        requiredDocumentType: 'Permit',
        verifiedOn: CHECKED,
      },
      {
        title: 'Birmingham business license',
        description:
          'Buy the annual mobile food business license after the vendor permit is approved. The city issues a decal that must be displayed on the truck.',
        category: 'City License',
        appliesTo: 'business',
        sourceAgency: 'City of Birmingham',
        sourceUrl: 'https://www.birminghamal.gov',
        jurisdiction,
        requiredDocumentType: 'Business License',
        verifiedOn: CHECKED,
      },
    ],
    truck: (jurisdiction) => [
      {
        title: 'Birmingham fire inspection',
        description: `Required every year before you can get the vendor permit or business license, even if another city already inspected you. Call to book; inspections are at Fire Prevention, Station 6, 317 15th St N. ${STATE_LAW_2027}`,
        category: 'Fire Inspection',
        appliesTo: 'truck',
        sourceAgency: 'Birmingham Fire & Rescue Service, Fire Prevention',
        sourceContact: '(205) 250-7540',
        sourceUrl: 'https://www.birminghamal.gov/transportation',
        jurisdiction,
        requiredDocumentType: 'Certificate',
        renewalIntervalDays: 365,
        verifiedOn: CHECKED,
      },
    ],
  },
  jur_5: {
    business: (jurisdiction) => [
      {
        title: 'Hoover mobile food permit',
        description: `Hoover requires its own mobile food permit under the city's food truck ordinance, separate from your county health permit. ${VERIFY_NOTE}`,
        category: 'City License',
        appliesTo: 'business',
        sourceAgency: 'City of Hoover',
        sourceUrl: 'https://www.hooveral.org',
        jurisdiction,
        requiredDocumentType: 'Permit',
      },
    ],
    truck: (jurisdiction) => [
      {
        title: 'Hoover fire inspection',
        description: `Fire inspection of cooking equipment, propane and extinguishers. ${STATE_LAW_2027} ${VERIFY_NOTE}`,
        category: 'Fire Inspection',
        appliesTo: 'truck',
        sourceAgency: 'Hoover Fire Department',
        jurisdiction,
        requiredDocumentType: 'Certificate',
      },
    ],
  },
  jur_6: {
    business: (jurisdiction) => [
      {
        title: 'Pelham business license',
        description:
          'Annual Pelham business license for the truck. Food truck events in city parks also need a Parks & Recreation event permit, applied for at least 5 days ahead.',
        category: 'City License',
        appliesTo: 'business',
        sourceAgency: 'City of Pelham',
        sourceContact: 'Parks & Recreation (205) 620-6426',
        sourceUrl: 'https://pelhamalrecreation.gov/840/Food-Truck-Events',
        jurisdiction,
        requiredDocumentType: 'Business License',
        verifiedOn: CHECKED,
      },
    ],
    truck: (jurisdiction) => [
      {
        title: 'Pelham fire inspection',
        description: `Fire inspection of cooking equipment, propane and extinguishers. ${STATE_LAW_2027} ${VERIFY_NOTE}`,
        category: 'Fire Inspection',
        appliesTo: 'truck',
        sourceAgency: 'Pelham Fire Department',
        jurisdiction,
        requiredDocumentType: 'Certificate',
      },
    ],
  },
  jur_7: {
    business: (jurisdiction) => [
      {
        title: 'Alabaster mobile food unit permit',
        description:
          'Permit under Alabaster\'s 2025 mobile food ordinance. Trucks must stay at least 200 feet from brick-and-mortar restaurants.',
        category: 'City License',
        appliesTo: 'business',
        sourceAgency: 'City of Alabaster',
        sourceUrl: 'https://www.cityofalabaster.com',
        jurisdiction,
        requiredDocumentType: 'Permit',
        verifiedOn: CHECKED,
      },
    ],
    truck: (jurisdiction) => [
      {
        title: 'Alabaster fire inspection',
        description: `Fire inspection of cooking equipment, propane and extinguishers. ${STATE_LAW_2027} ${VERIFY_NOTE}`,
        category: 'Fire Inspection',
        appliesTo: 'truck',
        sourceAgency: 'Alabaster Fire Department',
        jurisdiction,
        requiredDocumentType: 'Certificate',
      },
    ],
  },
};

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

  const cooks = answers.usePropane || answers.hoodSystem || answers.fryFood || answers.useGenerator;

  for (const jurisdiction of selected) {
    if (jurisdiction.type === 'state') {
      businessDrafts.push({
        title: 'Alabama sales tax account',
        description: `Register to collect and file sales tax on food sales. Cities may also collect their own sales tax. ${VERIFY_NOTE}`,
        category: 'Tax/Revenue',
        appliesTo: 'business',
        sourceAgency: 'Alabama Department of Revenue',
        sourceUrl: 'https://www.revenue.alabama.gov',
        jurisdiction,
      });
    }
    if (jurisdiction.type === 'county') {
      truckDrafts.push(...countyHealthDrafts(jurisdiction));
    }
    if (jurisdiction.type === 'city') {
      const local = CITY_RULES[jurisdiction.id];
      if (local) {
        businessDrafts.push(...local.business(jurisdiction));
        if (cooks) truckDrafts.push(...local.truck(jurisdiction));
      } else {
        businessDrafts.push({
          title: `${jurisdiction.city} business license`,
          description: `City business license to operate in ${jurisdiction.city}. ${VERIFY_NOTE}`,
          category: 'City License',
          appliesTo: 'business',
          sourceAgency: `City of ${jurisdiction.city}`,
          jurisdiction,
          requiredDocumentType: 'Business License',
        });
      }
    }
  }

  if (answers.commissaryKitchen) {
    businessDrafts.push({
      title: 'Commissary agreement',
      description:
        'Signed agreement with a permitted commissary where the truck is serviced. Alabama rules also require the commissary\'s name, address and phone number on at least two sides of the truck.',
      category: 'Commissary',
      appliesTo: 'business',
      sourceAgency: 'County health department (Alabama rule 420-3-22-.09)',
      sourceUrl: 'https://www.alabamapublichealth.gov/foodsafety/assets/mobilefoodrequirements.pdf',
      requiredDocumentType: 'Commissary Agreement',
      verifiedOn: CHECKED,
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
      description:
        'In Jefferson County, trucks with an annual Alabama mobile food permit can usually work events without a temporary permit if their commissary is within 100 miles; otherwise a temporary permit is $100 per event. Check with each event\'s county.',
      category: 'Event',
      appliesTo: 'business',
      sourceAgency: 'Jefferson County Department of Health, Temporary Events',
      sourceContact: '(205) 930-1007 · temporaryevents@jcdh.org',
      sourceUrl: 'https://jcdh.org/SitePages/Programs-Services/EnvironmentalHealth/FoodProtection/TemporaryFoodServiceEvent.aspx',
      verifiedOn: CHECKED,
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
    // Only show phone numbers we have checked; the launch-area sample phones are not verified.
    sourceContact: draft.sourceContact,
    sourceUrl: draft.sourceUrl ?? draft.jurisdiction?.website,
    lastVerifiedAt: draft.verifiedOn,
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
      notificationsEnabled: true,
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
