import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as Notifications from 'expo-notifications';

export default function Codelab3Screen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ missionId?: string; orderId?: string }>();
  const [status, setStatus] = useState<string>(
    'Pilih target payload lalu tekan tombol untuk uji trigger notifikasi lokal (delay 3 detik).'
  );

  const scheduleRoutedNotification = async (
    targetScreen: string,
    missionId: string,
    title: string,
    body: string
  ) => {
    if (Platform.OS === 'web') {
      setStatus('Notifikasi lokal tidak didukung di web. Uji di HP/Expo Go.');
      return;
    }

    try {
      const { status: existing } = await Notifications.getPermissionsAsync();
      let finalStatus = existing;

      if (existing !== 'granted') {
        const { status: asked } = await Notifications.requestPermissionsAsync();
        finalStatus = asked;
      }

      if (finalStatus !== 'granted') {
        setStatus('Izin notifikasi ditolak pengguna.');
        return;
      }

      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: true,
          data: {
            screen: targetScreen,
            missionId,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: 3,
          repeats: false,
        },
      });

      setStatus(
        `Terjadwal (3 detik) -> payload: { screen: "${targetScreen}", missionId: "${missionId}" }.\nMinimize/tutup app lalu ketuk banner untuk uji Background / Cold Start.`
      );
    } catch (error) {
      setStatus(`Gagal menjadwalkan notifikasi: ${String(error)}`);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
        <Text style={styles.backText}>← Kembali</Text>
      </TouchableOpacity>

      <Text style={styles.badge}>CODELAB 3</Text>
      <Text style={styles.title}>Notification Payload Router</Text>
      <Text style={styles.subtitle}>
        Alur: Notification → Response → Payload → screen → Router
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Params Diterima Layar Ini</Text>
        <Text style={styles.mono}>
          {JSON.stringify(
            {
              missionId: params.missionId ?? null,
              orderId: params.orderId ?? null,
            },
            null,
            2
          )}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Status Pengujian</Text>
        <Text style={styles.statusText}>{status}</Text>
      </View>

      <TouchableOpacity
        style={styles.actionBtn}
        onPress={() =>
          scheduleRoutedNotification(
            '/local',
            'MSN-C1',
            'Uji Route → Codelab 1',
            'Ketuk banner ini untuk membuka /local (Codelab 1).'
          )
        }
      >
        <Text style={styles.btnText}>Kirim Payload ke /local (Codelab 1)</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.actionBtn}
        onPress={() =>
          scheduleRoutedNotification(
            '/codelab2',
            'MSN-C2',
            'Uji Route → Codelab 2',
            'Ketuk banner ini untuk membuka /codelab2.'
          )
        }
      >
        <Text style={styles.btnText}>Kirim Payload ke /codelab2</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.actionBtn}
        onPress={() =>
          scheduleRoutedNotification(
            '/push',
            'MSN-PUSH',
            'Uji Route → Push Screen',
            'Ketuk banner ini untuk membuka /push.'
          )
        }
      >
        <Text style={styles.btnText}>Kirim Payload ke /push</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#09090b' },
  content: { padding: 20, paddingTop: 56, gap: 14 },
  backBtn: { marginBottom: 4 },
  backText: { color: '#a1a1aa', fontSize: 15 },
  badge: {
    color: '#22c55e',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  title: { color: '#fafafa', fontSize: 24, fontWeight: '700' },
  subtitle: { color: '#a1a1aa', fontSize: 14, marginBottom: 8 },
  card: {
    backgroundColor: '#18181b',
    borderColor: '#27272a',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
  },
  cardTitle: { color: '#e4e4e7', fontSize: 13, fontWeight: '600', marginBottom: 6 },
  mono: { color: '#38bdf8', fontFamily: 'monospace', fontSize: 12 },
  statusText: { color: '#d4d4d8', fontSize: 13, lineHeight: 19 },
  actionBtn: {
    backgroundColor: '#2563eb',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
  },
  btnText: { color: '#ffffff', fontSize: 14, fontWeight: '600' },
});