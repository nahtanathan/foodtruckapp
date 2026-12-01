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
          subtitle={truck ? 'Edit existing truck' : 'Add new truck'}
          title={truck ? truck.name : 'Add Truck'}
        />
      }
    >
      <TruckForm
        initialTruck={truck}
        onSave={(values) => {
          const newId = saveTruck(values, truck?.id);
          if (!truck && newId) navigation.replace('QuickStart', { truckId: newId });
          else navigation.goBack();
        }}
      />
    </Screen>
  );
}
