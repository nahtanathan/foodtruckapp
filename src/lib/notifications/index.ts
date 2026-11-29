import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { AppSeed } from '../../types/models';

const REMIND_DAYS_BEFORE = [30, 14, 7, 1, 0];
const IOS_PENDING_LIMIT = 60; // iOS keeps at most 64 scheduled notifications per app
const REMINDER_HOUR = 9;

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export const phoneRemindersSupported = Platform.OS !== 'web';

export async function requestReminderPermission() {
  if (!phoneRemindersSupported) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

function describe(daysBefore: number) {
  if (daysBefore === 0) return 'expires today';
  if (daysBefore === 1) return 'expires tomorrow';
  return `expires in ${daysBefore} days`;
}

export async function cancelAllPhoneReminders() {
  if (phoneRemindersSupported) await Notifications.cancelAllScheduledNotificationsAsync();
}

/**
 * Replaces every scheduled reminder with a fresh set built from the current data.
 * Cheap to call after any change; it only touches this app's local notifications.
 */
export async function syncPhoneReminders(data: AppSeed) {
  if (!phoneRemindersSupported) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (data.business.notificationsEnabled === false) return;
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return;

  const truckName = (id?: string) => data.trucks.find((truck) => truck.id === id)?.name;
  const tracked = [
    ...data.requirements
      .filter((item) => item.expirationDate && item.status !== 'Not Applicable')
      .map((item) => ({ id: item.id, title: item.title, truck: truckName(item.truckId), expires: item.expirationDate! })),
    ...data.documents
      .filter((item) => item.expirationDate && item.isCurrent && !item.requirementId)
      .map((item) => ({ id: item.id, title: item.title, truck: truckName(item.truckId), expires: item.expirationDate! })),
  ];

  const now = Date.now();
  const planned = tracked
    .flatMap((item) =>
      REMIND_DAYS_BEFORE.map((daysBefore) => {
        const fire = new Date(item.expires);
        fire.setDate(fire.getDate() - daysBefore);
        fire.setHours(REMINDER_HOUR, 0, 0, 0);
        return { ...item, daysBefore, fire };
      }),
    )
    .filter((reminder) => reminder.fire.getTime() > now)
    .sort((a, b) => a.fire.getTime() - b.fire.getTime())
    .slice(0, IOS_PENDING_LIMIT);

  for (const reminder of planned) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `${reminder.title} ${describe(reminder.daysBefore)}`,
        body: reminder.truck
          ? `${reminder.truck}: renew it and upload the new copy.`
          : 'Renew it and upload the new copy to stay ready for inspections.',
        data: { itemId: reminder.id },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: reminder.fire },
    });
  }
}
