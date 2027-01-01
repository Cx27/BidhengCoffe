import { useTheme } from "@/app/context/ThemeContext";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";

const VERIFY_QR_BASE_URL =
  "https://nneotdepslpnxejrfoad.supabase.co/functions/v1/verify-qr";

interface QrPaymentCardProps {
  orderId: string;
  qrToken?: string | null;
  qrExpiresAt?: string | null;
  status?: string | null;
  paymentMethod?: string | null;
  onExpired?: () => void;
}

function formatCountdown(msLeft: number): string {
  const totalSec = Math.max(0, Math.floor(msLeft / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export function QrPaymentCard({
  orderId,
  qrToken,
  qrExpiresAt,
  status,
  paymentMethod,
  onExpired,
}: QrPaymentCardProps) {
  const { colors, isDark } = useTheme();
  const [now, setNow] = useState(() => Date.now());
  const expiredNotifiedRef = useRef(false);

  const statusNorm = String(status ?? "pending")
    .trim()
    .toLowerCase();
  const isPaid =
    statusNorm === "lunas" ||
    statusNorm === "paid" ||
    statusNorm === "completed" ||
    statusNorm === "selesai";

  const isCod = String(paymentMethod ?? "")
    .toLowerCase()
    .includes("cod");

  const expiresMs = useMemo(() => {
    if (!qrExpiresAt) return null;
    const parsed = new Date(qrExpiresAt).getTime();
    return Number.isNaN(parsed) ? null : parsed;
  }, [qrExpiresAt]);

  const msLeft = expiresMs ? expiresMs - now : 0;
  const isExpired = Boolean(expiresMs && msLeft <= 0);

  useEffect(() => {
    expiredNotifiedRef.current = false;
  }, [orderId, qrToken]);

  useEffect(() => {
    if (isPaid || isCod || !expiresMs) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isPaid, isCod, expiresMs]);

  useEffect(() => {
    if (
      !isPaid &&
      !isCod &&
      qrToken &&
      isExpired &&
      !expiredNotifiedRef.current
    ) {
      expiredNotifiedRef.current = true;
      onExpired?.();
    }
  }, [isPaid, isCod, qrToken, isExpired, onExpired]);

  if (isCod || !qrToken || isPaid) return null;

  const verifyUrl = `${VERIFY_QR_BASE_URL}?orderId=${encodeURIComponent(orderId)}&token=${encodeURIComponent(qrToken)}`;
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=10&data=${encodeURIComponent(verifyUrl)}`;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.cardBg,
          borderColor: isExpired
            ? isDark
              ? "#6B2727"
              : "#FECACA"
            : colors.border,
        },
      ]}
    >
      <Text style={[styles.title, { color: colors.textPrimary }]}>
        Scan QR untuk Verifikasi Pembayaran
      </Text>
      <Text style={[styles.sub, { color: colors.textSecondary }]}>
        Scan 1x pakai kamera / Google Lens. Setelah berhasil, status otomatis
        berubah LUNAS dan QR tidak berlaku lagi.
      </Text>

      <View
        style={[
          styles.timerPill,
          {
            backgroundColor: isExpired
              ? isDark
                ? "#321D1A"
                : "#FEF2F2"
              : isDark
                ? "#3A2611"
                : "#FFFBEB",
            borderColor: isExpired
              ? isDark
                ? "#6B2727"
                : "#FECACA"
              : isDark
                ? "#784915"
                : "#FDE68A",
          },
        ]}
      >
        <Ionicons
          name={isExpired ? "alert-circle-outline" : "timer-outline"}
          size={15}
          color={isExpired ? "#DC2626" : "#D97706"}
        />
        <Text
          style={[
            styles.timerText,
            { color: isExpired ? "#DC2626" : isDark ? "#FCD34D" : "#B45309" },
          ]}
        >
          {isExpired
            ? "QR Kedaluwarsa (melewati 15 menit)"
            : `Berlaku selama ${formatCountdown(msLeft)}`}
        </Text>
      </View>

      {!isExpired ? (
        <View style={styles.qrFrame}>
          <Image
            source={{ uri: qrImageUrl }}
            style={styles.qrImage}
            resizeMode="contain"
          />
        </View>
      ) : (
        <View
          style={[
            styles.expiredBox,
            { backgroundColor: isDark ? "#251F1B" : "#F9FAFB" },
          ]}
        >
          <Ionicons name="close-circle-outline" size={38} color="#DC2626" />
          <Text style={[styles.expiredText, { color: colors.textSecondary }]}>
            Silakan buat pesanan baru untuk mendapatkan QR pembayaran.
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
    gap: 10,
    width: "100%",
  },
  title: { fontSize: 15, fontWeight: "800", textAlign: "center" },
  sub: { fontSize: 12, textAlign: "center", lineHeight: 17 },
  timerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  timerText: { fontSize: 12, fontWeight: "800", fontVariant: ["tabular-nums"] },
  qrFrame: {
    backgroundColor: "#FFFFFF",
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginTop: 4,
  },
  qrImage: { width: 200, height: 200 },
  expiredBox: {
    width: "100%",
    paddingVertical: 22,
    paddingHorizontal: 16,
    borderRadius: 14,
    alignItems: "center",
    gap: 8,
  },
  expiredText: { fontSize: 12.5, textAlign: "center" },
});
