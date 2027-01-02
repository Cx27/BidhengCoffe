// app/admin.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import {
  CoffeeOrder,
  fetchCoffeeOrders,
  OrderStatus,
  updateCoffeeOrderStatus,
} from "@/services/orderService";
import {
  buildReceiptCode,
  formatRupiah,
  ReceiptItem,
} from "@/utils/receiptGenerator";
import { useTheme } from "./context/ThemeContext";

type MainTab = "active" | "history" | "analytics";
type ActiveSubFilter = "all" | "pending" | "LUNAS";

const CHART_PALETTE = [
  "#7C2D12",
  "#D97706",
  "#059669",
  "#2563EB",
  "#9333EA",
  "#DC2626",
  "#0D9488",
  "#64748B",
];

function confirmAction(
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void | Promise<void>,
) {
  if (Platform.OS === "web") {
    if (
      typeof window !== "undefined" &&
      window.confirm(`${title}\n\n${message}`)
    ) {
      void onConfirm();
    }
    return;
  }

  Alert.alert(title, message, [
    { text: "Batal", style: "cancel" },
    { text: confirmLabel, onPress: () => void onConfirm() },
  ]);
}

function parseOrderItems(order: CoffeeOrder): ReceiptItem[] {
  const raw: unknown = order.items;
  if (Array.isArray(raw)) return raw as ReceiptItem[];
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as ReceiptItem[];
    } catch {
      return [];
    }
  }
  if (order.item_name) {
    return [
      {
        name: order.item_name,
        quantity: Number(order.quantity || 1),
        price: Number(order.total_amount ?? order.total_price ?? 0),
      },
    ];
  }
  return [];
}

function normalizeStatus(status?: string | null): OrderStatus {
  const val = String(status ?? "pending")
    .trim()
    .toLowerCase();
  if (val === "lunas" || val === "paid") return "LUNAS";
  if (val === "completed" || val === "selesai") return "completed";
  return "pending";
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

interface StatRow {
  label: string;
  count: number;
  amount: number;
  percent: number;
  color: string;
}

export default function AdminDashboardScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const { user, isAdmin, isLoading: authLoading, signOut } = useAuth();
  const { colors, isDark, toggleTheme } = useTheme();

  const [orders, setOrders] = useState<CoffeeOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<MainTab>("active");
  const [activeSubFilter, setActiveSubFilter] =
    useState<ActiveSubFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const loadAllOrders = useCallback(async () => {
    try {
      setErrorMsg(null);
      const data = await fetchCoffeeOrders();
      setOrders(data);
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          "Gagal memuat daftar pesanan. Cek koneksi & policy RLS Supabase.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    loadAllOrders();
  }, [authLoading, isAdmin, loadAllOrders]);

  // Supabase Realtime: otomatis perbarui daftar saat ada INSERT / UPDATE / DELETE
  useEffect(() => {
    if (authLoading || !isAdmin) return;

    const channel = supabase
      .channel("admin-coffee-orders-realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "coffee_orders",
        },
        (payload) => {
          if (payload.eventType === "INSERT" && payload.new) {
            const newOrder = payload.new as CoffeeOrder;
            setOrders((prev) => {
              if (prev.some((row) => row.id === newOrder.id)) return prev;
              return [newOrder, ...prev];
            });
          } else if (payload.eventType === "UPDATE" && payload.new) {
            const updatedOrder = payload.new as CoffeeOrder;
            setOrders((prev) =>
              prev.map((row) =>
                row.id === updatedOrder.id ? { ...row, ...updatedOrder } : row,
              ),
            );
          } else if (payload.eventType === "DELETE" && payload.old) {
            const deletedId = (payload.old as { id?: string }).id;
            if (deletedId) {
              setOrders((prev) => prev.filter((row) => row.id !== deletedId));
            }
          }
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [authLoading, isAdmin]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    loadAllOrders();
  }, [loadAllOrders]);

  const handleLogout = useCallback(() => {
    confirmAction(
      "Logout Admin",
      "Yakin ingin keluar dari akun Admin?",
      "Keluar",
      async () => {
        await signOut();
      },
    );
  }, [signOut]);

  const handleChangeStatus = useCallback(
    (order: CoffeeOrder, nextStatus: OrderStatus) => {
      const current = normalizeStatus(order.status);
      if (current === nextStatus) return;

      const labelMap: Record<OrderStatus, string> = {
        pending: "Pending",
        LUNAS: "Lunas",
        completed: "Selesai",
      };
      const receiptCode = buildReceiptCode(order);

      confirmAction(
        "Ubah Status Pesanan",
        `Ubah ${receiptCode} menjadi "${labelMap[nextStatus]}"?`,
        "Ya, Ubah",
        async () => {
          try {
            setUpdatingId(order.id);
            await updateCoffeeOrderStatus(order.id, nextStatus);

            setOrders((prev) =>
              prev.map((row) =>
                row.id === order.id ? { ...row, status: nextStatus } : row,
              ),
            );

            // Trigger Remote Push via Supabase Edge Function (non-blocking)
            if (
              order.user_id &&
              (nextStatus === "LUNAS" || nextStatus === "completed")
            ) {
              try {
                await supabase.functions.invoke("notify-order-status", {
                  body: {
                    orderId: order.id,
                    userId: order.user_id,
                    status: nextStatus,
                    receiptCode,
                  },
                });
              } catch (pushErr) {
                console.warn("Edge Function push gagal/belum aktif:", pushErr);
              }
            }
          } catch (err: any) {
            if (Platform.OS === "web") {
              window.alert(
                err?.message || "Tidak dapat mengubah status pesanan.",
              );
            } else {
              Alert.alert(
                "Gagal Update",
                err?.message || "Tidak dapat mengubah status pesanan.",
              );
            }
          } finally {
            setUpdatingId(null);
          }
        },
      );
    },
    [],
  );

  // Hitung KPI & data analitik (terlaris, metode bayar, layanan)
  const analytics = useMemo(() => {
    let pendingCount = 0;
    let lunasCount = 0;
    let completedCount = 0;
    let validRevenue = 0;
    let validOrdersCount = 0;
    let totalCupsSold = 0;

    const productMap = new Map<string, { count: number; amount: number }>();
    const paymentMap = new Map<string, { count: number; amount: number }>();
    const deliveryMap = new Map<string, { count: number; amount: number }>();

    for (const order of orders) {
      const st = normalizeStatus(order.status);
      const amount = Number(order.total_amount ?? order.total_price ?? 0);

      if (st === "pending") pendingCount += 1;
      if (st === "LUNAS") lunasCount += 1;
      if (st === "completed") completedCount += 1;

      const isPaidOrDone = st === "LUNAS" || st === "completed";
      if (isPaidOrDone) {
        validRevenue += amount;
        validOrdersCount += 1;
      }

      // Gunakan pesanan LUNAS/Selesai untuk analitik produk; jika belum ada yang lunas,
      // tetap hitung seluruh pesanan agar chart tidak kosong saat awal operasional.
      const items = parseOrderItems(order);
      for (const it of items) {
        const key = (it.name || "Menu Lain").trim();
        const qty = Math.max(1, Number(it.quantity || 1));
        const rev = Number(it.price || 0) * qty;
        totalCupsSold += qty;

        const prev = productMap.get(key) ?? { count: 0, amount: 0 };
        productMap.set(key, {
          count: prev.count + qty,
          amount: prev.amount + rev,
        });
      }

      const payKey = (order.payment_method || "QRIS").trim();
      const prevPay = paymentMap.get(payKey) ?? { count: 0, amount: 0 };
      paymentMap.set(payKey, {
        count: prevPay.count + 1,
        amount: prevPay.amount + amount,
      });

      const delKey = String(order.delivery_type || "Pick-up")
        .toLowerCase()
        .includes("pick")
        ? "Pick-up"
        : "Delivery";
      const prevDel = deliveryMap.get(delKey) ?? { count: 0, amount: 0 };
      deliveryMap.set(delKey, {
        count: prevDel.count + 1,
        amount: prevDel.amount + amount,
      });
    }

    const buildRows = (
      map: Map<string, { count: number; amount: number }>,
      denominator: number,
    ): StatRow[] => {
      const safeDenom = Math.max(1, denominator);
      return Array.from(map.entries())
        .map(([label, val]) => ({
          label,
          count: val.count,
          amount: val.amount,
          percent: Math.round((val.count / safeDenom) * 100),
        }))
        .sort((a, b) => b.count - a.count || b.amount - a.amount)
        .map((row, idx) => ({
          ...row,
          color: CHART_PALETTE[idx % CHART_PALETTE.length],
        }));
    };

    const productStats = buildRows(productMap, totalCupsSold);
    const paymentStats = buildRows(paymentMap, orders.length);
    const deliveryStats = buildRows(deliveryMap, orders.length);

    // Conic gradient string untuk donut chart murni di Web
    let cursor = 0;
    const conicStops = productStats
      .map((row) => {
        const start = cursor;
        const slice = totalCupsSold > 0 ? (row.count / totalCupsSold) * 100 : 0;
        cursor += slice;
        return `${row.color} ${start.toFixed(1)}% ${cursor.toFixed(1)}%`;
      })
      .join(", ");

    const donutGradient = conicStops
      ? `conic-gradient(${conicStops})`
      : `conic-gradient(${colors.border} 0% 100%)`;

    return {
      totalOrders: orders.length,
      activeCount: pendingCount + lunasCount,
      pendingCount,
      lunasCount,
      completedCount,
      validRevenue,
      validOrdersCount,
      avgOrderValue:
        validOrdersCount > 0 ? Math.round(validRevenue / validOrdersCount) : 0,
      totalCupsSold,
      productStats,
      topProduct: productStats[0] ?? null,
      paymentStats,
      deliveryStats,
      donutGradient,
    };
  }, [orders, colors.border]);

  // Filter pesanan berdasarkan Tab aktif (Aktif vs Riwayat) + sub-filter + search/grep
  const visibleOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return orders.filter((order) => {
      const st = normalizeStatus(order.status);

      if (activeTab === "active") {
        if (st === "completed") return false;
        if (activeSubFilter !== "all" && st !== activeSubFilter) return false;
      } else if (activeTab === "history") {
        if (st !== "completed") return false;
      }

      if (!q) return true;

      const items = parseOrderItems(order);
      const haystack = [
        buildReceiptCode(order),
        order.customer_name,
        order.user_id,
        order.item_name,
        order.address,
        order.notes,
        order.payment_method,
        order.delivery_type,
        st,
        ...items.map((it) => it.name),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [orders, activeTab, activeSubFilter, searchQuery]);

  const getStatusBadgeStyle = (status: OrderStatus) => {
    if (status === "LUNAS") {
      return {
        bg: isDark ? "#143528" : "#ECFDF5",
        border: isDark ? "#1F6B4E" : "#A7F3D0",
        text: isDark ? "#6EE7B7" : "#047857",
        label: "LUNAS • SIAP PROSES",
      };
    }
    if (status === "completed") {
      return {
        bg: isDark ? "#1E293B" : "#EFF6FF",
        border: isDark ? "#334155" : "#BFDBFE",
        text: isDark ? "#93C5FD" : "#1D4ED8",
        label: "SELESAI",
      };
    }
    return {
      bg: isDark ? "#3A2611" : "#FFFBEB",
      border: isDark ? "#784915" : "#FDE68A",
      text: isDark ? "#FCD34D" : "#B45309",
      label: "PENDING",
    };
  };

  if (authLoading) {
    return (
      <View
        style={[styles.centerScreen, { backgroundColor: colors.background }]}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // Guard RBAC
  if (!isAdmin) {
    return (
      <View
        style={[styles.centerScreen, { backgroundColor: colors.background }]}
      >
        <View
          style={[
            styles.deniedCard,
            { backgroundColor: colors.cardBg, borderColor: colors.border },
          ]}
        >
          <Ionicons name="shield-outline" size={44} color={colors.primary} />
          <Text style={[styles.deniedTitle, { color: colors.textPrimary }]}>
            Akses Khusus Admin
          </Text>
          <Text style={[styles.deniedSub, { color: colors.textSecondary }]}>
            Halaman verifikasi pembayaran dan pengelolaan pesanan hanya tersedia
            untuk akun dengan role admin.
          </Text>
          <Pressable
            onPress={() => router.replace("/")}
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={styles.primaryBtnText}>Kembali ke Beranda</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const renderOrderCard = ({ item }: { item: CoffeeOrder }) => {
    const status = normalizeStatus(item.status);
    const badge = getStatusBadgeStyle(status);
    const parsedItems = parseOrderItems(item);
    const total = Number(item.total_amount ?? item.total_price ?? 0);
    const isBusy = updatingId === item.id;

    return (
      <View
        style={[
          styles.orderCard,
          { backgroundColor: colors.cardBg, borderColor: colors.border },
        ]}
      >
        {/* Top Row: Receipt + Customer + Status */}
        <View style={styles.cardTopRow}>
          <View style={{ flex: 1 }}>
            <View style={styles.receiptInline}>
              <Text style={[styles.receiptCode, { color: colors.textPrimary }]}>
                {buildReceiptCode(item)}
              </Text>
              <Text style={[styles.dotSep, { color: colors.textSecondary }]}>
                •
              </Text>
              <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                {formatDateTime(item.created_at)}
              </Text>
            </View>
            <View style={[styles.infoRow, { marginTop: 4 }]}>
              <Ionicons
                name="person-outline"
                size={14}
                color={colors.primary}
              />
              <Text
                style={[styles.customerText, { color: colors.textPrimary }]}
                numberOfLines={1}
              >
                {item.customer_name || "Pelanggan Bidheng"}
                {item.user_id ? (
                  <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
                    {`  (${item.user_id.slice(0, 8)})`}
                  </Text>
                ) : null}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.statusBadge,
              { backgroundColor: badge.bg, borderColor: badge.border },
            ]}
          >
            <Text style={[styles.statusBadgeText, { color: badge.text }]}>
              {badge.label}
            </Text>
          </View>
        </View>

        {/* Daftar Menu */}
        <View
          style={[
            styles.itemsBox,
            {
              backgroundColor: isDark ? "#251F1B" : "#FAF9F6",
              borderColor: colors.border,
            },
          ]}
        >
          {parsedItems.map((orderItem, idx) => (
            <View key={`${item.id}-it-${idx}`} style={styles.itemLine}>
              <Text
                style={[styles.itemName, { color: colors.textPrimary }]}
                numberOfLines={1}
              >
                {orderItem.quantity}× {orderItem.name}
              </Text>
              <Text style={[styles.itemPrice, { color: colors.textSecondary }]}>
                {formatRupiah(
                  Number(orderItem.price || 0) *
                    Number(orderItem.quantity || 1),
                )}
              </Text>
            </View>
          ))}
        </View>

        {/* Lokasi & Catatan */}
        <View style={styles.detailsRow}>
          <View style={styles.infoRow}>
            <Ionicons
              name={
                String(item.delivery_type || "")
                  .toLowerCase()
                  .includes("pick")
                  ? "storefront-outline"
                  : "location-outline"
              }
              size={14}
              color={colors.accent}
            />
            <Text
              style={[styles.detailText, { color: colors.textSecondary }]}
              numberOfLines={2}
            >
              <Text style={{ fontWeight: "700", color: colors.textPrimary }}>
                {item.delivery_type || "Pick-up"}
              </Text>
              {item.address ? ` — ${item.address}` : " — Ambil di kedai"}
            </Text>
          </View>

          {item.notes ? (
            <View style={styles.infoRow}>
              <Ionicons
                name="chatbox-ellipses-outline"
                size={13}
                color={colors.textSecondary}
              />
              <Text style={[styles.noteText, { color: colors.textSecondary }]}>
                {item.notes}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Payment + Total */}
        <View style={[styles.paymentRow, { borderTopColor: colors.border }]}>
          <View style={styles.paymentChip}>
            <Ionicons name="card-outline" size={14} color={colors.primary} />
            <Text style={[styles.paymentMethod, { color: colors.textPrimary }]}>
              {item.payment_method || "QRIS"}
            </Text>
          </View>
          <Text style={[styles.totalText, { color: colors.primary }]}>
            {formatRupiah(total)}
          </Text>
        </View>

        {/* Tombol Aksi */}
        <View style={styles.actionsRow}>
          {status === "pending" && (
            <>
              <Pressable
                disabled={isBusy}
                onPress={() => handleChangeStatus(item, "LUNAS")}
                style={[
                  styles.actionBtn,
                  {
                    backgroundColor: "#059669",
                    borderColor: "#059669",
                    opacity: isBusy ? 0.65 : 1,
                  },
                ]}
              >
                {isBusy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={15}
                      color="#FFFFFF"
                    />
                    <Text style={[styles.actionBtnText, { color: "#FFFFFF" }]}>
                      Verifikasi Lunas
                    </Text>
                  </>
                )}
              </Pressable>
            </>
          )}

          {status === "LUNAS" && (
            <>
              <Pressable
                disabled={isBusy}
                onPress={() => handleChangeStatus(item, "pending")}
                style={[
                  styles.actionBtn,
                  styles.actionBtnGhost,
                  {
                    borderColor: colors.border,
                    opacity: isBusy ? 0.6 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.actionBtnText,
                    { color: colors.textSecondary },
                  ]}
                >
                  Kembalikan Pending
                </Text>
              </Pressable>

              <Pressable
                disabled={isBusy}
                onPress={() => handleChangeStatus(item, "completed")}
                style={[
                  styles.actionBtn,
                  {
                    backgroundColor: colors.primary,
                    borderColor: colors.primary,
                    opacity: isBusy ? 0.65 : 1,
                  },
                ]}
              >
                {isBusy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="flag-outline" size={14} color="#FFFFFF" />
                    <Text style={[styles.actionBtnText, { color: "#FFFFFF" }]}>
                      Tandai Selesai
                    </Text>
                  </>
                )}
              </Pressable>
            </>
          )}

          {status === "completed" && (
            <Pressable
              disabled={isBusy}
              onPress={() => handleChangeStatus(item, "LUNAS")}
              style={[
                styles.actionBtn,
                styles.actionBtnGhost,
                { borderColor: colors.border, opacity: isBusy ? 0.6 : 1 },
              ]}
            >
              <Ionicons
                name="arrow-undo-outline"
                size={14}
                color={colors.textSecondary}
              />
              <Text
                style={[styles.actionBtnText, { color: colors.textSecondary }]}
              >
                Buka Kembali ke Aktif
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  };

  const renderAnalytics = () => (
    <ScrollView
      contentContainerStyle={[
        styles.analyticsContent,
        isWide && styles.containerCentered,
      ]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={colors.primary}
        />
      }
    >
      {/* Top Insight Card */}
      <View
        style={[
          styles.heroMetricCard,
          {
            backgroundColor: isDark ? "#251A14" : "#FDF8F3",
            borderColor: isDark ? "#4B2E1E" : "#EBD8C5",
          },
        ]}
      >
        <View style={styles.heroLeft}>
          <Text style={[styles.heroLabel, { color: colors.accent }]}>
            MENU PALING LARIS
          </Text>
          <Text style={[styles.heroTitle, { color: colors.textPrimary }]}>
            {analytics.topProduct
              ? analytics.topProduct.label
              : "Belum ada data"}
          </Text>
          <Text style={[styles.heroSub, { color: colors.textSecondary }]}>
            {analytics.topProduct
              ? `${analytics.topProduct.count} cup terjual (${analytics.topProduct.percent}% dari total) • ${formatRupiah(analytics.topProduct.amount)}`
              : "Data penjualan akan tampil setelah pesanan masuk."}
          </Text>
        </View>
        <View
          style={[styles.heroIconWrap, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="trophy-outline" size={24} color="#FFFFFF" />
        </View>
      </View>

      {/* Grid: Chart Bulat Produk Terjual + Breakdown */}
      <View style={[styles.analyticsGrid, isWide && styles.analyticsGridWide]}>
        {/* Card Chart Bulat Produk Terjual */}
        <View
          style={[
            styles.panelCard,
            isWide && { flex: 1.35 },
            { backgroundColor: colors.cardBg, borderColor: colors.border },
          ]}
        >
          <View style={styles.panelHeader}>
            <Text style={[styles.panelTitle, { color: colors.textPrimary }]}>
              Distribusi Produk Terjual
            </Text>
            <Text style={[styles.panelMeta, { color: colors.textSecondary }]}>
              {analytics.totalCupsSold} cup total
            </Text>
          </View>

          <View style={[styles.chartLayout, isWide && styles.chartLayoutWide]}>
            {/* Donut Chart (conic-gradient di Web, multi-segment bar di Native) */}
            {Platform.OS === "web" ? (
              <View
                style={[
                  styles.donutOuter,
                  { backgroundImage: analytics.donutGradient } as any,
                ]}
              >
                <View
                  style={[styles.donutHole, { backgroundColor: colors.cardBg }]}
                >
                  <Text
                    style={[
                      styles.donutTotalNum,
                      { color: colors.textPrimary },
                    ]}
                  >
                    {analytics.totalCupsSold}
                  </Text>
                  <Text
                    style={[
                      styles.donutTotalLabel,
                      { color: colors.textSecondary },
                    ]}
                  >
                    cup
                  </Text>
                </View>
              </View>
            ) : (
              <View style={styles.nativeBarWrap}>
                <View
                  style={[
                    styles.stackedBar,
                    { backgroundColor: colors.border },
                  ]}
                >
                  {analytics.productStats.map((row) => (
                    <View
                      key={row.label}
                      style={{
                        flex: Math.max(1, row.count),
                        backgroundColor: row.color,
                        height: "100%",
                      }}
                    />
                  ))}
                </View>
              </View>
            )}

            {/* Legenda & Ranking Menu */}
            <View style={styles.legendList}>
              {analytics.productStats.length === 0 ? (
                <Text
                  style={[styles.emptySmall, { color: colors.textSecondary }]}
                >
                  Belum ada menu terjual.
                </Text>
              ) : (
                analytics.productStats.map((row, idx) => (
                  <View key={row.label} style={styles.legendRow}>
                    <View
                      style={[styles.legendDot, { backgroundColor: row.color }]}
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.legendName,
                          { color: colors.textPrimary },
                        ]}
                        numberOfLines={1}
                      >
                        {idx === 0 ? "★ " : ""}
                        {row.label}
                      </Text>
                      <Text
                        style={[
                          styles.legendSub,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {row.count} cup • {formatRupiah(row.amount)}
                      </Text>
                    </View>
                    <Text
                      style={[styles.legendPct, { color: colors.textPrimary }]}
                    >
                      {row.percent}%
                    </Text>
                  </View>
                ))
              )}
            </View>
          </View>
        </View>

        {/* Kolom Kanan: Metode Bayar + Layanan + Statistik Finansial */}
        <View style={[styles.sideStack, isWide && { flex: 1 }]}>
          {/* Metode Pembayaran */}
          <View
            style={[
              styles.panelCard,
              { backgroundColor: colors.cardBg, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.panelTitle, { color: colors.textPrimary }]}>
              Metode Pembayaran
            </Text>
            <View style={styles.barList}>
              {analytics.paymentStats.map((row) => (
                <View key={row.label} style={styles.barItem}>
                  <View style={styles.barLabelRow}>
                    <Text
                      style={[styles.barLabel, { color: colors.textPrimary }]}
                    >
                      {row.label}
                    </Text>
                    <Text
                      style={[styles.barValue, { color: colors.textSecondary }]}
                    >
                      {row.count} order ({row.percent}%)
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.barTrack,
                      { backgroundColor: isDark ? "#2A2420" : "#F3F4F6" },
                    ]}
                  >
                    <View
                      style={[
                        styles.barFill,
                        {
                          width: `${Math.max(4, row.percent)}%`,
                          backgroundColor: row.color,
                        },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>
          </View>

          {/* Tipe Layanan + Ringkasan Finansial */}
          <View
            style={[
              styles.panelCard,
              { backgroundColor: colors.cardBg, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.panelTitle, { color: colors.textPrimary }]}>
              Layanan & Ringkasan
            </Text>
            <View style={styles.miniGrid}>
              {analytics.deliveryStats.map((row) => (
                <View
                  key={row.label}
                  style={[
                    styles.miniBox,
                    {
                      backgroundColor: isDark ? "#251F1B" : "#FAF9F6",
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.miniVal, { color: colors.textPrimary }]}>
                    {row.count}
                  </Text>
                  <Text
                    style={[styles.miniLabel, { color: colors.textSecondary }]}
                  >
                    {row.label} ({row.percent}%)
                  </Text>
                </View>
              ))}
            </View>

            <View style={[styles.aovRow, { borderTopColor: colors.border }]}>
              <Text style={[styles.aovLabel, { color: colors.textSecondary }]}>
                Rata-rata nilai pesanan (valid)
              </Text>
              <Text style={[styles.aovValue, { color: colors.primary }]}>
                {formatRupiah(analytics.avgOrderValue)}
              </Text>
            </View>
          </View>
        </View>
      </View>
    </ScrollView>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        style={[
          styles.headerOuter,
          { backgroundColor: colors.cardBg, borderBottomColor: colors.border },
        ]}
      >
        <View style={[styles.headerInner, isWide && styles.containerCentered]}>
          <View style={styles.brandRow}>
            <View
              style={[styles.brandBadge, { backgroundColor: colors.primary }]}
            >
              <Ionicons name="cafe" size={18} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
                Bidheng Admin
              </Text>
              <Text
                style={[styles.headerSub, { color: colors.textSecondary }]}
                numberOfLines={1}
              >
                {user?.email || "Operasional & verifikasi pesanan"}
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              onPress={toggleTheme}
              accessibilityLabel="Ganti tema"
              style={[
                styles.iconBtn,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.background,
                },
              ]}
            >
              <Ionicons
                name={isDark ? "sunny-outline" : "moon-outline"}
                size={18}
                color={colors.textPrimary}
              />
            </Pressable>

            <Pressable
              onPress={handleRefresh}
              accessibilityLabel="Muat ulang"
              style={[
                styles.iconBtn,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.background,
                },
              ]}
            >
              <Ionicons name="refresh" size={18} color={colors.primary} />
            </Pressable>

            <Pressable
              onPress={handleLogout}
              accessibilityLabel="Logout Admin"
              style={[
                styles.logoutBtn,
                {
                  borderColor: isDark ? "#6B2727" : "#FECACA",
                  backgroundColor: isDark ? "#321D1A" : "#FEF2F2",
                },
              ]}
            >
              <Ionicons
                name="log-out-outline"
                size={16}
                color={isDark ? "#FCA5A5" : "#B91C1C"}
              />
              <Text
                style={[
                  styles.logoutBtnText,
                  { color: isDark ? "#FCA5A5" : "#B91C1C" },
                ]}
              >
                Logout
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* Main Content Container */}
      <View style={[styles.bodyWrap, isWide && styles.containerCentered]}>
        {/* KPI Row */}
        <View style={styles.kpiRow}>
          <View
            style={[
              styles.kpiCard,
              { backgroundColor: colors.cardBg, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.kpiValue, { color: colors.accent }]}>
              {analytics.pendingCount}
            </Text>
            <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>
              Perlu Verifikasi
            </Text>
          </View>
          <View
            style={[
              styles.kpiCard,
              { backgroundColor: colors.cardBg, borderColor: colors.border },
            ]}
          >
            <Text
              style={[
                styles.kpiValue,
                { color: isDark ? "#6EE7B7" : "#047857" },
              ]}
            >
              {analytics.lunasCount}
            </Text>
            <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>
              Lunas Aktif
            </Text>
          </View>
          <View
            style={[
              styles.kpiCard,
              { backgroundColor: colors.cardBg, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.kpiValue, { color: colors.textPrimary }]}>
              {analytics.completedCount}
            </Text>
            <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>
              Selesai
            </Text>
          </View>
          <View
            style={[
              styles.kpiCard,
              styles.kpiRevenue,
              { backgroundColor: colors.cardBg, borderColor: colors.border },
            ]}
          >
            <Text
              style={[styles.kpiValue, { color: colors.primary }]}
              numberOfLines={1}
            >
              {formatRupiah(analytics.validRevenue)}
            </Text>
            <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>
              Omzet Valid
            </Text>
          </View>
        </View>

        {/* Primary Tab Bar (terpisah rapi: Aktif | Riwayat | Analitik) */}
        <View
          style={[
            styles.tabBar,
            { backgroundColor: colors.cardBg, borderColor: colors.border },
          ]}
        >
          {(
            [
              {
                key: "active" as MainTab,
                label: "Aktif",
                count: analytics.activeCount,
                icon: "flash-outline" as const,
              },
              {
                key: "history" as MainTab,
                label: "Riwayat",
                count: analytics.completedCount,
                icon: "time-outline" as const,
              },
              {
                key: "analytics" as MainTab,
                label: "Analitik",
                count: null,
                icon: "pie-chart-outline" as const,
              },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                style={[
                  styles.tabItem,
                  active && { backgroundColor: colors.primary },
                ]}
              >
                <Ionicons
                  name={tab.icon}
                  size={15}
                  color={active ? "#FFFFFF" : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    { color: active ? "#FFFFFF" : colors.textSecondary },
                  ]}
                >
                  {tab.label}
                </Text>
                {tab.count !== null && (
                  <View
                    style={[
                      styles.tabBadge,
                      {
                        backgroundColor: active
                          ? "rgba(255,255,255,0.22)"
                          : isDark
                            ? "#2A2420"
                            : "#F3F4F6",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabBadgeText,
                        { color: active ? "#FFFFFF" : colors.textPrimary },
                      ]}
                    >
                      {tab.count}
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        {/* Search & Sub-filter (hanya muncul di tab Aktif / Riwayat) */}
        {activeTab !== "analytics" && (
          <View style={styles.toolbar}>
            <View
              style={[
                styles.searchBox,
                { backgroundColor: colors.cardBg, borderColor: colors.border },
              ]}
            >
              <Ionicons
                name="search-outline"
                size={17}
                color={colors.textSecondary}
              />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Cari user, menu, alamat, metode bayar, kode struk..."
                placeholderTextColor={colors.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.searchInput, { color: colors.textPrimary }]}
              />
              {searchQuery.length > 0 && (
                <Pressable onPress={() => setSearchQuery("")}>
                  <Ionicons
                    name="close-circle"
                    size={17}
                    color={colors.textSecondary}
                  />
                </Pressable>
              )}
            </View>

            {activeTab === "active" && (
              <View style={styles.subFilterRow}>
                {(
                  [
                    { key: "all", label: `Semua (${analytics.activeCount})` },
                    {
                      key: "pending",
                      label: `Pending (${analytics.pendingCount})`,
                    },
                    { key: "LUNAS", label: `Lunas (${analytics.lunasCount})` },
                  ] as const
                ).map((opt) => {
                  const selected = activeSubFilter === opt.key;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => setActiveSubFilter(opt.key)}
                      style={[
                        styles.subChip,
                        {
                          backgroundColor: selected
                            ? isDark
                              ? "#3B2418"
                              : "#FDF2E9"
                            : "transparent",
                          borderColor: selected ? colors.accent : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.subChipText,
                          {
                            color: selected
                              ? colors.primary
                              : colors.textSecondary,
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        )}
      </View>

      {/* Isi Tab */}
      {loading ? (
        <View style={styles.centerScreen}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : errorMsg ? (
        <View style={styles.centerScreen}>
          <Text
            style={[
              styles.errorText,
              { color: isDark ? "#FCA5A5" : "#B91C1C" },
            ]}
          >
            {errorMsg}
          </Text>
          <Pressable
            onPress={loadAllOrders}
            style={[
              styles.primaryBtn,
              { backgroundColor: colors.primary, marginTop: 12 },
            ]}
          >
            <Text style={styles.primaryBtnText}>Coba Lagi</Text>
          </Pressable>
        </View>
      ) : activeTab === "analytics" ? (
        renderAnalytics()
      ) : (
        <FlatList
          data={visibleOrders}
          keyExtractor={(item) => item.id}
          renderItem={renderOrderCard}
          contentContainerStyle={[
            styles.listContent,
            isWide && styles.containerCentered,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons
                name={
                  activeTab === "active"
                    ? "checkmark-done-circle-outline"
                    : "time-outline"
                }
                size={40}
                color={colors.textSecondary}
              />
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                {activeTab === "active"
                  ? "Semua pesanan aktif beres!"
                  : "Belum ada riwayat pesanan selesai"}
              </Text>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                {searchQuery
                  ? "Tidak ada hasil yang cocok dengan kata kunci pencarian."
                  : activeTab === "active"
                    ? "Pesanan baru yang masuk akan otomatis muncul di sini."
                    : "Pesanan yang ditandai Selesai akan pindah rapi ke tab ini."}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  containerCentered: {
    width: "100%",
    maxWidth: 1120,
    alignSelf: "center",
  },
  centerScreen: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  headerOuter: {
    borderBottomWidth: 1,
    paddingTop: Platform.OS === "web" ? 18 : 48,
    paddingBottom: 14,
  },
  headerInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  brandBadge: {
    width: 36,
    height: 36,
    borderRadius: 11,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: { fontSize: 18, fontWeight: "800" },
  headerSub: { fontSize: 12, marginTop: 1 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 36,
    paddingHorizontal: 11,
    borderRadius: 11,
    borderWidth: 1,
  },
  logoutBtnText: { fontSize: 12, fontWeight: "700" },
  bodyWrap: { paddingHorizontal: 16, paddingTop: 14, gap: 12 },
  kpiRow: { flexDirection: "row", gap: 10, flexWrap: "wrap" },
  kpiCard: {
    flex: 1,
    minWidth: 100,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  kpiRevenue: { flex: 1.5, minWidth: 140 },
  kpiValue: { fontSize: 19, fontWeight: "800" },
  kpiLabel: { fontSize: 11, marginTop: 3, fontWeight: "600" },
  tabBar: {
    flexDirection: "row",
    borderWidth: 1,
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  tabItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  tabLabel: { fontSize: 13, fontWeight: "700" },
  tabBadge: {
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 10,
  },
  tabBadgeText: { fontSize: 11, fontWeight: "800" },
  toolbar: { gap: 10, marginBottom: 4 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: { flex: 1, fontSize: 13 },
  subFilterRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  subChip: {
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  subChipText: { fontSize: 12, fontWeight: "700" },
  listContent: { padding: 16, gap: 12, paddingBottom: 36 },
  orderCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 15,
    gap: 11,
  },
  cardTopRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  receiptInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  receiptCode: { fontSize: 14, fontWeight: "800", fontFamily: "monospace" },
  dotSep: { fontSize: 12 },
  metaText: { fontSize: 11 },
  statusBadge: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusBadgeText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.3 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  customerText: { fontSize: 13, fontWeight: "700", flex: 1 },
  itemsBox: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 5,
  },
  itemLine: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  itemName: { flex: 1, fontSize: 13, fontWeight: "600" },
  itemPrice: { fontSize: 12, fontWeight: "700" },
  detailsRow: { gap: 4 },
  detailText: { flex: 1, fontSize: 12.5, lineHeight: 18 },
  noteText: { flex: 1, fontSize: 12, fontStyle: "italic" },
  paymentRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    paddingTop: 10,
  },
  paymentChip: { flexDirection: "row", alignItems: "center", gap: 6 },
  paymentMethod: { fontSize: 13, fontWeight: "700" },
  totalText: { fontSize: 17, fontWeight: "800" },
  actionsRow: { flexDirection: "row", gap: 8 },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
    borderWidth: 1,
    borderRadius: 11,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  actionBtnGhost: { backgroundColor: "transparent" },
  actionBtnText: { fontSize: 12.5, fontWeight: "700" },
  analyticsContent: { padding: 16, gap: 14, paddingBottom: 40 },
  heroMetricCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  heroLeft: { flex: 1, gap: 3 },
  heroLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 0.6 },
  heroTitle: { fontSize: 20, fontWeight: "800" },
  heroSub: { fontSize: 12.5 },
  heroIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  analyticsGrid: { gap: 14 },
  analyticsGridWide: { flexDirection: "row", alignItems: "flex-start" },
  sideStack: { gap: 14 },
  panelCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 14,
  },
  panelHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  panelTitle: { fontSize: 15, fontWeight: "800" },
  panelMeta: { fontSize: 12, fontWeight: "600" },
  chartLayout: { gap: 18, alignItems: "center" },
  chartLayoutWide: { flexDirection: "row", alignItems: "center" },
  donutOuter: {
    width: 170,
    height: 170,
    borderRadius: 85,
    justifyContent: "center",
    alignItems: "center",
  },
  donutHole: {
    width: 98,
    height: 98,
    borderRadius: 49,
    justifyContent: "center",
    alignItems: "center",
  },
  donutTotalNum: { fontSize: 26, fontWeight: "800" },
  donutTotalLabel: { fontSize: 11, fontWeight: "600", marginTop: -2 },
  nativeBarWrap: { width: "100%" },
  stackedBar: {
    flexDirection: "row",
    height: 18,
    borderRadius: 9,
    overflow: "hidden",
    width: "100%",
  },
  legendList: { flex: 1, width: "100%", gap: 10 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  legendDot: { width: 11, height: 11, borderRadius: 6 },
  legendName: { fontSize: 13, fontWeight: "700" },
  legendSub: { fontSize: 11.5 },
  legendPct: {
    fontSize: 13,
    fontWeight: "800",
    minWidth: 36,
    textAlign: "right",
  },
  barList: { gap: 12 },
  barItem: { gap: 5 },
  barLabelRow: { flexDirection: "row", justifyContent: "space-between" },
  barLabel: { fontSize: 13, fontWeight: "700" },
  barValue: { fontSize: 12, fontWeight: "600" },
  barTrack: { height: 10, borderRadius: 5, overflow: "hidden" },
  barFill: { height: "100%", borderRadius: 5 },
  miniGrid: { flexDirection: "row", gap: 10 },
  miniBox: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
  },
  miniVal: { fontSize: 20, fontWeight: "800" },
  miniLabel: { fontSize: 11.5, marginTop: 2, fontWeight: "600" },
  aovRow: {
    borderTopWidth: 1,
    paddingTop: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  aovLabel: { fontSize: 12.5, fontWeight: "600" },
  aovValue: { fontSize: 15, fontWeight: "800" },
  emptySmall: { fontSize: 12.5, fontStyle: "italic" },
  deniedCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 24,
    alignItems: "center",
    gap: 10,
    maxWidth: 340,
  },
  deniedTitle: { fontSize: 18, fontWeight: "800" },
  deniedSub: { fontSize: 13, textAlign: "center", lineHeight: 19 },
  primaryBtn: { paddingVertical: 12, paddingHorizontal: 22, borderRadius: 12 },
  primaryBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  emptyBox: { alignItems: "center", paddingVertical: 48, gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: "800" },
  emptyText: { fontSize: 13, textAlign: "center", maxWidth: 300 },
  errorText: { fontSize: 13, textAlign: "center", fontWeight: "600" },
});
