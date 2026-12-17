import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';

export async function getExpoPushTokenForTesting(): Promise<string | null> {
  if (!Device.isDevice) {
    console.log('Gunakan perangkat fisik untuk mengambil ExponentPushToken.');
    return null;
  }

  if (Platform.OS === 'android') {
    try {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'General Tactical Notifications',
        importance: Notifications.AndroidImportance.MAX,
        sound: 'default',
      });
    } catch (channelError) {
      console.warn('setNotificationChannelAsync gagal di runtime ini:', channelError);
    }
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') {
    console.log('Izin notifikasi ditolak.');
    return null;
  }

  try {
    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      Constants?.easConfig?.projectId;

    const tokenData = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    console.log('Exponent Push Token:', tokenData.data);
    return tokenData.data;
  } catch (tokenError) {
    console.error('Gagal mengambil ExponentPushToken di runtime ini:', tokenError);
    throw tokenError;
  }
}