import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  completeMissionAndCancelAlert,
  startMissionWithReminder,
} from '../module6/code2';

export default function Codelab2Screen() {
  const [logText, setLogText] = useState<string>(
    'Belum ada misi berjalan. Tekan Start Mission untuk menjadwalkan reminder.'
  );

  async function handleStartMission() {
    await startMissionWithReminder();
    setLogText('Misi dimulai! Reminder terjadwal aktif (cek console untuk Reminder ID).');
  }

  async function handleCancelMission() {
    await completeMissionAndCancelAlert();
    setLogText('Misi selesai & reminder spesifik dibatalkan (jika sebelumnya aktif).');
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Codelab 2: Misi Dibatalkan!</Text>
      <Text style={styles.subtitle}>Membatalkan notifikasi terjadwal tertentu via ID</Text>

      <TouchableOpacity style={styles.startBtn} onPress={handleStartMission}>
        <Text style={styles.btnText}>Start Mission (Schedule Reminder)</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.cancelBtn} onPress={handleCancelMission}>
        <Text style={styles.btnText}>Complete Mission & Cancel Alert</Text>
      </TouchableOpacity>

      <View style={styles.box}>
        <Text style={styles.boxLabel}>Status:</Text>
        <Text style={styles.boxText}>{logText}</Text>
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
  startBtn: {
    backgroundColor: '#2563EB',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  cancelBtn: {
    backgroundColor: '#DC2626',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  btnText: {
    color: '#FFFFFF',
    fontWeight: '600',
    textAlign: 'center',
    fontSize: 15,
  },
  box: {
    marginTop: 12,
    padding: 14,
    borderRadius: 10,
    backgroundColor: '#181C24',
    borderWidth: 1,
    borderColor: '#272E3B',
    gap: 4,
  },
  boxLabel: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '700',
  },
  boxText: {
    color: '#E5E7EB',
    fontSize: 14,
  },
});