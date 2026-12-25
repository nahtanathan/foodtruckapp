import { useNavigation, useRoute } from '@react-navigation/native';
import { TruckForm } from '../../components/forms/TruckForm';
import { NavHeader } from '../../components/ui/NavHeader';
import { Screen } from '../../components/ui/Screen';
import { useAppState } from '../../core/AppProvider';

export function EditTruckScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { data, saveTruck } = useAppState();

  const truck = data.trucks.find((item) => item.id === route.params?.truckId);

  return (
    <Screen
      header={
        <NavHeader
          onBack={() => navigation.goBack()}
          subtitle={truck ? 'Edit details' : 'Each one gets its own permits'}
          title={truck ? truck.name : 'Add truck, trailer or location'}
        />
      }
    >
      <TruckForm
        initialTruck={truck}
        onSave={(values, places) => {
          const newId = saveTruck(values, truck?.id, places);
          if (!truck && newId) navigation.replace('QuickStart', { truckId: newId });
          else if (truck) navigation.goBack();
        }}
      />
    </Screen>
  );
}
