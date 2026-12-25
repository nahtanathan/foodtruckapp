import { StyleSheet, View } from 'react-native';
import { colors } from '../../constants/colors';

/** A quiet canvas; text, urgent states and actions carry the visual hierarchy. */
export function Backdrop() {
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]} />;
}
