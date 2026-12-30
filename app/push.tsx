import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";

import {
    cancelScheduledReminder,
    clearAllNotifications,
    registerForPushNotificationsAsync,
    scheduleDailyCoffeeReminder,
    scheduleDelayedNotification,
    sendInstantNotification,
} from "@/lib/notificationService";
import { useTheme } from "./context/ThemeContext";

export default function PushNotificationScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();

  const [expoPushToken, setExpoPushToken] = useState<string>("");
  const [permissionStatus, setPermissionStatus] =
    useState<string>("belum dicek");
  const [loadingToken, setLoadingToken] = useState<boolean>(false);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [lastScheduledId, setLastScheduledId] = useState<string | null>(null);
  const isPermissionGranted = permissionStatus === "granted";

  const handleGetToken = async () => {
    setLoadingToken(true);
    setTokenError(null);
    const result = await registerForPushNotificationsAsync();
    setPermissionStatus(result.status);
    if (result.token) {
      setExpoPushToken(result.token);
    } else if (result.error) {
      setTokenError(result.error);
    }
    setLoadingToken(false);
  };

  const handleCopyToken = async () => {
    if (!expoPushToken) return;
    await Clipboard.setStringAsync(expoPushToken);
    Alert.alert("Disalin", "ExponentPushToken berhasil disalin ke clipboard.");
  };

  const handleInstantLocal = async () => {
    await sendInstantNotification(
      "BidhengCoffe Update",
      "Ini notifikasi lokal instan! Tap untuk buka Riwayat Pesanan.",
      { screen: "/orders" },
    );
  };

  const handleDelayedLocal = async () => {
    const id = await scheduleDelayedNotification(
      "Kopi Kamu Sudah Siap!",
      "Pesanan siap diambil di meja pick-up BidhengCoffe.",
      5,
      { screen: "/orders" },
    );
    setLastScheduledId(id);
    Alert.alert("Terjadwal (5 detik)", `Notification ID:\n${id}`);
  };

  const handleDailyReminder = async () => {
    const id = await scheduleDailyCoffeeReminder(9, 0);
    setLastScheduledId(id);
    Alert.alert(
      "Pengingat Harian Aktif",
      `Akan muncul tiap 09:00.\nNotification ID:\n${id}`,
    );
  };

  const handleCancelLast = async () => {
    if (!lastScheduledId) {
      Alert.alert("Kosong", "Belum ada notifikasi terjadwal yang tersimpan.");
      return;
    }
    await cancelScheduledReminder(lastScheduledId);
    Alert.alert("Dibatalkan", `Notifikasi ID ${lastScheduledId} dibatalkan.`);
    setLastScheduledId(null);
  };

  const handleClearAll = async () => {
    await clearAllNotifications();
    setLastScheduledId(null);
    Alert.alert("Bersih", "Semua jadwal dan banner notifikasi sudah dihapus.");
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={[
            styles.backBtn,
            { backgroundColor: colors.cardBg, borderColor: colors.border },
          ]}
        >
          <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            Push & Notifikasi
          </Text>
          <Text style={{ fontSize: 12, color: colors.textSecondary }}>
            Modul 6 — BidhengCoffe
          </Text>
        </View>
      </View>

      {/* Card 1: Token Push Jarak Jauh */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.cardBg, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: colors.primary }]}>
          1. Remote Push Token (Expo Push)
        </Text>
        <View
          style={[
            styles.permissionBadge,
            {
              backgroundColor: isPermissionGranted
                ? isDark ? "#183027" : "#ECFDF5"
                : isDark ? "#251F1B" : "#F5F2EC",
              borderColor: isPermissionGranted
                ? isDark ? "#285441" : "#A7F3D0"
                : colors.border,
            },
          ]}
        >
          <View
            style={[
              styles.permissionDot,
              { backgroundColor: isPermissionGranted ? "#3E8B6E" : colors.textSecondary },
            ]}
          />
          <Text
            style={{
              fontSize: 12,
              fontWeight: "700",
              color: isPermissionGranted
                ? isDark ? "#A7F3D0" : "#166534"
                : colors.textSecondary,
            }}
          >
            Status izin: {permissionStatus}
          </Text>
        </View>

        <Pressable
          onPress={() => void handleGetToken()}
          disabled={loadingToken}
          style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
        >
          {loadingToken ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.primaryBtnText}>
              Daftarkan & Ambil Token Push
            </Text>
          )}
        </Pressable>

        {tokenError && (
          <Text style={[styles.errorText, { color: isDark ? "#FCA5A5" : "#B91C1C" }]}>
            {tokenError}
          </Text>
        )}

        {expoPushToken ? (
          <View
            style={[
              styles.tokenBox,
              {
                backgroundColor: isDark ? "#251F1B" : "#FAF9F6",
                borderColor: colors.border,
              },
            ]}
          >
            <Text selectable style={[styles.tokenText, { color: colors.textPrimary }]}>
              {expoPushToken}
            </Text>
            <Pressable
              onPress={() => void handleCopyToken()}
              style={[
                styles.secondaryBtn,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.cardBg,
                },
              ]}
            >
              <Ionicons name="copy-outline" size={16} color={colors.primary} />
              <Text
                style={[styles.secondaryBtnText, { color: colors.primary }]}
              >
                Salin Token
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Card 2: Notifikasi Lokal & Terjadwal */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.cardBg, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: colors.primary }]}>
          2. Notifikasi Lokal & Terjadwal
        </Text>

        <Pressable
          onPress={() => void handleInstantLocal()}
          style={[
            styles.secondaryBtn,
            { borderColor: colors.border, backgroundColor: isDark ? "#251F1B" : "#FAF9F6" },
          ]}
        >
          <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>
            Kirim Notif Lokal Instan
          </Text>
        </Pressable>

        <Pressable
          onPress={() => void handleDelayedLocal()}
          style={[
            styles.secondaryBtn,
            { borderColor: colors.border, backgroundColor: isDark ? "#251F1B" : "#FAF9F6" },
          ]}
        >
          <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>
            Jadwalkan Notif (5 Detik)
          </Text>
        </Pressable>

        <Pressable
          onPress={() => void handleDailyReminder()}
          style={[
            styles.secondaryBtn,
            { borderColor: colors.border, backgroundColor: isDark ? "#251F1B" : "#FAF9F6" },
          ]}
        >
          <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>
            Jadwalkan Reminder Harian (09:00)
          </Text>
        </Pressable>

        {lastScheduledId && (
          <Text style={{ fontSize: 11, color: colors.textSecondary }}>
            ID Terjadwal Terakhir: {lastScheduledId}
          </Text>
        )}

        <Pressable
          onPress={() => void handleCancelLast()}
          style={[
            styles.dangerOutlineBtn,
            {
              borderColor: isDark ? "#6B2727" : "#FECACA",
              backgroundColor: isDark ? "#321D1A" : "#FEF2F2",
            },
          ]}
        >
          <Text style={[styles.dangerOutlineText, { color: isDark ? "#FCA5A5" : "#B91C1C" }]}>
            Batalkan Notifikasi Terakhir
          </Text>
        </Pressable>

        <Pressable
          onPress={() => void handleClearAll()}
          style={[
            styles.dangerOutlineBtn,
            {
              borderColor: isDark ? "#6B2727" : "#FECACA",
              backgroundColor: isDark ? "#321D1A" : "#FEF2F2",
            },
          ]}
        >
          <Text style={[styles.dangerOutlineText, { color: isDark ? "#FCA5A5" : "#B91C1C" }]}>
            Hapus Semua Jadwal & Tray
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingTop: 48, paddingBottom: 36, gap: 14 },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  backBtn: { padding: 8, borderRadius: 12, borderWidth: 1 },
  title: { fontSize: 20, fontWeight: "800" },
  card: { borderRadius: 16, padding: 16, borderWidth: 1, gap: 12 },
  cardTitle: { fontSize: 15, fontWeight: "700" },
  primaryBtn: { paddingVertical: 14, borderRadius: 14, alignItems: "center" },
  primaryBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  secondaryBtn: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
  },
  secondaryBtnText: { fontWeight: "700", fontSize: 13 },
  tokenBox: {
    borderWidth: 1,
    padding: 10,
    borderRadius: 12,
    gap: 8,
  },
  tokenText: { fontFamily: "monospace", fontSize: 12 },
  permissionBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
  },
  permissionDot: { width: 7, height: 7, borderRadius: 4 },
  dangerOutlineBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  dangerOutlineText: { fontWeight: "700", fontSize: 13 },
  errorText: { fontSize: 12, fontWeight: "600" },
});
