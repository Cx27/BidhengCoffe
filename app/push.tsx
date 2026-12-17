import React, { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { getExpoPushTokenForTesting } from '../lib/notificationService';

export default function PushTokenScreen() {
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleFetchToken() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const result = await getExpoPushTokenForTesting();
      if (!result) {
        setErrorMsg(
          'Token null. Pastikan memakai HP fisik dan mengizinkan notifikasi.'
        );
      } else {
        setToken(result);
      }
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Remote Push & Token</Text>
      <Text style={styles.subtitle}>
        Ambil ExponentPushToken untuk ditempel ke kolom Recipient di expo.dev/notifications
      </Text>

      <TouchableOpacity
        style={styles.button}
        onPress={handleFetchToken}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>Ambil ExponentPushToken</Text>
        )}
      </TouchableOpacity>

      <View style={styles.card}>
        <Text style={styles.label}>Token HP:</Text>
        <Text selectable style={styles.tokenText}>
          {token ?? 'Belum ada token yang diambil'}
        </Text>
        {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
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
    backgroundColor: '#2563EB',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 15,
  },
  card: {
    marginTop: 12,
    padding: 14,
    borderRadius: 10,
    backgroundColor: '#181C24',
    borderWidth: 1,
    borderColor: '#272E3B',
    gap: 6,
  },
  label: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '700',
  },
  tokenText: {
    color: '#34D399',
    fontSize: 13,
  },
  errorText: {
    color: '#F87171',
    fontSize: 12,
    marginTop: 4,
  },
});