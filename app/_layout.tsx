import * as Notifications from "expo-notifications";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useRef } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { CartProvider, DeliveryProvider } from "./context/CartContext";
import { ThemeProvider } from "./context/ThemeContext";

SplashScreen.preventAutoHideAsync();

// Wajib di top-level agar notifikasi tetap tampil saat aplikasi di foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function RootLayoutNav() {
  const { session, isLoading, isGuest } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  const notificationListener = useRef<Notifications.EventSubscription | null>(
    null,
  );
  const responseListener = useRef<Notifications.EventSubscription | null>(null);
  const pendingRouteRef = useRef<string | null>(null);

  const hasAccess = Boolean(session) || isGuest;

  const routeFromNotificationData = (data: Record<string, any> | undefined) => {
    const targetScreen =
      typeof data?.screen === "string" && data.screen.startsWith("/")
        ? data.screen
        : "/";

    // Jika auth masih loading atau belum punya akses, tahan dulu sampai siap
    if (isLoading || !hasAccess) {
      pendingRouteRef.current = targetScreen;
      return;
    }

    router.push(targetScreen as any);
  };

  // Route Guard (sama seperti sebelumnya) + eksekusi pendingRoute dari notif
  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = (segments[0] as string) === "(auth)";

    if (!hasAccess && !inAuthGroup) {
      router.replace("/(auth)/login" as any);
    } else if (hasAccess && inAuthGroup) {
      router.replace("/");
    } else if (hasAccess && pendingRouteRef.current) {
      const target = pendingRouteRef.current;
      pendingRouteRef.current = null;
      router.push(target as any);
    }
  }, [hasAccess, isLoading, segments, router]);

  // Listener Notifikasi: Cold-Start, Foreground, Background Tap
  useEffect(() => {
    // 1. Cold-start (aplikasi dibuka dari state killed lewat ketukan notifikasi)
    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (!response) return;
      const data = response.notification.request.content.data;
      console.log("Cold-start notification payload:", data);
      routeFromNotificationData(data);
    });

    // 2. Foreground listener (notif masuk saat app sedang terbuka)
    notificationListener.current =
      Notifications.addNotificationReceivedListener((notification) => {
        console.log(
          "Foreground notification received:",
          notification.request.content,
        );
      });

    // 3. Background tap listener (user tap banner di notification tray)
    responseListener.current =
      Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response.notification.request.content.data;
        console.log("Notification tapped with payload:", data);
        routeFromNotificationData(data);
      });

    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, [isLoading, hasAccess]);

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
        <Stack.Screen name="push" options={{ headerShown: false }} />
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
