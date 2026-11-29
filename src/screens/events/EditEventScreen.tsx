import { useNavigation, useRoute } from '@react-navigation/native';
import { Switch, Text, View } from 'react-native';
import { useState } from 'react';
import {
  ErrorText,
  Field,
  Group,
  PrimaryButton,
  confirmAction,
  parseDateTime,
  toDateText,
  toTimeText,
} from '../../components/forms/FormFields';
import { FilterChip } from '../../components/ui/FilterChip';
import { NavHeader } from '../../components/ui/NavHeader';
import { Screen } from '../../components/ui/Screen';
import { colors } from '../../constants/colors';
import { useAppState } from '../../core/AppProvider';
import { newId } from '../../lib/workspace/createWorkspace';
import { EventRecord, EventStatus } from '../../types/models';

const statuses: EventStatus[] = ['Planned', 'Confirmed', 'Needs Documents', 'Ready', 'Complete'];

export function EditEventScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { data, saveRecord, deleteRecord } = useAppState();
  const existing = data.events.find((item) => item.id === route.params?.eventId);

  const [name, setName] = useState(existing?.name ?? '');
  const [location, setLocation] = useState(existing?.location ?? '');
  const [date, setDate] = useState(toDateText(existing?.startTime));
  const [time, setTime] = useState(existing ? toTimeText(existing.startTime) : '');
  const [endDate, setEndDate] = useState(toDateText(existing?.endTime));
  const [endTime, setEndTime] = useState(existing?.endTime ? toTimeText(existing.endTime) : '');
  const [truckIds, setTruckIds] = useState<string[]>(
    existing?.assignedTruckIds ?? data.trucks.filter((truck) => truck.active).slice(0, 1).map((truck) => truck.id),
  );
  const [status, setStatus] = useState<EventStatus>(existing?.status ?? 'Planned');
  const [coi, setCoi] = useState(existing?.insuranceCoiRequired ?? true);
  const [tempPermit, setTempPermit] = useState(existing?.temporaryPermitRequired ?? true);
  const [fireInspection, setFireInspection] = useState(existing?.fireInspectionRequired ?? false);
  const [setupTime, setSetupTime] = useState(existing?.setupTime ?? '');
  const [arrival, setArrival] = useState(existing?.arrivalInstructions ?? '');
  const [powerWater, setPowerWater] = useState(existing?.powerWaterRules ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const start = parseDateTime(date, time);
    const end = endDate || endTime ? parseDateTime(endDate || date, endTime) : null;
    if (!name.trim()) return setError('Give the event a name.');
    if (!start) return setError('Start date must be YYYY-MM-DD and time like 10:00 AM.');
    if ((endDate || endTime) && !end) return setError('End date must be YYYY-MM-DD and time like 6:00 PM.');
    const record: EventRecord = {
      id: existing?.id ?? newId('event'),
      businessId: data.business.id,
      name: name.trim(),
      organizerContactId: existing?.organizerContactId,
      location: location.trim(),
      startTime: start,
      endTime: end ?? start,
      assignedTruckIds: truckIds,
      status,
      notes: notes.trim(),
      vendorPacketUploaded: existing?.vendorPacketUploaded ?? false,
      insuranceCoiRequired: coi,
      temporaryPermitRequired: tempPermit,
      healthPermitRequired: existing?.healthPermitRequired ?? true,
      fireInspectionRequired: fireInspection,
      powerWaterRules: powerWater.trim(),
      arrivalInstructions: arrival.trim(),
      setupTime: setupTime.trim(),
      requiredDocuments: [
        'Health Permit',
        ...(coi ? (['Insurance COI'] as const) : []),
        ...(fireInspection ? (['Certificate'] as const) : []),
      ],
      deadlines: existing?.deadlines ?? [],
    };
    saveRecord('events', record);
    navigation.goBack();
  };

  const toggle = (label: string, value: boolean, onChange: (value: boolean) => void) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text style={{ color: colors.textPrimary, fontWeight: '600', flex: 1 }}>{label}</Text>
      <Switch
        onValueChange={onChange}
        thumbColor={colors.textPrimary}
        trackColor={{ false: colors.border, true: colors.success }}
        value={value}
      />
    </View>
  );

  return (
    <Screen
      header={
        <NavHeader onBack={() => navigation.goBack()} subtitle="Festival, market or private booking" title={existing ? 'Edit Event' : 'Add Event'} />
      }
    >
      <Field label="Event name" onChangeText={setName} value={name} />
      <Field label="Location" onChangeText={setLocation} value={location} />
      <Field label="Start date" onChangeText={setDate} placeholder="YYYY-MM-DD" value={date} />
      <Field label="Start time" onChangeText={setTime} placeholder="10:00 AM" value={time} />
      <Field label="End date (optional)" onChangeText={setEndDate} placeholder="YYYY-MM-DD" value={endDate} />
      <Field label="End time (optional)" onChangeText={setEndTime} placeholder="6:00 PM" value={endTime} />
      <Group label="Trucks working it">
        {data.trucks
          .filter((truck) => truck.active)
          .map((truck) => (
            <FilterChip
              key={truck.id}
              active={truckIds.includes(truck.id)}
              label={truck.name}
              onPress={() =>
                setTruckIds((current) =>
                  current.includes(truck.id) ? current.filter((id) => id !== truck.id) : [...current, truck.id],
                )
              }
            />
          ))}
      </Group>
      <Group label="Status">
        {statuses.map((item) => (
          <FilterChip key={item} active={status === item} label={item} onPress={() => setStatus(item)} />
        ))}
      </Group>
      {toggle('Organizer needs our insurance certificate', coi, setCoi)}
      {toggle('Needs a temporary event food permit', tempPermit, setTempPermit)}
      {toggle('Fire marshal inspects on site', fireInspection, setFireInspection)}
      <Field label="Setup time" onChangeText={setSetupTime} placeholder="Load in by 8:00 AM" value={setupTime} />
      <Field label="Arrival instructions" multiline onChangeText={setArrival} value={arrival} />
      <Field label="Power and water rules" multiline onChangeText={setPowerWater} value={powerWater} />
      <Field label="Notes" multiline onChangeText={setNotes} value={notes} />
      <ErrorText message={error} />
      <PrimaryButton label="Save event" onPress={save} />
      {existing ? (
        <PrimaryButton
          danger
          label="Delete event"
          onPress={() =>
            confirmAction('Delete this event?', () => {
              deleteRecord('events', existing.id);
              navigation.navigate('Events');
            })
          }
        />
      ) : null}
    </Screen>
  );
}
