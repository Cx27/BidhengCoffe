// utils/receiptGenerator.ts
export interface ReceiptItem {
  name: string;
  quantity: number;
  price: number;
}

export interface ReceiptOrderData {
  id: string;
  customerName?: string;
  items: ReceiptItem[];
  subtotal: number;
  deliveryFee?: number;
  tax?: number;
  totalAmount: number;
  paymentMethod: string;
  deliveryType: "Delivery" | "Pick-up" | string;
  address?: string;
  notes?: string;
  status?: string;
  qrToken?: string | null;
  qrExpiresAt?: string | null;
  createdAt?: string;
}

export const formatRupiah = (amount: number): string => {
  return `Rp ${Number(amount || 0).toLocaleString("id-ID")}`;
};

export const formatReceiptStatusLabel = (status?: string | null): string => {
  const norm = String(status ?? "pending")
    .trim()
    .toLowerCase();
  if (norm === "lunas" || norm === "paid") return "LUNAS (PAID)";
  if (norm === "completed" || norm === "selesai") return "SELESAI";
  if (norm === "expired" || norm === "kedaluwarsa") return "KEDALUWARSA";
  return "MENUNGGU PEMBAYARAN (PENDING)";
};

export const buildReceiptCode = (order?: {
  id?: string | number | null;
  receipt_code?: string | null;
  order_code?: string | null;
}): string => {
  if (order?.receipt_code) return String(order.receipt_code);
  if (order?.order_code) return String(order.order_code);
  const rawId = order?.id ? String(order.id).replace(/[^a-zA-Z0-9]/g, "") : "";
  const suffix = rawId ? rawId.slice(-6).toUpperCase() : "000000";
  return `RCP-BC-${suffix}`;
};

export const generateCafeReceiptText = (order: ReceiptOrderData): string => {
  const dateStr = order.createdAt
    ? new Date(order.createdAt).toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : new Date().toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      });

  const itemsSection = (order.items || [])
    .map((item) => {
      const lineTotal = item.price * item.quantity;
      return `${item.name}\n  ${item.quantity}x @ ${formatRupiah(item.price)}  =  ${formatRupiah(lineTotal)}`;
    })
    .join("\n");

  const deliveryFee = order.deliveryFee ?? 0;
  const tax = order.tax ?? 0;

  return [
    "========================================",
    "            BIDHENG COFFE               ",
    "     Jl. Raya Tlogomas, Malang          ",
    "========================================",
    `No. Struk : ${buildReceiptCode({ id: order.id })}`,
    `Tanggal   : ${dateStr}`,
    `Pelanggan : ${order.customerName || "Guest Customer"}`,
    `Layanan   : ${order.deliveryType}`,
    `Metode    : ${order.paymentMethod}`,
    "----------------------------------------",
    itemsSection,
    "----------------------------------------",
    `Subtotal  : ${formatRupiah(order.subtotal)}`,
    ...(deliveryFee > 0 ? [`Ongkir    : ${formatRupiah(deliveryFee)}`] : []),
    ...(tax > 0 ? [`PB1 (10%) : ${formatRupiah(tax)}`] : []),
    `TOTAL     : ${formatRupiah(order.totalAmount)}`,
    `Status    : ${formatReceiptStatusLabel(order.status)}`,
    "========================================",
    order.notes
      ? `Catatan   : ${order.notes}\n----------------------------------------`
      : "",
    "   Terima kasih telah memesan di        ",
    "          BIDHENG COFFE!                ",
    "========================================",
  ]
    .filter(Boolean)
    .join("\n");
};

export const generateCafeReceiptHTML = (order: ReceiptOrderData): string => {
  const dateStr = new Date(order.createdAt || Date.now()).toLocaleString(
    "id-ID",
  );
  const rows = (order.items || [])
    .map(
      (item) => `
      <tr>
        <td style="padding: 6px 0;">
          <strong>${item.name}</strong><br/>
          <small style="color:#666;">${item.quantity} x ${formatRupiah(item.price)}</small>
        </td>
        <td style="text-align:right; vertical-align:top; padding: 6px 0;">
          ${formatRupiah(item.price * item.quantity)}
        </td>
      </tr>`,
    )
    .join("");

  return `
    <html>
      <body style="font-family: monospace; padding: 24px; max-width: 380px; margin: auto; color: #1a1a1a;">
        <div style="text-align:center; border-bottom: 2px dashed #333; padding-bottom: 12px;">
          <h2 style="margin:0;">BIDHENG COFFE</h2>
          <p style="margin:4px 0; font-size:12px;">Struk Pembayaran Resmi</p>
        </div>
        <div style="font-size:12px; margin: 12px 0; border-bottom: 1px dashed #999; padding-bottom: 8px;">
          <div>No. Struk: <strong>${buildReceiptCode({ id: order.id })}</strong></div>
          <div>Waktu    : ${dateStr}</div>
          <div>Layanan  : ${order.deliveryType}</div>
          <div>Bayar    : ${order.paymentMethod}</div>
        </div>
        <table style="width:100%; font-size:13px; border-collapse:collapse;">
          ${rows}
        </table>
        <div style="border-top: 1px dashed #999; margin-top: 10px; padding-top: 8px; font-size:13px;">
          <div style="display:flex; justify-content:space-between;">
            <span>Subtotal</span><span>${formatRupiah(order.subtotal)}</span>
          </div>
          ${
            (order.deliveryFee ?? 0) > 0
              ? `<div style="display:flex; justify-content:space-between;"><span>Ongkir</span><span>${formatRupiah(order.deliveryFee!)}</span></div>`
              : ""
          }
          <div style="display:flex; justify-content:space-between; font-weight:bold; font-size:15px; margin-top:6px; border-top:1px solid #333; padding-top:6px;">
            <span>TOTAL</span><span>${formatRupiah(order.totalAmount)}</span>
          </div>
        </div>
        <p style="text-align:center; font-size:11px; margin-top:20px; color:#555;">
          STATUS: ${formatReceiptStatusLabel(order.status)} • Terima kasih sudah ngopi!
        </p>
      </body>
    </html>
  `;
};
