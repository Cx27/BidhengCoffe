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

const DELIVERY_FEE = 8000;
const PAYMENT_METHODS = [
  "QRIS",
  "Transfer Bank",
  "COD (Bayar di Tempat)",
] as const;
type PaymentMethod = (typeof PAYMENT_METHODS)[number];
type DeliveryType = "Delivery" | "Pick-up";

export default function PaymentScreen() {
  const router = useRouter();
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
        status: "LUNAS",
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
        createdAt: created.created_at || new Date().toISOString(),
      };

      // Bersihkan data pengiriman sekali pakai setelah pesanan tersimpan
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
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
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
            <Text
              style={[styles.methodText, active && styles.methodTextActive]}
            >
              {method}
            </Text>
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
            Konfirmasi & Selesaikan Pesanan
          </Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 20, paddingBottom: 36 },
  title: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1F2937",
    marginBottom: 16,
  },
  methodCard: {
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    marginBottom: 12,
  },
  methodCardActive: {
    backgroundColor: "#FEF3C7",
    borderColor: "#D97706",
  },
  methodText: { fontSize: 16, color: "#1F2937", fontWeight: "normal" },
  methodTextActive: { fontWeight: "bold" },
  summary: {
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginTop: 8,
    marginBottom: 12,
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#1F2937",
    marginBottom: 8,
  },
  summaryLine: { color: "#4B5563", marginBottom: 4 },
  summaryLineLast: { marginBottom: 8 },
  totalLine: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#111827",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    paddingTop: 8,
  },
  confirmBtn: {
    backgroundColor: "#D97706",
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 8,
  },
  confirmBtnBusy: { backgroundColor: "#F59E0B", opacity: 0.8 },
  confirmBtnText: { color: "#FFFFFF", fontSize: 16, fontWeight: "bold" },
});
