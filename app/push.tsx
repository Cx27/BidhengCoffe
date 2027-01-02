import { useAuth } from "@/context/AuthContext";
import {
  cancelScheduledReminder,
  clearAllNotifications,
  registerForPushNotificationsAsync,
  scheduleDailyCoffeeReminder,
  scheduleDelayedNotification,
  sendInstantNotification,
} from "@/lib/notificationService";
import { supabase } from "@/lib/supabase";
import { buildReceiptCode, formatRupiah } from "@/utils/receiptGenerator";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";

import { useTheme } from "./context/ThemeContext";

interface NotifOrderRow {
  id: string;
  status?: string | null;
  total_amount?: number | null;
  payment_method?: string | null;
  delivery_type?: string | null;
  created_at?: string | null;
}

function getOrderNotifMeta(status?: string | null, isDark = false) {
  const norm = String(status ?? "pending")
    .trim()
    .toLowerCase();

  if (norm === "lunas" || norm === "paid") {
    return {
      icon: "checkmark-circle" as const,
      color: isDark ? "#6EE7B7" : "#15803D",
      bg: isDark ? "#183027" : "#ECFDF5",
      title: "Pembayaran Terverifikasi",
      desc: "Pesananmu sudah LUNAS dan sedang diproses.",
    };
  }
  if (norm === "completed" || norm === "selesai") {
    return {
      icon: "cafe" as const,
      color: isDark ? "#FCD34D" : "#B45309",
      bg: isDark ? "#2F2414" : "#FFFBEB",
      title: "Pesanan Selesai",
      desc: "Terima kasih sudah ngopi di Bidheng Coffee!",
    };
  }
  if (norm === "expired" || norm === "kedaluwarsa" || norm === "dibatalkan") {
    return {
      icon: "close-circle" as const,
      color: isDark ? "#FCA5A5" : "#B91C1C",
      bg: isDark ? "#321D1A" : "#FEF2F2",
      title: norm === "dibatalkan" ? "Pesanan Dibatalkan" : "QR Kedaluwarsa",
      desc: "Silakan buat pesanan baru untuk melanjutkan.",
    };
  }
  return {
    icon: "time" as const,
    color: isDark ? "#FCD34D" : "#B45309",
    bg: isDark ? "#2F2414" : "#FFFBEB",
    title: "Menunggu Pembayaran",
    desc: "Selesaikan pembayaran sebelum batas waktu habis.",
  };
}

export default function PushNotificationScreen() {
  const router = useRouter();
  const { user, isGuest } = useAuth();
  const { colors, isDark } = useTheme();

  // Feed notifikasi pesanan asli dari Supabase
  const [orders, setOrders] = useState<NotifOrderRow[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Pengingat harian (Switch UI)
  const [dailyEnabled, setDailyEnabled] = useState(false);
  const [dailyNotifId, setDailyNotifId] = useState<string | null>(null);

  // Accordion alat pengujian (tertutup default agar tampilan showcase bersih)
  const [showDevTools, setShowDevTools] = useState(false);

  // State pengujian Modul 6
  const [expoPushToken, setExpoPushToken] = useState<string>("");
  const [permissionStatus, setPermissionStatus] =
    useState<string>("belum dicek");
  const [loadingToken, setLoadingToken] = useState<boolean>(false);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [lastScheduledId, setLastScheduledId] = useState<string | null>(null);
  const isPermissionGranted = permissionStatus === "granted";

  const fetchNotificationsFeed = useCallback(async () => {
    if (!user?.id || isGuest) {
      setOrders([]);
      setLoadingFeed(false);
      setRefreshing(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("coffee_orders")
        .select(
          "id, status, total_amount, payment_method, delivery_type, created_at",
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(15);

      if (!error && Array.isArray(data)) {
        setOrders(data);
      }
    } catch {
      // Abaikan diam-diam agar halaman tetap responsif
    } finally {
      setLoadingFeed(false);
      setRefreshing(false);
    }
  }, [user?.id, isGuest]);

  useEffect(() => {
    void fetchNotificationsFeed();
  }, [fetchNotificationsFeed]);

  const handleRefresh = () => {
    setRefreshing(true);
    void fetchNotificationsFeed();
  };

  const handleToggleDailyReminder = async (value: boolean) => {
    try {
      if (value) {
        const id = await scheduleDailyCoffeeReminder(9, 0);
        setDailyNotifId(id);
        setLastScheduledId(id);
        setDailyEnabled(true);
      } else {
        if (dailyNotifId) {
          await cancelScheduledReminder(dailyNotifId);
        }
        setDailyNotifId(null);
        setDailyEnabled(false);
      }
    } catch (err: any) {
      Alert.alert(
        "Pengingat Gagal Diubah",
        err?.message || "Pastikan izin notifikasi aktif di perangkat.",
      );
    }
  };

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
      "Bidheng Coffee Update",
      "Pesananmu sedang dicek. Tap untuk buka Riwayat Pesanan.",
      { screen: "/orders" },
    );
  };

  const handleDelayedLocal = async () => {
    const id = await scheduleDelayedNotification(
      "Kopi Kamu Sudah Siap!",
      "Pesanan siap diambil di meja pick-up Bidheng Coffee.",
      5,
      { screen: "/orders" },
    );
    setLastScheduledId(id);
    Alert.alert("Terjadwal (5 detik)", `Notification ID:\n${id}`);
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
    setDailyNotifId(null);
    setDailyEnabled(false);
    Alert.alert("Bersih", "Semua jadwal dan banner notifikasi sudah dihapus.");
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={[
            styles.iconBtn,
            { backgroundColor: colors.cardBg, borderColor: colors.border },
          ]}
        >
          <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            Notifikasi
          </Text>
          <Text style={{ fontSize: 12, color: colors.textSecondary }}>
            Aktivitas pesanan & pengingat ngopi
          </Text>
        </View>
        <Pressable
          onPress={handleRefresh}
          style={[
            styles.iconBtn,
            { backgroundColor: colors.cardBg, borderColor: colors.border },
          ]}
        >
          <Ionicons
            name="refresh-outline"
            size={18}
            color={colors.textPrimary}
          />
        </Pressable>
      </View>

      {/* Preferensi Pengingat Harian */}
      <View
        style={[
          styles.prefCard,
          { backgroundColor: colors.cardBg, borderColor: colors.border },
        ]}
      >
        <View
          style={[
            styles.prefIconWrap,
            { backgroundColor: isDark ? "#2F2414" : "#FFFBEB" },
          ]}
        >
          <Ionicons
            name="alarm-outline"
            size={20}
            color={isDark ? "#FCD34D" : "#B45309"}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.prefTitle, { color: colors.textPrimary }]}>
            Pengingat Ngopi Harian
          </Text>
          <Text style={{ fontSize: 12, color: colors.textSecondary }}>
            Notifikasi promo setiap pukul 09:00
          </Text>
        </View>
        <Switch
          value={dailyEnabled}
          onValueChange={(v) => void handleToggleDailyReminder(v)}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor="#FFFFFF"
        />
      </View>

      {/* Feed Aktivitas Pesanan */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
          Aktivitas Terbaru
        </Text>
        {orders.length > 0 && (
          <Text style={{ fontSize: 12, color: colors.textSecondary }}>
            {orders.length} pembaruan
          </Text>
        )}
      </View>

      {loadingFeed ? (
        <View style={styles.emptyBox}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : orders.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: colors.cardBg, borderColor: colors.border },
          ]}
        >
          <Ionicons
            name="notifications-off-outline"
            size={36}
            color={colors.textSecondary}
          />
          <Text
            style={{
              fontSize: 14,
              fontWeight: "700",
              color: colors.textPrimary,
              marginTop: 8,
            }}
          >
            Belum Ada Notifikasi
          </Text>
          <Text
            style={{
              fontSize: 12,
              color: colors.textSecondary,
              textAlign: "center",
              lineHeight: 18,
            }}
          >
            {isGuest
              ? "Masuk ke akunmu untuk menerima pembaruan status pesanan secara otomatis."
              : "Pembaruan pembayaran dan status kopi akan muncul di sini."}
          </Text>
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {orders.map((order) => {
            const meta = getOrderNotifMeta(order.status, isDark);
            const code = buildReceiptCode(order);
            const timeLabel = order.created_at
              ? new Date(order.created_at).toLocaleString("id-ID", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })
              : "Baru saja";

            return (
              <Pressable
                key={order.id}
                onPress={() => router.push("/orders")}
                style={[
                  styles.notifCard,
                  {
                    backgroundColor: colors.cardBg,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={[styles.notifIcon, { backgroundColor: meta.bg }]}>
                  <Ionicons name={meta.icon} size={20} color={meta.color} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={styles.notifTopRow}>
                    <Text
                      style={[styles.notifTitle, { color: colors.textPrimary }]}
                    >
                      {meta.title}
                    </Text>
                    <Text
                      style={{ fontSize: 10.5, color: colors.textSecondary }}
                    >
                      {code}
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontSize: 12.5,
                      color: colors.textSecondary,
                      lineHeight: 17,
                    }}
                  >
                    {meta.desc}
                  </Text>
                  <Text
                    style={{
                      fontSize: 11,
                      color: colors.textSecondary,
                      marginTop: 2,
                    }}
                  >
                    {timeLabel} •{" "}
                    {formatRupiah(Number(order.total_amount ?? 0))}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Accordion Pengujian & Token (tertutup default supaya tampilan bersih) */}
      <Pressable
        onPress={() => setShowDevTools((prev) => !prev)}
        style={[
          styles.accordionToggle,
          { backgroundColor: colors.cardBg, borderColor: colors.border },
        ]}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Ionicons
            name="settings-outline"
            size={16}
            color={colors.textSecondary}
          />
          <Text
            style={{
              fontSize: 13,
              fontWeight: "700",
              color: colors.textSecondary,
            }}
          >
            Pengaturan & Uji Notifikasi
          </Text>
        </View>
        <Ionicons
          name={showDevTools ? "chevron-up" : "chevron-down"}
          size={18}
          color={colors.textSecondary}
        />
      </Pressable>

      {showDevTools && (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.cardBg, borderColor: colors.border },
          ]}
        >
          <View
            style={[
              styles.permissionBadge,
              {
                backgroundColor: isPermissionGranted
                  ? isDark
                    ? "#183027"
                    : "#ECFDF5"
                  : isDark
                    ? "#251F1B"
                    : "#F5F2EC",
                borderColor: isPermissionGranted
                  ? isDark
                    ? "#285441"
                    : "#A7F3D0"
                  : colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.permissionDot,
                {
                  backgroundColor: isPermissionGranted
                    ? "#3E8B6E"
                    : colors.textSecondary,
                },
              ]}
            />
            <Text
              style={{
                fontSize: 12,
                fontWeight: "700",
                color: isPermissionGranted
                  ? isDark
                    ? "#A7F3D0"
                    : "#166534"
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
            <Text
              style={[
                styles.errorText,
                { color: isDark ? "#FCA5A5" : "#B91C1C" },
              ]}
            >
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
              <Text
                selectable
                style={[styles.tokenText, { color: colors.textPrimary }]}
              >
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
                <Ionicons
                  name="copy-outline"
                  size={16}
                  color={colors.primary}
                />
                <Text
                  style={[styles.secondaryBtnText, { color: colors.primary }]}
                >
                  Salin Token
                </Text>
              </Pressable>
            </View>
          ) : null}

          <Pressable
            onPress={() => void handleInstantLocal()}
            style={[
              styles.secondaryBtn,
              {
                borderColor: colors.border,
                backgroundColor: isDark ? "#251F1B" : "#FAF9F6",
              },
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
              {
                borderColor: colors.border,
                backgroundColor: isDark ? "#251F1B" : "#FAF9F6",
              },
            ]}
          >
            <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>
              Jadwalkan Notif (5 Detik)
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
            <Text
              style={[
                styles.dangerOutlineText,
                { color: isDark ? "#FCA5A5" : "#B91C1C" },
              ]}
            >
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
            <Text
              style={[
                styles.dangerOutlineText,
                { color: isDark ? "#FCA5A5" : "#B91C1C" },
              ]}
            >
              Hapus Semua Jadwal & Tray
            </Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingTop: 48, paddingBottom: 36, gap: 14 },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconBtn: { padding: 8, borderRadius: 12, borderWidth: 1 },
  title: { fontSize: 20, fontWeight: "800" },
  prefCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
  },
  prefIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  prefTitle: { fontSize: 14, fontWeight: "700" },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  sectionTitle: { fontSize: 15, fontWeight: "800" },
  emptyBox: { paddingVertical: 28, alignItems: "center" },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
    gap: 6,
  },
  notifCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
  },
  notifIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  notifTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  notifTitle: { fontSize: 14, fontWeight: "700" },
  accordionToggle: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 4,
  },
  card: { borderRadius: 16, padding: 16, borderWidth: 1, gap: 10 },
  primaryBtn: { paddingVertical: 13, borderRadius: 12, alignItems: "center" },
  primaryBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  secondaryBtn: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 11,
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
    paddingVertical: 11,
    alignItems: "center",
  },
  dangerOutlineText: { fontWeight: "700", fontSize: 13 },
  errorText: { fontSize: 12, fontWeight: "600" },
});
