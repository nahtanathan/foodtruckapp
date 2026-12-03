import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, tint } from '../../constants/colors';
import { useAppState } from '../../core/AppProvider';
import { getDocumentStatus } from '../../lib/compliance';
import { formatDate } from '../../lib/dates';
import type { DocumentRecord } from '../../types/models';

const KEY = 'dismissed-expired-v1';
const keyOf = (document: DocumentRecord) => `${document.id}:${document.expirationDate ?? ''}`;

/** Current documents that have expired and haven't been dismissed. Dismissing hides that copy only;
 * a different document expiring (or this one getting a new date) brings the banner back. */
export function useExpiredDocuments() {
  const { scopedDocuments } = useAppState();
  const [dismissed, setDismissed] = useState<string[] | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((value) => setDismissed(value ? (JSON.parse(value) as string[]) : []))
      .catch(() => setDismissed([]));
  }, []);

  const expired = useMemo(
    () =>
      scopedDocuments
        .filter((document) => document.isCurrent && getDocumentStatus(document) === 'Expired')
        .sort((left, right) => (left.expirationDate ?? '').localeCompare(right.expirationDate ?? '')),
    [scopedDocuments],
  );
  const visible = dismissed ? expired.filter((document) => !dismissed.includes(keyOf(document))) : [];

  const dismiss = useCallback(() => {
    const next = [...new Set([...(dismissed ?? []), ...visible.map(keyOf)])].slice(-200);
    setDismissed(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => undefined);
  }, [dismissed, visible]);

  return { expired: visible, dismiss };
}

export function ExpiredBanner({ documents, onDismiss }: { documents: DocumentRecord[]; onDismiss: () => void }) {
  const navigation = useNavigation<any>();
  const { data } = useAppState();
  if (!documents.length) return null;
  const first = documents[0]!;
  const truckName = (id?: string) => (id ? data.trucks.find((truck) => truck.id === id)?.name : undefined);
  const single = documents.length === 1;

  const open = () => {
    if (single && first.requirementId) navigation.navigate('UploadDocument', { requirementId: first.requirementId, replaceDocumentId: first.id });
    else if (single) navigation.navigate('DocumentDetail', { documentId: first.id });
    else navigation.navigate('MainTabs', { screen: 'Documents' });
  };

  return (
    <View accessibilityRole="alert" style={styles.banner}>
      <Ionicons color={colors.danger} name="alert-circle" size={22} />
      <Pressable accessibilityRole="button" onPress={open} style={{ flex: 1, gap: 2 }}>
        <Text style={styles.title}>
          {single ? `${first.title} expired ${formatDate(first.expirationDate)}` : `${documents.length} documents have expired`}
        </Text>
        <Text style={styles.body}>
          {single
            ? `${truckName(first.truckId) ? `${truckName(first.truckId)} · ` : ''}Renew it, then tap here to scan the new copy.`
            : documents
                .slice(0, 3)
                .map((document) => document.title)
                .join(', ') + (documents.length > 3 ? '…' : '')}
        </Text>
      </Pressable>
      <Pressable accessibilityLabel="Dismiss" accessibilityRole="button" hitSlop={12} onPress={onDismiss}>
        <Ionicons color={colors.textSecondary} name="close" size={20} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 4,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.danger,
    backgroundColor: tint('danger', 0.08),
  },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  body: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
});
