import type { Jurisdiction } from '../../types/models';
import { mockData } from '../../data/mockData';
import usPlaces from './us-places.json';

const data = usPlaces as { states: Record<string, string>; counties: Record<string, string[]> };

export const US_STATES: Array<{ code: string; name: string }> = Object.entries(data.states)
  .map(([code, name]) => ({ code, name }))
  .sort((left, right) => left.name.localeCompare(right.name));

export function stateName(code: string) {
  return data.states[code] ?? code;
}

export function countiesOf(state: string): string[] {
  return data.counties[state] ?? [];
}

/** "Jefferson County", "Orleans Parish", "Anchorage" (Alaska boroughs keep their own names). */
export function countyLabel(state: string, county: string) {
  if (state === 'LA') return `${county} Parish`;
  if (state === 'AK') return county;
  return `${county} County`;
}

// The original launch places keep their ids so existing checklists stay linked.
const legacy: Jurisdiction[] = mockData.jurisdictions;

const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function statePlace(state: string): Jurisdiction {
  return (
    legacy.find((item) => item.type === 'state' && item.state === state) ?? {
      id: `us-${slug(state)}`,
      name: stateName(state),
      type: 'state',
      state,
      active: true,
    }
  );
}

export function countyPlace(state: string, county: string): Jurisdiction {
  return (
    legacy.find((item) => item.type === 'county' && item.state === state && item.county === county) ?? {
      id: `us-${slug(state)}-${slug(county)}-county`,
      name: `${countyLabel(state, county)}, ${state}`,
      type: 'county',
      state,
      county,
      active: true,
    }
  );
}

export function cityPlace(state: string, city: string, county?: string): Jurisdiction {
  const name = city.trim().replace(/\s+/g, ' ');
  return (
    legacy.find((item) => item.type === 'city' && item.state === state && item.city?.toLowerCase() === name.toLowerCase()) ?? {
      id: `us-${slug(state)}-${slug(name)}`,
      name: `${name}, ${state}`,
      type: 'city',
      state,
      county,
      city: name,
      active: true,
    }
  );
}

/** Adds the state for every county/city so state-level items (sales tax) are always included. */
export function withStates(places: Jurisdiction[]): Jurisdiction[] {
  const states = [...new Set(places.map((place) => place.state))];
  const result = [...places];
  for (const state of states) {
    if (!result.some((place) => place.type === 'state' && place.state === state)) result.unshift(statePlace(state));
  }
  return result;
}
