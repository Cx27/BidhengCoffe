import { supabase } from "@/lib/supabase";
import { ReceiptItem } from "@/utils/receiptGenerator";

export type OrderStatus = "pending" | "completed" | "LUNAS";

export interface CoffeeOrder {
  id: string;
  user_id?: string | null;
  customer_name?: string | null;
  item_name?: string | null;
  quantity?: number | null;
  total_price?: number | null;
  items: ReceiptItem[];
  subtotal: number;
  delivery_fee: number;
  total_amount: number;
  payment_method: string;
  delivery_type: string;
  address?: string | null;
  notes?: string | null;
  status: OrderStatus | string;
  qr_token?: string | null;
  qr_expires_at?: string | null;
  created_at: string;
}

export interface CreateCoffeeOrderInput {
  userId?: string | null;
  customerName?: string | null;
  items: ReceiptItem[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  paymentMethod: string;
  deliveryType: string;
  address?: string | null;
  notes?: string | null;
  status?: OrderStatus | string;
  qrToken?: string | null;
  qrExpiresAt?: string | null;
}

// READ: Ambil pesanan milik user yang login (dilindungi RLS + filter user_id)
export async function fetchCoffeeOrders(
  userId?: string | null,
): Promise<CoffeeOrder[]> {
  let query = supabase
    .from("coffee_orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (userId) {
    query = query.eq("user_id", userId);
  }

  const { data, error } = await query;

  if (error) throw error;
  return (data as CoffeeOrder[]) ?? [];
}

// CREATE: Simpan pesanan lengkap beserta snapshot items & rincian pembayaran
export async function createCoffeeOrder(
  input: CreateCoffeeOrderInput,
): Promise<CoffeeOrder> {
  const safeItems = Array.isArray(input.items) ? input.items : [];
  const totalQty = safeItems.reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0,
  );
  const summaryItemName =
    safeItems.length === 1
      ? safeItems[0].name
      : safeItems.length > 1
        ? `${safeItems[0].name} (+${safeItems.length - 1} menu lain)`
        : "Pesanan Kopi Bidheng";

  const rowPayload: Record<string, any> = {
    customer_name: input.customerName ?? "Pelanggan Bidheng",
    item_name: summaryItemName,
    quantity: totalQty || 1,
    total_price: Number(input.totalAmount || 0),
    items: safeItems,
    subtotal: Number(input.subtotal || 0),
    delivery_fee: Number(input.deliveryFee || 0),
    total_amount: Number(input.totalAmount || 0),
    payment_method: input.paymentMethod || "QRIS",
    delivery_type: input.deliveryType || "Pick-up",
    address: input.address ?? null,
    notes: input.notes ?? null,
    status: input.status ?? "pending",
    qr_token: input.qrToken ?? null,
    qr_expires_at: input.qrExpiresAt ?? null,
  };

  if (input.userId) {
    rowPayload.user_id = input.userId;
  }

  const { data, error } = await supabase
    .from("coffee_orders")
    .insert([rowPayload])
    .select("*")
    .single();

  if (error) throw error;
  return data as CoffeeOrder;
}

// Alias supaya pemanggilan createOrder maupun createCoffeeOrder sama-sama jalan
export const createOrder = createCoffeeOrder;

// UPDATE: Ubah status pesanan
export async function updateCoffeeOrderStatus(
  orderId: string,
  status: OrderStatus | string,
): Promise<void> {
  const { error } = await supabase
    .from("coffee_orders")
    .update({ status })
    .eq("id", orderId);

  if (error) throw error;
}

// DELETE: Hapus data pesanan berdasarkan id
export async function deleteCoffeeOrder(orderId: string): Promise<void> {
  const { error } = await supabase
    .from("coffee_orders")
    .delete()
    .eq("id", orderId);

  if (error) throw error;
}
