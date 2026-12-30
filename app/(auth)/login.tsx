import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../context/ThemeContext";

export default function LoginScreen() {
  const { continueAsGuest } = useAuth();
  const { colors } = useTheme();

  const [isRegistering, setIsRegistering] = useState<boolean>(false);
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [callsign, setCallsign] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);

  const handleAuth = async () => {
    const cleanEmail = email.trim();
    const cleanCallsign = callsign.trim();

    if (!cleanEmail || !password) {
      Alert.alert("Input Kurang Lengkap", "Email dan password wajib diisi.");
      return;
    }

    if (password.length < 6) {
      Alert.alert(
        "Password Terlalu Pendek",
        "Gunakan password minimal 6 karakter.",
      );
      return;
    }

    if (isRegistering && !cleanCallsign) {
      Alert.alert(
        "Callsign Wajib Diisi",
        "Masukkan callsign / nama panggilan untuk mendaftar.",
      );
      return;
    }

    try {
      setLoading(true);

      if (isRegistering) {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              callsign: cleanCallsign,
              role: "customer",
            },
          },
        });

        if (error) throw error;

        if (data.session) {
          router.replace("/");
        } else {
          Alert.alert(
            "Registrasi Berhasil",
            "Akun BidhengCoffe sudah dibuat. Silakan masuk menggunakan email dan password Anda.",
          );
          setIsRegistering(false);
          setShowPassword(false);
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error) throw error;

        router.replace("/");
      }
    } catch (error: unknown) {
      Alert.alert(
        isRegistering ? "Gagal Mendaftar" : "Gagal Masuk",
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat memproses autentikasi.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGuestAccess = () => {
    if (loading) return;
    continueAsGuest();
    router.replace("/");
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={[
              styles.card,
              { backgroundColor: colors.cardBg, borderColor: colors.border },
            ]}
          >
            <View style={styles.brandRow}>
              <View
                style={[styles.monogram, { backgroundColor: colors.primary }]}
              >
                <Text style={styles.monogramText}>B</Text>
              </View>
              <Text style={[styles.brandName, { color: colors.textPrimary }]}>
                Bidheng{" "}
                <Text style={[styles.brandItalic, { color: colors.accent }]}>
                  Coffee
                </Text>
              </Text>
            </View>

            <Text style={[styles.eyebrow, { color: colors.accent }]}>
              {isRegistering ? "JOIN THE COMMUNITY" : "WELCOME BACK"}
            </Text>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              {isRegistering ? "Daftar Akun Baru" : "Masuk ke Bidheng Coffee"}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {isRegistering
                ? "Buat akun untuk menyimpan sesi dan riwayat kopi Anda."
                : "Masuk dengan akun terdaftar atau lanjutkan sebagai Guest."}
            </Text>

            {isRegistering && (
              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  CALLSIGN / NAMA PANGGILAN
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                      color: colors.textPrimary,
                    },
                  ]}
                  placeholder="Contoh: Cx27"
                  placeholderTextColor={colors.textSecondary}
                  value={callsign}
                  onChangeText={setCallsign}
                  autoCapitalize="words"
                  autoCorrect={false}
                  editable={!loading}
                />
              </View>
            )}

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>
                EMAIL
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder="nama@email.com"
                placeholderTextColor={colors.textSecondary}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!loading}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>
                PASSWORD
              </Text>
              <View
                style={[
                  styles.passwordWrapper,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              >
                <TextInput
                  style={[styles.passwordInput, { color: colors.textPrimary }]}
                  placeholder="Minimal 6 karakter"
                  placeholderTextColor={colors.textSecondary}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword((prev) => !prev)}
                  disabled={loading}
                  hitSlop={8}
                  style={styles.eyeButton}
                  accessibilityLabel={
                    showPassword ? "Sembunyikan password" : "Tampilkan password"
                  }
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              style={[
                styles.primaryButton,
                { backgroundColor: colors.primary },
                loading && styles.disabledButton,
              ]}
              onPress={handleAuth}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.primaryButtonText}>
                  {isRegistering ? "Daftar Akun" : "Login"}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.guestButton,
                { backgroundColor: colors.cardBg, borderColor: colors.border },
              ]}
              onPress={handleGuestAccess}
              disabled={loading}
              activeOpacity={0.8}
            >
              <Text
                style={[styles.guestButtonText, { color: colors.textPrimary }]}
              >
                Lanjut sebagai Guest
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.switchModeButton}
              onPress={() => {
                if (loading) return;
                setIsRegistering((prev) => !prev);
                setShowPassword(false);
              }}
              disabled={loading}
            >
              <Text style={[styles.switchModeText, { color: colors.accent }]}>
                {isRegistering
                  ? "Sudah punya akun? Login di sini"
                  : "Belum punya akun? Register di sini"}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
  },
  card: {
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    maxWidth: 420,
    width: "100%",
    alignSelf: "center",
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 28,
    gap: 10,
  },
  monogram: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  monogramText: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "800",
  },
  brandName: {
    fontSize: 18,
    fontWeight: "800",
  },
  brandItalic: {
    fontStyle: "italic",
    fontWeight: "600",
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 22,
  },
  fieldGroup: {
    marginBottom: 14,
  },
  label: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
    marginBottom: 7,
  },
  input: {
    height: 48,
    borderRadius: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    fontSize: 14,
  },
  passwordWrapper: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 14,
    paddingRight: 8,
  },
  passwordInput: {
    flex: 1,
    height: "100%",
    fontSize: 14,
  },
  eyeButton: {
    padding: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  primaryButton: {
    height: 50,
    borderRadius: 13,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 6,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
  guestButton: {
    height: 48,
    borderRadius: 13,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 11,
    borderWidth: 1,
  },
  guestButtonText: {
    fontSize: 13,
    fontWeight: "700",
  },
  switchModeButton: {
    marginTop: 18,
    alignItems: "center",
    paddingVertical: 4,
  },
  switchModeText: {
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  disabledButton: {
    opacity: 0.55,
  },
});
