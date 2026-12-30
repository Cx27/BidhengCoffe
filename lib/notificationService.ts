import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

export const ANDROID_CHANNEL_ID = "default";

// 1. Cek perangkat fisik + setup Android Notification Channel (Android 8.0+)
export async function setupDeviceAndChannel(): Promise<{
  ok: boolean;
  reason?: string;
}> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: "BidhengCoffe Notifications",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#7C2D12",
      sound: "default",
    });
  }

  if (!Device.isDevice) {
    return {
      ok: false,
      reason:
        "Harus pakai perangkat fisik (HP asli). Emulator tidak bisa menghasilkan ExponentPushToken valid.",
    };
  }

  return { ok: true };
}

// 2. Minta izin + ambil ExponentPushToken
export async function registerForPushNotificationsAsync(): Promise<{
  token: string | null;
  status: string;
  error?: string;
}> {
  const deviceCheck = await setupDeviceAndChannel();
  if (!deviceCheck.ok) {
    return {
      token: null,
      status: "unavailable",
      error: deviceCheck.reason,
    };
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    return {
      token: null,
      status: finalStatus,
      error: "Izin notifikasi ditolak oleh pengguna.",
    };
  }

  try {
    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      Constants?.easConfig?.projectId;

    const pushTokenData = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );

    return { token: pushTokenData.data, status: finalStatus };
  } catch (err: any) {
    return {
      token: null,
      status: finalStatus,
      error: err?.message || "Gagal mengambil ExponentPushToken.",
    };
  }
}

// 3. Notifikasi lokal instan (trigger: null)
export async function sendInstantNotification(
  title: string,
  body: string,
  data?: Record<string, any>,
): Promise<string> {
  return await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: "default",
      data: data ?? {},
    },
    trigger: null,
  });
}

// 4. Notifikasi lokal tertunda (misal 5 detik / 10 detik)
export async function scheduleDelayedNotification(
  title: string,
  body: string,
  seconds: number,
  data?: Record<string, any>,
): Promise<string> {
  return await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: "default",
      data: data ?? {},
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      repeats: false,
      channelId: Platform.OS === "android" ? ANDROID_CHANNEL_ID : undefined,
    },
  });
}

// 5. Notifikasi harian berulang (pola Codelab 1)
export async function scheduleDailyCoffeeReminder(
  hour = 9,
  minute = 0,
): Promise<string> {
  return await Notifications.scheduleNotificationAsync({
    content: {
      title: "Waktunya Ngopi di BidhengCoffe!",
      body: "Yuk cek promo dan menu favoritmu hari ini.",
      sound: "default",
      data: { screen: "/products/2" },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: Platform.OS === "android" ? ANDROID_CHANNEL_ID : undefined,
    },
  });
}

// 6. Batalkan notifikasi terjadwal spesifik (pola Codelab 2)
export async function cancelScheduledReminder(
  notificationId: string,
): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}

// 7. Bersihkan semua antrean & banner di tray
export async function clearAllNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.dismissAllNotificationsAsync();
}
