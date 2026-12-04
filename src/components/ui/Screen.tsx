import { PropsWithChildren, ReactNode, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../../constants/colors';
import { useLocationBarShown } from './LocationBar';
import { createContext, useContext } from 'react';
import { Backdrop } from './Backdrop';

/** Tab screens share one backdrop drawn by the tab container; stack screens draw their own. */
export const InTabsContext = createContext(false);

type ScreenProps = PropsWithChildren<{
  header?: ReactNode;
  footer?: ReactNode;
  padded?: boolean;
}>;

export function Screen({ children, footer, header, padded = true }: ScreenProps) {
  // Under the location bar the top inset is already handled.
  const underBar = useLocationBarShown();
  const inTabs = useContext(InTabsContext);
  // Tab screens are see-through, so a tab that isn't showing must be hidden or it bleeds through.
  const focused = useFocusedIfInNavigator();
  return (
    <SafeAreaView edges={underBar ? [] : ['top']} style={[styles.safeArea, inTabs && { backgroundColor: 'transparent' }, inTabs && !focused && styles.hidden]}>
      {inTabs ? null : <Backdrop />}
      {header}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, padded && styles.padded, { paddingTop: underBar ? 20 : 8 }]}
      >
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

/**
 * Like useIsFocused, but safe outside navigation (the sign-in screen renders before any navigator exists).
 * useIsFocused throws there, which crashes a release build.
 */
function useFocusedIfInNavigator() {
  const navigation = useContext(NavigationContext);
  const [focused, setFocused] = useState(() => navigation?.isFocused() ?? true);
  useEffect(() => {
    if (!navigation) return;
    setFocused(navigation.isFocused());
    const offFocus = navigation.addListener('focus', () => setFocused(true));
    const offBlur = navigation.addListener('blur', () => setFocused(false));
    return () => {
      offFocus();
      offBlur();
    };
  }, [navigation]);
  return focused;
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  hidden: {
    opacity: 0,
  },
  content: {
    paddingBottom: 120,
  },
  padded: {
    paddingHorizontal: 20,
    gap: 16,
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    paddingTop: 12,
    backgroundColor: colors.backgroundElevated,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
});
