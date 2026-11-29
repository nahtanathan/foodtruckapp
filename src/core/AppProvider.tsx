import { Session } from '@supabase/supabase-js';
import { PropsWithChildren, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { mockData } from '../data/mockData';
import { calculateComplianceScore } from '../lib/compliance';
import { useToast } from '../components/ui/Toast';
import { deleteAllFiles } from '../lib/documents/storage';
import { cancelAllPhoneReminders, requestReminderPermission, syncPhoneReminders } from '../lib/notifications';
import { supabase } from '../lib/supabase/client';
import { createTruck, createWorkspace, buildStarterRequirements, OnboardingInput } from '../lib/workspace/createWorkspace';
import {
  AppSeed,
  Appointment,
  Contact,
  DocumentRecord,
  EventRecord,
  InspectionResult,
  Requirement,
  Truck,
} from '../types/models';

type TruckScope = 'all' | string;

type RecordKey = 'appointments' | 'events' | 'contacts';
type RecordOf<K extends RecordKey> = AppSeed[K][number];

export type AppStatus = 'loading' | 'signedOut' | 'onboarding' | 'ready';

type AppContextValue = {
  data: AppSeed;
  isDemo: boolean;
  status: AppStatus;
  saveError: string | null;
  accountEmail: string | null;
  selectedTruckId: TruckScope;
  selectedTruck: Truck | null;
  scopeLabel: string;
  hasCompletedOnboarding: boolean;
  setSelectedTruckId: (truckId: TruckScope) => void;
  completeOnboarding: () => void;
  reopenOnboarding: () => void;
  finishOnboarding: (input: Omit<OnboardingInput, 'userId' | 'email'>) => Promise<void>;
  saveTruck: (values: Partial<Truck>, truckId?: string) => void;
  updateBusiness: (patch: Partial<AppSeed['business']>) => void;
  updateServiceArea: (jurisdictionIds: string[]) => void;
  updateRequirement: (requirementId: string, patch: Partial<Requirement>) => void;
  markHave: (requirementIds: string[]) => void;
  justOnboarded: boolean;
  clearJustOnboarded: () => void;
  addDocument: (document: DocumentRecord) => void;
  saveRecord: <K extends RecordKey>(key: K, record: RecordOf<K>) => void;
  deleteRecord: (key: RecordKey, id: string) => void;
  removeDocument: (documentId: string) => void;
  userId: string | null;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<string | null>;
  scopedRequirements: Requirement[];
  scopedDocuments: DocumentRecord[];
  scopedAppointments: Appointment[];
  scopedEvents: EventRecord[];
  scopedContacts: Contact[];
  scopedInspectionResults: InspectionResult[];
  getTruckCompliance: (truckId: string) => ReturnType<typeof calculateComplianceScore>;
};

const AppContext = createContext<AppContextValue | null>(null);

// The sample data was written around May 5, 2026. Shift every date so the demo always looks current.
const isDoneStatus = (status: string) => status === 'Valid' || status === 'Complete';

const SAMPLE_ANCHOR = new Date('2026-05-05T12:00:00Z').getTime();
function currentSampleData(): AppSeed {
  const offset = Date.now() - SAMPLE_ANCHOR;
  return JSON.parse(JSON.stringify(mockData), (_key, value) =>
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)
      ? new Date(new Date(value).getTime() + offset).toISOString()
      : value,
  ) as AppSeed;
}

export function AppProvider({ children }: PropsWithChildren) {
  const isDemo = !supabase;
  const [data, setData] = useState<AppSeed>(() => (supabase ? mockData : currentSampleData()));
  const [status, setStatus] = useState<AppStatus>(isDemo ? 'onboarding' : 'loading');
  const [session, setSession] = useState<Session | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [selectedTruckId, setSelectedTruckId] = useState<TruckScope>('all');
  const [justOnboarded, setJustOnboarded] = useState(false);
  const dataRef = useRef<AppSeed>(data);
  const toast = useToast();

  const loadWorkspace = useCallback(async (nextSession: Session | null) => {
    if (!supabase) return;
    setSession(nextSession);
    if (!nextSession) {
      dataRef.current = mockData;
      setData(mockData);
      setStatus('signedOut');
      return;
    }
    setStatus('loading');
    const { data: row, error } = await supabase
      .from('workspaces')
      .select('data')
      .eq('owner_id', nextSession.user.id)
      .maybeSingle();
    if (error) {
      setSaveError(error.message);
      setStatus('onboarding');
      return;
    }
    if (row?.data) {
      dataRef.current = row.data as AppSeed;
      setData(row.data as AppSeed);
      setStatus('ready');
    } else {
      setStatus('onboarding');
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data: result }) => loadWorkspace(result.session));
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') loadWorkspace(nextSession);
    });
    return () => listener.subscription.unsubscribe();
  }, [loadWorkspace]);

  // Keep the phone's scheduled reminders in step with the data (no-op on web).
  useEffect(() => {
    if (status !== 'ready' || isDemo) return;
    const timer = setTimeout(() => {
      void syncPhoneReminders(data).catch(() => undefined);
    }, 1500);
    return () => clearTimeout(timer);
  }, [data, isDemo, status]);

  const persist = useCallback(
    async (next: AppSeed) => {
      if (!supabase || !session) return;
      const { error } = await supabase
        .from('workspaces')
        .upsert({ owner_id: session.user.id, data: next }, { onConflict: 'owner_id' });
      setSaveError(error ? error.message : null);
      if (error) toast(`Couldn't save: ${error.message}`, 'error');
    },
    [session, toast],
  );

  const update = useCallback(
    (mutate: (current: AppSeed) => AppSeed) => {
      const next = mutate(dataRef.current);
      dataRef.current = next;
      setData(next);
      void persist(next);
    },
    [persist],
  );

  const finishOnboarding = useCallback(
    async (input: Omit<OnboardingInput, 'userId' | 'email'>) => {
      if (!supabase || !session) {
        // Preview without a database: build the real starter checklist in memory.
        const workspace = createWorkspace({ ...input, userId: 'preview_user', email: 'preview@example.com' });
        dataRef.current = workspace;
        setData(workspace);
        setJustOnboarded(true);
        setStatus('ready');
        return;
      }
      const workspace = createWorkspace({ ...input, userId: session.user.id, email: session.user.email ?? '' });
      dataRef.current = workspace;
      setData(workspace);
      await persist(workspace);
      setJustOnboarded(true);
      setStatus('ready');
      void requestReminderPermission();
    },
    [persist, session],
  );

  const saveTruck = useCallback(
    (values: Partial<Truck>, truckId?: string) => {
      update((current) => {
        if (truckId) {
          toast(values.active === false ? 'Truck archived' : values.active === true && Object.keys(values).length === 1 ? 'Truck restored' : 'Truck saved');
          return {
            ...current,
            trucks: current.trucks.map((truck) => (truck.id === truckId ? { ...truck, ...values } : truck)),
          };
        }
        const truck = createTruck(current.business.id, values);
        const jurisdictionIds = current.businessJurisdictionIds;
        const newRequirements = buildStarterRequirements(current.business.id, [truck.id], jurisdictionIds, current.questionnaire).filter(
          (requirement) => requirement.truckId,
        );
        toast(`${truck.name} added with its own checklist`);
        return {
          ...current,
          trucks: [...current.trucks, truck],
          truckJurisdictionIds: { ...current.truckJurisdictionIds, [truck.id]: jurisdictionIds },
          requirements: [...current.requirements, ...newRequirements],
        };
      });
    },
    [update],
  );

  const updateRequirement = useCallback(
    (requirementId: string, patch: Partial<Requirement>) => {
      if (patch.status === 'Complete') toast('Marked complete');
      else if (patch.status === 'Not Applicable') toast('Marked not applicable');
      else if (patch.status === 'In Progress') toast('Marked in progress', 'info');
      else if (patch.expirationDate) toast('Expiration date saved');
      update((current) => ({
        ...current,
        requirements: current.requirements.map((requirement) =>
          requirement.id === requirementId
            ? { ...requirement, ...patch, updatedAt: new Date().toISOString() }
            : requirement,
        ),
      }));
    },
    [update],
  );

  const markHave = useCallback(
    (requirementIds: string[]) => {
      if (!requirementIds.length) return;
      const now = new Date().toISOString();
      toast(requirementIds.length === 1 ? 'Marked as done' : `${requirementIds.length} items marked as done`);
      update((current) => ({
        ...current,
        requirements: current.requirements.map((requirement) =>
          requirementIds.includes(requirement.id)
            ? { ...requirement, status: 'Complete', lastCompletedDate: now, updatedAt: now }
            : requirement,
        ),
      }));
    },
    [toast, update],
  );

  const addDocument = useCallback(
    (document: DocumentRecord) => {
      toast(document.requirementId ? 'Uploaded and checklist updated' : 'Document uploaded');
      update((current) => {
        const sameSlot = (item: DocumentRecord) =>
          item.isCurrent &&
          ((document.requirementId && item.requirementId === document.requirementId) ||
            (!document.requirementId &&
              item.documentType === document.documentType &&
              item.truckId === document.truckId &&
              item.title === document.title));
        const previous = current.documents.filter(sameSlot);
        const version = previous.reduce((max, item) => Math.max(max, item.version), 0) + 1;
        const documents = [
          ...current.documents.map((item) => (sameSlot(item) ? { ...item, isCurrent: false } : item)),
          { ...document, version },
        ];
        const requirements = document.requirementId
          ? current.requirements.map((requirement) => {
              if (requirement.id !== document.requirementId) return requirement;
              const expiration = document.expirationDate ?? requirement.expirationDate;
              const daysLeft = expiration ? (new Date(expiration).getTime() - Date.now()) / 86400000 : null;
              return {
                ...requirement,
                expirationDate: expiration,
                lastCompletedDate: document.issueDate ?? new Date().toISOString(),
                status:
                  daysLeft === null ? 'Complete' : daysLeft < 0 ? 'Expired' : daysLeft <= 30 ? 'Expiring Soon' : 'Valid',
                updatedAt: new Date().toISOString(),
              } as Requirement;
            })
          : current.requirements;
        return { ...current, documents, requirements };
      });
    },
    [update],
  );

  const removeDocument = useCallback(
    (documentId: string) => {
      toast('Document deleted', 'info');
      update((current) => ({ ...current, documents: current.documents.filter((item) => item.id !== documentId) }));
    },
    [update],
  );

  const saveRecord = useCallback(
    <K extends RecordKey>(key: K, record: RecordOf<K>) => {
      toast(key === 'appointments' ? 'Appointment saved' : key === 'events' ? 'Event saved' : 'Contact saved');
      update((current) => {
        const list = current[key] as Array<RecordOf<K>>;
        const exists = list.some((item) => item.id === record.id);
        return {
          ...current,
          [key]: exists ? list.map((item) => (item.id === record.id ? record : item)) : [...list, record],
        };
      });
    },
    [update],
  );

  const deleteRecord = useCallback(
    (key: RecordKey, id: string) => {
      toast(key === 'appointments' ? 'Appointment deleted' : key === 'events' ? 'Event deleted' : 'Contact deleted', 'info');
      update((current) => ({
        ...current,
        [key]: (current[key] as Array<{ id: string }>).filter((item) => item.id !== id),
      }));
    },
    [update],
  );

  const updateBusiness = useCallback(
    (patch: Partial<AppSeed['business']>) => update((current) => ({ ...current, business: { ...current.business, ...patch } })),
    [update],
  );

  // Adding a city or county pulls in its permits for every truck; removing one marks its items not applicable.
  const updateServiceArea = useCallback(
    (jurisdictionIds: string[]) => {
      update((current) => {
        const before = current.businessJurisdictionIds;
        const added = jurisdictionIds.filter((id) => !before.includes(id));
        const removed = before.filter((id) => !jurisdictionIds.includes(id));
        const truckIds = current.trucks.filter((truck) => truck.active).map((truck) => truck.id);
        const key = (item: Requirement) => `${item.title}|${item.truckId ?? ''}`;
        const existing = new Set(current.requirements.map(key));
        const fresh = added.length
          ? buildStarterRequirements(current.business.id, truckIds, jurisdictionIds, current.questionnaire).filter(
              (item) => !existing.has(key(item)),
            )
          : [];
        const now = new Date().toISOString();
        toast(
          fresh.length
            ? `Added ${fresh.length} item${fresh.length === 1 ? '' : 's'} for the new area`
            : removed.length
              ? 'Service area updated'
              : 'Saved',
        );
        return {
          ...current,
          businessJurisdictionIds: jurisdictionIds,
          truckJurisdictionIds: Object.fromEntries(truckIds.map((id) => [id, jurisdictionIds])),
          requirements: [
            ...current.requirements.map((item) =>
              item.jurisdictionId && removed.includes(item.jurisdictionId) && !isDoneStatus(item.status)
                ? { ...item, status: 'Not Applicable' as const, updatedAt: now }
                : item.jurisdictionId && added.includes(item.jurisdictionId) && item.status === 'Not Applicable'
                  ? { ...item, status: 'Missing' as const, updatedAt: now }
                  : item,
            ),
            ...fresh,
          ],
        };
      });
    },
    [toast, update],
  );

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
  }, []);

  const deleteAccount = useCallback(async () => {
    if (!supabase || !session) return 'Not signed in.';
    try {
      await deleteAllFiles(session.user.id);
    } catch (error) {
      return error instanceof Error ? error.message : 'Could not delete your files.';
    }
    const { error } = await supabase.rpc('delete_my_account');
    if (error) return error.message;
    await cancelAllPhoneReminders();
    await supabase.auth.signOut();
    return null;
  }, [session]);

  const selectedTruck = useMemo(
    () => data.trucks.find((truck) => truck.id === selectedTruckId) ?? null,
    [data, selectedTruckId],
  );

  const scoped = useMemo(() => {
    const all = selectedTruckId === 'all';
    const forTruck = <T extends { truckId?: string }>(items: T[]) =>
      all ? items : items.filter((item) => !item.truckId || item.truckId === selectedTruckId);
    return {
      scopedRequirements: forTruck(data.requirements),
      scopedDocuments: forTruck(data.documents),
      scopedAppointments: forTruck(data.appointments),
      scopedEvents: all ? data.events : data.events.filter((event) => event.assignedTruckIds.includes(selectedTruckId)),
      scopedContacts: forTruck(data.contacts),
      scopedInspectionResults: all
        ? data.inspectionResults
        : data.inspectionResults.filter((result) => result.truckId === selectedTruckId),
    };
  }, [data, selectedTruckId]);

  const value = useMemo<AppContextValue>(
    () => ({
      data,
      isDemo,
      status,
      saveError,
      accountEmail: session?.user.email ?? null,
      selectedTruckId,
      selectedTruck,
      scopeLabel: selectedTruck ? selectedTruck.name : 'All Trucks',
      hasCompletedOnboarding: status === 'ready',
      setSelectedTruckId,
      completeOnboarding: () => setStatus('ready'),
      reopenOnboarding: () => {
        if (isDemo) setStatus('onboarding');
      },
      finishOnboarding,
      saveTruck,
      updateBusiness,
      updateRequirement,
      updateServiceArea,
      markHave,
      justOnboarded,
      clearJustOnboarded: () => setJustOnboarded(false),
      addDocument,
      removeDocument,
      saveRecord,
      deleteRecord,
      userId: session?.user.id ?? null,
      signOut,
      deleteAccount,
      ...scoped,
      getTruckCompliance: (truckId) =>
        calculateComplianceScore(
          data.requirements.filter((requirement) => requirement.truckId === truckId),
          data.documents.filter((document) => document.truckId === truckId),
          data.inspectionResults.filter((result) => result.truckId === truckId),
        ),
    }),
    [deleteAccount, updateBusiness, addDocument, removeDocument, saveRecord, deleteRecord, data, finishOnboarding, isDemo, saveError, saveTruck, scoped, selectedTruck, selectedTruckId, session, signOut, status, updateRequirement, updateServiceArea, markHave, justOnboarded],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppState() {
  const context = useContext(AppContext);

  if (!context) {
    throw new Error('useAppState must be used inside AppProvider');
  }

  return context;
}
