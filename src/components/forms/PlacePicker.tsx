import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, tint } from '../../constants/colors';
import { cityPlace, countiesOf, countyLabel, countyPlace, stateName, US_STATES } from '../../lib/rules/places';
import { getRules } from '../../lib/rules/store';
import type { Jurisdiction } from '../../types/models';

type Props = {
  /** Counties and cities (states are added automatically elsewhere). */
  value: Jurisdiction[];
  onChange: (places: Jurisdiction[]) => void;
};

/** True when we have researched rules for this exact county or city, not just general guidance. */
export function isResearched(place: Jurisdiction) {
  return getRules().some(
    (rule) =>
      rule.status === 'published' &&
      rule.state === place.state &&
      ((place.type === 'county' && rule.county?.toLowerCase() === place.county?.toLowerCase()) ||
        (place.type === 'city' && rule.city?.toLowerCase() === place.city?.toLowerCase())),
  );
}

export function PlacePicker({ onChange, value }: Props) {
  const [state, setState] = useState(value[0]?.state ?? 'AL');
  const [choosingState, setChoosingState] = useState(false);
  const [stateQuery, setStateQuery] = useState('');
  const [query, setQuery] = useState('');

  const has = (place: Jurisdiction) => value.some((item) => item.id === place.id);
  const add = (place: Jurisdiction) => {
    if (!has(place)) onChange([...value, place]);
    setQuery('');
  };
  const remove = (place: Jurisdiction) => onChange(value.filter((item) => item.id !== place.id));

  // Places we've researched in this state, offered as one-tap picks.
  const quickPicks = useMemo(() => {
    const picks: Jurisdiction[] = [];
    for (const rule of getRules()) {
      if (rule.status !== 'published' || rule.state !== state) continue;
      if (rule.level === 'county' && rule.county) picks.push(countyPlace(state, rule.county));
      if (rule.level === 'city' && rule.city) picks.push(cityPlace(state, rule.city));
    }
    return picks.filter((place, index) => picks.findIndex((item) => item.id === place.id) === index);
  }, [state]);

  const text = query.trim();
  const countyMatches = text.length
    ? countiesOf(state)
        .filter((county) => county.toLowerCase().startsWith(text.toLowerCase().replace(/\s+(county|parish)$/i, '')))
        .slice(0, 5)
    : [];
  const exactCounty = countyMatches.some((county) => county.toLowerCase() === text.toLowerCase());
  const stateMatches = US_STATES.filter((item) =>
    `${item.name} ${item.code}`.toLowerCase().includes(stateQuery.trim().toLowerCase()),
  ).slice(0, 8);
  const missingCounty = value.some((place) => place.type === 'city') && !value.some((place) => place.type === 'county');

  return (
    <View style={{ gap: 12 }}>
      <Pressable accessibilityRole="button" onPress={() => setChoosingState((open) => !open)} style={styles.stateRow}>
        <Text style={styles.label}>State</Text>
        <Text style={styles.stateValue}>{stateName(state)} ▾</Text>
      </Pressable>
      {choosingState ? (
        <View style={{ gap: 8 }}>
          <TextInput
            accessibilityLabel="Search states"
            autoFocus
            onChangeText={setStateQuery}
            placeholder="Type a state"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            value={stateQuery}
          />
          <View style={styles.chips}>
            {stateMatches.map((item) => (
              <Pressable
                key={item.code}
                onPress={() => {
                  setState(item.code);
                  setChoosingState(false);
                  setStateQuery('');
                }}
                style={[styles.chip, item.code === state && styles.chipOn]}
              >
                <Text style={styles.chipText}>{item.name}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {quickPicks.length ? (
        <View style={styles.chips}>
          {quickPicks.map((place) => {
            const on = has(place);
            return (
              <Pressable
                accessibilityRole="button"
                key={place.id}
                onPress={() => (on ? remove(place) : add(place))}
                style={[styles.chip, on && styles.chipOn]}
              >
                <Text style={[styles.chipText, on && { color: colors.success }]}>{place.name}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <TextInput
        accessibilityLabel="Add a county or city"
        autoCapitalize="words"
        onChangeText={setQuery}
        placeholder={`Add a county or city in ${stateName(state)}`}
        placeholderTextColor={colors.textMuted}
        style={styles.input}
        value={query}
      />
      {text.length ? (
        <View style={styles.suggestions}>
          {countyMatches.map((county) => (
            <Pressable key={county} onPress={() => add(countyPlace(state, county))} style={styles.suggestion}>
              <Ionicons color={colors.info} name="map-outline" size={16} />
              <Text style={styles.suggestionText}>{countyLabel(state, county)}</Text>
            </Pressable>
          ))}
          {text.length >= 2 && !exactCounty ? (
            <Pressable onPress={() => add(cityPlace(state, text))} style={styles.suggestion}>
              <Ionicons color={colors.info} name="business-outline" size={16} />
              <Text style={styles.suggestionText}>Add the city of {text}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {value.length ? (
        <View style={{ gap: 6 }}>
          {value.map((place) => (
            <View key={place.id} style={styles.selected}>
              <Ionicons color={colors.success} name="checkmark-circle" size={18} />
              <View style={{ flex: 1 }}>
                <Text style={styles.selectedName}>{place.name}</Text>
                {!isResearched(place) ? <Text style={styles.selectedMeta}>General guidance until we research it</Text> : null}
              </View>
              <Pressable accessibilityLabel={`Remove ${place.name}`} hitSlop={10} onPress={() => remove(place)}>
                <Ionicons color={colors.textMuted} name="close" size={18} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      {missingCounty ? (
        <Text style={styles.hint}>Add the county too. Health permits usually come from the county.</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stateRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  stateValue: { color: colors.info, fontSize: 15, fontWeight: '700' },
  input: {
    backgroundColor: colors.backgroundElevated,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.textPrimary,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    fontSize: 15,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 8 },
  chipOn: { backgroundColor: tint('success', 0.08), borderColor: tint('success', 0.33) },
  chipText: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  suggestions: { borderWidth: 1, borderColor: colors.border, borderRadius: 16, overflow: 'hidden' },
  suggestion: { flexDirection: 'row', gap: 10, alignItems: 'center', padding: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  suggestionText: { color: colors.textPrimary, fontSize: 15 },
  selected: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  selectedName: { color: colors.textPrimary, fontSize: 15, fontWeight: '600' },
  selectedMeta: { color: colors.warning, fontSize: 12 },
  hint: { color: colors.warning, fontSize: 13 },
});
