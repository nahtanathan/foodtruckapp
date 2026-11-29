import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { ErrorText, Field, Group, PrimaryButton } from '../../components/forms/FormFields';
import { FilterChip } from '../../components/ui/FilterChip';
import { NavHeader } from '../../components/ui/NavHeader';
import { Screen } from '../../components/ui/Screen';
import { useAppState } from '../../core/AppProvider';
import { launchJurisdictions } from '../../lib/workspace/createWorkspace';

export function EditBusinessScreen() {
  const navigation = useNavigation<any>();
  const { data, updateBusiness, updateServiceArea } = useAppState();
  const [name, setName] = useState(data.business.name);
  const [phone, setPhone] = useState(data.business.phone ?? '');
  const [email, setEmail] = useState(data.business.email ?? '');
  const [address, setAddress] = useState(data.business.address ?? '');
  const [areas, setAreas] = useState<string[]>(data.businessJurisdictionIds);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    if (!name.trim()) return setError('Add your business name.');
    if (!areas.some((id) => id !== 'jur_1')) return setError('Pick at least one county or city where you operate.');
    updateBusiness({ name: name.trim(), phone: phone.trim(), email: email.trim(), address: address.trim() });
    const changed = areas.length !== data.businessJurisdictionIds.length || areas.some((id) => !data.businessJurisdictionIds.includes(id));
    if (changed) updateServiceArea(areas.includes('jur_1') ? areas : ['jur_1', ...areas]);
    navigation.goBack();
  };

  return (
    <Screen header={<NavHeader onBack={() => navigation.goBack()} subtitle="Name, contact and where you operate" title="Your business" />}>
      <Field label="Business name" onChangeText={setName} value={name} />
      <Field label="Phone" onChangeText={setPhone} value={phone} />
      <Field label="Email" onChangeText={setEmail} value={email} />
      <Field label="Address" onChangeText={setAddress} value={address} />
      <Group label="Where you operate (adding one adds its permits to your checklist)">
        {launchJurisdictions
          .filter((jurisdiction) => jurisdiction.id !== 'jur_1')
          .map((jurisdiction) => (
            <FilterChip
              key={jurisdiction.id}
              active={areas.includes(jurisdiction.id)}
              label={jurisdiction.name}
              onPress={() =>
                setAreas((current) =>
                  current.includes(jurisdiction.id) ? current.filter((id) => id !== jurisdiction.id) : [...current, jurisdiction.id],
                )
              }
            />
          ))}
      </Group>
      <ErrorText message={error} />
      <PrimaryButton label="Save" onPress={save} />
    </Screen>
  );
}
