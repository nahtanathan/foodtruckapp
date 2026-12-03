import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '../constants/colors';
import { AppProvider } from './AppProvider';
import { ToastProvider } from '../components/ui/Toast';
import { RootNavigator } from '../navigation/RootNavigator';
import { applySavedAppearance } from '../lib/appearance';

export function AppShell() {
  const [queryClient] = useState(() => new QueryClient());
  useEffect(() => {
    void applySavedAppearance();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <AppProvider>
              <StatusBar style="auto" />
              <RootNavigator />
            </AppProvider>
          </ToastProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
