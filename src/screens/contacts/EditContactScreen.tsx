import { useNavigation, useRoute } from '@react-navigation/native';
import { useState } from 'react';
import { ErrorText, Field, PrimaryButton, confirmAction } from '../../components/forms/FormFields';
import { NavHeader } from '../../components/ui/NavHeader';
import { Screen } from '../../components/ui/Screen';
import { useAppState } from '../../core/AppProvider';
import { newId } from '../../lib/workspace/createWorkspace';
import { Contact } from '../../types/models';

export function EditContactScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { data, saveRecord, deleteRecord } = useAppState();
  const existing = data.contacts.find((item) => item.id === route.params?.contactId);

  const [name, setName] = useState(existing?.name ?? '');
  const [organization, setOrganization] = useState(existing?.organization ?? '');
  const [role, setRole] = useState(existing?.role ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [email, setEmail] = useState(existing?.email ?? '');
  const [website, setWebsite] = useState(existing?.website ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    if (!name.trim() && !organization.trim()) return setError('Add a name or an organization.');
    const record: Contact = {
      id: existing?.id ?? newId('contact'),
      businessId: data.business.id,
      jurisdictionId: existing?.jurisdictionId,
      truckId: existing?.truckId,
      eventId: existing?.eventId,
      name: name.trim() || organization.trim(),
      organization: organization.trim(),
      role: role.trim(),
      phone: phone.trim(),
      email: email.trim() || undefined,
      address: existing?.address,
      website: website.trim() || undefined,
      notes: notes.trim(),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    saveRecord('contacts', record);
    navigation.goBack();
  };

  return (
    <Screen
      header={
        <NavHeader
          onBack={() => navigation.goBack()}
          subtitle="Inspector, health department, organizer"
          title={existing ? 'Edit Contact' : 'Add Contact'}
        />
      }
    >
      <Field label="Name" onChangeText={setName} value={name} />
      <Field label="Organization" onChangeText={setOrganization} placeholder="Hoover Fire Department" value={organization} />
      <Field label="Role" onChangeText={setRole} placeholder="Fire inspector" value={role} />
      <Field label="Phone" onChangeText={setPhone} value={phone} />
      <Field label="Email" onChangeText={setEmail} value={email} />
      <Field label="Website" onChangeText={setWebsite} value={website} />
      <Field label="Notes" multiline onChangeText={setNotes} value={notes} />
      <ErrorText message={error} />
      <PrimaryButton label="Save contact" onPress={save} />
      {existing ? (
        <PrimaryButton
          danger
          label="Delete contact"
          onPress={() =>
            confirmAction('Delete this contact?', () => {
              deleteRecord('contacts', existing.id);
              navigation.goBack();
            })
          }
        />
      ) : null}
    </Screen>
  );
}
