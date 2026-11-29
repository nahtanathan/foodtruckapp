import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { DocumentRow } from '../../components/lists/DocumentRow';
import { FilterChip } from '../../components/ui/FilterChip';
import { Screen } from '../../components/ui/Screen';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { TruckSwitcher } from '../../components/ui/TruckSwitcher';
import { colors } from '../../constants/colors';
import { useAppState } from '../../core/AppProvider';
import { getDocumentStatus, isDone, needsExpirationDate, sortByPriority } from '../../lib/compliance';

const filters = ['All', 'Valid', 'Expiring Soon', 'Missing', 'Expired', 'Photos', 'PDFs'] as const;

export function DocumentsScreen() {
  const navigation = useNavigation<any>();
  const { data, scopedDocuments, scopedRequirements, selectedTruckId, setSelectedTruckId } = useAppState();
  const [activeFilter, setActiveFilter] = useState<(typeof filters)[number]>('All');
  const [query, setQuery] = useState('');

  const filteredDocuments = useMemo(
    () =>
      scopedDocuments.filter((document) => {
        if (!document.isCurrent) return false; // older versions live in each document's history
        const status = getDocumentStatus(document);
        const matchesQuery =
          document.title.toLowerCase().includes(query.toLowerCase()) ||
          document.documentType.toLowerCase().includes(query.toLowerCase());
        const matchesFilter =
          activeFilter === 'All'
            ? true
            : activeFilter === 'Photos'
              ? document.mimeType.startsWith('image')
              : activeFilter === 'PDFs'
                ? document.mimeType === 'application/pdf'
                : activeFilter === 'Missing'
                  ? document.status === 'Missing'
                  : status === activeFilter;

        return matchesQuery && matchesFilter;
      }),
    [activeFilter, query, scopedDocuments],
  );

  // Paperwork still to get: not done yet, or marked done without a copy on file.
  const missingDocPlaceholders = sortByPriority(
    scopedRequirements
      .filter((requirement) => requirement.requiredDocumentType && requirement.status !== 'Not Applicable')
      .filter((requirement) => !isDone(requirement) || needsExpirationDate(requirement))
      .filter((requirement) => !scopedDocuments.some((document) => document.isCurrent && document.requirementId === requirement.id)),
  );
  return (
    <Screen>
      <View style={styles.hero}>
        <Text style={styles.title}>Documents</Text>
        <Text style={styles.subtitle}>Permits, certificates, photos and insurance, organized by truck.</Text>
        <TruckSwitcher
          onSelect={setSelectedTruckId}
          selectedTruckId={selectedTruckId}
          trucks={data.trucks}
        />
      </View>

      <TextInput
        accessibilityLabel="Search documents"
        onChangeText={setQuery}
        placeholder="Search documents"
        placeholderTextColor={colors.textMuted}
        style={styles.search}
        value={query}
      />

      <View style={styles.filterRow}>
        {filters.map((filter) => (
          <FilterChip key={filter} active={filter === activeFilter} label={filter} onPress={() => setActiveFilter(filter)} />
        ))}
      </View>

      <Pressable onPress={() => navigation.navigate('UploadDocument')} style={styles.primaryButton}>
        <Text style={styles.primaryButtonText}>Scan or upload a document</Text>
      </Pressable>

      {filteredDocuments.length ? (
        <SectionHeader title="Your documents" caption={`${filteredDocuments.length} on file`} />
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>{query || activeFilter !== 'All' ? 'Nothing matches' : 'No documents yet'}</Text>
          <Text style={styles.emptyBody}>
            {query || activeFilter !== 'All'
              ? 'Try a different search or filter.'
              : 'Scan your permits and certificates. We read the dates and remind you before they expire.'}
          </Text>
        </View>
      )}
      {filteredDocuments.map((document) => (
        <DocumentRow
          key={document.id}
          document={document}
          onPress={() => navigation.navigate('DocumentDetail', { documentId: document.id })}
          ownerLabel={
            document.eventId
              ? 'Event'
              : document.truckId
                ? data.trucks.find((truck) => truck.id === document.truckId)?.name ?? 'Truck'
                : 'Business-wide'
          }
        />
      ))}

      {missingDocPlaceholders.length ? (
        <SectionHeader title={`Still needed (${missingDocPlaceholders.length})`} caption="Tap one to scan or upload it." />
      ) : null}
      {missingDocPlaceholders.map((requirement) => (
        <Pressable
          key={requirement.id}
          onPress={() => navigation.navigate('UploadDocument', { requirementId: requirement.id })}
          style={styles.placeholderCard}
        >
          <Text style={styles.placeholderTitle}>{requirement.title}</Text>
          <Text style={styles.placeholderBody}>
            {isDone(requirement) ? 'You have it. Add a copy so we can track the date' : `Needed: ${requirement.requiredDocumentType}`}
          </Text>
        </Pressable>
      ))}

    </Screen>
  );
}

const styles = StyleSheet.create({
  emptyCard: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 20, padding: 18, gap: 6 },
  emptyTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
  emptyBody: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
  hero: {
    gap: 10,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 30,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
  },
  search: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    color: colors.textPrimary,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 15,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '800',
  },
  placeholderCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: 20,
    padding: 16,
    gap: 6,
  },
  placeholderTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  placeholderBody: {
    color: colors.warning,
    fontSize: 13,
    fontWeight: '600',
  },
});
