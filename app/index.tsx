import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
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
import { CoffeeItem as ApiCoffeeItem } from "../types/coffee";
import { useCart, useDelivery } from "./context/CartContext";
import { useTheme } from "./context/ThemeContext";

export default function HomeScreen() {
  const router = useRouter();
  const { addToCart, totalItems, totalPrice } = useCart();
  const { delivery, locationLoading, locationError, fetchCurrentLocation } =
    useDelivery();
  const { colors, isDark, toggleTheme } = useTheme();
  const { isGuest, signOut } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<MenuCategory>("All");

  // State untuk data dari API
  const [apiItems, setApiItems] = useState<ApiCoffeeItem[]>([]);
  const [apiError, setApiError] = useState<string | null>(null);

  // Memanggil fetchCoffeeMenu dengan .then() dan .catch()
  useEffect(() => {
    fetchCoffeeMenu()
      .then((res) => {
        setApiItems(res.data);
        console.log(res.message, "-", res.data.length, "item");
      })
      .catch((err) => {
        setApiError(String(err));
      });
  }, []);

  // Otomatis mengambil lokasi GPS saat halaman Home pertama kali dibuka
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

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{
          paddingBottom: totalItems > 0 ? 110 : 30,
          paddingHorizontal: 16,
        }}
      >
        {/* HEADER BIDHENG COFFEE */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 10,
            marginTop: 40,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Ionicons name="cafe" size={28} color={colors.primary} />
            <Text
              style={{
                fontSize: 22,
                fontWeight: "bold",
                color: colors.textPrimary,
              }}
            >
              Bidheng Coffee
            </Text>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Nota dan Struk Online"
              onPress={() => router.push("/orders" as any)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                paddingHorizontal: 10,
                paddingVertical: 7,
                borderRadius: 16,
                backgroundColor: colors.cardBg,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Ionicons
                name="receipt-outline"
                size={16}
                color={colors.primary}
              />
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "700",
                  color: colors.textPrimary,
                }}
              >
                Struk
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isGuest ? "Keluar mode Guest" : "Keluar akun"}
              onPress={signOut}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 7,
                borderRadius: 16,
                backgroundColor: colors.cardBg,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "700",
                  color: "#DC2626",
                }}
              >
                {isGuest ? "Guest Out" : "Sign Out"}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ubah tema"
              onPress={toggleTheme}
              style={{
                padding: 8,
                borderRadius: 20,
                backgroundColor: colors.cardBg,
                elevation: 2,
              }}
            >
              <Ionicons
                name={isDark ? "sunny" : "moon"}
                size={20}
                color={isDark ? "#F59E0B" : "#374151"}
              />
            </Pressable>
          </View>
        </View>

        {/* LOCATION BAR (DI BAWAH HEADER BIDHENG COFFEE & DI ATAS KATEGORI) */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            backgroundColor: colors.cardBg,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 12,
            paddingHorizontal: 12,
            paddingVertical: 9,
            marginBottom: 14,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Buka halaman alamat pengiriman"
            onPress={() => router.push("/checkout/address")}
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
            }}
          >
            <Ionicons name="location-sharp" size={20} color={colors.primary} />

            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: "700",
                  color: colors.textSecondary,
                }}
              >
                Lokasi Pengantaran • Ketuk untuk atur alamat
              </Text>

              {locationLoading ? (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    marginTop: 2,
                  }}
                >
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text
                    style={{
                      fontSize: 12,
                      color: colors.textSecondary,
                    }}
                  >
                    Mengambil lokasi GPS...
                  </Text>
                </View>
              ) : delivery.addressText ? (
                <>
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: 13,
                      fontWeight: "700",
                      color: colors.textPrimary,
                      marginTop: 1,
                    }}
                  >
                    {delivery.addressText}
                  </Text>
                  {coordSummary && (
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 11,
                        color: colors.textSecondary,
                        marginTop: 1,
                      }}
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
                  numberOfLines={2}
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: "#DC2626",
                    marginTop: 2,
                  }}
                >
                  {locationError ??
                    "Lokasi belum aktif • Ketuk untuk isi alamat"}
                </Text>
              )}
            </View>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Refresh lokasi GPS"
            onPress={() => void fetchCurrentLocation()}
            disabled={locationLoading}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              paddingHorizontal: 10,
              paddingVertical: 7,
              borderRadius: 10,
              backgroundColor: colors.primary,
              opacity: locationLoading ? 0.65 : 1,
            }}
          >
            <Ionicons name="refresh" size={14} color="#FFFFFF" />
            <Text
              style={{
                fontSize: 12,
                fontWeight: "700",
                color: "#FFFFFF",
              }}
            >
              GPS
            </Text>
          </Pressable>
        </View>

        {/* Pesan error dari API (hanya tampil jika gagal) */}
        {apiError && (
          <Text style={{ color: "#DC2626", marginBottom: 12 }}>
            Gagal memuat menu API: {apiError}
          </Text>
        )}

        {/* KATEGORI MENU */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginBottom: 16 }}
        >
          <View style={{ flexDirection: "row", gap: 8 }}>
            {MENU_CATEGORIES.map((category) => (
              <Pressable
                key={category}
                onPress={() => setSelectedCategory(category)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 20,
                  backgroundColor:
                    selectedCategory === category
                      ? colors.primary
                      : colors.cardBg,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <Text
                  style={{
                    color:
                      selectedCategory === category
                        ? "#FFFFFF"
                        : colors.textSecondary,
                    fontWeight: "600",
                  }}
                >
                  {category}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        {filteredMenu.map((item) => (
          <View
            key={item.id}
            style={{
              backgroundColor: colors.cardBg,
              borderRadius: 12,
              padding: 16,
              marginBottom: 12,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <Pressable onPress={() => router.push(`/products/${item.id}`)}>
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: "bold",
                  color: colors.textPrimary,
                }}
              >
                {item.name}
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  color: colors.textSecondary,
                  marginTop: 2,
                }}
              >
                Kategori: {item.category}
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  marginTop: 8,
                }}
              >
                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: "bold",
                    color: colors.accent,
                  }}
                >
                  Rp {item.price.toLocaleString("id-ID")}
                </Text>
                <Text
                  style={{
                    fontSize: 14,
                    color:
                      item.rating >= 4.5 ? "#D97706" : colors.textSecondary,
                  }}
                >
                  ★ {item.rating}
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => addToCart(item)}
              style={{
                marginTop: 12,
                backgroundColor: colors.primary,
                paddingVertical: 8,
                borderRadius: 8,
                alignItems: "center",
              }}
            >
              <Text
                style={{ color: "#FFFFFF", fontWeight: "bold", fontSize: 14 }}
              >
                + Tambah ke Keranjang
              </Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>

      {totalItems > 0 && (
        <View
          style={{
            position: "absolute",
            bottom: 20,
            left: 16,
            right: 16,
            backgroundColor: colors.primary,
            borderRadius: 12,
            padding: 16,
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            elevation: 10,
            zIndex: 999,
          }}
        >
          <View>
            <Text style={{ color: "#FDE68A", fontSize: 12 }}>
              {totalItems} item dipilih
            </Text>
            <Text
              style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "bold" }}
            >
              Rp {totalPrice.toLocaleString("id-ID")}
            </Text>
          </View>
          <Pressable
            onPress={() => router.push("/checkout/address")}
            style={{
              backgroundColor: "#FFFFFF",
              paddingHorizontal: 16,
              paddingVertical: 8,
              borderRadius: 8,
            }}
          >
            <Text style={{ color: colors.primary, fontWeight: "bold" }}>
              Checkout
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}
