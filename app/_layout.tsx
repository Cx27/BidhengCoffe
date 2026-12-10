import React, { useEffect } from "react";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { CartProvider, DeliveryProvider } from "./context/CartContext";
import { ThemeProvider } from "./context/ThemeContext";

SplashScreen.preventAutoHideAsync();

function RootLayoutNav() {
  const { session, isLoading, isGuest } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  // Route Guard: Melindungi halaman privat BidhengCoffe (mendukung sesi login & mode Guest)
  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = (segments[0] as string) === "(auth)";
    const hasAccess = Boolean(session) || isGuest;

    if (!hasAccess && !inAuthGroup) {
      router.replace("/(auth)/login" as any);
    } else if (hasAccess && inAuthGroup) {
      router.replace("/");
    }
  }, [session, isGuest, isLoading, segments, router]);

  // Tahan tampilan dengan spinner saat rehidrasi sesi dari SecureStore agar tidak flicker
  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#ffffff" />
      </View>
    );
  }

  return (
    <>
      <AnimatedSplashOverlay />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="explore" options={{ headerShown: false }} />
        <Stack.Screen name="orders" options={{ headerShown: false }} />
        <Stack.Screen
          name="checkout"
          options={{ presentation: "modal", headerShown: false }}
        />
        <Stack.Screen
          name="products/[id]"
          options={{ headerShown: true, title: "Detail Produk" }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <CartProvider>
          <DeliveryProvider>
            <RootLayoutNav />
          </DeliveryProvider>
        </CartProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: "#000000",
    justifyContent: "center",
    alignItems: "center",
  },
});
