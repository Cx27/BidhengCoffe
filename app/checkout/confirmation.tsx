// app/checkout/confirmation.tsx
import { QrPaymentCard } from "@/components/QrPaymentCard";
import {
  cancelScheduledReminder,
  scheduleDelayedNotification,
  sendInstantNotification,
} from "@/lib/notificationService";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  buildReceiptCode,
  formatRupiah,
  generateCafeReceiptText,
  ReceiptOrderData,
} from "../../utils/receiptGenerator";
import { useCart } from "../context/CartContext";
import { useTheme } from "../context/ThemeContext";

export default function ConfirmationScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const styles = createStyles(colors, isDark);
  const { orderPayload } = useLocalSearchParams<{ orderPayload?: string }>();
  const { clearCart } = useCart();

  const [liveStatus, setLiveStatus] = useState<string>("pending");
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [receiptText, setReceiptText] = useState<string>("");
  const [pickupNotifId, setPickupNotifId] = useState<string | null>(null);
  const [isQrExpired, setIsQrExpired] = useState(false);

  const initialNotifiedRef = useRef(false);
  const paidNotifiedRef = useRef(false);

  const orderData: ReceiptOrderData | null = useMemo(() => {
    if (!orderPayload) return null;
    try {
      return JSON.parse(orderPayload);
    } catch {
      return null;
    }
  }, [orderPayload]);

  // Sinkronkan status awal dari payload checkout
  useEffect(() => {
    if (!orderData) return;
    setLiveStatus(String(orderData.status || "pending"));
  }, [orderData]);

  const normalizedStatus = liveStatus.toUpperCase();
  const isPaid =
    normalizedStatus === "LUNAS" || normalizedStatus === "COMPLETED";
  const isCancelled =
    normalizedStatus === "DIBATALKAN" || normalizedStatus === "EXPIRED";
  const isCod = (orderData?.paymentMethod || "").toUpperCase().includes("COD");
  const isWaitingQrPayment =
    !isPaid && !isCancelled && !isCod && Boolean(orderData?.qrToken);

  const effectiveOrderData: ReceiptOrderData | null = useMemo(() => {
    if (!orderData) return null;
    return {
      ...orderData,
      status: liveStatus,
    };
  }, [orderData, liveStatus]);

  // Cek status terbaru dari Supabase
  const checkOrderStatus = useCallback(
    async (silent = false) => {
      if (!orderData?.id) return;
      if (!silent) setCheckingStatus(true);
      try {
        const { data, error } = await supabase
          .from("coffee_orders")
          .select("status")
          .eq("id", orderData.id)
          .single();

        if (!error && data?.status) {
          setLiveStatus(String(data.status));
        }
      } catch (err) {
        if (!silent) {
          console.warn("Gagal mengecek status pesanan:", err);
        }
      } finally {
        if (!silent) setCheckingStatus(false);
      }
    },
    [orderData?.id],
  );

  // Otomatis generate struk & kosongkan keranjang setiap status berubah
  useEffect(() => {
    if (!effectiveOrderData) return;
    setReceiptText(generateCafeReceiptText(effectiveOrderData));
    clearCart();
  }, [effectiveOrderData, clearCart]);

  // Notifikasi awal (pending QR / COD) — hanya 1x
  useEffect(() => {
    if (!orderData || initialNotifiedRef.current) return;
    initialNotifiedRef.current = true;
    const receiptCode = buildReceiptCode({ id: orderData.id });

    if (isCod) {
      void sendInstantNotification(
        "Pesanan COD Diterima!",
        `Struk ${receiptCode} tercatat. Siapkan pembayaran saat pesanan diterima.`,
        { screen: "/orders", orderId: orderData.id },
      ).catch((err) => console.warn("Gagal mengirim notif COD:", err));

      void scheduleDelayedNotification(
        "Pesanan Kopi Siap!",
        orderData.deliveryType === "Delivery"
          ? `Pesanan ${receiptCode} siap diantar ke lokasimu.`
          : `Pesanan ${receiptCode} siap diambil di meja pick-up BidhengCoffe.`,
        15,
        { screen: "/orders", orderId: orderData.id },
      )
        .then((id) => setPickupNotifId(id))
        .catch((err) => console.warn("Gagal menjadwalkan notif pesanan:", err));
    } else if (!isPaid && orderData.qrToken) {
      void sendInstantNotification(
        "Menunggu Pembayaran",
        `Scan QR pada pesanan ${receiptCode} sebelum waktu habis untuk verifikasi otomatis.`,
        { screen: "/orders", orderId: orderData.id },
      ).catch((err) => console.warn("Gagal mengirim notif pending:", err));
    }
  }, [orderData, isCod, isPaid]);

  // Saat status berubah jadi LUNAS (hasil scan QR atau admin), jadwalkan pengingat siap
  useEffect(() => {
    if (!orderData || !isPaid || paidNotifiedRef.current) return;
    paidNotifiedRef.current = true;
    const receiptCode = buildReceiptCode({ id: orderData.id });

    void scheduleDelayedNotification(
      "Pesanan Kopi Siap!",
      orderData.deliveryType === "Delivery"
        ? `Pesanan ${receiptCode} siap diantar ke lokasimu.`
        : `Pesanan ${receiptCode} siap diambil di meja pick-up BidhengCoffe.`,
      15,
      { screen: "/orders", orderId: orderData.id },
    )
      .then((id) => setPickupNotifId(id))
      .catch((err) => console.warn("Gagal menjadwalkan notif pesanan:", err));
  }, [orderData, isPaid]);

  // Auto-polling tiap 5 detik selama masih menunggu verifikasi QR
  useEffect(() => {
    if (!orderData?.id || !isWaitingQrPayment || isQrExpired) return;
    const interval = setInterval(() => {
      void checkOrderStatus(true);
    }, 5000);
    return () => clearInterval(interval);
  }, [orderData?.id, isWaitingQrPayment, isQrExpired, checkOrderStatus]);

  const handleCancelPickupReminder = async () => {
    if (!pickupNotifId) return;
    try {
      await cancelScheduledReminder(pickupNotifId);
      setPickupNotifId(null);
      Alert.alert(
        "Pengingat Dibatalkan",
        "Notifikasi pesanan siap berhasil dibatalkan.",
      );
    } catch (err: any) {
      Alert.alert(
        "Gagal Membatalkan",
        err?.message || "Tidak dapat membatalkan pengingat notifikasi.",
      );
    }
  };

  const handleShareReceipt = async () => {
    if (!receiptText) return;
    await Share.share({
      message: receiptText,
      title: `Struk Bidheng Coffee #${orderData?.id?.slice(0, 8)}`,
    });
  };

  // Konfigurasi badge dinamis sesuai status
  const badgeStyle = isPaid
    ? {
        bg: isDark ? "#183027" : "#ECFDF5",
        text: isDark ? "#A7F3D0" : "#166534",
        label: "✓ Pembayaran Berhasil",
      }
    : isCancelled || isQrExpired
      ? {
          bg: isDark ? "#321D1A" : "#FEF2F2",
          text: isDark ? "#FCA5A5" : "#B91C1C",
          label: isQrExpired ? "QR Kedaluwarsa" : "Pesanan Dibatalkan",
        }
      : isCod
        ? {
            bg: isDark ? "#2F2414" : "#FFFBEB",
            text: isDark ? "#FCD34D" : "#B45309",
            label: "Menunggu Konfirmasi (COD)",
          }
        : {
            bg: isDark ? "#2F2414" : "#FFFBEB",
            text: isDark ? "#FCD34D" : "#B45309",
            label: "Menunggu Pembayaran QR",
          };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={[styles.badge, { backgroundColor: badgeStyle.bg }]}>
        <Text style={[styles.badgeText, { color: badgeStyle.text }]}>
          {badgeStyle.label}
        </Text>
      </View>

      <Text style={styles.title}>
        {isWaitingQrPayment ? "Selesaikan Pembayaran" : "Struk Digital Anda"}
      </Text>
      <Text style={styles.subtitle}>
        {isWaitingQrPayment
          ? "Scan QR Code di bawah untuk verifikasi otomatis. Struk akan muncul setelah pembayaran LUNAS."
          : "Struk dibuat otomatis sebagai bukti transaksi resmi Bidheng Coffee."}
      </Text>

      {/* Saat menunggu pembayaran QR: hanya tampilkan QR + Nominal yang harus dibayar */}
      {orderData && isWaitingQrPayment && (
        <View style={{ marginBottom: 18 }}>
          <QrPaymentCard
            orderId={orderData.id}
            qrToken={orderData.qrToken}
            qrExpiresAt={orderData.qrExpiresAt}
            paymentMethod={orderData.paymentMethod}
            status={liveStatus}
            onExpired={() => setIsQrExpired(true)}
          />

          <View style={styles.amountCard}>
            <Text style={styles.amountLabel}>Total yang Harus Dibayar</Text>
            <Text style={styles.amountValue}>
              {formatRupiah(Number(orderData.totalAmount ?? 0))}
            </Text>
            <Text style={styles.amountMeta}>
              {buildReceiptCode({ id: orderData.id })} •{" "}
              {orderData.paymentMethod}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.refreshStatusBtn}
            disabled={checkingStatus}
            onPress={() => void checkOrderStatus(false)}
          >
            {checkingStatus ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons
                name="refresh-outline"
                size={16}
                color={colors.primary}
              />
            )}
            <Text style={styles.refreshStatusText}>
              {checkingStatus ? "Mengecek status..." : "Cek Status Pembayaran"}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Struk & tombol bagikan baru muncul setelah pembayaran terverifikasi / COD */}
      {!isWaitingQrPayment && (
        <>
          <View style={styles.receiptPaper}>
            <Text style={styles.receiptMono}>
              {receiptText || "Memuat rincian transaksi..."}
            </Text>
          </View>

          {pickupNotifId && (
            <TouchableOpacity
              style={styles.cancelNotifBtn}
              onPress={() => void handleCancelPickupReminder()}
            >
              <Text style={styles.cancelNotifBtnText}>
                Batalkan Pengingat Pesanan Siap
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={handleShareReceipt}
          >
            <Text style={styles.primaryBtnText}>Bagikan / Simpan Struk</Text>
          </TouchableOpacity>
        </>
      )}

      <TouchableOpacity
        style={styles.secondaryBtn}
        onPress={() => router.replace("/orders")}
      >
        <Text style={styles.secondaryBtnText}>Lihat Riwayat Pesanan</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.ghostBtn}
        onPress={() => router.replace("/")}
      >
        <Text style={styles.ghostBtnText}>Kembali ke Beranda</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function createStyles(
  colors: ReturnType<typeof useTheme>["colors"],
  isDark: boolean,
) {
  const danger = isDark ? "#FCA5A5" : "#B91C1C";

  return StyleSheet.create({
    container: {
      padding: 20,
      paddingTop: 28,
      paddingBottom: 36,
      backgroundColor: colors.background,
      flexGrow: 1,
    },
    badge: {
      alignSelf: "center",
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: 999,
      marginBottom: 12,
    },
    badgeText: { fontWeight: "700", fontSize: 13 },
    title: {
      fontSize: 22,
      fontWeight: "800",
      textAlign: "center",
      color: colors.textPrimary,
    },
    subtitle: {
      fontSize: 13,
      textAlign: "center",
      color: colors.textSecondary,
      marginTop: 4,
      marginBottom: 18,
    },
    amountCard: {
      marginTop: 12,
      paddingVertical: 14,
      paddingHorizontal: 16,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.cardBg,
      alignItems: "center",
      gap: 4,
    },
    amountLabel: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    amountValue: {
      fontSize: 26,
      fontWeight: "800",
      color: colors.primary,
      fontVariant: ["tabular-nums"],
    },
    amountMeta: {
      fontSize: 11.5,
      fontWeight: "600",
      color: colors.textSecondary,
    },
    refreshStatusBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      marginTop: 10,
      paddingVertical: 11,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.cardBg,
    },
    refreshStatusText: {
      color: colors.primary,
      fontWeight: "700",
      fontSize: 13,
    },
    receiptPaper: {
      backgroundColor: colors.cardBg,
      padding: 16,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 20,
    },
    receiptMono: {
      fontFamily: "monospace",
      fontSize: 12,
      lineHeight: 18,
      color: colors.textPrimary,
    },
    cancelNotifBtn: {
      borderWidth: 1,
      borderColor: isDark ? "#6B2727" : "#FECACA",
      backgroundColor: isDark ? "#321D1A" : "#FEF2F2",
      paddingVertical: 12,
      borderRadius: 14,
      alignItems: "center",
      marginBottom: 10,
    },
    cancelNotifBtnText: { color: danger, fontWeight: "700", fontSize: 14 },
    primaryBtn: {
      backgroundColor: colors.primary,
      paddingVertical: 14,
      borderRadius: 14,
      alignItems: "center",
      marginBottom: 10,
    },
    primaryBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
    secondaryBtn: {
      backgroundColor: isDark ? "#251F1B" : "#FAF9F6",
      paddingVertical: 14,
      borderRadius: 14,
      alignItems: "center",
      marginBottom: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    secondaryBtnText: {
      color: colors.primary,
      fontWeight: "700",
      fontSize: 15,
    },
    ghostBtn: { paddingVertical: 10, alignItems: "center" },
    ghostBtnText: {
      color: colors.textSecondary,
      fontWeight: "600",
      fontSize: 14,
    },
  });
}
