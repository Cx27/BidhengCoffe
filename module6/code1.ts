// 1.1 IMPORT SECTION
import * as Notifications from 'expo-notifications';

// CODELAB 1: REPEATING DAILY ALARM TRIGGER
export async function scheduleFiveSecondNotification() {
  return await Notifications.scheduleNotificationAsync({
    content: {
      title: "Lunchtime Operative! 🍲",
      body: "Your favorite Level 5 Seblak spot is open. Order now before it sells out!",
      sound: true,
      data: {
        promoCode: "EATGOOD99",
        screen: "/local",
        missionId: "CODELAB-1",
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: 12,
      minute: 0,
      repeats: true,
    },
  });
}