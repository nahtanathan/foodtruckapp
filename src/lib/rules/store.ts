import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../supabase/client';
import { seedRules } from './seed';
import type { Rule } from './types';

const CACHE_KEY = 'permit-rules-v1';

type RuleRow = {
  id: string;
  version: number;
  status: Rule['status'];
  level: Rule['level'];
  state: string | null;
  county: string | null;
  city: string | null;
  applies_to: Rule['appliesTo'];
  conditions: Rule['when'] | null;
  replaces: string[] | null;
  units: Rule['units'] | null;
  title: string;
  description: string;
  category: Rule['category'];
  required_document_type: Rule['requiredDocumentType'] | null;
  renewal_interval_days: number | null;
  source_agency: string;
  source_contact: string | null;
  source_url: string | null;
  verified_on: string | null;
};

export function fromRow(row: RuleRow): Rule {
  return {
    id: row.id,
    version: row.version,
    status: row.status,
    level: row.level,
    state: row.state ?? undefined,
    county: row.county ?? undefined,
    city: row.city ?? undefined,
    appliesTo: row.applies_to,
    when: row.conditions ?? undefined,
    replaces: row.replaces ?? undefined,
    units: row.units ?? undefined,
    title: row.title,
    description: row.description,
    category: row.category,
    requiredDocumentType: row.required_document_type ?? undefined,
    renewalIntervalDays: row.renewal_interval_days ?? undefined,
    sourceAgency: row.source_agency,
    sourceContact: row.source_contact ?? undefined,
    sourceUrl: row.source_url ?? undefined,
    verifiedOn: row.verified_on ?? undefined,
  };
}

/** Later versions win; the database can also retire a built-in rule. */
function merge(...sets: Rule[][]) {
  const byId = new Map<string, Rule>();
  for (const set of sets) {
    for (const rule of set) {
      const current = byId.get(rule.id);
      if (!current || rule.version >= current.version) byId.set(rule.id, rule);
    }
  }
  return [...byId.values()];
}

let current: Rule[] = seedRules;

/** The best rules available right now (built-in until the live copy has loaded). */
export function getRules() {
  return current;
}

/** Loads cached rules, then the live rules from the database. Never throws. */
export async function loadRules(): Promise<Rule[]> {
  try {
    const cached = await AsyncStorage.getItem(CACHE_KEY);
    if (cached) current = merge(seedRules, JSON.parse(cached) as Rule[]);
  } catch {
    // ignore a bad cache
  }
  if (!supabase) return current;
  try {
    const { data, error } = await supabase.from('rules').select('*').in('status', ['published', 'retired']);
    if (error || !data) return current;
    const live = (data as RuleRow[]).map(fromRow);
    current = merge(seedRules, live);
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(live)).catch(() => undefined);
  } catch {
    // offline: keep what we have
  }
  return current;
}
