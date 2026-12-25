import { useNavigation, useRoute } from '@react-navigation/native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { DateField, addDaysText } from '../../components/forms/DateField';
import { FilterChip } from '../../components/ui/FilterChip';
import { NavHeader } from '../../components/ui/NavHeader';
import { Screen } from '../../components/ui/Screen';
import { colors } from '../../constants/colors';
import { documentTypes } from '../../constants/statuses';
import { useAppState } from '../../core/AppProvider';
import { PickedFile, pickFile, takePhoto, uploadFile } from '../../lib/documents/storage';
import { canReadDocuments, canScanWithCamera, readDocumentText, readScannedPages, scanWithCamera } from '../../lib/scan';
import { parseScan } from '../../lib/scan/parse';
import { needsCopy, sortByPriority } from '../../lib/compliance';
import { parseCalendarDate } from '../../lib/dates';
import { newId } from '../../lib/workspace/createWorkspace';
import { DocumentType } from '../../types/models';

const pickableTypes = documentTypes.filter((type) => type !== 'PDF' && type !== 'Image');

function parseDate(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return parseCalendarDate(trimmed);
}

export function UploadDocumentScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { data, addDocument, isDemo, userId, selectedTruckId } = useAppState();

  const requirement = data.requirements.find((item) => item.id === route.params?.requirementId);
  const replacing = data.documents.find((item) => item.id === route.params?.replaceDocumentId);

  const [title, setTitleValue] = useState(replacing?.title ?? requirement?.title ?? '');
  // True until the person types a name themselves, so a scan can suggest a better one.
  const [titleIsGuess, setTitleIsGuess] = useState(!replacing && !requirement);
  const setTitle = (value: string) => {
    setTitleIsGuess(false);
    setTitleValue(value);
  };
  const [documentType, setDocumentType] = useState<DocumentType>(
    replacing?.documentType ?? requirement?.requiredDocumentType ?? 'Permit',
  );
  const [truckId, setTruckId] = useState<string | undefined>(
    replacing?.truckId ?? requirement?.truckId ?? (selectedTruckId !== 'all' ? selectedTruckId : undefined),
  );
  const renewalDays = requirement?.renewalIntervalDays;
  const [issueDate, setIssueDate] = useState('');
  const [expirationTouched, setExpirationTouched] = useState(false);
  const [expirationInput, setExpirationInput] = useState('');
  const autoExpiration = useMemo(
    () => (renewalDays && issueDate ? addDaysText(issueDate, renewalDays) : ''),
    [issueDate, renewalDays],
  );
  const expirationDate = expirationInput;
  const setExpirationDate = (value: string) => {
    setExpirationTouched(true);
    setExpirationInput(value);
  };
  const [notes, setNotes] = useState('');
  const [linkedRequirementId, setLinkedRequirementId] = useState<string | undefined>(undefined);
  const [reading, setReading] = useState(false);
  const [scanNote, setScanNote] = useState<{ found: string[]; message: string } | null>(null);
  const [applicationForm, setApplicationForm] = useState(false);
  const [fromScan, setFromScan] = useState<{ issue?: boolean; expiration?: boolean }>({});
  const proofOptions = useMemo(() => {
    if (requirement || replacing) return [];
    return data.requirements
      .filter((item) => item.requiredDocumentType === documentType && item.status !== 'Not Applicable')
      .filter((item) => !truckId || !item.truckId || item.truckId === truckId)
      .slice(0, 5);
  }, [data.requirements, documentType, requirement, replacing, truckId]);
  const [file, setFile] = useState<PickedFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [savedTitle, setSavedTitle] = useState<string | null>(null);
  const [savedNeedsDate, setSavedNeedsDate] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const applyScan = (rows: string[] | null) => {
    if (!rows) {
      setScanNote(null);
      return;
    }
    const result = parseScan(rows, data.trucks.filter((truck) => truck.active));
    setApplicationForm(result.isApplicationForm === true);
    if (result.isApplicationForm) {
      setLinkedRequirementId(undefined);
      setFromScan({});
      if (!requirement && !replacing) {
        setDocumentType('Other');
        if (titleIsGuess && result.title) setTitleValue(result.title);
        setIssueDate('');
        setExpirationTouched(true);
        setExpirationInput('');
      }
      setScanNote({ found: [], message: 'This looks like an application form, not an issued permit or certificate. Save it separately under Other; it cannot complete or replace issued proof.' });
      return;
    }
    const found: string[] = [];
    const scanned: { issue?: boolean; expiration?: boolean } = {};
    if (result.expirationDate) {
      setExpirationTouched(true);
      setExpirationInput(result.expirationDate);
      scanned.expiration = true;
      found.push('expiration date');
    }
    if (result.issueDate) {
      setIssueDate(result.issueDate);
      scanned.issue = true;
      found.push('issue date');
    }
    const lockedType = !!requirement || !!replacing;
    const type = !lockedType && result.documentType ? result.documentType : documentType;
    if (!lockedType && result.documentType && (pickableTypes as readonly string[]).includes(result.documentType)) {
      setDocumentType(result.documentType);
      found.push('type');
    }
    if (titleIsGuess && result.title) {
      setTitleValue(result.title);
      found.push('name');
    }
    const truck = !requirement?.truckId && !replacing && result.truckId ? result.truckId : truckId;
    if (truck !== truckId) {
      setTruckId(truck);
      found.push('truck');
    }
    if (result.number && !notes.trim()) {
      setNotes(result.number);
      found.push('permit number');
    }
    if (!requirement && !replacing) {
      const matches = data.requirements.filter(
        (item) =>
          item.requiredDocumentType === type &&
          item.status !== 'Not Applicable' &&
          (!truck || !item.truckId || item.truckId === truck),
      );
      if (matches.length === 1) {
        setLinkedRequirementId(matches[0]?.id);
        found.push('checklist item');
      }
    }
    setFromScan(scanned);
    setScanNote(
      found.length
        ? { found, message: `Filled in ${found.join(', ')} from the document. Check them before you upload.` }
        : { found, message: "Couldn't find dates on this one. Enter them from the document below." },
    );
  };

  const takeFile = async (picked: PickedFile, readRows: () => Promise<string[] | null>) => {
    setFile(picked);
    setApplicationForm(false);
    setLinkedRequirementId(undefined);
    if (titleIsGuess && !title) setTitleValue(picked.name.replace(/\.[^.]+$/, ''));
    if (!canReadDocuments) return;
    setReading(true);
    setScanNote(null);
    try {
      applyScan(await readRows());
    } catch {
      setScanNote({ found: [], message: "Couldn't read this one. Enter the details below." });
    } finally {
      setReading(false);
    }
  };

  const choose = async (source: 'file' | 'camera' | 'scan' = 'file') => {
    setError(null);
    try {
      if (source === 'scan') {
        const scanned = await scanWithCamera();
        if (scanned) await takeFile(scanned.file, () => readScannedPages(scanned.pages));
        return;
      }
      const picked = source === 'camera' ? await takePhoto() : await pickFile();
      if (picked) await takeFile(picked, () => readDocumentText(picked));
    } catch (pickError) {
      setError(pickError instanceof Error ? pickError.message : 'Could not open that.');
    }
  };

  const save = async () => {
    if (reading || busy) return;
    if (!file) {
      setError(Platform.OS === 'web' ? 'Choose a PDF or photo first.' : 'Take a photo or choose a file first.');
      return;
    }
    if (applicationForm && (requirement || replacing)) {
      setError('This appears to be an application form. Go back and upload it as a new document under Other instead of replacing or completing issued proof.');
      return;
    }
    if (!title.trim()) {
      setError('Give the document a name.');
      return;
    }
    const issue = parseDate(issueDate);
    const expiration = parseDate(expirationDate);
    if (issue === null || expiration === null) {
      setError('Dates need the format YYYY-MM-DD, for example 2027-03-15.');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError('That file is over 20 MB. Try a smaller photo or PDF.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const id = newId('doc');
      // The preview has no cloud storage, so it keeps a local link to the file instead.
      const path = isDemo || !userId ? '' : await uploadFile(userId, id, file);
      addDocument({
        id,
        businessId: data.business.id,
        truckId,
        requirementId: applicationForm ? undefined : requirement?.id ?? replacing?.requirementId ?? linkedRequirementId,
        eventId: replacing?.eventId,
        title: title.trim(),
        documentType: applicationForm ? 'Other' : documentType,
        fileUrl: path ? '' : file.uri,
        filePath: path,
        mimeType: file.mimeType,
        status: 'Valid',
        issueDate: applicationForm ? undefined : issue,
        expirationDate: applicationForm ? undefined : expiration,
        version: 1,
        isCurrent: true,
        uploadedBy: userId ?? 'preview_user',
        notes: notes.trim(),
        createdAt: new Date().toISOString(),
      });
      const linked = data.requirements.find(item => item.id === (requirement?.id ?? replacing?.requirementId ?? linkedRequirementId));
      setSavedNeedsDate(linked?.renewalIntervalDays && !expiration && !applicationForm ? linked.id : null);
      setSavedTitle(title.trim());
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Upload failed. Try again.');
    } finally {
      setBusy(false);
    }
  };

  if (savedTitle) {
    // Stay on the same truck: its items and business-wide ones first; only then move to another truck.
    const archived = new Set(data.trucks.filter((truck) => !truck.active).map((truck) => truck.id));
    const stillNeeded = sortByPriority(
      data.requirements.filter(
        (item) =>
          needsCopy(item, data.documents) &&
          (!item.truckId || !archived.has(item.truckId)) &&
          (selectedTruckId === 'all' || !item.truckId || item.truckId === selectedTruckId),
      ),
    );
    const next =
      stillNeeded.find((item) => !item.truckId || item.truckId === truckId) ??
      stillNeeded.find((item) => !truckId || item.truckId !== truckId);
    const nextTruck = next?.truckId ? data.trucks.find((truck) => truck.id === next.truckId) : undefined;
    const switchingTruck = !!next?.truckId && !!truckId && next.truckId !== truckId;
    return (
      <Screen header={<NavHeader onBack={() => navigation.goBack()} subtitle="Saved" title="Upload Document" />}>
        <View style={[styles.scanCard, { borderColor: colors.success, flexDirection: 'column', alignItems: 'flex-start' }]}>
          <Text style={[styles.pickTitle, { textAlign: 'left' }]}>Saved {savedTitle}</Text>
          {savedNeedsDate ? <Text style={styles.scanText}>Proof saved. Expiration is still needed; this item stays on your checklist.</Text> : null}
          <Text style={styles.scanText}>
            {next
              ? switchingTruck
                ? `That's everything for ${data.trucks.find((truck) => truck.id === truckId)?.name ?? 'this truck'}. Next up is ${nextTruck?.name}: ${next.title}.`
                : `Next most important${nextTruck && data.trucks.filter((truck) => truck.active).length > 1 ? ` for ${nextTruck.name}` : ''}: ${next.title}. Scan it now while you have your paperwork out?`
              : savedNeedsDate ? "Enter the expiration date when you have it." : "That's everything on your list. Nice work."}
          </Text>
        </View>
        {savedNeedsDate ? <Pressable accessibilityRole="button" onPress={() => navigation.replace('RequirementDetail', {requirementId:savedNeedsDate, confirmPossession:true})} style={styles.saveButton}><Text style={styles.saveText}>Enter expiration date</Text></Pressable> : null}
        {next ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.replace('UploadDocument', { requirementId: next.id })}
            style={styles.saveButton}
          >
            <Text style={styles.saveText}>
              {switchingTruck ? `Start on ${nextTruck?.name}` : `Scan next: ${next.title}`}
            </Text>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={styles.pickButton}>
          <Text style={styles.pickTitle}>Done for now</Text>
        </Pressable>
      </Screen>
    );
  }

  return (
    <Screen
      header={
        <NavHeader
          onBack={() => navigation.goBack()}
          subtitle={[
            requirement ? `Proof for ${requirement.title}` : replacing ? 'New version' : 'PDF or photo',
            data.trucks.filter((truck) => truck.active).length > 1
              ? data.trucks.find((truck) => truck.id === truckId)?.name ?? 'Whole business'
              : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          title="Upload Document"
        />
      }
    >
      {Platform.OS !== 'web' ? (
        <Pressable
          accessibilityRole="button"
          disabled={reading || busy}
          onPress={() => choose(canScanWithCamera ? 'scan' : 'camera')}
          style={[styles.pickButton, { borderStyle: 'solid', backgroundColor: colors.primary }]}
        >
          <Text style={[styles.pickTitle, { color: colors.onPrimary }]}>{file && /^(scan|photo)/.test(file.name) ? 'Scan again' : 'Scan document'}</Text>
          <Text style={[styles.pickMeta, { color: colors.onPrimary, opacity: 0.8 }]}>
            {canReadDocuments ? 'Point at the permit. We crop it and fill in the dates.' : 'Snap the permit, certificate or tag'}
          </Text>
        </Pressable>
      ) : null}
      <Pressable disabled={reading || busy} onPress={() => choose('file')} style={styles.pickButton}>
        <Text style={styles.pickTitle}>{file ? file.name : Platform.OS === 'web' ? 'Choose a PDF or photo' : 'Or choose a file'}</Text>
        <Text style={styles.pickMeta}>
          {file ? `${Math.max(1, Math.round(file.size / 1024))} KB • tap to change` : 'Permits, certificates, inspection reports, COIs'}
        </Text>
      </Pressable>

      {reading ? (
        <View style={styles.scanCard}>
          <ActivityIndicator color={colors.info} />
          <Text style={styles.scanText}>Reading the document…</Text>
        </View>
      ) : scanNote ? (
        <View style={[styles.scanCard, !scanNote.found.length && { borderColor: colors.warning }]}>
          <Text style={styles.scanText}>{scanNote.message}</Text>
        </View>
      ) : null}

      <Field label="Document name" onChangeText={setTitle} value={title} />

      <Text style={styles.label}>Type</Text>
      <View style={styles.chips}>
        {(applicationForm ? ['Other'] as const : pickableTypes).map((type) => (
          <FilterChip key={type} active={(applicationForm ? 'Other' : documentType) === type} label={type} onPress={() => setDocumentType(type)} />
        ))}
      </View>

      <Text style={styles.label}>Belongs to</Text>
      <View style={styles.chips}>
        <FilterChip active={!truckId} label="Whole business" onPress={() => setTruckId(undefined)} />
        {data.trucks.map((truck) => (
          <FilterChip key={truck.id} active={truckId === truck.id} label={truck.name} onPress={() => setTruckId(truck.id)} />
        ))}
      </View>

      {!applicationForm ? <>
      <DateField
        hint={fromScan.issue ? 'From the document. Check it matches.' : undefined}
        label="Issue date"
        onChange={(value) => {
          setFromScan((current) => ({ ...current, issue: false }));
          setIssueDate(value);
        }}
        value={issueDate}
      />
      <DateField
        hint={
          fromScan.expiration
            ? 'From the document. We use it for reminders, so check it matches.'
            : !expirationTouched && autoExpiration
            ? `Typical renewal estimate: ${autoExpiration}. Confirm the real date printed on your permit before entering it.`
            : 'The date printed on the document. We use it for reminders.'
        }
        label="Expiration date"
        onChange={(value) => {
          setFromScan((current) => ({ ...current, expiration: false }));
          setExpirationDate(value);
        }}
        value={expirationDate}
      />
      </> : null}
      {!applicationForm && proofOptions.length ? (
        <>
          <Text style={styles.label}>Counts as proof for</Text>
          <View style={styles.chips}>
            <FilterChip active={!linkedRequirementId} label="Nothing yet" onPress={() => setLinkedRequirementId(undefined)} />
            {proofOptions.map((item) => (
              <FilterChip
                key={item.id}
                active={linkedRequirementId === item.id}
                label={item.title}
                onPress={() => setLinkedRequirementId(item.id)}
              />
            ))}
          </View>
        </>
      ) : null}
      <Field label="Notes (optional)" multiline onChangeText={setNotes} value={notes} />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable disabled={busy || reading || (applicationForm && !!(requirement || replacing))} onPress={save} style={[styles.saveButton, (busy || reading || (applicationForm && !!(requirement || replacing))) && { opacity: 0.6 }]}>
        {busy ? <ActivityIndicator color={colors.textPrimary} /> : <Text style={styles.saveText}>{applicationForm ? (requirement || replacing ? "Upload separately as Other" : "Save application separately") : "Upload"}</Text>}
      </Pressable>
    </Screen>
  );
}

function Field({
  label,
  multiline,
  onChangeText,
  value,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  multiline?: boolean;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        multiline={multiline}
        onChangeText={onChangeText}
        placeholderTextColor={colors.textMuted}
        style={[styles.input, multiline && { minHeight: 80, textAlignVertical: 'top' }]}
        value={value}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  pickButton: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.info,
    borderRadius: 20,
    padding: 20,
    gap: 6,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  pickTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  pickMeta: { color: colors.textSecondary, fontSize: 13 },
  label: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    fontSize: 15,
  },
  error: { color: colors.danger, fontSize: 13 },
  scanCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.info,
    borderRadius: 16,
    padding: 14,
    backgroundColor: colors.surface,
  },
  scanText: { flex: 1, color: colors.textPrimary, fontSize: 14, lineHeight: 20 },
  saveButton: { backgroundColor: colors.primary, borderRadius: 18, paddingVertical: 16, alignItems: 'center' },
  saveText: { color: colors.onPrimary, fontSize: 16, fontWeight: '800' },
});
