import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";

import {
  MENU_BIDHENG,
  MENU_CATEGORIES,
  type MenuCategory,
} from "@/constants/menu";
import { useAuth } from "@/context/AuthContext";
import { fetchCoffeeMenu } from "../services/coffeeService";
import { useCart, useDelivery } from "./context/CartContext";
import { useTheme } from "./context/ThemeContext";

const PROMO_GREEN = "#3E8B6E";

export default function HomeScreen() {
  const router = useRouter();
  const {
    items: cartItems,
    addToCart,
    updateQuantity,
    clearCart,
    totalItems,
    totalPrice,
  } = useCart();
  const { delivery, locationLoading, locationError, fetchCurrentLocation } =
    useDelivery();
  const { colors, isDark, toggleTheme } = useTheme();
  const { user, session, isGuest, signOut } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<MenuCategory>("All");
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    fetchCoffeeMenu()
      .then((res) => {
        console.log(res.message, "-", res.data.length, "item");
      })
      .catch((err) => {
        setApiError(String(err));
      });
  }, []);

  useEffect(() => {
    if (!delivery.location && !locationLoading && !locationError) {
      void fetchCurrentLocation();
    }
  }, [delivery.location, locationLoading, locationError, fetchCurrentLocation]);

  const filteredMenu =
    selectedCategory === "All"
      ? MENU_BIDHENG
      : MENU_BIDHENG.filter((item) => item.category === selectedCategory);

  const coordSummary = delivery.location
    ? `Lat ${delivery.location.coords.latitude.toFixed(5)}, Lng ${delivery.location.coords.longitude.toFixed(5)}`
    : null;

  const getItemQuantity = (id: string) =>
    cartItems.find((cartItem) => cartItem.id === id)?.quantity ?? 0;

  const handleCheckoutPress = () => {
    if (isGuest || !session) {
      Alert.alert(
        "Login Diperlukan",
        "Akun Guest tidak bisa melakukan checkout. Silakan login atau daftar dulu.",
        [
          { text: "Batal", style: "cancel" },
          {
            text: "Ke Halaman Login",
            onPress: () => {
              void signOut();
            },
          },
        ],
      );
      return;
    }
    router.push("/checkout/address");
  };

  const handleClearCartPress = () => {
    Alert.alert(
      "Kosongkan Keranjang?",
      "Semua item kopi yang sudah dipilih akan dibatalkan.",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Kosongkan",
          style: "destructive",
          onPress: () => clearCart(),
        },
      ],
    );
  };

  const handleSignOutPress = () => {
    const actionName = isGuest ? "Guest Out" : "Sign Out";
    Alert.alert(actionName, "Apakah Anda yakin ingin keluar?", [
      { text: "Batal", style: "cancel" },
      {
        text: actionName,
        style: "destructive",
        onPress: () => {
          void signOut();
        },
      },
    ]);
  };

  const callsign =
    typeof user?.user_metadata?.callsign === "string"
      ? user.user_metadata.callsign.trim()
      : "";
  const greetingName = (callsign || "GUEST").toUpperCase();
  const hour = new Date().getHours();
  const greeting =
    hour < 11 ? "SELAMAT PAGI" : hour < 15 ? "SELAMAT SIANG" : "SELAMAT MALAM";

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: 44,
          paddingBottom: totalItems > 0 ? 190 : 24,
          paddingHorizontal: 20,
        }}
      >
        <View style={styles.topBar}>
          <View style={styles.brandLockup}>
            <View
              style={[styles.brandMark, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.brandMarkText}>B</Text>
            </View>
            <Text style={[styles.brandText, { color: colors.textPrimary }]}>
              Bidheng{" "}
              <Text style={[styles.brandCoffee, { color: colors.accent }]}>
                Coffee
              </Text>
            </Text>
          </View>
          <View style={styles.topActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ubah tema"
              onPress={toggleTheme}
              style={[
                styles.iconButton,
                { backgroundColor: colors.cardBg, borderColor: colors.border },
              ]}
            >
              <Ionicons
                name={isDark ? "sunny" : "moon"}
                size={19}
                color={colors.textPrimary}
              />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Buka notifikasi"
              onPress={() => router.push("/push")}
              style={[
                styles.iconButton,
                { backgroundColor: colors.cardBg, borderColor: colors.border },
              ]}
            >
              <Ionicons
                name="notifications-outline"
                size={19}
                color={colors.textPrimary}
              />
            </Pressable>
          </View>
        </View>

        <View style={styles.heroRow}>
          <View style={styles.heroCopy}>
            <Text style={[styles.greeting, { color: colors.textSecondary }]}>
              {greeting}, {greetingName}
            </Text>
            <View style={styles.heroHeadlineRow}>
              <Text
                style={[styles.heroHeadline, { color: colors.textPrimary }]}
              >
                Get your{"\n"}coffee
              </Text>
              <View
                style={[styles.nowPill, { backgroundColor: colors.accent }]}
              >
                <Text style={styles.nowPillText}>NOW!!!!</Text>
              </View>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isGuest ? "Guest Out" : "Sign Out"}
            onPress={handleSignOutPress}
            style={[
              styles.accountButton,
              { backgroundColor: colors.cardBg, borderColor: colors.border },
            ]}
          >
            <Ionicons name="person-outline" size={22} color={colors.primary} />
          </Pressable>
        </View>

        <View
          style={[
            styles.locationBar,
            { backgroundColor: isDark ? colors.cardBg : "#F0EDE7" },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Lokasi pengantaran; ketuk untuk melanjutkan"
            onPress={handleCheckoutPress}
            style={styles.locationContent}
          >
            <View
              style={[styles.locationIcon, { backgroundColor: colors.cardBg }]}
            >
              <Ionicons
                name="location-outline"
                size={19}
                color={colors.accent}
              />
            </View>
            <View style={styles.locationCopy}>
              <Text
                style={[styles.locationLabel, { color: colors.textSecondary }]}
              >
                LOKASI PENGANTARAN
              </Text>
              {locationLoading ? (
                <View style={styles.loadingLocation}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text
                    style={[
                      styles.locationAddress,
                      { color: colors.textPrimary },
                    ]}
                  >
                    Mengambil lokasi GPS...
                  </Text>
                </View>
              ) : delivery.addressText ? (
                <>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.locationAddress,
                      { color: colors.textPrimary },
                    ]}
                  >
                    {delivery.addressText}
                  </Text>
                  {coordSummary && (
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.locationCoords,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {coordSummary}
                      {typeof delivery.location?.coords.accuracy === "number"
                        ? ` • ±${Math.round(delivery.location.coords.accuracy)}m`
                        : ""}
                    </Text>
                  )}
                </>
              ) : (
                <Text
                  numberOfLines={1}
                  style={[
                    styles.locationAddress,
                    { color: locationError ? "#B42318" : colors.textPrimary },
                  ]}
                >
                  {locationError ?? "Lokasi belum aktif • Ketuk untuk atur"}
                </Text>
              )}
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Refresh lokasi GPS"
            onPress={() => void fetchCurrentLocation()}
            disabled={locationLoading}
            style={({ pressed }) => [
              styles.refreshButton,
              {
                backgroundColor: colors.cardBg,
                opacity: locationLoading ? 0.5 : pressed ? 0.6 : 1,
              },
            ]}
          >
            <Ionicons name="refresh-outline" size={19} color={colors.primary} />
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryRow}
        >
          {MENU_CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <Pressable
                key={category}
                onPress={() => setSelectedCategory(category)}
                style={styles.categoryTab}
              >
                <Text
                  style={[
                    styles.categoryText,
                    {
                      color: active ? colors.textPrimary : colors.textSecondary,
                    },
                    active && styles.categoryTextActive,
                  ]}
                >
                  {category}
                </Text>
                {active && (
                  <View
                    style={[
                      styles.categoryUnderline,
                      { backgroundColor: colors.primary },
                    ]}
                  />
                )}
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.sectionHeading}>
          <View>
            <Text style={[styles.sectionEyebrow, { color: colors.accent }]}>
              OUR SELECTION
            </Text>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Popular drinks
            </Text>
          </View>
          <Text style={[styles.menuCount, { color: colors.textSecondary }]}>
            {filteredMenu.length} drinks
          </Text>
        </View>

        {apiError && (
          <Text style={{ color: "#B42318", marginBottom: 12 }}>
            Gagal memuat menu API: {apiError}
          </Text>
        )}

        <View style={styles.menuGrid}>
          {filteredMenu.map((item, index) => {
            const qty = getItemQuantity(item.id);
            return (
              <View
                key={item.id}
                style={[
                  styles.menuCard,
                  {
                    backgroundColor: colors.cardBg,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Lihat detail ${item.name}`}
                  onPress={() => router.push(`/products/${item.id}`)}
                >
                  <View
                    style={[
                      styles.thumbnail,
                      {
                        backgroundColor: isDark
                          ? "#2A211C"
                          : index % 2 === 0
                            ? "#F2E9DC"
                            : "#EDE4D9",
                      },
                    ]}
                  >
                    <Image
                      source={item.image}
                      style={styles.thumbnailImage}
                      resizeMode="cover"
                    />
                    {item.rating >= 4.8 && (
                      <View
                        style={[
                          styles.bestSellerBadge,
                          { backgroundColor: colors.cardBg },
                        ]}
                      >
                        <Ionicons name="star" size={10} color="#D4A373" />
                        <Text
                          style={[
                            styles.bestSellerText,
                            { color: colors.textPrimary },
                          ]}
                        >
                          Best seller
                        </Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.menuCardCopy}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.menuCategory,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {item.category}
                    </Text>
                    <Text
                      numberOfLines={2}
                      style={[styles.menuName, { color: colors.textPrimary }]}
                    >
                      {item.name}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.menuDescription,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {item.description}
                    </Text>
                    <View style={styles.priceRatingRow}>
                      <Text
                        style={[
                          styles.menuPrice,
                          { color: colors.textPrimary },
                        ]}
                      >
                        Rp {item.price.toLocaleString("id-ID")}
                      </Text>
                      <View style={styles.ratingRow}>
                        <Ionicons name="star" size={12} color="#D4A373" />
                        <Text
                          style={[
                            styles.ratingText,
                            { color: colors.textSecondary },
                          ]}
                        >
                          {item.rating}
                        </Text>
                      </View>
                    </View>
                  </View>
                </Pressable>

                {qty === 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Tambah ${item.name} ke keranjang`}
                    onPress={() => addToCart(item)}
                    style={[
                      styles.addButton,
                      { backgroundColor: colors.primary },
                    ]}
                  >
                    <Ionicons name="add" size={21} color="#FFFFFF" />
                  </Pressable>
                ) : (
                  <View
                    style={[
                      styles.stepper,
                      {
                        borderColor: colors.border,
                        backgroundColor: colors.cardBg,
                      },
                    ]}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Kurangi jumlah ${item.name}`}
                      onPress={() => updateQuantity(item.id, qty - 1)}
                      style={styles.stepperButton}
                    >
                      <Ionicons
                        name="remove"
                        size={17}
                        color={colors.primary}
                      />
                    </Pressable>
                    <Text
                      style={[
                        styles.stepperQuantity,
                        { color: colors.textPrimary },
                      ]}
                    >
                      {qty}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Tambah jumlah ${item.name}`}
                      onPress={() => addToCart(item)}
                      style={styles.stepperButton}
                    >
                      <Ionicons name="add" size={17} color={colors.primary} />
                    </Pressable>
                  </View>
                )}
              </View>
            );
          })}
        </View>

        <View style={styles.promoCard}>
          <View style={styles.promoIcon}>
            <Ionicons name="cafe" size={20} color="#D1FAE5" />
          </View>
          <Text style={styles.promoEyebrow}>BIDHENG REVIEW</Text>
          <Text style={styles.promoTitle}>Your next cup is on us.</Text>
          <Text style={styles.promoSubtitle}>
            Tinggalkan ulasan dan nikmati kejutan spesial.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/orders")}
            style={styles.promoLink}
          >
            <Text style={styles.promoLinkText}>Lihat riwayat</Text>
            <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
          </Pressable>
        </View>
      </ScrollView>

      {totalItems > 0 && (
        <View style={[styles.cartBar, { backgroundColor: colors.primary }]}>
          <View style={styles.cartSummary}>
            <Text style={styles.cartItemCount}>{totalItems} item dipilih</Text>
            <Text style={styles.cartTotal}>
              Rp {totalPrice.toLocaleString("id-ID")}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kosongkan keranjang"
            onPress={handleClearCartPress}
            style={styles.cartTrash}
          >
            <Ionicons name="trash-outline" size={19} color="#FFFFFF" />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={handleCheckoutPress}
            style={styles.checkoutButton}
          >
            <Text style={[styles.checkoutText, { color: colors.primary }]}>
              Checkout
            </Text>
            <Ionicons name="arrow-forward" size={15} color={colors.primary} />
          </Pressable>
        </View>
      )}

      <View
        style={[
          styles.bottomBar,
          { backgroundColor: colors.cardBg, borderColor: colors.border },
        ]}
      >
        <Pressable
          style={styles.bottomTab}
          accessibilityRole="button"
          accessibilityLabel="Home"
        >
          <Ionicons name="home" size={20} color={colors.primary} />
          <Text style={[styles.bottomTabLabel, { color: colors.primary }]}>
            Home
          </Text>
        </Pressable>
        <Pressable
          style={styles.bottomTab}
          accessibilityRole="button"
          accessibilityLabel="Notifikasi"
          onPress={() => router.push("/push")}
        >
          <Ionicons
            name="notifications-outline"
            size={20}
            color={colors.textSecondary}
          />
          <Text
            style={[styles.bottomTabLabel, { color: colors.textSecondary }]}
          >
            Notifikasi
          </Text>
        </Pressable>
        <Pressable
          style={styles.bottomTab}
          accessibilityRole="button"
          accessibilityLabel="Orders"
          onPress={() => router.push("/orders")}
        >
          <Ionicons name="bag-outline" size={20} color={colors.textSecondary} />
          <Text
            style={[styles.bottomTabLabel, { color: colors.textSecondary }]}
          >
            Orders
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = {
  topBar: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    marginBottom: 26,
  },
  brandLockup: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 9,
  },
  brandMark: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  brandMarkText: { color: "#FFFFFF", fontSize: 17, fontWeight: "800" as const },
  brandText: { fontSize: 17, fontWeight: "800" as const },
  brandCoffee: { fontStyle: "italic" as const, fontWeight: "600" as const },
  topActions: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 9,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  heroRow: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    marginBottom: 23,
  },
  heroCopy: { flex: 1 },
  greeting: {
    fontSize: 10,
    fontWeight: "800" as const,
    letterSpacing: 1.15,
    marginBottom: 8,
  },
  heroHeadlineRow: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 10,
  },
  heroHeadline: {
    fontSize: 31,
    lineHeight: 34,
    fontWeight: "800" as const,
    letterSpacing: -1,
  },
  nowPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 13,
  },
  nowPillText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontStyle: "italic" as const,
    fontWeight: "900" as const,
  },
  accountButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    marginLeft: 8,
  },
  locationBar: {
    minHeight: 68,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    padding: 9,
    borderRadius: 18,
    marginBottom: 21,
    gap: 8,
  },
  locationContent: {
    flex: 1,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 10,
  },
  locationIcon: {
    width: 38,
    height: 38,
    borderRadius: 14,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  locationCopy: { flex: 1 },
  locationLabel: {
    fontSize: 9,
    fontWeight: "800" as const,
    letterSpacing: 0.85,
    marginBottom: 2,
  },
  locationAddress: { fontSize: 12, fontWeight: "700" as const },
  locationCoords: { fontSize: 9, marginTop: 2 },
  loadingLocation: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 6,
  },
  refreshButton: {
    width: 38,
    height: 38,
    borderRadius: 14,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  categoryRow: { gap: 25, paddingBottom: 4, marginBottom: 22 },
  categoryTab: {
    alignItems: "center" as const,
    justifyContent: "center" as const,
    minHeight: 34,
  },
  categoryText: { fontSize: 13, fontWeight: "500" as const },
  categoryTextActive: { fontWeight: "800" as const },
  categoryUnderline: { height: 2, width: 22, borderRadius: 2, marginTop: 7 },
  sectionHeading: {
    flexDirection: "row" as const,
    alignItems: "flex-end" as const,
    justifyContent: "space-between" as const,
    marginBottom: 13,
  },
  sectionEyebrow: {
    fontSize: 9,
    fontWeight: "800" as const,
    letterSpacing: 1.4,
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 21,
    fontWeight: "800" as const,
    letterSpacing: -0.5,
  },
  menuCount: { fontSize: 11, marginBottom: 3 },
  menuGrid: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    justifyContent: "space-between" as const,
    rowGap: 12,
    marginBottom: 22,
  },
  menuCard: {
    width: "48%",
    borderRadius: 16,
    borderWidth: 1,
    padding: 9,
    overflow: "hidden" as const,
  },
  thumbnail: {
    height: 118,
    borderRadius: 11,
    overflow: "hidden" as const,
    position: "relative" as const,
  },
  thumbnailImage: {
    width: "100%" as const,
    height: "100%" as const,
  },
  bestSellerBadge: {
    position: "absolute" as const,
    top: 7,
    left: 7,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 10,
  },
  bestSellerText: { fontSize: 8, fontWeight: "700" as const },
  menuCardCopy: { paddingTop: 9, paddingBottom: 34 },
  menuCategory: { fontSize: 9, fontWeight: "600" as const, marginBottom: 3 },
  menuName: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: "800" as const,
    minHeight: 32,
  },
  menuDescription: { fontSize: 9, lineHeight: 13, marginTop: 4 },
  priceRatingRow: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    marginTop: 9,
    paddingRight: 1,
  },
  menuPrice: { fontSize: 11, fontWeight: "800" as const },
  ratingRow: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 3,
  },
  ratingText: { fontSize: 10, fontWeight: "700" as const },
  addButton: {
    position: "absolute" as const,
    right: 9,
    bottom: 9,
    width: 31,
    height: 31,
    borderRadius: 9,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  stepper: {
    position: "absolute" as const,
    right: 8,
    bottom: 9,
    height: 31,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    borderWidth: 1,
    borderRadius: 9,
  },
  stepperButton: {
    width: 28,
    height: 29,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  stepperQuantity: {
    minWidth: 17,
    textAlign: "center" as const,
    fontSize: 11,
    fontWeight: "800" as const,
  },
  promoCard: {
    backgroundColor: PROMO_GREEN,
    borderRadius: 18,
    padding: 19,
    marginBottom: 8,
    overflow: "hidden" as const,
  },
  promoIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(209,250,229,0.16)",
    alignItems: "center" as const,
    justifyContent: "center" as const,
    marginBottom: 14,
  },
  promoEyebrow: {
    color: "#D1FAE5",
    fontSize: 9,
    fontWeight: "800" as const,
    letterSpacing: 1.3,
    marginBottom: 5,
  },
  promoTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "800" as const,
    letterSpacing: -0.4,
  },
  promoSubtitle: { color: "#E7F5EC", fontSize: 11, marginTop: 5 },
  promoLink: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 6,
    marginTop: 15,
    alignSelf: "flex-start" as const,
  },
  promoLinkText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" as const },
  cartBar: {
    position: "absolute" as const,
    left: 16,
    right: 16,
    bottom: 78,
    borderRadius: 16,
    paddingVertical: 11,
    paddingHorizontal: 13,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 10,
    elevation: 10,
    zIndex: 2,
  },
  cartSummary: { flex: 1 },
  cartItemCount: { color: "#E8D8CA", fontSize: 10, fontWeight: "600" as const },
  cartTotal: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800" as const,
    marginTop: 2,
  },
  cartTrash: {
    padding: 9,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  checkoutButton: {
    minHeight: 40,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 6,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
  },
  checkoutText: { fontSize: 12, fontWeight: "800" as const },
  bottomBar: {
    height: 68,
    borderTopWidth: 1,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "space-around" as const,
    paddingBottom: 4,
  },
  bottomTab: {
    flex: 1,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    gap: 3,
  },
  bottomTabLabel: { fontSize: 9, fontWeight: "700" as const },
};
