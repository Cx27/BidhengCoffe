// app/checkout/address.tsx
import { useDelivery } from "@/app/context/CartContext";
import { CameraView, useCameraPermissions, type CameraType } from "expo-camera";
import * as DocumentPicker from "expo-document-picker";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useTheme } from "../context/ThemeContext";

type DeliveryType = "Delivery" | "Pick-up";
const DELIVERY_TYPES: DeliveryType[] = ["Delivery", "Pick-up"];

export default function CheckoutAddressScreen() {
  const { colors, isDark } = useTheme();
  const styles = createStyles(colors, isDark);
  const {
    delivery,
    locationLoading,
    locationError,
    fetchCurrentLocation,
    setAddressText,
    setLandmarkNote,
    setDeliveryNote,
    setLocationPhotoUri,
    setAttachedDoc,
  } = useDelivery();

  // Jenis layanan dikirim ke halaman pembayaran lewat params
  const [deliveryType, setDeliveryType] = useState<DeliveryType>("Delivery");
  const isDelivery = deliveryType === "Delivery";

  // Kamera detail lokasi
  const [cameraOpen, setCameraOpen] = useState<boolean>(false);
  const [facing, setFacing] = useState<CameraType>("back");
  const [capturing, setCapturing] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);

  // Lampiran dokumen & validasi form
  const [docError, setDocError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Ambil GPS otomatis saat layar dibuka, jika belum ada lokasi atau alamat
  useEffect(() => {
    if (
      !delivery.location &&
      !delivery.addressText &&
      !locationLoading &&
      !locationError
    ) {
      void fetchCurrentLocation();
    }
  }, [
    delivery.location,
    delivery.addressText,
    locationLoading,
    locationError,
    fetchCurrentLocation,
  ]);

  async function handleOpenCamera() {
    setCameraError(null);
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        setCameraError(
          "Izin kamera ditolak. Izinkan akses kamera untuk memotret detail lokasi.",
        );
        return;
      }
    }
    setCameraOpen(true);
  }

  function handleToggleFacing() {
    setFacing((prev) => (prev === "back" ? "front" : "back"));
  }

  async function handleTakePhoto() {
    if (!cameraRef.current || capturing) return;
    setCapturing(true);
    setCameraError(null);

    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
      if (photo?.uri) {
        setLocationPhotoUri(photo.uri);
        setCameraOpen(false); // Unmount CameraView agar sesi kamera tidak menggantung
      } else {
        setCameraError("Foto gagal diambil. Coba ulangi.");
      }
    } catch (err) {
      setCameraError(
        err instanceof Error ? err.message : "Terjadi kesalahan saat memotret.",
      );
    } finally {
      setCapturing(false);
    }
  }

  async function handlePickDocument() {
    setDocError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        multiple: false,
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const firstAsset = result.assets[0];
      if (!firstAsset) {
        setDocError("Dokumen tidak terbaca.");
        return;
      }

      setAttachedDoc({
        name: firstAsset.name,
        size: firstAsset.size,
        mimeType: firstAsset.mimeType,
        uri: firstAsset.uri,
      });
    } catch (err) {
      setDocError(
        err instanceof Error ? err.message : "Gagal memilih dokumen.",
      );
    }
  }

  function handleProceedToPayment() {
    // Alamat hanya wajib untuk layanan Delivery
    if (isDelivery && !delivery.addressText.trim()) {
      setFormError(
        "Alamat pengiriman wajib diisi untuk layanan Delivery (bisa dari GPS atau diketik manual).",
      );
      return;
    }

    setFormError(null);
    setCameraOpen(false);
    router.push({
      pathname: "/checkout/payment",
      params: { deliveryType },
    });
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[
        styles.container,
        { flexGrow: 1, backgroundColor: colors.background },
      ]}
    >
      {/* TAHAP 0: JENIS LAYANAN */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Jenis Layanan</Text>
        <View style={styles.rowGap}>
          {DELIVERY_TYPES.map((type) => {
            const active = deliveryType === type;
            return (
              <Pressable
                key={type}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  setDeliveryType(type);
                  if (formError) setFormError(null);
                }}
                style={[styles.toggleBtn, active && styles.toggleBtnActive]}
              >
                <Text
                  style={[styles.toggleText, active && styles.toggleTextActive]}
                >
                  {type}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.helperText}>
          {isDelivery
            ? "Pesanan diantar ke alamat di bawah dengan ongkir Rp 8.000."
            : "Pesanan diambil langsung di kedai tanpa ongkir."}
        </Text>
      </View>

      {/* TAHAP 1: GPS & ALAMAT */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <Text style={styles.cardTitle}>1. Lokasi GPS & Alamat</Text>
          <Pressable
            style={styles.smallBtn}
            onPress={() => void fetchCurrentLocation()}
            disabled={locationLoading}
          >
            <Text style={styles.smallBtnText}>
              {locationLoading ? "Memuat..." : "Ambil GPS"}
            </Text>
          </Pressable>
        </View>

        {locationError && <Text style={styles.errorText}>{locationError}</Text>}

        <Text style={styles.fieldLabel}>
          Alamat Lengkap{isDelivery ? "" : " (Opsional untuk Pick-up)"}
        </Text>
        <TextInput
          style={[styles.input, styles.multilineInput]}
          value={delivery.addressText}
          placeholderTextColor={colors.textSecondary}
          onChangeText={(val) => {
            setAddressText(val);
            if (formError) setFormError(null);
          }}
          placeholder="Contoh: Jl. Raya Tlogomas No. 246, Lowokwaru, Malang"
          multiline
        />

        <Text style={styles.fieldLabel}>
          Patokan / Detail Bangunan (Opsional)
        </Text>
        <TextInput
          style={styles.input}
          value={delivery.landmarkNote}
          placeholderTextColor={colors.textSecondary}
          onChangeText={setLandmarkNote}
          placeholder="Contoh: Kos kamar 6, gerbang besi hitam"
        />

        {delivery.location && (
          <View style={styles.coordsBox}>
            <Text style={styles.coordLine}>
              Latitude: {delivery.location.coords.latitude}
            </Text>
            <Text style={styles.coordLine}>
              Longitude: {delivery.location.coords.longitude}
            </Text>
            <Text style={styles.coordLine}>
              Akurasi:{" "}
              {typeof delivery.location.coords.accuracy === "number"
                ? `~${Math.round(delivery.location.coords.accuracy)} meter`
                : "Tidak tersedia"}
            </Text>
          </View>
        )}
      </View>

      {/* TAHAP 2: FOTO DETAIL LOKASI */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>2. Foto Detail Lokasi (Opsional)</Text>
        <Text style={styles.helperText}>
          Potret patokan titik antar (pagar, lobi, atau depan rumah) agar
          pengantar mudah mengenali lokasi.
        </Text>

        {permission && !permission.granted && !cameraOpen && (
          <View style={styles.permissionBox}>
            <Text style={styles.helperText}>
              Aplikasi membutuhkan akses kamera untuk memotret lokasi.
            </Text>
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => void handleOpenCamera()}
            >
              <Text style={styles.secondaryBtnText}>Izinkan Kamera</Text>
            </Pressable>
          </View>
        )}

        {cameraOpen && permission?.granted && (
          <View style={styles.cameraWrapper}>
            <CameraView
              ref={cameraRef}
              style={styles.cameraView}
              facing={facing}
            />
            <View style={styles.cameraControls}>
              <Pressable style={styles.ctrlBtn} onPress={handleToggleFacing}>
                <Text style={styles.ctrlBtnText}>
                  Kamera: {facing === "back" ? "Belakang" : "Depan"}
                </Text>
              </Pressable>

              <Pressable
                style={[styles.ctrlBtn, styles.captureBtn]}
                onPress={() => void handleTakePhoto()}
                disabled={capturing}
              >
                <Text style={styles.captureBtnText}>
                  {capturing ? "Menyimpan..." : "Ambil Foto"}
                </Text>
              </Pressable>

              <Pressable
                style={styles.ctrlBtn}
                onPress={() => setCameraOpen(false)}
              >
                <Text style={styles.ctrlBtnText}>Tutup</Text>
              </Pressable>
            </View>
          </View>
        )}

        {cameraError && <Text style={styles.errorText}>{cameraError}</Text>}

        {delivery.locationPhotoUri ? (
          <View style={styles.previewBox}>
            <Image
              source={{ uri: delivery.locationPhotoUri }}
              style={styles.photoPreview}
              resizeMode="cover"
            />
            <View style={styles.rowGap}>
              <Pressable
                style={styles.secondaryBtn}
                onPress={() => void handleOpenCamera()}
              >
                <Text style={styles.secondaryBtnText}>Foto Ulang</Text>
              </Pressable>
              <Pressable
                style={styles.dangerOutlineBtn}
                onPress={() => setLocationPhotoUri(null)}
              >
                <Text style={styles.dangerOutlineText}>Hapus Foto</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          !cameraOpen &&
          permission?.granted && (
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => void handleOpenCamera()}
            >
              <Text style={styles.secondaryBtnText}>
                Buka Kamera Detail Lokasi
              </Text>
            </Pressable>
          )
        )}
      </View>

      {/* TAHAP 3: CATATAN & LAMPIRAN */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          3. Catatan & Lampiran Dokumen (Opsional)
        </Text>

        <Text style={styles.fieldLabel}>Catatan Tambahan Pesanan</Text>
        <TextInput
          style={[styles.input, styles.multilineInput]}
          value={delivery.deliveryNote}
          placeholderTextColor={colors.textSecondary}
          onChangeText={setDeliveryNote}
          placeholder="Contoh: Kurang gula, hubungi via chat saat sampai"
          multiline
        />

        <Pressable
          style={styles.secondaryBtn}
          onPress={() => void handlePickDocument()}
        >
          <Text style={styles.secondaryBtnText}>
            {delivery.attachedDoc
              ? "Ganti File Lampiran"
              : "Pilih Dokumen / Catatan File"}
          </Text>
        </Pressable>

        {docError && <Text style={styles.errorText}>{docError}</Text>}

        {delivery.attachedDoc && (
          <View style={styles.docBox}>
            <Text style={styles.docLine}>
              Nama File: {delivery.attachedDoc.name}
            </Text>
            <Text style={styles.docLine}>
              Ukuran:{" "}
              {typeof delivery.attachedDoc.size === "number"
                ? `${delivery.attachedDoc.size} bytes`
                : "Tidak diketahui"}
            </Text>
            <Text style={styles.docLine}>
              MIME Type: {delivery.attachedDoc.mimeType ?? "Tidak diketahui"}
            </Text>
            <Text style={styles.docUri} numberOfLines={2}>
              URI: {delivery.attachedDoc.uri}
            </Text>
            <Pressable
              style={styles.dangerOutlineBtn}
              onPress={() => setAttachedDoc(null)}
            >
              <Text style={styles.dangerOutlineText}>Hapus Lampiran</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* TAHAP 4: VALIDASI & LANJUT */}
      {formError && <Text style={styles.errorText}>{formError}</Text>}

      <Pressable style={styles.primaryBtn} onPress={handleProceedToPayment}>
        <Text style={styles.primaryBtnText}>Lanjut ke Pembayaran</Text>
      </Pressable>
    </ScrollView>
  );
}

function createStyles(
  colors: ReturnType<typeof useTheme>["colors"],
  isDark: boolean,
) {
  const inputBackground = isDark ? "#251F1B" : "#FAF9F6";
  const secondaryBackground = isDark ? "#2A221E" : "#F3EFE8";
  const danger = "#B91C1C";

  return StyleSheet.create({
    container: { padding: 16, paddingBottom: 32, gap: 14 },
    card: {
      backgroundColor: colors.cardBg,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      gap: 10,
    },
    cardHeaderRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    cardTitle: { fontSize: 15, fontWeight: "800", color: colors.textPrimary },
    helperText: { fontSize: 12, lineHeight: 18, color: colors.textSecondary },
    fieldLabel: { fontSize: 12, fontWeight: "700", color: colors.textPrimary },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 14,
      color: colors.textPrimary,
      backgroundColor: inputBackground,
    },
    multilineInput: { minHeight: 72, textAlignVertical: "top" },
    coordsBox: {
      backgroundColor: inputBackground,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      gap: 4,
    },
    coordLine: { fontSize: 12, color: colors.textSecondary },
    toggleBtn: {
      flex: 1,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingVertical: 13,
      alignItems: "center",
      backgroundColor: secondaryBackground,
    },
    toggleBtnActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    toggleText: { color: colors.textPrimary, fontSize: 13, fontWeight: "700" },
    toggleTextActive: { color: "#FFFFFF" },
    permissionBox: { gap: 8 },
    cameraWrapper: {
      height: 300,
      borderRadius: 16,
      overflow: "hidden",
      backgroundColor: colors.cardBg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cameraView: { flex: 1 },
    cameraControls: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      padding: 10,
      backgroundColor: "rgba(0,0,0,0.65)",
      gap: 8,
    },
    ctrlBtn: {
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: colors.primary,
    },
    ctrlBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "600" },
    captureBtn: { backgroundColor: colors.accent },
    captureBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
    previewBox: { gap: 10 },
    photoPreview: {
      width: "100%",
      height: 180,
      borderRadius: 14,
      backgroundColor: inputBackground,
    },
    docBox: {
      backgroundColor: inputBackground,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      padding: 12,
      gap: 4,
    },
    docLine: { fontSize: 12, color: colors.textPrimary },
    docUri: { fontSize: 11, color: colors.textSecondary },
    rowGap: { flexDirection: "row", alignItems: "center", gap: 10 },
    smallBtn: {
      backgroundColor: secondaryBackground,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    smallBtnText: { color: colors.accent, fontSize: 12, fontWeight: "700" },
    secondaryBtn: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingVertical: 12,
      paddingHorizontal: 14,
      alignItems: "center",
      backgroundColor: secondaryBackground,
    },
    secondaryBtnText: { color: colors.accent, fontSize: 13, fontWeight: "700" },
    dangerOutlineBtn: {
      borderWidth: 1,
      borderColor: isDark ? "#6B2727" : "#FECACA",
      backgroundColor: isDark ? "#321D1A" : "#FEF2F2",
      borderRadius: 12,
      paddingVertical: 8,
      paddingHorizontal: 12,
      alignItems: "center",
    },
    dangerOutlineText: {
      color: isDark ? "#FCA5A5" : danger,
      fontSize: 12,
      fontWeight: "700",
    },
    primaryBtn: {
      backgroundColor: colors.primary,
      borderRadius: 14,
      paddingVertical: 14,
      alignItems: "center",
    },
    primaryBtnText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
    errorText: {
      color: isDark ? "#FCA5A5" : danger,
      fontSize: 12,
      fontWeight: "600",
    },
  });
}
