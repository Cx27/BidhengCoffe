import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    Modal,
    Pressable,
    RefreshControl,
    ScrollView,
    Share,
    StyleSheet,
    Text,
    View,
} from "react-native";

import { useAuth } from "@/context/AuthContext";
import { supabase } from "../lib/supabase";
import {
    buildReceiptCode,
    formatRupiah,
    generateCafeReceiptText,
    ReceiptItem,
    ReceiptOrderData,
} from "../utils/receiptGenerator";
import { useTheme } from "./context/ThemeContext";

interface OrderRecord {
  id: string;
  user_id?: string | null;
  customer_name?: string | null;
  items?: any;
  subtotal?: number | null;
  delivery_fee?: number | null;
  total_amount?: number | null;
  payment_method?: string | null;
  delivery_type?: string | null;
  address?: string | null;
  notes?: string | null;
  status?: string | null;
  created_at?: string | null;
}

export default function OrdersHistoryScreen() {
  const router = useRouter();
  const { user, isGuest } = useAuth();
  const { colors } = useTheme();

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);

  const fetchOrdersHistory = useCallback(async () => {
    try {
      setErrorMsg(null);
      let query = supabase
        .from("coffee_orders")
        .select("*")
        .order("created_at", { ascending: false });

      if (user?.id) {
        query = query.eq("user_id", user.id);
      }

      const { data, error } = await query;

      if (error) {
        throw error;
      }

      setOrders(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setErrorMsg(err?.message || "Gagal memuat riwayat pesanan.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void fetchOrdersHistory();
  }, [fetchOrdersHistory]);

  const onRefresh = () => {
    setRefreshing(true);
    void fetchOrdersHistory();
  };

  const normalizeItems = (rawItems: any): ReceiptItem[] => {
    if (!rawItems) return [];
    let parsed = rawItems;
    if (typeof rawItems === "string") {
      try {
        parsed = JSON.parse(rawItems);
      } catch {
        return [];
      }
    }
    if (!Array.isArray(parsed)) return [];
    return parsed.map((entry: any) => ({
      name: entry?.name ?? entry?.product?.name ?? "Menu Kopi",
      quantity: Number(entry?.quantity ?? 1),
      price: Number(entry?.price ?? entry?.product?.price ?? 0),
    }));
  };

  const mapToReceiptData = (record: OrderRecord): ReceiptOrderData => {
    const normalizedItems = normalizeItems(record.items);
    const computedSubtotal =
      record.subtotal ??
      normalizedItems.reduce((sum, it) => sum + it.price * it.quantity, 0);
    const deliveryFee = Number(record.delivery_fee ?? 0);
    const totalAmount = Number(
      record.total_amount ?? computedSubtotal + deliveryFee,
    );

    return {
      id: String(record.id),
      customerName:
        record.customer_name ||
        user?.user_metadata?.full_name ||
        user?.email ||
        (isGuest ? "Guest Customer" : "Pelanggan Bidheng"),
      items: normalizedItems,
      subtotal: computedSubtotal,
      deliveryFee,
      totalAmount,
      paymentMethod: record.payment_method || "QRIS",
      deliveryType:
        record.delivery_type || (record.address ? "Delivery" : "Pick-up"),
      address: record.address || undefined,
      notes: record.notes || undefined,
      createdAt: record.created_at || undefined,
    };
  };

  const handleShareReceipt = async (record: OrderRecord) => {
    const receiptData = mapToReceiptData(record);
    const text = generateCafeReceiptText(receiptData);
    await Share.share({
      message: text,
      title: `Struk ${buildReceiptCode(record)}`,
    });
  };

  const renderOrderItem = ({ item }: { item: OrderRecord }) => {
    const itemList = normalizeItems(item.items);
    const totalAmount =
      item.total_amount ??
      itemList.reduce((acc, cur) => acc + cur.price * cur.quantity, 0);

    return (
      <View
        style={[
          styles.card,
          { backgroundColor: colors.cardBg, borderColor: colors.border },
        ]}
      >
        <View style={styles.receiptTopRow}>
          <View>
            <Text style={[styles.receiptCode, { color: colors.textPrimary }]}>
              {buildReceiptCode(item)}
            </Text>
            <Text style={[styles.receiptDate, { color: colors.textSecondary }]}>
              {item.created_at
                ? new Date(item.created_at).toLocaleString("id-ID", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })
                : "Baru saja"}
            </Text>
          </View>

          <View style={styles.paidBadge}>
            <Text style={styles.paidBadgeText}>
              {(item.status || "LUNAS").toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.itemsPreview}>
          {itemList.length > 0 ? (
            itemList.map((prod, idx) => (
              <Text
                key={`${item.id}-${idx}`}
                style={[styles.itemLine, { color: colors.textSecondary }]}
              >
                • {prod.name} ({prod.quantity}x) —{" "}
                {formatRupiah(prod.price * prod.quantity)}
              </Text>
            ))
          ) : (
            <Text style={[styles.itemLine, { color: colors.textSecondary }]}>
              Detail item transaksi tercatat
            </Text>
          )}
        </View>

        <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
          <View>
            <Text style={{ fontSize: 11, color: colors.textSecondary }}>
              Total Bayar ({item.payment_method || "QRIS"})
            </Text>
            <Text style={[styles.totalText, { color: colors.primary }]}>
              {formatRupiah(totalAmount)}
            </Text>
          </View>

          <Pressable
            onPress={() => setSelectedOrder(item)}
            style={[styles.viewReceiptBtn, { backgroundColor: colors.primary }]}
          >
            <Ionicons name="receipt-outline" size={15} color="#FFFFFF" />
            <Text style={styles.viewReceiptBtnText}>Lihat Struk</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* HEADER */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.replace("/")}
          style={[
            styles.backBtn,
            { backgroundColor: colors.cardBg, borderColor: colors.border },
          ]}
        >
          <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
            Riwayat Pesanan
          </Text>
          <Text style={{ fontSize: 12, color: colors.textSecondary }}>
            Arsip transaksi & struk pembayaran resmi
          </Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={{ marginTop: 10, color: colors.textSecondary }}>
            Memuat riwayat transaksi...
          </Text>
        </View>
      ) : errorMsg ? (
        <View style={styles.centerBox}>
          <Text
            style={{ color: "#DC2626", textAlign: "center", marginBottom: 12 }}
          >
            {errorMsg}
          </Text>
          <Pressable
            onPress={fetchOrdersHistory}
            style={[styles.viewReceiptBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={styles.viewReceiptBtnText}>Coba Lagi</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item, idx) => String(item.id ?? idx)}
          renderItem={renderOrderItem}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListEmptyComponent={
            <View style={styles.centerBox}>
              <Ionicons
                name="cafe-outline"
                size={48}
                color={colors.textSecondary}
              />
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "700",
                  color: colors.textPrimary,
                  marginTop: 12,
                }}
              >
                Belum Ada Riwayat Pesanan
              </Text>
              <Text
                style={{
                  fontSize: 13,
                  color: colors.textSecondary,
                  textAlign: "center",
                  marginTop: 4,
                  marginBottom: 16,
                }}
              >
                Struk digital akan tercatat otomatis di sini setelah Anda
                menyelesaikan pembayaran.
              </Text>
              <Pressable
                onPress={() => router.replace("/")}
                style={[
                  styles.viewReceiptBtn,
                  { backgroundColor: colors.primary, paddingHorizontal: 18 },
                ]}
              >
                <Text style={styles.viewReceiptBtnText}>
                  Pesan Kopi Sekarang
                </Text>
              </Pressable>
            </View>
          }
        />
      )}

      {/* MODAL PREVIEW STRUK RESMI DARI RIWAYAT */}
      <Modal
        visible={!!selectedOrder}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedOrder(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Struk Transaksi Resmi</Text>
              <Pressable onPress={() => setSelectedOrder(null)}>
                <Ionicons name="close" size={24} color="#374151" />
              </Pressable>
            </View>

            <ScrollView style={styles.receiptPaper}>
              <Text style={styles.receiptMono}>
                {selectedOrder
                  ? generateCafeReceiptText(mapToReceiptData(selectedOrder))
                  : ""}
              </Text>
            </ScrollView>

            {selectedOrder && (
              <Pressable
                onPress={() => void handleShareReceipt(selectedOrder)}
                style={[styles.shareBtn, { backgroundColor: colors.primary }]}
              >
                <Ionicons name="share-outline" size={18} color="#FFFFFF" />
                <Text style={styles.shareBtnText}>Bagikan / Simpan Struk</Text>
              </Pressable>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 48,
    paddingBottom: 12,
  },
  backBtn: {
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  headerTitle: { fontSize: 20, fontWeight: "800" },
  centerBox: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 28,
    marginTop: 40,
  },
  card: {
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
  },
  receiptTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 10,
  },
  receiptCode: { fontSize: 15, fontWeight: "800" },
  receiptDate: { fontSize: 12, marginTop: 2 },
  paidBadge: {
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  paidBadgeText: { color: "#166534", fontSize: 11, fontWeight: "800" },
  itemsPreview: { marginBottom: 10, gap: 3 },
  itemLine: { fontSize: 13 },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    paddingTop: 10,
  },
  totalText: { fontSize: 16, fontWeight: "800" },
  viewReceiptBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  viewReceiptBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    maxHeight: "82%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  modalTitle: { fontSize: 17, fontWeight: "800", color: "#111827" },
  receiptPaper: {
    backgroundColor: "#F9FAFB",
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 14,
  },
  receiptMono: {
    fontFamily: "monospace",
    fontSize: 12,
    lineHeight: 18,
    color: "#111827",
  },
  shareBtn: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: 10,
  },
  shareBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
});
