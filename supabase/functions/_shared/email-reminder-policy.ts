// Shared by the native settings screen and the reminder Edge Function.
// Missing, null, and legacy false preferences never authorize sending.
export function hasEmailReminderConsent(value: unknown): boolean {
  return value === true;
}
export function maySendEmailReminders(rolloutEnabled: unknown, consent: unknown): boolean {
  return rolloutEnabled === 'true' && hasEmailReminderConsent(consent);
}
export function shouldRemindForTruck(
  truckId: string | null | undefined,
  trucks: ReadonlyArray<{ id?: unknown; active?: unknown }> | null | undefined,
): boolean {
  if (!truckId) return true;
  return Array.isArray(trucks) && trucks.some(truck => truck && truck.id === truckId && truck.active === true);
}
