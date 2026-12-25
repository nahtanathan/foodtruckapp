import { Session } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { PropsWithChildren, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { mockData } from '../data/mockData';
import { calculateComplianceScore, possessionPatch, statusForExpiry } from '../lib/compliance';
import { useToast } from '../components/ui/Toast';
import { deleteAllFiles } from '../lib/documents/storage';
import { clearOfflineCopies } from '../lib/documents/offline';
import { cancelAllPhoneReminders, requestReminderPermission, syncPhoneReminders } from '../lib/notifications';
import { supabase } from '../lib/supabase/client';
import { billingBuildEnabled, billingState, verifiedAccess } from '../lib/monetization/client';
import { canCreateUnit, type UnitAllowance } from '../lib/monetization/policy';
import { createTruck, createWorkspace, mergePlaces, OnboardingInput } from '../lib/workspace/createWorkspace';
import { syncRequirements, SyncChange } from '../lib/rules/engine';
import { withStates } from '../lib/rules/places';
import { getRules, loadRules } from '../lib/rules/store';
import { Jurisdiction } from '../types/models';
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
  /** Returns the new truck's id when adding. */
  saveTruck: (values: Partial<Truck>, truckId?: string, places?: Jurisdiction[]) => string | undefined;
  updateBusiness: (patch: Partial<AppSeed['business']>) => void;
  updateServiceArea: (places: Jurisdiction[]) => void;
  removeTruck: (truckId: string) => void;
  updateRequirement: (requirementId: string, patch: Partial<Requirement>) => void;
  markHave: (requirementIds: string[]) => void;
  justOnboarded: boolean;
  clearJustOnboarded: () => void;
  addDocument: (document: DocumentRecord) => void;
  saveRecord: <K extends RecordKey>(key: K, record: RecordOf<K>) => void;
  deleteRecord: (key: RecordKey, id: string) => void;
  removeDocument: (documentId: string) => void;
  userId: string | null;
  refreshBillingAccess: () => Promise<void>;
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

  const allowanceRef = useRef<UnitAllowance>(null);
  const billingUserRef = useRef<string | null>(null);
  const billingRefreshGeneration = useRef(0);
  const refreshBillingAccess = useCallback(async () => {
    const generation = ++billingRefreshGeneration.current;
    const uid = session?.user.id;
    if (!billingBuildEnabled || !uid) { allowanceRef.current = null; return; }
    try {
      const state = await billingState(uid);
      const access = state.enabled ? await verifiedAccess(uid) : null;
      if (billingUserRef.current === uid && billingRefreshGeneration.current === generation) allowanceRef.current = {
        enabled: state.enabled, grandfathered: state.grandfathered, proActive: !!access?.proActive,
      };
    } catch {
      // Do not remove access to existing documents if billing is unavailable.
      // Keep any last verified result for this session.
    }
  },[session?.user.id]);
  useEffect(() => {
    billingUserRef.current = session?.user.id ?? null;
    allowanceRef.current = null;
    void refreshBillingAccess();
  },[session?.user.id, refreshBillingAccess]);
  useEffect(() => {
    if (!billingBuildEnabled || !session?.user.id) return;
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') void refreshBillingAccess();
    });
    return () => listener.remove();
  }, [session?.user.id, refreshBillingAccess]);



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

  // Refresh the shared rule catalog when the app opens or returns to the
  // foreground. No app-store build is required to add a researched city.
  useEffect(() => {
    const owner = session?.user.id;
    if (status !== 'ready' || isDemo || !owner) return;
    let disposed = false;
    let running = false;
    let lastAttempt = 0;
    const refresh = async () => {
      if (disposed || running || Date.now() - lastAttempt < 5 * 60_000) return;
      running = true;
      lastAttempt = Date.now();
      try {
        const rules = await loadRules();
        if (disposed || dataRef.current.user.id !== owner) return;
        const { requirements, changes } = syncRequirements(dataRef.current, rules);
        if (!changes.length) return;
        const now = new Date().toISOString();
        const describe = (change: SyncChange) =>
          change.kind === 'added' ? `New: ${change.title}` : change.kind === 'updated' ? `Updated: ${change.title}` : `No longer needed: ${change.title}`;
        update((current) => ({
          ...current,
          requirements,
          notifications: [
            ...changes.map((change, index) => ({
              id: `note_${Date.now().toString(36)}${index}`,
              businessId: current.business.id,
              userId: current.user.id,
              title: 'Permit rules updated',
              body: describe(change),
              notificationType: 'rule update' as const,
              scheduledFor: now,
              sentAt: now,
              status: 'sent' as const,
              createdAt: now,
            })),
            ...current.notifications,
          ].slice(0, 100),
        }));
        toast(changes.length === 1 ? describe(changes[0]!) : `Permit rules updated: ${changes.length} changes in your checklist`, 'info');
      } finally { running = false; }
    };
    void refresh();
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') void refresh();
    });
    return () => { disposed = true; listener.remove(); };
  }, [isDemo, status, session?.user.id, toast, update]);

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
    (values: Partial<Truck>, truckId?: string, places?: Jurisdiction[]) => {
      if (!truckId && !canCreateUnit(allowanceRef.current, dataRef.current.trucks.filter(t => t.active).length)) {
        toast('Active unit limit reached. Manage your plan in Settings.', 'error');
        return undefined;
      }
      const fullPlaces = places?.length ? withStates(places) : undefined;
      const withPlaces = fullPlaces ? { ...values, placeIds: fullPlaces.map((place) => place.id) } : values;
      const newTruck = truckId ? null : createTruck(dataRef.current.business.id, withPlaces);
      const unitWord = (kind?: Truck['kind']) => (kind === 'restaurant' ? 'Location' : kind === 'trailer' ? 'Trailer' : 'Truck');
      update((current) => {
        const jurisdictions = fullPlaces ? mergePlaces(current.jurisdictions, fullPlaces) : current.jurisdictions;
        if (truckId) {
          const before = current.trucks.find((truck) => truck.id === truckId);
          const word = unitWord(values.kind ?? before?.kind);
          toast(
            values.active === false
              ? `${word} archived`
              : values.active === true && Object.keys(values).length === 1
                ? `${word} restored`
                : `${word} saved`,
          );
          const next = {
            ...current,
            jurisdictions,
            trucks: current.trucks.map((truck) => (truck.id === truckId ? { ...truck, ...withPlaces } : truck)),
          };
          // A different kind of unit or a different address means a different set of permits.
          const permitsChanged =
            (withPlaces.kind && withPlaces.kind !== (before?.kind ?? 'truck')) ||
            (withPlaces.placeIds && withPlaces.placeIds.join() !== (before?.placeIds ?? []).join());
          return permitsChanged ? { ...next, requirements: syncRequirements(next, getRules()).requirements } : next;
        }
        const truck = newTruck!;
        const withTruck = { ...current, jurisdictions, trucks: [...current.trucks, truck] };
        const { requirements } = syncRequirements(withTruck, getRules());
        toast(`${truck.name} added with its own checklist`);
        return {
          ...withTruck,
          truckJurisdictionIds: { ...current.truckJurisdictionIds, [truck.id]: truck.placeIds ?? current.businessJurisdictionIds },
          requirements,
        };
      });
      return newTruck?.id;
    },
    [update],
  );

  // For a truck added by mistake: removes it and its checklist items (only offered when nothing is attached).
  const removeTruck = useCallback(
    (truckId: string) => {
      const name = dataRef.current.trucks.find((truck) => truck.id === truckId)?.name ?? 'Truck';
      setSelectedTruckId((current) => (current === truckId ? 'all' : current));
      toast(`${name} removed`);
      update((current) => {
        const { [truckId]: _removed, ...truckJurisdictionIds } = current.truckJurisdictionIds;
        return {
          ...current,
          trucks: current.trucks.filter((truck) => truck.id !== truckId),
          truckJurisdictionIds,
          requirements: current.requirements.filter((item) => item.truckId !== truckId),
          events: current.events.map((event) => ({ ...event, assignedTruckIds: event.assignedTruckIds.filter((id) => id !== truckId) })),
        };
      });
    },
    [toast, update],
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
      toast('Saved what you have. Items needing proof or dates stay on your checklist.');
      update((current) => ({
        ...current,
        requirements: current.requirements.map((requirement) =>
          requirementIds.includes(requirement.id)
            ? { ...requirement, ...possessionPatch(requirement, now), updatedAt: now }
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
              const expiration = document.expirationDate;
              return {
                ...requirement,
                expirationDate: expiration,
                lastCompletedDate: document.issueDate ?? requirement.lastCompletedDate,
                status: statusForExpiry(expiration, !!requirement.renewalIntervalDays),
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

  // Adding a city or county pulls in its permits for every truck; removing one retires its open items.
  const updateServiceArea = useCallback(
    (places: Jurisdiction[]) => {
      update((current) => {
        const full = withStates(places);
        const next = {
          ...current,
          jurisdictions: mergePlaces(current.jurisdictions, full),
          businessJurisdictionIds: full.map((place) => place.id),
          truckJurisdictionIds: Object.fromEntries(current.trucks.map((truck) => [truck.id, full.map((place) => place.id)])),
        };
        const { requirements, changes } = syncRequirements(next, getRules());
        const added = changes.filter((change) => change.kind === 'added').length;
        toast(added ? `Added ${added} item${added === 1 ? '' : 's'} for the new area` : 'Service area updated');
        return { ...next, requirements };
      });
    },
    [toast, update],
  );

  const signOut = useCallback(async () => {
    await clearOfflineCopies();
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
    await clearOfflineCopies();
    await supabase.auth.signOut();
    return null;
  }, [session]);

  const selectedTruck = useMemo(
    () => data.trucks.find((truck) => truck.id === selectedTruckId) ?? null,
    [data, selectedTruckId],
  );

  const scoped = useMemo(() => {
    const all = selectedTruckId === 'all';
    // Archived trucks drop out of every list, score and "do this next" right away.
    const archived = new Set(data.trucks.filter((truck) => !truck.active).map((truck) => truck.id));
    const forTruck = <T extends { truckId?: string }>(items: T[]) =>
      items.filter((item) => !item.truckId || (!archived.has(item.truckId) && (all || item.truckId === selectedTruckId)));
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
      removeTruck,
      markHave,
      justOnboarded,
      clearJustOnboarded: () => setJustOnboarded(false),
      addDocument,
      removeDocument,
      saveRecord,
      deleteRecord,
      userId: session?.user.id ?? null,
      refreshBillingAccess,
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
    [deleteAccount, updateBusiness, addDocument, removeDocument, saveRecord, deleteRecord, data, finishOnboarding, isDemo, saveError, saveTruck, scoped, selectedTruck, selectedTruckId, session, signOut, status, updateRequirement, updateServiceArea, removeTruck, markHave, justOnboarded, refreshBillingAccess],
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
