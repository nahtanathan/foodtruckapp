import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { unitIcon } from '../../components/forms/TruckForm';
import { NavHeader } from '../../components/ui/NavHeader';
import { Screen } from '../../components/ui/Screen';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { colors, tint } from '../../constants/colors';
import { useAppState } from '../../core/AppProvider';
import { getDocumentStatus, getRequirementStatus } from '../../lib/compliance';
import { formatDate } from '../../lib/dates';
import { getPreview, Preview } from '../../lib/documents/offline';
import { buildPacket } from '../../lib/packet';
import type { DocumentRecord } from '../../types/models';

type Loaded = Preview | 'loading' | 'unavailable';
const previewKey = (doc: DocumentRecord) => JSON.stringify([doc.id, doc.version, doc.filePath]);

/** Everything on file for one unit, big and simple, for when an inspector or organizer asks to see it. */
export function ShowPermitsScreen() {
  useKeepAwake();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { data, selectedTruckId } = useAppState();
  const activeUnits = data.trucks.filter((truck) => truck.active);
  const [unitId, setUnitId] = useState<string | undefined>(
    route.params?.truckId ?? (selectedTruckId !== 'all' ? selectedTruckId : activeUnits[0]?.id),
  );
  const unit = data.trucks.find((truck) => truck.id === unitId);
  const packet = buildPacket(data, { truckId: unitId });

  const onFile = useMemo(() => {
    const seen = new Set<string>();
    return packet.requirements
      .map((requirement) => ({ requirement, document: packet.docFor(requirement.id) }))
      .filter((entry): entry is { requirement: typeof entry.requirement; document: DocumentRecord } => {
        if (!entry.document || seen.has(entry.document.id)) return false;
        seen.add(entry.document.id);
        return true;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, unitId]);
  const missing = packet.requirements.filter((requirement) => !packet.docFor(requirement.id));

  const [previews, setPreviews] = useState<Record<string, Loaded>>({});
  const pending = useRef(new Map<string, Promise<Preview>>());
  const [viewing, setViewing] = useState<{ document: DocumentRecord; preview: Preview } | null>(null);

  useEffect(() => {
    let live = true;
    for (const { document } of onFile) {
      const key = previewKey(document);
      if (previews[key] && previews[key] !== 'loading' && previews[key] !== 'unavailable') continue;
      setPreviews((current) => ({ ...current, [key]: 'loading' }));
      let request = pending.current.get(key);
      if (!request) {
        request = getPreview(document);
        pending.current.set(key, request);
        void request.catch(() => {
          if (pending.current.get(key) === request) pending.current.delete(key);
        });
      }
      // A new truck selection subscribes to the existing request again even if
      // the first effect was cleaned up. A late response cannot affect another version.
      void request
        .then((preview) => { if (live) setPreviews((current) => ({ ...current, [key]: preview })); })
        .catch(() => { if (live) setPreviews((current) => ({ ...current, [key]: 'unavailable' })); });
    }
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onFile]);

  const openFull = async (preview: Preview) => {
    if (!preview.fileUri) return;
    if (Platform.OS === 'web') {
      window.open(preview.fileUri, '_blank');
      return;
    }
    if (preview.isPdf) {
      const Sharing = require('expo-sharing') as typeof import('expo-sharing');
      await Sharing.shareAsync(preview.fileUri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
    } else {
      await Linking.openURL(preview.fileUri).catch(() => undefined);
    }
  };

  return (
    <Screen header={<NavHeader onBack={() => navigation.goBack()} subtitle="Screen stays on while this is open" title="Show permits" />}>
      {activeUnits.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {activeUnits.map((truck) => {
            const on = truck.id === unitId;
            return (
              <Pressable
                accessibilityLabel={truck.name}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                key={truck.id}
                onPress={() => setUnitId(truck.id)}
                style={[styles.chip, on && styles.chipOn]}
              >
                <Ionicons color={on ? colors.onPrimary : colors.textSecondary} name={unitIcon(truck.kind)} size={15} />
                <Text style={[styles.chipText, on && { color: colors.onPrimary }]}>{truck.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      <View style={styles.idCard}>
        <Text style={styles.business}>{data.business.legalName || data.business.name}</Text>
        {unit ? (
          <Text style={styles.unitLine}>
            {[unit.name, unit.licensePlate && `Plate ${unit.licensePlate}`, unit.vin && `VIN ${unit.vin}`].filter(Boolean).join('  ·  ')}
          </Text>
        ) : null}
        {unit?.address ? <Text style={styles.unitLine}>{unit.address}</Text> : null}
        <Text style={styles.count}>
          {onFile.length} document{onFile.length === 1 ? '' : 's'} on file
        </Text>
      </View>

      {onFile.length === 0 ? (
        <Text style={styles.empty}>Nothing uploaded for this {unit?.kind === 'restaurant' ? 'location' : 'unit'} yet. Scan a permit and it will show up here.</Text>
      ) : null}

      {onFile.map(({ document }) => {
        const loaded = previews[previewKey(document)];
        const preview = loaded && typeof loaded === 'object' ? loaded : null;
        return (
          <Pressable
            accessibilityLabel={`Open ${document.title}`}
            accessibilityRole="button"
            disabled={!preview?.fileUri}
            key={document.id}
            onPress={() => preview && setViewing({ document, preview })}
            style={styles.permit}
          >
            <View style={styles.permitHead}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={styles.permitTitle}>{document.title}</Text>
                <StatusBadge status={getDocumentStatus(document)} />
              </View>
              {document.expirationDate ? (
                <View style={styles.expires}>
                  <Text style={styles.expiresLabel}>Expires</Text>
                  <Text style={styles.expiresDate}>{formatDate(document.expirationDate)}</Text>
                </View>
              ) : null}
            </View>
            <View style={[styles.previewBox, !preview?.imageUri && loaded !== 'loading' && styles.previewBoxSmall]}>
              {loaded === 'loading' ? (
                <ActivityIndicator color={colors.textMuted} />
              ) : preview?.imageUri ? (
                <Image resizeMode="contain" source={{ uri: preview.imageUri }} style={styles.previewImage} />
              ) : (
                <View style={styles.previewEmpty}>
                  <Ionicons color={colors.textMuted} name={loaded === 'unavailable' ? 'cloud-offline-outline' : 'document-text-outline'} size={28} />
                  <Text style={styles.previewText}>
                    {loaded === 'unavailable'
                      ? 'Copy not saved on this phone yet. Open this screen once with signal.'
                      : preview?.fileUri
                        ? 'Tap to open the file'
                        : 'No file attached'}
                  </Text>
                </View>
              )}
            </View>
          </Pressable>
        );
      })}

      {missing.length ? (
        <View style={styles.missing}>
          <Text style={styles.missingTitle}>Not on file yet</Text>
          {missing.map((requirement) => (
            <View key={requirement.id} style={styles.missingRow}>
              <Text style={styles.missingText}>{requirement.title}</Text>
              <StatusBadge status={getRequirementStatus(requirement)} />
            </View>
          ))}
        </View>
      ) : null}

      <Modal animationType="fade" onRequestClose={() => setViewing(null)} transparent={false} visible={!!viewing}>
        <SafeAreaView style={styles.viewer}>
          <View style={styles.viewerBar}>
            <Text numberOfLines={1} style={styles.viewerTitle}>
              {viewing?.document.title}
            </Text>
            <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={() => setViewing(null)} style={styles.viewerClose}>
              <Ionicons color="#FFFFFF" name="close" size={22} />
            </Pressable>
          </View>
          {viewing?.preview.imageUri ? (
            <ScrollView
              centerContent
              contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
              maximumZoomScale={4}
              minimumZoomScale={1}
            >
              <Image resizeMode="contain" source={{ uri: viewing.preview.imageUri }} style={styles.viewerImage} />
            </ScrollView>
          ) : (
            <View style={{ flex: 1 }} />
          )}
          {viewing?.preview.isPdf ? (
            <Pressable accessibilityRole="button" onPress={() => viewing && void openFull(viewing.preview)} style={styles.viewerButton}>
              <Text style={styles.viewerButtonText}>
                Open full PDF{viewing.preview.pages && viewing.preview.pages > 1 ? ` (${viewing.preview.pages} pages)` : ''}
              </Text>
            </Pressable>
          ) : null}
        </SafeAreaView>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.textSecondary, fontSize: 14, fontWeight: '700' },
  idCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 24,
    padding: 20,
    gap: 6,
  },
  business: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
  unitLine: { color: colors.textSecondary, fontSize: 15, lineHeight: 21 },
  count: { color: colors.success, fontSize: 14, fontWeight: '700', marginTop: 4 },
  empty: { color: colors.textSecondary, fontSize: 15, lineHeight: 22 },
  permit: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 24,
    padding: 16,
    gap: 14,
  },
  permitHead: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  permitTitle: { color: colors.textPrimary, fontSize: 18, fontWeight: '800', lineHeight: 23 },
  expires: { alignItems: 'flex-end' },
  expiresLabel: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  expiresDate: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  previewBox: {
    height: 240,
    borderRadius: 16,
    backgroundColor: tint('textPrimary', 0.04),
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  previewBoxSmall: { height: 110 },
  previewImage: { width: '100%', height: '100%' },
  previewEmpty: { alignItems: 'center', gap: 8, paddingHorizontal: 24 },
  previewText: { color: colors.textMuted, fontSize: 13, textAlign: 'center', lineHeight: 18 },
  missing: {
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: 20,
    padding: 16,
    gap: 10,
  },
  missingTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  missingRow: { flexDirection: 'row', alignItems: 'center', gap: 10, justifyContent: 'space-between' },
  missingText: { color: colors.textSecondary, fontSize: 14, flex: 1 },
  viewer: { flex: 1, backgroundColor: '#05080F' },
  viewerBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 12 },
  viewerTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', flex: 1 },
  viewerClose: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerImage: { width: '100%', height: '100%', minHeight: 500 },
  viewerButton: {
    margin: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: 'center',
  },
  viewerButtonText: { color: '#0F1B2D', fontSize: 16, fontWeight: '700' },
});
