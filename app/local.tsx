import React, { useEffect, useState } from 'react';
import {
  Alert,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Notifications from 'expo-notifications';
import { scheduleFiveSecondNotification } from '../module6/code1';

export default function LocalNotificationsScreen() {
  const [lastScheduledId, setLastScheduledId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('Siap menguji notifikasi lokal.');

  useEffect(() => {
    let isMounted = true;

    async function preparePermissionsAndChannel() {
      if (Platform.OS === 'android') {
        try {
          await Notifications.setNotificationChannelAsync('default', {
            name: 'Default Notifications',
            importance: Notifications.AndroidImportance.MAX,
            sound: 'default',
          });
        } catch {
          if (isMounted) {
            setStatusMessage(
              'Channel Android gagal dibuat di Expo Go. Lanjut cek izin...'
            );
          }
        }
      }

      try {
        const { status: existingStatus } = await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;

        if (existingStatus !== 'granted') {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }

        if (isMounted && finalStatus !== 'granted') {
          setStatusMessage('Izin notifikasi belum diberikan. Aktifkan di pengaturan perangkat.');
        }
      } catch {
        if (isMounted) {
          setStatusMessage('Gagal memeriksa/meminta izin notifikasi.');
        }
      }
    }

    preparePermissionsAndChannel();

    return () => {
      isMounted = false;
    };
  }, []);

  async function handleInstantNotification() {
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Instant Tactical Ping',
          body: 'Notifikasi instan ini dipicu langsung tanpa delay.',
          sound: true,
          data: { mode: 'instant', screen: '/local' },
        },
        trigger: null,
      });
      setLastScheduledId(id);
      setStatusMessage(`Notifikasi instan terkirim (ID: ${id})`);
    } catch (err) {
      setStatusMessage(`Gagal memicu notifikasi instan: ${String(err)}`);
    }
  }

  async function handleDelayedFiveSeconds() {
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: '5-Second Timer Alert',
          body: 'Timer 5 detik selesai. Operasi berjalan sesuai jadwal.',
          sound: true,
          data: { mode: 'delayed-5s', screen: '/local' },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: 5,
          repeats: false,
        },
      });
      setLastScheduledId(id);
      setStatusMessage(`Dijadwalkan 5 detik lagi (ID: ${id})`);
    } catch (err) {
      setStatusMessage(`Gagal menjadwalkan timer 5 detik: ${String(err)}`);
    }
  }

  async function handleDailyAlarmCodelab1() {
    try {
      await scheduleFiveSecondNotification();
      setStatusMessage('Alarm harian Codelab 1 (12:00, repeats: true) berhasil dijadwalkan.');
      Alert.alert('Codelab 1 Aktif', 'Alarm harian sudah terjadwal sesuai trigger DAILY.');
    } catch (err) {
      setStatusMessage(`Gagal menjadwalkan Codelab 1: ${String(err)}`);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Local & Scheduled Notifications</Text>
      <Text style={styles.subtitle}>Modul 6 — Codelab 1</Text>

      <TouchableOpacity style={styles.button} onPress={handleInstantNotification}>
        <Text style={styles.buttonText}>Trigger Notifikasi Instan</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.button} onPress={handleDelayedFiveSeconds}>
        <Text style={styles.buttonText}>Jadwalkan Timer 5 Detik</Text>
      </TouchableOpacity>

      <TouchableOpacity style={[styles.button, styles.primaryButton]} onPress={handleDailyAlarmCodelab1}>
        <Text style={styles.buttonText}>Jalankan Codelab 1 (Daily Alarm)</Text>
      </TouchableOpacity>

      <View style={styles.statusBox}>
        <Text style={styles.statusLabel}>Status:</Text>
        <Text style={styles.statusText}>{statusMessage}</Text>
        {lastScheduledId ? (
          <Text style={styles.metaText}>Last ID: {lastScheduledId}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    backgroundColor: '#111317',
    gap: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#F3F4F6',
  },
  subtitle: {
    fontSize: 14,
    color: '#9CA3AF',
    marginBottom: 8,
  },
  button: {
    backgroundColor: '#1F2937',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#374151',
  },
  primaryButton: {
    backgroundColor: '#2563EB',
    borderColor: '#3B82F6',
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    textAlign: 'center',
    fontSize: 15,
  },
  statusBox: {
    marginTop: 12,
    padding: 14,
    borderRadius: 10,
    backgroundColor: '#181C24',
    borderWidth: 1,
    borderColor: '#272E3B',
    gap: 4,
  },
  statusLabel: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '700',
  },
  statusText: {
    color: '#E5E7EB',
    fontSize: 14,
  },
  metaText: {
    color: '#60A5FA',
    fontSize: 12,
    marginTop: 4,
  },
});