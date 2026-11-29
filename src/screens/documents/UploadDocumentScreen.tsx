import { useNavigation, useRoute } from '@react-navigation/native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { DateField, addDaysText, todayText } from '../../components/forms/DateField';
import { FilterChip } from '../../components/ui/FilterChip';
import { NavHeader } from '../../components/ui/NavHeader';
import { Screen } from '../../components/ui/Screen';
import { colors } from '../../constants/colors';
import { documentTypes } from '../../constants/statuses';
import { useAppState } from '../../core/AppProvider';
import { PickedFile, pickFile, takePhoto, uploadFile } from '../../lib/documents/storage';
import { newId } from '../../lib/workspace/createWorkspace';
import { DocumentType } from '../../types/models';

const pickableTypes = documentTypes.filter((type) => type !== 'PDF' && type !== 'Image');

function parseDate(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const date = new Date(`${trimmed}T12:00:00`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function UploadDocumentScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { data, addDocument, isDemo, userId, selectedTruckId } = useAppState();

  const requirement = data.requirements.find((item) => item.id === route.params?.requirementId);
  const replacing = data.documents.find((item) => item.id === route.params?.replaceDocumentId);

  const [title, setTitle] = useState(replacing?.title ?? requirement?.title ?? '');
  const [documentType, setDocumentType] = useState<DocumentType>(
    replacing?.documentType ?? requirement?.requiredDocumentType ?? 'Permit',
  );
  const [truckId, setTruckId] = useState<string | undefined>(
    replacing?.truckId ?? requirement?.truckId ?? (selectedTruckId !== 'all' ? selectedTruckId : undefined),
  );
  const renewalDays = requirement?.renewalIntervalDays;
  const [issueDate, setIssueDate] = useState(todayText());
  const [expirationTouched, setExpirationTouched] = useState(false);
  const [expirationInput, setExpirationInput] = useState('');
  const autoExpiration = useMemo(
    () => (renewalDays && issueDate ? addDaysText(issueDate, renewalDays) : ''),
    [issueDate, renewalDays],
  );
  const expirationDate = expirationTouched ? expirationInput : autoExpiration;
  const setExpirationDate = (value: string) => {
    setExpirationTouched(true);
    setExpirationInput(value);
  };
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<PickedFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choose = async (source: 'file' | 'camera' = 'file') => {
    setError(null);
    let picked: PickedFile | null = null;
    try {
      picked = source === 'camera' ? await takePhoto() : await pickFile();
    } catch (pickError) {
      setError(pickError instanceof Error ? pickError.message : 'Could not open that.');
      return;
    }
    if (picked) {
      setFile(picked);
      if (!title) setTitle(picked.name.replace(/\.[^.]+$/, ''));
    }
  };

  const save = async () => {
    if (isDemo || !userId) {
      setError('Sign in to upload documents.');
      return;
    }
    if (!file) {
      setError(Platform.OS === 'web' ? 'Choose a PDF or photo first.' : 'Take a photo or choose a file first.');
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
      const path = await uploadFile(userId, id, file);
      addDocument({
        id,
        businessId: data.business.id,
        truckId,
        requirementId: requirement?.id ?? replacing?.requirementId,
        eventId: replacing?.eventId,
        title: title.trim(),
        documentType,
        fileUrl: '',
        filePath: path,
        mimeType: file.mimeType,
        status: 'Valid',
        issueDate: issue,
        expirationDate: expiration,
        version: 1,
        isCurrent: true,
        uploadedBy: userId,
        notes: notes.trim(),
        createdAt: new Date().toISOString(),
      });
      navigation.goBack();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Upload failed. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      header={
        <NavHeader
          onBack={() => navigation.goBack()}
          subtitle={requirement ? `Proof for ${requirement.title}` : replacing ? 'New version' : 'PDF or photo'}
          title="Upload Document"
        />
      }
    >
      {Platform.OS !== 'web' ? (
        <Pressable onPress={() => choose('camera')} style={[styles.pickButton, { borderStyle: 'solid', backgroundColor: colors.primary }]}>
          <Text style={styles.pickTitle}>{file && file.name.startsWith('photo') ? 'Retake photo' : 'Take a photo'}</Text>
          <Text style={[styles.pickMeta, { color: colors.textPrimary }]}>Snap the permit, certificate or tag</Text>
        </Pressable>
      ) : null}
      <Pressable onPress={() => choose('file')} style={styles.pickButton}>
        <Text style={styles.pickTitle}>{file ? file.name : Platform.OS === 'web' ? 'Choose a PDF or photo' : 'Or choose a file'}</Text>
        <Text style={styles.pickMeta}>
          {file ? `${Math.max(1, Math.round(file.size / 1024))} KB • tap to change` : 'Permits, certificates, inspection reports, COIs'}
        </Text>
      </Pressable>

      <Field label="Document name" onChangeText={setTitle} value={title} />

      <Text style={styles.label}>Type</Text>
      <View style={styles.chips}>
        {pickableTypes.map((type) => (
          <FilterChip key={type} active={documentType === type} label={type} onPress={() => setDocumentType(type)} />
        ))}
      </View>

      <Text style={styles.label}>Belongs to</Text>
      <View style={styles.chips}>
        <FilterChip active={!truckId} label="Whole business" onPress={() => setTruckId(undefined)} />
        {data.trucks.map((truck) => (
          <FilterChip key={truck.id} active={truckId === truck.id} label={truck.name} onPress={() => setTruckId(truck.id)} />
        ))}
      </View>

      <DateField label="Issue date" onChange={setIssueDate} value={issueDate} />
      <DateField
        hint={
          !expirationTouched && autoExpiration
            ? `Filled in from the usual ${renewalDays === 182 ? '6-month' : '1-year'} cycle. Change it if your document says otherwise.`
            : 'The date printed on the document. We use it for reminders.'
        }
        label="Expiration date"
        onChange={setExpirationDate}
        value={expirationDate}
      />
      <Field label="Notes (optional)" multiline onChangeText={setNotes} value={notes} />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable disabled={busy} onPress={save} style={[styles.saveButton, busy && { opacity: 0.6 }]}>
        {busy ? <ActivityIndicator color={colors.textPrimary} /> : <Text style={styles.saveText}>Upload</Text>}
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
  saveButton: { backgroundColor: colors.primary, borderRadius: 18, paddingVertical: 16, alignItems: 'center' },
  saveText: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
});
