// Writes supabase/rules-seed.sql from the built-in rules. Upserts by id; the database keeps
// any newer version it already has.
import { writeFileSync } from 'fs';
import { seedRules } from '../src/lib/rules/seed';

const q = (value: unknown) =>
  value === undefined || value === null ? 'null' : `'${String(value).replace(/'/g, "''")}'`;
const arr = (value?: string[]) => (value?.length ? `array[${value.map(q).join(', ')}]::text[]` : 'null');

const rows = seedRules.map(
  (rule) =>
    `(${[
      q(rule.id), rule.version, q(rule.status), q(rule.level), q(rule.state), q(rule.county), q(rule.city), q(rule.appliesTo),
      arr(rule.when), arr(rule.replaces), arr(rule.units), q(rule.title), q(rule.description), q(rule.category), q(rule.requiredDocumentType),
      rule.renewalIntervalDays ?? 'null', q(rule.sourceAgency), q(rule.sourceContact), q(rule.sourceUrl), q(rule.verifiedOn),
    ].join(', ')})`,
);

const sql = `insert into public.rules (id, version, status, level, state, county, city, applies_to, conditions, replaces, units, title, description, category, required_document_type, renewal_interval_days, source_agency, source_contact, source_url, verified_on)
values
${rows.join(',\n')}
on conflict (id) do update set units = excluded.units where public.rules.units is distinct from excluded.units;

select count(*) as rules from public.rules;
`;
writeFileSync('supabase/rules-seed.sql', sql);
console.log(`wrote ${seedRules.length} rules`);
