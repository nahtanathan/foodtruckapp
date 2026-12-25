export type RootStackParamList = {
  Onboarding: undefined;
  QuickStart: { truckId?: string } | undefined;
  FirstTruck: undefined;
  MainTabs: undefined;
  RequirementDetail: { requirementId: string; confirmPossession?: boolean };
  DocumentDetail: { documentId: string };
  UploadDocument: { requirementId?: string; replaceDocumentId?: string } | undefined;
  AppointmentDetail: { appointmentId: string };
  Events: undefined;
  EditEvent: { eventId?: string } | undefined;
  EditAppointment: { appointmentId?: string; requirementId?: string } | undefined;
  EditContact: { contactId?: string } | undefined;
  Packet: { eventId?: string; truckId?: string } | undefined;
  ShowPermits: { truckId?: string } | undefined;
  InspectionPrep: { truckId?: string; focus?: 'fire' | 'health' | 'both' } | undefined;
  EventDetail: { eventId: string };
  Contacts: undefined;
  ManageTrucks: undefined;
  EditBusiness: undefined;
  EditTruck: { truckId?: string };
};

export type MainTabParamList = {
  Dashboard: undefined;
  Calendar: undefined;
  Documents: undefined;
  Checklist: undefined;
  Settings: undefined;
};
