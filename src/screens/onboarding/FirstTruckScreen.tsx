import { useNavigation } from '@react-navigation/native';
import { Pressable, Text, View } from 'react-native';
import { TruckForm } from '../../components/forms/TruckForm';
import { Screen } from '../../components/ui/Screen';
import { colors } from '../../constants/colors';
import { useAppState } from '../../core/AppProvider';

/** Setup step 2: one place to enter the truck, so nobody has to come back and fill it in later. */
export function FirstTruckScreen() {
  const navigation = useNavigation<any>();
  const { saveTruck } = useAppState();

  return (
    <Screen padded>
      <View style={{ gap: 8 }}>
        <Text style={{ color: colors.textPrimary, fontSize: 28, fontWeight: '800' }}>Add your first truck, trailer or restaurant</Text>
        <Text style={{ color: colors.textSecondary, fontSize: 15, lineHeight: 22 }}>
          Each one gets its own permits and inspections. For a truck, the VIN and plate let us match scanned documents to it. Got
          more than one? Add the rest later and switch between them at the top of the app.
        </Text>
      </View>
      <TruckForm
        onSave={(values, places) => {
          saveTruck(values, undefined, places);
          navigation.replace('QuickStart');
        }}
      />
      <Pressable accessibilityRole="button" onPress={() => navigation.replace('QuickStart')} style={{ alignSelf: 'center', padding: 8 }}>
        <Text style={{ color: colors.info, fontSize: 14, fontWeight: '600' }}>Skip for now</Text>
      </Pressable>
    </Screen>
  );
}
