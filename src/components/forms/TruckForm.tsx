import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, tint } from '../../constants/colors';
import { Ionicons } from '@expo/vector-icons';
import { Jurisdiction, Truck, UnitKind } from '../../types/models';
import { useAppState } from '../../core/AppProvider';
import { PlacePicker } from './PlacePicker';

type TruckFormProps = {
  initialTruck?: Truck;
  /** places: the county/city a restaurant sits in (its permits come from there). */
  onSave: (values: Partial<Truck>, places?: Jurisdiction[]) => void;
};

const KINDS: Array<{ kind: UnitKind; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
  { kind: 'truck', label: 'Food truck', icon: 'bus-outline' },
  { kind: 'trailer', label: 'Trailer', icon: 'trail-sign-outline' },
  { kind: 'restaurant', label: 'Restaurant or kitchen', icon: 'storefront-outline' },
];

export function unitIcon(kind?: UnitKind): keyof typeof Ionicons.glyphMap {
  return KINDS.find((item) => item.kind === (kind ?? 'truck'))?.icon ?? 'bus-outline';
}

export function TruckForm({ initialTruck, onSave }: TruckFormProps) {
  const [name, setName] = useState(initialTruck?.name ?? '');
  const [unitNumber, setUnitNumber] = useState(initialTruck?.unitNumber ?? '');
  const [vin, setVin] = useState(initialTruck?.vin ?? '');
  const [licensePlate, setLicensePlate] = useState(initialTruck?.licensePlate ?? '');
  const [notes, setNotes] = useState(initialTruck?.notes ?? '');
  const [active] = useState(initialTruck?.active ?? true);
  const { data } = useAppState();
  const [kind, setKind] = useState<UnitKind>(initialTruck?.kind ?? 'truck');
  const [address, setAddress] = useState(initialTruck?.address ?? '');
  const [places, setPlaces] = useState<Jurisdiction[]>(
    (initialTruck?.placeIds ?? [])
      .map((id) => data.jurisdictions.find((place) => place.id === id))
      .filter((place): place is Jurisdiction => !!place && place.type !== 'state'),
  );
  const [error, setError] = useState<string | null>(null);
  const fixed = kind === 'restaurant';

  const save = () => {
    if (!name.trim()) return setError(fixed ? 'Give this location a name.' : 'Give the truck a name.');
    if (fixed && !places.length) return setError('Add the county and city this location is in. Its permits come from there.');
    setError(null);
    onSave(
      fixed
        ? { name: name.trim(), kind, address: address.trim(), notes, active, unitNumber: '', vin: '', licensePlate: '' }
        : { name: name.trim(), kind, unitNumber, vin, licensePlate, notes, active },
      fixed ? places : undefined,
    );
  };

  return (
    <View style={styles.form}>
      <View style={styles.kinds}>
        {KINDS.map((item) => {
          const on = kind === item.kind;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              key={item.kind}
              onPress={() => setKind(item.kind)}
              style={[styles.kind, on && styles.kindOn]}
            >
              <Ionicons color={on ? colors.textPrimary : colors.textMuted} name={item.icon} size={22} />
              <Text style={[styles.kindText, on && { color: colors.textPrimary }]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Field label="Name (what you call it)" value={name} onChangeText={setName} />
      {fixed ? (
        <>
          <Field label="Street address (optional)" value={address} onChangeText={setAddress} />
          <Text style={styles.fieldLabel}>County and city it's in</Text>
          <PlacePicker onChange={setPlaces} value={places} />
        </>
      ) : (
        <>
          <Field label="Unit number (optional)" value={unitNumber} onChangeText={setUnitNumber} />
          <Field label="VIN (optional, helps match scanned permits)" value={vin} onChangeText={setVin} />
          <Field label="License plate (optional)" value={licensePlate} onChangeText={setLicensePlate} />
        </>
      )}
      <Field label="Notes (optional)" multiline value={notes} onChangeText={setNotes} />
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable accessibilityRole="button" onPress={save} style={styles.button}>
        <Text style={styles.buttonText}>{fixed ? 'Save location' : kind === 'trailer' ? 'Save trailer' : 'Save truck'}</Text>
      </Pressable>
    </View>
  );
}

type FieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  multiline?: boolean;
};

function Field({ label, multiline, onChangeText, value }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        multiline={multiline}
        onChangeText={onChangeText}
        placeholderTextColor={colors.textMuted}
        style={[styles.input, multiline && styles.inputMultiline]}
        value={value}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  kinds: { flexDirection: 'row', gap: 8 },
  kind: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  kindOn: { borderColor: colors.primary, backgroundColor: tint('primary', 0.13) },
  kindText: { color: colors.textMuted, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  error: { color: colors.danger, fontSize: 13 },
  form: {
    gap: 16,
  },
  field: {
    gap: 8,
  },
  fieldLabel: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 18,
    fontSize: 15,
  },
  inputMultiline: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  toggleLabel: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonText: {
    color: colors.onPrimary,
    fontSize: 15,
    fontWeight: '800',
  },
});
