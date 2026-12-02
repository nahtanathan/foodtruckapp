import { buildRequirements, selectRules, syncRequirements } from '../src/lib/rules/engine';
import { cityPlace, countyPlace, statePlace, withStates } from '../src/lib/rules/places';
import { seedRules } from '../src/lib/rules/seed';
import type { AppSeed, QuestionnaireAnswers } from '../src/types/models';

let fails = 0;
const U = (...ids: string[]) => ids.map((id) => ({ id, kind: 'mobile' as const }));
const ok = (name: string, cond: boolean, detail = '') => {
  if (!cond) fails++;
  console.log(cond ? 'ok  ' : 'FAIL', name, cond ? '' : detail);
};
const answers: QuestionnaireAnswers = {
  usePropane: true, useGenerator: true, fryFood: false, hoodSystem: true, fireSuppressionSystem: true, multipleCities: true,
  temporaryEvents: true, commissaryKitchen: true, employees: false, prepackagedOnly: false, eventPermits: true, insuranceCoiForEvents: true,
};

// George: Hoover, Jefferson County
const george = withStates([countyPlace('AL', 'Jefferson'), cityPlace('AL', 'Hoover')]);
const g = buildRequirements(seedRules, 'b1', U('t1', 't2'), george, answers);
const titles = g.map((r) => `${r.title}${r.truckId ? ' [' + r.truckId + ']' : ''}`);
ok('george has Jefferson permit per truck', titles.includes('Jefferson County mobile food permit [t1]') && titles.includes('Jefferson County mobile food permit [t2]'), titles.join(' | '));
ok('george Hoover permit per truck', titles.includes('Hoover mobile food permit [t2]'));
ok('george Hoover license per truck', titles.includes('Hoover business license [t1]'));
ok('george Hoover fire verified', !!g.find((r) => r.title === 'Hoover fire inspection')?.lastVerifiedAt);
ok('no generic city items for Hoover', !titles.some((t) => t.includes('mobile vendor permit (if required)') || t === 'Hoover fire inspection (generic)'));
ok('AL sales tax not generic', titles.includes('Alabama sales tax account') && !titles.some((t) => t.includes('sales tax registration')));
ok('Jefferson temp events replaces generic', g.filter((r) => r.title === 'Temporary event permits').length === 1 && !!g.find((r) => r.title === 'Temporary event permits')?.sourceContact);
ok('AL commissary', g.filter((r) => r.title === 'Commissary agreement').length === 1 && !!g.find((r) => r.title === 'Commissary agreement')?.lastVerifiedAt);

// Anywhere: Columbus, Franklin County, Ohio
const ohio = withStates([countyPlace('OH', 'Franklin'), cityPlace('OH', 'Columbus')]);
const o = buildRequirements(seedRules, 'b2', U('t1'), ohio, answers).map((r) => r.title);
ok('ohio generic county permit', o.includes('Franklin County mobile food permit'), o.join(' | '));
ok('ohio sales tax', o.includes('Ohio sales tax registration'));
ok('ohio city items', o.includes('Columbus business license') && o.includes('Columbus fire inspection') && o.includes('Columbus mobile vendor permit (if required)'));
ok('ohio not verified', buildRequirements(seedRules, 'b2', U('t1'), ohio, answers).filter((r) => r.title.startsWith('Franklin')).every((r) => !r.lastVerifiedAt));
const la = buildRequirements(seedRules, 'b3', U('t1'), withStates([countyPlace('LA', 'Orleans')]), answers).map((r) => r.title);
ok('louisiana parish label', la.includes('Orleans Parish mobile food permit'), la.join(' | '));

// Shelby county non-Jefferson AL county gets AL template
const al = buildRequirements(seedRules, 'b4', U('t1'), withStates([countyPlace('AL', 'Tuscaloosa')]), answers).map((r) => r.title);
ok('AL other county template', al.includes('Tuscaloosa County food service permit'), al.join(' | '));

// Sync: legacy workspace (no ruleKeys), Hoover permit was business-wide before
const legacyReqs = [
  { id: 'r1', businessId: 'b1', title: 'Jefferson County mobile food permit', truckId: 't1', status: 'Valid', category: 'Health Inspection', description: '', notes: '', createdAt: '', updatedAt: '', appliesTo: 'truck', sourceAgency: '', expirationDate: '2027-06-30T00:00:00Z' },
  { id: 'r2', businessId: 'b1', title: 'Hoover mobile food permit', status: 'Complete', category: 'City License', description: 'old', notes: '', createdAt: '', updatedAt: '', appliesTo: 'business', sourceAgency: '' },
  { id: 'r3', businessId: 'b1', title: 'My custom thing', status: 'Missing', category: 'Startup', description: '', notes: '', createdAt: '', updatedAt: '', appliesTo: 'business', sourceAgency: '' },
] as any[];
const data = {
  business: { id: 'b1' }, trucks: [{ id: 't1', active: true }], jurisdictions: george,
  businessJurisdictionIds: george.map((p) => p.id), questionnaire: answers, requirements: legacyReqs,
} as unknown as AppSeed;
const s1 = syncRequirements(data, seedRules);
const r1 = s1.requirements.find((r) => r.id === 'r1')!;
ok('sync keeps status + date', r1.status === 'Valid' && r1.expirationDate === '2027-06-30T00:00:00Z' && !!r1.ruleKey);
const r2 = s1.requirements.find((r) => r.id === 'r2')!;
ok('sync moves Hoover permit to truck, keeps Complete', r2.truckId === 't1' && r2.status === 'Complete' && r2.description.includes('$300'), JSON.stringify(r2));
ok('sync leaves custom item', s1.requirements.find((r) => r.id === 'r3')!.status === 'Missing' && !s1.requirements.find((r) => r.id === 'r3')!.ruleKey);
ok('sync adds Hoover business license', s1.requirements.some((r) => r.title === 'Hoover business license' && r.truckId === 't1'));
// Second sync = no changes
const s2 = syncRequirements({ ...data, requirements: s1.requirements } as AppSeed, seedRules);
ok('second sync is a no-op', s2.changes.length === 0, JSON.stringify(s2.changes));
// Rule update flows in
const bumped = seedRules.map((r) => (r.id === 'al-hoover-truck-permit' ? { ...r, version: 2, description: 'Now $350.' } : r));
const s3 = syncRequirements({ ...data, requirements: s1.requirements } as AppSeed, bumped);
ok('updated rule reported', s3.changes.some((c) => c.kind === 'updated' && c.title === 'Hoover mobile food permit') && s3.requirements.find((r) => r.id === 'r2')!.description === 'Now $350.' && s3.requirements.find((r) => r.id === 'r2')!.status === 'Complete');
// Removing Hoover retires its open items
const noHoover = { ...data, businessJurisdictionIds: data.businessJurisdictionIds.filter((id) => !george.find((p) => p.id === id && p.type === 'city')), requirements: s1.requirements } as AppSeed;
const s4 = syncRequirements(noHoover, seedRules);
ok('removed city retires open items, keeps done', s4.requirements.find((r) => r.title === 'Hoover business license')!.status === 'Not Applicable' && s4.requirements.find((r) => r.id === 'r2')!.status === 'Complete');
// New county rule replacing generic keeps progress
const tusc = withStates([countyPlace('AL', 'Tuscaloosa')]);
const tData = { business: { id: 'b' }, trucks: [{ id: 't1', active: true }], jurisdictions: tusc, businessJurisdictionIds: tusc.map((p) => p.id), questionnaire: answers, requirements: buildRequirements(seedRules, 'b', U('t1'), tusc, answers) } as unknown as AppSeed;
tData.requirements.find((r) => r.title === 'Tuscaloosa County food service permit')!.status = 'Valid';
const specific = [...seedRules, { ...seedRules.find((r) => r.id === 'al-jefferson-health-permit')!, id: 'al-tuscaloosa-health-permit', county: 'Tuscaloosa', title: 'Tuscaloosa County mobile food permit' }];
const s5 = syncRequirements(tData, specific);
const t = s5.requirements.filter((r) => r.title.startsWith('Tuscaloosa'));
ok('researched county replaces template, keeps Valid', t.length === 1 && t[0]!.title === 'Tuscaloosa County mobile food permit' && t[0]!.status === 'Valid', JSON.stringify(t.map((r) => [r.title, r.status])));
ok('selectRules sane count', selectRules(seedRules, george, answers).length > 8);

// Archived truck: items left alone, restored truck picks them back up
{
  const two = { ...data, trucks: [{ id: 't1', active: true }, { id: 't2', active: true }], requirements: s1.requirements } as unknown as AppSeed;
  const both = syncRequirements(two, seedRules).requirements;
  const t2Permit = both.find((r) => r.truckId === 't2' && r.title === 'Hoover mobile food permit')!;
  t2Permit.status = 'Valid';
  const t2Open = both.find((r) => r.truckId === 't2' && r.title === 'Hoover business license')!;
  const parked = syncRequirements({ ...two, trucks: [{ id: 't1', active: true }, { id: 't2', active: false }], requirements: both } as unknown as AppSeed, seedRules);
  ok('archived truck items untouched', parked.requirements.find((r) => r.id === t2Open.id)!.status === 'Missing' && parked.changes.length === 0, JSON.stringify(parked.changes));
  const back = syncRequirements({ ...two, requirements: parked.requirements } as unknown as AppSeed, seedRules);
  ok('restored truck keeps progress, no duplicates', back.requirements.filter((r) => r.truckId === 't2' && r.title === 'Hoover mobile food permit').length === 1 && back.requirements.find((r) => r.id === t2Permit.id)!.status === 'Valid');
}
// Restaurant + truck business: the restaurant gets storefront permits from its own city/county
{
  const area = withStates([countyPlace('AL', 'Jefferson'), cityPlace('AL', 'Birmingham')]);
  const shopPlaces = withStates([countyPlace('AL', 'Jefferson'), cityPlace('AL', 'Hoover')]);
  const reqs = buildRequirements(seedRules, 'b9', [{ id: 'truck', kind: 'mobile' }, { id: 'shop', kind: 'fixed', places: shopPlaces }], area, answers);
  const shop = reqs.filter((r) => r.truckId === 'shop').map((r) => r.title);
  const truck = reqs.filter((r) => r.truckId === 'truck').map((r) => r.title);
  ok('restaurant gets establishment permit', shop.includes('Jefferson County food establishment permit'), shop.join(' | '));
  ok('restaurant gets its own city license + CO + fire', shop.includes('Hoover business license (this location)') && shop.includes('Certificate of occupancy') && shop.includes('Hoover fire inspection (this location)'));
  ok('restaurant shares extinguisher/hood rules', shop.includes('Fire extinguisher annual tag') && shop.includes('Hood fire suppression system inspection'));
  ok('restaurant skips mobile-only items', !shop.some((t) => /mobile food permit|Vehicle registration|Propane|Hoover mobile/.test(t)), shop.join(' | '));
  ok('truck unaffected', truck.includes('Jefferson County mobile food permit') && truck.includes('Birmingham fire inspection') && !truck.some((t) => t.includes('this location')));
}
console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
