import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useAuth } from "../../context/AuthContext";
import { createCoffeeOrder } from "../../services/orderService";
import {
  formatRupiah,
  ReceiptItem,
  ReceiptOrderData,
} from "../../utils/receiptGenerator";
import { useCart, useDelivery } from "../context/CartContext";
import { useTheme } from "../context/ThemeContext";

const DELIVERY_FEE = 8000;
const PAYMENT_TTL_MINUTES = 15;
const PAYMENT_METHODS = [
  "QRIS",
  "Transfer Bank",
  "COD (Bayar di Tempat)",
] as const;
type PaymentMethod = (typeof PAYMENT_METHODS)[number];
type DeliveryType = "Delivery" | "Pick-up";

function generateQrToken(): string {
  const rand = Math.random().toString(36).slice(2, 12);
  const rand2 = Math.random().toString(36).slice(2, 12);
  return `bc_${Date.now().toString(36)}_${rand}${rand2}`;
}

export default function PaymentScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const styles = createStyles(colors, isDark);
  // Hanya jenis layanan yang dikirim dari address.tsx; alamat & catatan dibaca dari context
  const params = useLocalSearchParams<{ deliveryType?: string }>();

  const { items, totalPrice, clearCart } = useCart();
  const { delivery, resetDeliveryExtras } = useDelivery();
  const { user, isGuest } = useAuth();

  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>("QRIS");
  const [isProcessing, setIsProcessing] = useState(false);
  // Guard untuk mencegah pesanan ganda saat tombol ditekan berulang
  const submittingRef = useRef(false);

  // Validasi nilai params, jangan percaya langsung
  const deliveryType: DeliveryType =
    params.deliveryType === "Pick-up" ? "Pick-up" : "Delivery";
  const isDelivery = deliveryType === "Delivery";
  const deliveryFee = isDelivery ? DELIVERY_FEE : 0;
  const subtotal = Number(totalPrice ?? 0);
  const grandTotal = subtotal + deliveryFee;

  const addressText = delivery.addressText.trim();
  const notes =
    [delivery.landmarkNote, delivery.deliveryNote]
      .map((s) => s.trim())
      .filter(Boolean)
      .join(" | ") || null;

  const requiresQrPayment = selectedMethod !== "COD (Bayar di Tempat)";

  const handleConfirmPayment = async () => {
    if (submittingRef.current) return;

    if (items.length === 0) {
      Alert.alert("Keranjang Kosong", "Pilih menu kopi terlebih dahulu.");
      return;
    }

    if (isDelivery && !addressText) {
      Alert.alert(
        "Alamat Kosong",
        "Layanan Delivery membutuhkan alamat. Kembali ke halaman alamat untuk mengisinya.",
      );
      return;
    }

    submittingRef.current = true;
    setIsProcessing(true);

    const mappedItems: ReceiptItem[] = items.map((item) => ({
      name: item.name,
      quantity: Number(item.quantity ?? 1),
      price: Number(item.price ?? 0),
    }));

    const customerName =
      user?.user_metadata?.callsign ||
      user?.user_metadata?.full_name ||
      user?.email ||
      (isGuest ? "Guest Customer" : "Pelanggan Bidheng");

    // Generate QR sekali pakai + batas waktu 15 menit khusus QRIS & Transfer Bank
    const qrToken = requiresQrPayment ? generateQrToken() : null;
    const qrExpiresAt = requiresQrPayment
      ? new Date(Date.now() + PAYMENT_TTL_MINUTES * 60 * 1000).toISOString()
      : null;

    try {
      const created = await createCoffeeOrder({
        userId: user?.id ?? null,
        customerName,
        items: mappedItems,
        subtotal,
        deliveryFee,
        totalAmount: grandTotal,
        paymentMethod: selectedMethod,
        deliveryType,
        address: isDelivery ? addressText : null,
        notes,
        status: "pending",
        qrToken,
        qrExpiresAt,
      });

      const finalOrder: ReceiptOrderData = {
        id: String(created.id),
        customerName: created.customer_name || customerName,
        items:
          Array.isArray(created.items) && created.items.length > 0
            ? created.items
            : mappedItems,
        subtotal: Number(created.subtotal ?? subtotal),
        deliveryFee: Number(created.delivery_fee ?? deliveryFee),
        totalAmount: Number(created.total_amount ?? grandTotal),
        paymentMethod: created.payment_method || selectedMethod,
        deliveryType: created.delivery_type || deliveryType,
        address: created.address ?? undefined,
        notes: created.notes ?? undefined,
        status: String(created.status ?? "pending"),
        qrToken: created.qr_token ?? qrToken,
        qrExpiresAt: created.qr_expires_at ?? qrExpiresAt,
        createdAt: created.created_at || new Date().toISOString(),
      };

      // Bersihkan keranjang & data pengiriman sekali pakai setelah pesanan tersimpan
      clearCart();
      resetDeliveryExtras();

      router.replace({
        pathname: "/checkout/confirmation",
        params: { orderPayload: JSON.stringify(finalOrder) },
      });
    } catch (err: any) {
      Alert.alert(
        "Pembayaran Gagal",
        err?.message || "Terjadi kendala saat menyimpan transaksi ke database.",
      );
    } finally {
      submittingRef.current = false;
      setIsProcessing(false);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.content,
        { flexGrow: 1, backgroundColor: colors.background },
      ]}
    >
      <Text style={styles.title}>Pilih Metode Pembayaran</Text>

      {PAYMENT_METHODS.map((method) => {
        const active = selectedMethod === method;
        return (
          <Pressable
            key={method}
            disabled={isProcessing}
            onPress={() => setSelectedMethod(method)}
            style={[styles.methodCard, active && styles.methodCardActive]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                style={[styles.methodText, active && styles.methodTextActive]}
              >
                {method}
              </Text>
              <Text style={styles.methodHint}>
                {method === "COD (Bayar di Tempat)"
                  ? "Verifikasi manual oleh Admin/kurir"
                  : "QR verifikasi otomatis • batas waktu 15 menit"}
              </Text>
            </View>
            <View style={[styles.radio, active && styles.radioActive]}>
              {active && (
                <Ionicons name="checkmark" size={13} color="#FFFFFF" />
              )}
            </View>
          </Pressable>
        );
      })}

      <View style={styles.summary}>
        <Text style={styles.summaryTitle}>
          Ringkasan Tagihan ({items.length} jenis item)
        </Text>
        <Text style={styles.summaryLine}>
          Layanan: {deliveryType} • Metode: {selectedMethod}
        </Text>
        {isDelivery && (
          <Text style={styles.summaryLine} numberOfLines={2}>
            Alamat: {addressText || "-"}
          </Text>
        )}
        <Text style={styles.summaryLine}>
          Subtotal: {formatRupiah(subtotal)}
        </Text>
        <Text style={[styles.summaryLine, styles.summaryLineLast]}>
          Biaya Kirim: {formatRupiah(deliveryFee)}
        </Text>
        <Text style={styles.totalLine}>
          Total Bayar: {formatRupiah(grandTotal)}
        </Text>
      </View>

      <Pressable
        disabled={isProcessing}
        onPress={() => void handleConfirmPayment()}
        style={[styles.confirmBtn, isProcessing && styles.confirmBtnBusy]}
      >
        {isProcessing ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.confirmBtnText}>
            {requiresQrPayment
              ? "Buat Pesanan & Tampilkan QR"
              : "Konfirmasi & Buat Pesanan"}
          </Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

function createStyles(
  colors: ReturnType<typeof useTheme>["colors"],
  isDark: boolean,
) {
  const softBackground = isDark ? "#251F1B" : "#FAF9F6";

  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: {
      flexGrow: 1,
      padding: 20,
      paddingBottom: 36,
      backgroundColor: colors.background,
      gap: 2,
    },
    title: {
      fontSize: 18,
      fontWeight: "800",
      color: colors.textPrimary,
      marginBottom: 16,
    },
    methodCard: {
      backgroundColor: colors.cardBg,
      padding: 16,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 12,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    methodCardActive: {
      backgroundColor: softBackground,
      borderColor: colors.accent,
    },
    methodText: {
      fontSize: 15,
      color: colors.textSecondary,
      fontWeight: "600",
    },
    methodTextActive: { color: colors.textPrimary, fontWeight: "800" },
    methodHint: {
      fontSize: 11.5,
      color: colors.textSecondary,
    },
    radio: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 1.5,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    radioActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    summary: {
      backgroundColor: colors.cardBg,
      padding: 16,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      marginTop: 8,
      marginBottom: 12,
    },
    summaryTitle: {
      fontSize: 15,
      fontWeight: "800",
      color: colors.textPrimary,
      marginBottom: 8,
    },
    summaryLine: { color: colors.textSecondary, marginBottom: 5, fontSize: 13 },
    summaryLineLast: { marginBottom: 8 },
    totalLine: {
      fontSize: 17,
      fontWeight: "800",
      color: colors.textPrimary,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 12,
      marginTop: 3,
    },
    confirmBtn: {
      backgroundColor: colors.primary,
      paddingVertical: 15,
      paddingHorizontal: 14,
      borderRadius: 14,
      alignItems: "center",
      marginTop: 8,
    },
    confirmBtnBusy: { opacity: 0.7 },
    confirmBtnText: { color: "#FFFFFF", fontSize: 16, fontWeight: "bold" },
  });
}
