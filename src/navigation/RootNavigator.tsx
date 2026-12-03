import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useEffect, useMemo } from 'react';
import { saveCopiesForOffline } from '../lib/documents/offline';
import { ActivityIndicator, View } from 'react-native';
import { AuthScreen } from '../screens/auth/AuthScreen';
import { DashboardScreen } from '../screens/dashboard/DashboardScreen';
import { ChecklistScreen } from '../screens/checklist/ChecklistScreen';
import { RequirementDetailScreen } from '../screens/checklist/RequirementDetailScreen';
import { DocumentsScreen } from '../screens/documents/DocumentsScreen';
import { DocumentDetailScreen } from '../screens/documents/DocumentDetailScreen';
import { UploadDocumentScreen } from '../screens/documents/UploadDocumentScreen';
import { EditAppointmentScreen } from '../screens/calendar/EditAppointmentScreen';
import { EditEventScreen } from '../screens/events/EditEventScreen';
import { PacketScreen } from '../screens/events/PacketScreen';
import { ShowPermitsScreen } from '../screens/documents/ShowPermitsScreen';
import { InspectionPrepScreen } from '../screens/checklist/InspectionPrepScreen';
import { EditContactScreen } from '../screens/contacts/EditContactScreen';
import { CalendarScreen } from '../screens/calendar/CalendarScreen';
import { AppointmentDetailScreen } from '../screens/calendar/AppointmentDetailScreen';
import { EventsScreen } from '../screens/events/EventsScreen';
import { EventDetailScreen } from '../screens/events/EventDetailScreen';
import { ContactsScreen } from '../screens/contacts/ContactsScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { ManageTrucksScreen } from '../screens/trucks/ManageTrucksScreen';
import { EditTruckScreen } from '../screens/trucks/EditTruckScreen';
import { EditBusinessScreen } from '../screens/settings/EditBusinessScreen';
import { FirstTruckScreen } from '../screens/onboarding/FirstTruckScreen';
import { LocationBar, LocationBarContext } from '../components/ui/LocationBar';
import { ExpiredBanner, useExpiredDocuments } from '../components/ui/ExpiredBanner';
import { SafeAreaView } from 'react-native-safe-area-context';
import { QuickStartScreen } from '../screens/onboarding/QuickStartScreen';
import { OnboardingScreen } from '../screens/onboarding/OnboardingScreen';
import { colors } from '../constants/colors';
import { useAppState } from '../core/AppProvider';
import { MainTabParamList, RootStackParamList } from './types';
import { makeNavigationTheme } from './theme';
import { Backdrop } from '../components/ui/Backdrop';
import { InTabsContext } from '../components/ui/Screen';
import { usePalette } from '../constants/colors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function MainTabs() {
  const { data } = useAppState();
  const showBar = data.trucks.filter((truck) => truck.active).length > 1;
  const { expired, dismiss } = useExpiredDocuments();
  const showTop = showBar || expired.length > 0;
  // Keep a copy of current permits on the phone so Show permits works with no signal.
  const currentFiles = data.documents.filter((document) => document.isCurrent && document.filePath).map((document) => `${document.id}:${document.version}`).join(',');
  useEffect(() => {
    const timer = setTimeout(() => void saveCopiesForOffline(data.documents), 3000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentFiles]);
  return (
    <InTabsContext.Provider value>
    <LocationBarContext.Provider value={showTop}>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Backdrop />
        {showTop ? (
          <SafeAreaView edges={['top']}>
            {showBar ? <LocationBar /> : null}
            <ExpiredBanner documents={expired} onDismiss={dismiss} />
          </SafeAreaView>
        ) : null}
        <MainTabNavigator />
      </View>
    </LocationBarContext.Provider>
    </InTabsContext.Provider>
  );
}

function MainTabNavigator() {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      safeAreaInsets={{ bottom: 0 }}
      screenOptions={({ route }) => ({
        headerShown: false,
        sceneStyle: { backgroundColor: 'transparent' },
        // Floating frosted bar, like the rest of the glass UI.
        tabBarStyle: {
          position: 'absolute',
          bottom: Math.max(insets.bottom - 6, 12),
          marginHorizontal: 16,
          height: 76,
          paddingTop: 8,
          paddingBottom: 12,
          paddingHorizontal: 4,
          borderRadius: 24,
          borderTopWidth: 0,
          borderWidth: 1,
          borderColor: palette.border,
          backgroundColor: palette.tabBar,
          shadowColor: palette.shadow,
          shadowOpacity: 0.12,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
          elevation: 8,
        },
        tabBarBackground: () => (
          <BlurView
            intensity={60}
            style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 24, overflow: 'hidden' }}
            tint={palette.scheme === 'dark' ? 'dark' : 'light'}
          />
        ),
        tabBarLabelPosition: 'below-icon',
        tabBarItemStyle: { paddingHorizontal: 0 },
        tabBarLabelStyle: { fontSize: 10.5, lineHeight: 14, fontWeight: '700', marginTop: 2 },
        tabBarActiveTintColor: palette.textPrimary,
        tabBarInactiveTintColor: palette.textMuted,
        tabBarIcon: ({ color, size }) => {
          const iconName = (() => {
            switch (route.name) {
              case 'Dashboard':
                return 'grid';
              case 'Calendar':
                return 'calendar';
              case 'Documents':
                return 'document-text';
              case 'Checklist':
                return 'checkmark-circle';
              case 'Settings':
                return 'settings';
            }
          })();

          return <Ionicons color={color} name={iconName} size={size} />;
        },
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Calendar" component={CalendarScreen} />
      <Tab.Screen name="Documents" component={DocumentsScreen} />
      <Tab.Screen name="Checklist" component={ChecklistScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const { scheme } = usePalette();
  const { data, hasCompletedOnboarding, justOnboarded, status } = useAppState();

  const initialRoute = useMemo(
    () => (!hasCompletedOnboarding ? 'Onboarding' : justOnboarded ? (data.trucks.length ? 'QuickStart' : 'FirstTruck') : 'MainTabs'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hasCompletedOnboarding],
  );

  if (status === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.info} size="large" />
      </View>
    );
  }

  if (status === 'signedOut') {
    return <AuthScreen />;
  }

  return (
    <NavigationContainer key={hasCompletedOnboarding ? 'app' : 'setup'} theme={makeNavigationTheme(scheme)}>
      <Stack.Navigator
        initialRouteName={initialRoute}
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        {!hasCompletedOnboarding ? <Stack.Screen name="Onboarding" component={OnboardingScreen} /> : null}
        {justOnboarded ? <Stack.Screen name="FirstTruck" component={FirstTruckScreen} /> : null}
        <Stack.Screen name="QuickStart" component={QuickStartScreen} />
        <Stack.Screen name="MainTabs" component={MainTabs} />
        <Stack.Screen name="RequirementDetail" component={RequirementDetailScreen} />
        <Stack.Screen name="DocumentDetail" component={DocumentDetailScreen} />
        <Stack.Screen name="UploadDocument" component={UploadDocumentScreen} />
        <Stack.Screen name="AppointmentDetail" component={AppointmentDetailScreen} />
        <Stack.Screen name="Events" component={EventsScreen} />
        <Stack.Screen name="EventDetail" component={EventDetailScreen} />
        <Stack.Screen name="Contacts" component={ContactsScreen} />
        <Stack.Screen name="ManageTrucks" component={ManageTrucksScreen} />
        <Stack.Screen name="EditBusiness" component={EditBusinessScreen} />
        <Stack.Screen name="EditTruck" component={EditTruckScreen} />
        <Stack.Screen name="EditAppointment" component={EditAppointmentScreen} />
        <Stack.Screen name="EditEvent" component={EditEventScreen} />
        <Stack.Screen name="EditContact" component={EditContactScreen} />
        <Stack.Screen name="Packet" component={PacketScreen} />
        <Stack.Screen name="ShowPermits" component={ShowPermitsScreen} />
        <Stack.Screen name="InspectionPrep" component={InspectionPrepScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
