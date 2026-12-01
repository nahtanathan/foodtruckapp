import { useNavigation, useRoute } from '@react-navigation/native';
import { useState } from 'react';
import {
  ErrorText,
  Field,
  Group,
  PrimaryButton,
  confirmAction,
  parseDateTime,
  toDateText,
  toTime24Text,
} from '../../components/forms/FormFields';
import { DateField } from '../../components/forms/DateField';
import { FilterChip } from '../../components/ui/FilterChip';
import { NavHeader } from '../../components/ui/NavHeader';
import { Screen } from '../../components/ui/Screen';
import { useAppState } from '../../core/AppProvider';
import { newId } from '../../lib/workspace/createWorkspace';
import { Appointment, AppointmentStatus, AppointmentType } from '../../types/models';

const types: AppointmentType[] = ['Fire Inspection', 'Health Inspection', 'Business License', 'Event Check-In', 'Renewal'];
const statuses: AppointmentStatus[] = [
  'Appointment Requested',
  'Appointment Confirmed',
  'Inspection Completed',
  'Passed',
  'Failed',
  'Reinspection Needed',
  'Cancelled',
  'Missed',
];

export function EditAppointmentScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { data, saveRecord, deleteRecord, updateRequirement, selectedTruckId } = useAppState();

  const existing = data.appointments.find((item) => item.id === route.params?.appointmentId);
  const requirement = data.requirements.find(
    (item) => item.id === (route.params?.requirementId ?? existing?.requirementId),
  );

  const [title, setTitle] = useState(existing?.title ?? requirement?.title ?? '');
  const [type, setType] = useState<AppointmentType>(
    existing?.type ??
      (requirement?.category === 'Fire Inspection'
        ? 'Fire Inspection'
        : requirement?.category === 'Health Inspection'
          ? 'Health Inspection'
          : 'Fire Inspection'),
  );
  const [status, setStatus] = useState<AppointmentStatus>(existing?.status ?? 'Appointment Requested');
  const [truckId, setTruckId] = useState<string | undefined>(
    existing?.truckId ?? requirement?.truckId ?? (selectedTruckId !== 'all' ? selectedTruckId : undefined),
  );
  const [agency, setAgency] = useState(existing?.agency ?? requirement?.sourceAgency ?? '');
  const [location, setLocation] = useState(existing?.location ?? '');
  const [date, setDate] = useState(toDateText(existing?.startTime));
  const [time, setTime] = useState(existing ? toTime24Text(existing.startTime) : '09:00');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const start = parseDateTime(date, time);
    if (!start) return setError('Pick a date and time.');
    const record: Appointment = {
      id: existing?.id ?? newId('appt'),
      businessId: data.business.id,
      truckId,
      eventId: existing?.eventId,
      requirementId: requirement?.id,
      title: title.trim() || type,
      type,
      agency: agency.trim(),
      contactId: existing?.contactId,
      location: location.trim(),
      startTime: start,
      endTime: new Date(new Date(start).getTime() + 60 * 60 * 1000).toISOString(),
      status,
      notes: notes.trim(),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    saveRecord('appointments', record);
    if (requirement) {
      if (status === 'Passed') updateRequirement(requirement.id, { status: 'Complete', lastCompletedDate: start });
      else if (status === 'Failed' || status === 'Reinspection Needed') updateRequirement(requirement.id, { status: 'Reinspection Needed' });
      else if (['Missing', 'Unknown', 'Appointment Needed'].includes(requirement.status))
        updateRequirement(requirement.id, { status: 'In Progress', nextActionDate: start });
    }
    navigation.goBack();
  };

  return (
    <Screen
      header={
        <NavHeader
          onBack={() => navigation.goBack()}
          subtitle={requirement ? requirement.title : 'Inspection or agency visit'}
          title={existing ? 'Edit Appointment' : 'Schedule Appointment'}
        />
      }
    >
      <Field label="What is it? (optional)" onChangeText={setTitle} value={title} />
      <Group label="Type">
        {types.map((item) => (
          <FilterChip key={item} active={type === item} label={item} onPress={() => setType(item)} />
        ))}
      </Group>
      <DateField label="Date" onChange={setDate} value={date} />
      <DateField label="Time" mode="time" onChange={setTime} value={time} />
      <Group label="Truck">
        <FilterChip active={!truckId} label="Whole business" onPress={() => setTruckId(undefined)} />
        {data.trucks
          .filter((truck) => truck.active)
          .map((truck) => (
            <FilterChip key={truck.id} active={truckId === truck.id} label={truck.name} onPress={() => setTruckId(truck.id)} />
          ))}
      </Group>
      <Field label="Agency" onChangeText={setAgency} value={agency} />
      <Field label="Location" onChangeText={setLocation} value={location} />
      <Group label="Status">
        {(existing ? statuses : statuses.slice(0, 2)).map((item) => (
          <FilterChip key={item} active={status === item} label={item} onPress={() => setStatus(item)} />
        ))}
      </Group>
      <Field label="Notes" multiline onChangeText={setNotes} value={notes} />
      <ErrorText message={error} />
      <PrimaryButton label="Save appointment" onPress={save} />
      {existing ? (
        <PrimaryButton
          danger
          label="Delete appointment"
          onPress={() =>
            confirmAction('Delete this appointment?', () => {
              deleteRecord('appointments', existing.id);
              navigation.navigate('MainTabs', { screen: 'Calendar' });
            })
          }
        />
      ) : null}
    </Screen>
  );
}
