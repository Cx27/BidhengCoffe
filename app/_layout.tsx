import * as Notifications from "expo-notifications";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef } from "react";
import { Platform } from "react-native";

import { AuthProvider, useAuth } from "@/context/AuthContext";
import { registerForPushNotificationsAsync } from "@/lib/notificationService";
import { supabase } from "@/lib/supabase";
import { CartProvider, DeliveryProvider } from "./context/CartContext";
import { ThemeProvider, useTheme } from "./context/ThemeContext";

SplashScreen.preventAutoHideAsync();

// Wajib di top-level agar notifikasi tetap tampil saat aplikasi di foreground (hanya native)
if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

function RootLayoutNav() {
  const { session, isLoading, isGuest, isAdmin } = useAuth();
  const { colors, isDark } = useTheme();
  const segments = useSegments();
  const router = useRouter();

  const notificationListener = useRef<Notifications.EventSubscription | null>(
    null,
  );
  const responseListener = useRef<Notifications.EventSubscription | null>(null);
  const pendingRouteRef = useRef<string | null>(null);

  const hasAccess = Boolean(session) || isGuest;

  const routeFromNotificationData = useCallback(
    (data: Record<string, any> | undefined) => {
      const targetScreen =
        typeof data?.screen === "string" && data.screen.startsWith("/")
          ? data.screen
          : "/";

      // Jika auth masih loading atau belum punya akses, tahan dulu sampai siap
      if (isLoading || !hasAccess) {
        pendingRouteRef.current = targetScreen;
        return;
      }

      // Admin tetap diarahkan ke dashboard admin
      if (isAdmin) {
        router.replace("/admin" as any);
        return;
      }

      router.push(targetScreen as any);
    },
    [isLoading, hasAccess, isAdmin, router],
  );

  // Route Guard + Auto-Redirect berdasarkan role (Admin vs Customer/Guest)
  useEffect(() => {
    if (isLoading) return;

    const currentRoute = segments[0] as string | undefined;
    const inAuthGroup = currentRoute === "(auth)";
    const inAdminRoute = currentRoute === "admin";

    if (!hasAccess && !inAuthGroup) {
      router.replace("/(auth)/login" as any);
      return;
    }

    if (hasAccess && inAuthGroup) {
      if (isAdmin) {
        pendingRouteRef.current = null;
        router.replace("/admin" as any);
      } else {
        router.replace("/");
      }
      return;
    }

    // Kunci Admin di halaman dashboard admin
    if (hasAccess && isAdmin && !inAdminRoute) {
      pendingRouteRef.current = null;
      router.replace("/admin" as any);
      return;
    }

    // Lindungi /admin dari Customer & Guest
    if (hasAccess && !isAdmin && inAdminRoute) {
      router.replace("/");
      return;
    }

    // Eksekusi pending route dari notifikasi (khusus Customer/Guest)
    if (hasAccess && !isAdmin && pendingRouteRef.current) {
      const target = pendingRouteRef.current;
      pendingRouteRef.current = null;
      router.push(target as any);
    }
  }, [hasAccess, isAdmin, isLoading, segments, router]);

  // Tutup native splash screen secara konsisten setelah sesi selesai dicek
  useEffect(() => {
    if (isLoading) return;
    const timer = setTimeout(() => {
      void SplashScreen.hideAsync();
    }, 1200);
    return () => clearTimeout(timer);
  }, [isLoading]);

  // Simpan ExponentPushToken Customer ke Supabase saat login (khusus Android/iOS)
  useEffect(() => {
    if (Platform.OS === "web" || !session?.user?.id || isAdmin) return;

    let isMounted = true;

    (async () => {
      try {
        const { token } = await registerForPushNotificationsAsync();
        if (!isMounted || !token) return;

        const { error } = await supabase.from("user_push_tokens").upsert({
          user_id: session.user.id,
          expo_push_token: token,
          updated_at: new Date().toISOString(),
        });

        if (error) {
          console.warn("Gagal menyimpan push token:", error.message);
        }
      } catch (err) {
        console.warn("Registrasi push token dilewati:", err);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [session?.user?.id, isAdmin]);

  // Listener Notifikasi: Cold-Start, Foreground, Background Tap (khusus Android/iOS)
  useEffect(() => {
    if (Platform.OS === "web") return;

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
  }, [routeFromNotificationData]);

  if (isLoading) {
    return null;
  }

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="admin" options={{ headerShown: false }} />
        <Stack.Screen name="explore" options={{ headerShown: false }} />
        <Stack.Screen name="orders" options={{ headerShown: false }} />
        <Stack.Screen name="push" options={{ headerShown: false }} />
        <Stack.Screen
          name="checkout"
          options={{ presentation: "modal", headerShown: false }}
        />
        <Stack.Screen name="products/[id]" options={{ headerShown: false }} />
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
