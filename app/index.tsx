import { Link } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Pemrograman Mobile — Modul 6</Text>
      <Text style={styles.subtitle}>Pilih Codelab atau layar yang ingin diuji:</Text>

      <Link href="/local" asChild>
        <TouchableOpacity style={styles.button}>
          <Text style={styles.buttonText}>
            Selector 1: Local & Codelab 1 (Daily Alarm)
          </Text>
        </TouchableOpacity>
      </Link>

      <Link href="/codelab2" asChild>
        <TouchableOpacity
          style={StyleSheet.flatten([styles.button, styles.secondaryButton])}
        >
          <Text style={styles.buttonText}>
            Selector 2: Codelab 2 (Cancel Specific Alert)
          </Text>
        </TouchableOpacity>
      </Link>

      <Link href="/push" asChild>
        <TouchableOpacity
          style={StyleSheet.flatten([styles.button, styles.pushButton])}
        >
          <Text style={styles.buttonText}>
            Selector 3: Push Token & Remote Test
          </Text>
        </TouchableOpacity>
      </Link>

      <Link href="/codelab3" asChild>
        <TouchableOpacity
          style={StyleSheet.flatten([styles.button, styles.codelab3Button])}
        >
          <Text style={styles.buttonText}>
            Selector 4: Codelab 3 (Payload Router)
          </Text>
        </TouchableOpacity>
      </Link>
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
  },
  secondaryButton: {
    backgroundColor: '#059669',
  },
  pushButton: {
    backgroundColor: '#7C3AED',
  },
  codelab3Button: {
    backgroundColor: '#D97706',
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    textAlign: 'center',
    fontSize: 15,
  },
});