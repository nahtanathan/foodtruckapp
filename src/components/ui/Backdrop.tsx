import { Image, StyleSheet } from 'react-native';
import { usePalette } from '../../constants/colors';

const sources = {
  light: require('../../../assets/backdrop-light.jpg'),
  dark: require('../../../assets/backdrop-dark.jpg'),
};

/** The soft color-wash behind every screen; the glass cards sit on top of it. */
export function Backdrop() {
  const { scheme } = usePalette();
  return <Image resizeMode="cover" source={sources[scheme]} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} />;
}
