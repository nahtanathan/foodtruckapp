import type { Requirement, Truck } from '../types/models';

/** User-entered estimates only; a blank is unknown, not a zero-dollar fee. */
export function parseRenewalFee(value: string): number | undefined {
  const s = value.trim();
  if (!s) return undefined;
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(s)) throw new Error('Enter a dollar amount with up to two decimal places.');
  const [dollars, cents = ''] = s.split('.');
  return Number(dollars) * 100 + Number(cents.padEnd(2, '0'));
}

export function formatRenewalFee(cents: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
}

export function summarizeRenewalBudget(requirements: Requirement[], trucks: Truck[]) {
  const active = new Set(trucks.filter(truck => truck.active).map(truck => truck.id));
  const rows = requirements.filter(req =>
    req.status !== 'Not Applicable' && (!req.truckId || active.has(req.truckId)));
  const valid = rows.filter(req => Number.isSafeInteger(req.estimatedRenewalFeeCents) && req.estimatedRenewalFeeCents! >= 0);
  return {
    totalCents: valid.reduce((total, req) => total + req.estimatedRenewalFeeCents!, 0),
    known: valid.length,
    unknown: rows.length - valid.length,
    total: rows.length,
  };
}
