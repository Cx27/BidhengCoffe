// 1.1 IMPORT SECTION
import React, { useEffect, useRef } from 'react';
import { Stack, useRouter } from 'expo-router';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

// 1.2 CONFIGURE FOREGROUND BEHAVIOR (MANDATORY)
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

type MissionPayload = Record<string, unknown> & {
  screen?: unknown;
  missionId?: unknown;
  orderId?: unknown;
};

function normalizeScreenPath(rawScreen: unknown): string | null {
  if (typeof rawScreen !== 'string') return null;
  const trimmed = rawScreen.trim();
  if (!trimmed) return null;
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

export default function RootLayout() {
  const router = useRouter();
  const notificationListener = useRef<Notifications.Subscription | null>(null);
  const responseListener = useRef<Notifications.Subscription | null>(null);
  const lastHandledKeyRef = useRef<string | null>(null);

  function routeToMissionScreen(
    responseOrNotification:
      | Notifications.NotificationResponse
      | Notifications.Notification
      | null
      | undefined,
    sourceLifecycle: 'COLD_START' | 'BACKGROUND' | 'FOREGROUND'
  ) {
    if (!responseOrNotification) return;

    try {
      const notification: Notifications.Notification =
        'notification' in responseOrNotification
          ? responseOrNotification.notification
          : responseOrNotification;

      const requestId = notification.request.identifier ?? '';
      const payload = (notification.request.content.data ?? {}) as MissionPayload;
      const targetScreen = normalizeScreenPath(payload.screen);

      if (!targetScreen) {
        console.log(`[${sourceLifecycle}] Payload tidak punya screen valid:`, payload);
        return;
      }

      const dedupeKey = `${sourceLifecycle}:${requestId}:${targetScreen}`;
      if (lastHandledKeyRef.current === dedupeKey) {
        return;
      }
      lastHandledKeyRef.current = dedupeKey;

      console.log(
        `[${sourceLifecycle}] Notification -> Response -> Payload (${JSON.stringify(
          payload
        )}) -> screen (${targetScreen}) -> Router`
      );

      setTimeout(() => {
        try {
          router.push(targetScreen as any);
        } catch (navError) {
          console.error(`[${sourceLifecycle}] Gagal navigasi ke ${targetScreen}:`, navError);
        }
      }, 300);
    } catch (err) {
      console.error(`[${sourceLifecycle}] Error di routeToMissionScreen:`, err);
    }
  }

  useEffect(() => {
    if (Platform.OS === 'web') return;

    // 2.1 COLD START HANDLER
    const coldStartTimer = setTimeout(() => {
      Notifications.getLastNotificationResponseAsync()
        .then((response) => {
          if (response) {
            routeToMissionScreen(response, 'COLD_START');
          }
        })
        .catch((err) => {
          console.error('[COLD_START] getLastNotificationResponseAsync error:', err);
        });
    }, 400);

    // 2.2 FOREGROUND LISTENER
    notificationListener.current =
      Notifications.addNotificationReceivedListener((notification) => {
        console.log('[FOREGROUND] Notification received:', {
          title: notification.request.content.title,
          data: notification.request.content.data,
        });
      });

    // 2.3 BACKGROUND / TAP RESPONSE LISTENER
    responseListener.current =
      Notifications.addNotificationResponseReceivedListener((response) => {
        routeToMissionScreen(response, 'BACKGROUND');
      });

    // 2.4 CLEANUP SUBSCRIPTIONS
    return () => {
      clearTimeout(coldStartTimer);
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, []);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#09090b' },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="local" />
      <Stack.Screen name="codelab2" />
      <Stack.Screen name="codelab3" />
      <Stack.Screen name="push" />
    </Stack>
  );
}