import { Stack } from "expo-router";
import { useTheme } from "../context/ThemeContext";

export default function CheckoutLayout() {
  const { colors } = useTheme();

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.cardBg },
        headerTintColor: colors.textPrimary,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="address" options={{ title: "Alamat Pengiriman" }} />
      <Stack.Screen name="payment" options={{ title: "Metode Pembayaran" }} />
      <Stack.Screen
        name="confirmation"
        options={{ title: "Konfirmasi Pesanan", headerBackVisible: false }}
      />
    </Stack>
  );
}
