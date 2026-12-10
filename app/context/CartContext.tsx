import React, { createContext, useContext, useState } from "react";
import * as Location from "expo-location";
import type {
  DeliveryAttachmentInfo,
  DeliveryDraftState,
} from "@/types/delivery";

// ==========================================
// 1. CART CONTEXT (WAJIB ADA UNTUK _layout.tsx & index.tsx)
// ==========================================
export interface CartItem {
  id: string | number;
  name: string;
  price: number;
  category?: string;
  rating?: number;
  quantity: number;
}

interface CartContextValue {
  items: CartItem[];
  addToCart: (item: Omit<CartItem, "quantity"> & { quantity?: number }) => void;
  removeFromCart: (id: string | number) => void;
  updateQuantity: (id: string | number, quantity: number) => void;
  clearCart: () => void;
  totalItems: number;
  totalPrice: number;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);

  function addToCart(item: Omit<CartItem, "quantity"> & { quantity?: number }) {
    setItems((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      if (existing) {
        return prev.map((i) =>
          i.id === item.id
            ? { ...i, quantity: i.quantity + (item.quantity ?? 1) }
            : i,
        );
      }
      return [...prev, { ...item, quantity: item.quantity ?? 1 }];
    });
  }

  function removeFromCart(id: string | number) {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  function updateQuantity(id: string | number, quantity: number) {
    if (quantity <= 0) {
      removeFromCart(id);
      return;
    }
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, quantity } : i)));
  }

  function clearCart() {
    setItems([]);
  }

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  return (
    <CartContext.Provider
      value={{
        items,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        totalItems,
        totalPrice,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart harus digunakan di dalam CartProvider.");
  }
  return ctx;
}

// ==========================================
// 2. DELIVERY CONTEXT (MODUL 5: GPS, CAMERA, DOC)
// ==========================================
interface DeliveryContextValue {
  delivery: DeliveryDraftState;
  locationLoading: boolean;
  locationError: string | null;
  permissionStatus: Location.PermissionStatus | null;
  fetchCurrentLocation: () => Promise<void>;
  setAddressText: (text: string) => void;
  setLandmarkNote: (text: string) => void;
  setDeliveryNote: (text: string) => void;
  setLocationPhotoUri: (uri: string | null) => void;
  setAttachedDoc: (doc: DeliveryAttachmentInfo | null) => void;
  resetDeliveryExtras: () => void;
}

const initialDeliveryState: DeliveryDraftState = {
  location: null,
  addressText: "",
  landmarkNote: "",
  deliveryNote: "",
  locationPhotoUri: null,
  attachedDoc: null,
};

const DeliveryContext = createContext<DeliveryContextValue | undefined>(
  undefined,
);

export function DeliveryProvider({ children }: { children: React.ReactNode }) {
  const [delivery, setDelivery] =
    useState<DeliveryDraftState>(initialDeliveryState);
  const [locationLoading, setLocationLoading] = useState<boolean>(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [permissionStatus, setPermissionStatus] =
    useState<Location.PermissionStatus | null>(null);

  async function fetchCurrentLocation(): Promise<void> {
    setLocationLoading(true);
    setLocationError(null);

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      setPermissionStatus(status);

      if (status !== "granted") {
        setLocationError(
          "Izin lokasi ditolak. Aktifkan GPS atau isi alamat secara manual.",
        );
        return;
      }

      const currentPos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      let formattedAddress = "";
      try {
        const [place] = await Location.reverseGeocodeAsync({
          latitude: currentPos.coords.latitude,
          longitude: currentPos.coords.longitude,
        });

        if (place) {
          const parts = [
            place.name,
            place.street,
            place.district,
            place.city || place.subregion,
          ].filter(Boolean);
          formattedAddress = parts.join(", ");
        }
      } catch {
        formattedAddress = "";
      }

      setDelivery((prev) => ({
        ...prev,
        location: currentPos,
        addressText:
          formattedAddress ||
          prev.addressText ||
          `${currentPos.coords.latitude.toFixed(6)}, ${currentPos.coords.longitude.toFixed(6)}`,
      }));
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Gagal mengambil lokasi perangkat.";
      setLocationError(message);
    } finally {
      setLocationLoading(false);
    }
  }

  function setAddressText(text: string) {
    setDelivery((prev) => ({ ...prev, addressText: text }));
  }

  function setLandmarkNote(text: string) {
    setDelivery((prev) => ({ ...prev, landmarkNote: text }));
  }

  function setDeliveryNote(text: string) {
    setDelivery((prev) => ({ ...prev, deliveryNote: text }));
  }

  function setLocationPhotoUri(uri: string | null) {
    setDelivery((prev) => ({ ...prev, locationPhotoUri: uri }));
  }

  function setAttachedDoc(doc: DeliveryAttachmentInfo | null) {
    setDelivery((prev) => ({ ...prev, attachedDoc: doc }));
  }

  function resetDeliveryExtras() {
    setDelivery((prev) => ({
      ...prev,
      landmarkNote: "",
      deliveryNote: "",
      locationPhotoUri: null,
      attachedDoc: null,
    }));
  }

  return (
    <DeliveryContext.Provider
      value={{
        delivery,
        locationLoading,
        locationError,
        permissionStatus,
        fetchCurrentLocation,
        setAddressText,
        setLandmarkNote,
        setDeliveryNote,
        setLocationPhotoUri,
        setAttachedDoc,
        resetDeliveryExtras,
      }}
    >
      {children}
    </DeliveryContext.Provider>
  );
}

export function useDelivery() {
  const ctx = useContext(DeliveryContext);
  if (!ctx) {
    throw new Error("useDelivery harus digunakan di dalam DeliveryProvider.");
  }
  return ctx;
}
