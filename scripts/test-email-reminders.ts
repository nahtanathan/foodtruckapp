import assert from 'node:assert/strict';
import { hasEmailReminderConsent, maySendEmailReminders, shouldRemindForTruck } from '../supabase/functions/_shared/email-reminder-policy';
for (const value of [undefined, null, false, 0, 'true', {}, []]) {
  assert.equal(hasEmailReminderConsent(value), false);
  assert.equal(maySendEmailReminders('true', value), false);
}
assert.equal(hasEmailReminderConsent(true), true);
assert.equal(maySendEmailReminders(undefined, true), false);
assert.equal(maySendEmailReminders('false', true), false);
assert.equal(maySendEmailReminders(true, true), false);
assert.equal(maySendEmailReminders('true', true), true);
const trucks = [{id:'truck_a', active:true}, {id:'truck_b', active:false}];
assert.equal(shouldRemindForTruck(null, trucks), true);
assert.equal(shouldRemindForTruck('truck_a', trucks), true);
assert.equal(shouldRemindForTruck('truck_b', trucks), false);
assert.equal(shouldRemindForTruck('missing', trucks), false);
assert.equal(shouldRemindForTruck('truck_a', undefined), false);
console.log('24 consent, rollout and per-truck reminder assertions passed');
