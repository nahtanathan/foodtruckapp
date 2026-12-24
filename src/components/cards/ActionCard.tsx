import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, tint } from '../../constants/colors';

type ActionCardProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  prominent?: boolean;
};

export function ActionCard({ icon, label, onPress, prominent = false }: ActionCardProps) {
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.card, prominent && styles.prominent, pressed && { opacity: 0.8 }]}>
      <View style={[styles.iconWrap, prominent && { backgroundColor: tint('onPrimary', 0.12) }]}>
        <Ionicons color={prominent ? colors.onPrimary : colors.info} name={icon} size={18} />
      </View>
      <Text style={[styles.label, prominent && { color: colors.onPrimary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: '46%',
    minHeight: 88,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  prominent: { backgroundColor: colors.primary, borderColor: colors.primary },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: tint('info', 0.09),
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
});
