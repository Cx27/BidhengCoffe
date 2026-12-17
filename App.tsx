import { Link } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Pemrograman Mobile — Modul 6</Text>
      <Text style={styles.subtitle}>Pilih layar pengujian notifikasi:</Text>

      <Link href="/local" asChild>
        <TouchableOpacity style={styles.button}>
          <Text style={styles.buttonText}>Buka Layar Local & Codelab 1</Text>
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
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    textAlign: 'center',
    fontSize: 15,
  },
});