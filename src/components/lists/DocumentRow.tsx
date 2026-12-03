import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../constants/colors';
import { getDocumentStatus } from '../../lib/compliance';
import { formatDate } from '../../lib/dates';
import { DocumentRecord } from '../../types/models';
import { StatusBadge } from '../ui/StatusBadge';

type DocumentRowProps = {
  document: DocumentRecord;
  onPress: () => void;
  ownerLabel: string;
};

export function DocumentRow({ document, onPress, ownerLabel }: DocumentRowProps) {
  const status = getDocumentStatus(document);

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.row}>
      <View style={styles.iconWrap}>
        <Ionicons color={colors.info} name={document.mimeType.startsWith('image') ? 'image' : 'document'} size={18} />
      </View>
      <View style={styles.copy}>
        <Text style={styles.title}>{document.title}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <StatusBadge status={status} />
          <Text numberOfLines={1} style={[styles.meta, { flexShrink: 1 }]}>
            {[ownerLabel, document.expirationDate ? `Expires ${formatDate(document.expirationDate)}` : document.documentType]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
      </View>
      <Ionicons color={colors.textMuted} name="chevron-forward" size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.backgroundElevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  copy: {
    flex: 1,
    gap: 6,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  meta: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  trailing: {
    alignItems: 'flex-end',
  },
});
