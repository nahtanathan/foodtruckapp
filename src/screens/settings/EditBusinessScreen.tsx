import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { View } from 'react-native';
import { ErrorText, Field, Group, PrimaryButton } from '../../components/forms/FormFields';
import { PlacePicker } from '../../components/forms/PlacePicker';
import { NavHeader } from '../../components/ui/NavHeader';
import { Screen } from '../../components/ui/Screen';
import { useAppState } from '../../core/AppProvider';
import { Jurisdiction } from '../../types/models';

export function EditBusinessScreen() {
  const navigation = useNavigation<any>();
  const { data, updateBusiness, updateServiceArea } = useAppState();
  const [name, setName] = useState(data.business.name);
  const [phone, setPhone] = useState(data.business.phone ?? '');
  const [email, setEmail] = useState(data.business.email ?? '');
  const [address, setAddress] = useState(data.business.address ?? '');
  const initial = data.businessJurisdictionIds
    .map((id) => data.jurisdictions.find((place) => place.id === id))
    .filter((place): place is Jurisdiction => !!place && place.type !== 'state');
  const [areas, setAreas] = useState<Jurisdiction[]>(initial);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    if (!name.trim()) return setError('Add your business name.');
    if (!areas.length) return setError('Add at least one county or city where you operate.');
    updateBusiness({ name: name.trim(), phone: phone.trim(), email: email.trim(), address: address.trim() });
    const changed = areas.length !== initial.length || areas.some((place) => !initial.some((item) => item.id === place.id));
    if (changed) updateServiceArea(areas);
    navigation.goBack();
  };

  return (
    <Screen header={<NavHeader onBack={() => navigation.goBack()} subtitle="Name, contact and where you operate" title="Your business" />}>
      <Field label="Business name" onChangeText={setName} value={name} />
      <Field label="Phone" onChangeText={setPhone} value={phone} />
      <Field label="Email" onChangeText={setEmail} value={email} />
      <Field label="Address" onChangeText={setAddress} value={address} />
      <Group label="Where you operate (adding a place adds its permits to your checklist)">
        <View style={{ width: '100%' }}>
          <PlacePicker onChange={setAreas} value={areas} />
        </View>
      </Group>
      <ErrorText message={error} />
      <PrimaryButton label="Save" onPress={save} />
    </Screen>
  );
}
