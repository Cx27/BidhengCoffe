import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Image, Pressable, ScrollView, Text, View } from "react-native";

import { MENU_BIDHENG } from "@/constants/menu";
import { useCart } from "../context/CartContext";
import { useTheme } from "../context/ThemeContext";

export default function ProductDetailScreen() {
  const router = useRouter();
  const { addToCart } = useCart();
  const { colors, isDark } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const product = MENU_BIDHENG.find((item) => item.id === id);
  const softBackground = isDark ? "#2A211C" : "#F2E9DC";

  if (!product) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          padding: 24,
          backgroundColor: colors.background,
        }}
      >
        <Ionicons name="cafe-outline" size={48} color={colors.accent} />
        <Text
          style={{
            color: colors.textPrimary,
            fontSize: 18,
            fontWeight: "800",
            marginTop: 14,
            marginBottom: 18,
          }}
        >
          Produk tidak ditemukan
        </Text>
        <Pressable
          onPress={() => router.back()}
          style={{
            backgroundColor: colors.primary,
            borderRadius: 14,
            paddingHorizontal: 20,
            paddingVertical: 13,
          }}
        >
          <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>
            Kembali ke Menu
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          padding: 20,
          paddingTop: 48,
          paddingBottom: 28,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => router.back()}
          style={{
            alignSelf: "flex-start",
            flexDirection: "row",
            alignItems: "center",
            gap: 7,
            paddingHorizontal: 12,
            paddingVertical: 9,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.cardBg,
            marginBottom: 18,
          }}
        >
          <Ionicons name="arrow-back" size={18} color={colors.textPrimary} />
          <Text
            style={{
              color: colors.textPrimary,
              fontSize: 12,
              fontWeight: "700",
            }}
          >
            Kembali
          </Text>
        </Pressable>

        <View
          style={{
            height: 265,
            borderRadius: 22,
            backgroundColor: softBackground,
            marginBottom: 18,
            overflow: "hidden",
            position: "relative",
          }}
        >
          <Image
            source={product.image}
            style={{ width: "100%", height: "100%" }}
            resizeMode="cover"
          />
          <View
            style={{
              position: "absolute",
              left: 14,
              top: 14,
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              backgroundColor: colors.cardBg,
              borderRadius: 16,
              paddingHorizontal: 10,
              paddingVertical: 7,
            }}
          >
            <Text
              style={{
                color: colors.textPrimary,
                fontSize: 11,
                fontWeight: "700",
              }}
            >
              {product.category}
            </Text>
          </View>
          <View
            style={{
              position: "absolute",
              right: 14,
              top: 14,
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              backgroundColor: colors.cardBg,
              borderRadius: 16,
              paddingHorizontal: 10,
              paddingVertical: 7,
            }}
          >
            <Ionicons name="star" size={13} color={colors.accent} />
            <Text
              style={{
                color: colors.textPrimary,
                fontSize: 11,
                fontWeight: "800",
              }}
            >
              {product.rating}
            </Text>
          </View>
        </View>

        <View
          style={{
            backgroundColor: colors.cardBg,
            borderColor: colors.border,
            borderWidth: 1,
            borderRadius: 18,
            padding: 18,
          }}
        >
          <Text
            style={{
              fontSize: 24,
              lineHeight: 30,
              fontWeight: "800",
              color: colors.textPrimary,
            }}
          >
            {product.name}
          </Text>
          <Text
            style={{
              fontSize: 18,
              fontWeight: "800",
              color: colors.accent,
              marginTop: 9,
            }}
          >
            Rp {product.price.toLocaleString("id-ID")}
          </Text>

          <View
            style={{
              height: 1,
              backgroundColor: colors.border,
              marginVertical: 18,
            }}
          />

          <Text
            style={{
              fontSize: 14,
              fontWeight: "800",
              color: colors.textPrimary,
              marginBottom: 7,
            }}
          >
            Tentang menu
          </Text>
          <Text
            style={{
              fontSize: 14,
              lineHeight: 22,
              color: colors.textSecondary,
            }}
          >
            {product.description}
          </Text>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              addToCart(product);
              router.back();
            }}
            style={{
              minHeight: 50,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              backgroundColor: colors.primary,
              borderRadius: 14,
              paddingHorizontal: 16,
              marginTop: 22,
            }}
          >
            <Ionicons name="add" size={20} color="#FFFFFF" />
            <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "800" }}>
              Tambah ke Keranjang
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
