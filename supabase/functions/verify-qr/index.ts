import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RECEIPT_PAGE_URL = "https://cx27.github.io/BidhengCoffe/receipt.html";

function buildReceiptCode(id: string): string {
  const clean = String(id || "").replace(/[^a-zA-Z0-9]/g, "");
  return `RCP-BC-${clean ? clean.slice(-6).toUpperCase() : "000000"}`;
}

function redirectToReceipt(params: Record<string, string>) {
  const url = new URL(RECEIPT_PAGE_URL);
  for (const [key, val] of Object.entries(params)) {
    url.searchParams.set(key, val);
  }
  return Response.redirect(url.toString(), 302);
}

Deno.serve(async (req) => {
  try {
    const url = new URL(req.url);
    const orderId = url.searchParams.get("orderId")?.trim() || "";
    const token = url.searchParams.get("token")?.trim() || "";

    if (!orderId || !token) {
      return redirectToReceipt({ state: "invalid" });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const { data: order, error } = await adminClient
      .from("coffee_orders")
      .select("*")
      .eq("id", orderId)
      .maybeSingle();

    if (error || !order) {
      return redirectToReceipt({ state: "invalid" });
    }

    if (!order.qr_token || order.qr_token !== token) {
      return redirectToReceipt({ state: "invalid" });
    }

    const receiptCode = buildReceiptCode(order.id);
    const statusNorm = String(order.status ?? "")
      .trim()
      .toLowerCase();

    // Scan ke-2 atau pesanan sudah terbayar -> QR hangus
    if (
      statusNorm === "lunas" ||
      statusNorm === "paid" ||
      statusNorm === "completed"
    ) {
      return redirectToReceipt({
        state: "used",
        code: receiptCode,
      });
    }

    // Cek batas waktu 15 menit
    const expiresAt = order.qr_expires_at
      ? new Date(order.qr_expires_at).getTime()
      : new Date(order.created_at).getTime() + 15 * 60 * 1000;

    if (Date.now() > expiresAt) {
      return redirectToReceipt({
        state: "expired",
        code: receiptCode,
      });
    }

    // Update status -> LUNAS (single-use atomic guard)
    const { error: updateErr } = await adminClient
      .from("coffee_orders")
      .update({ status: "LUNAS" })
      .eq("id", order.id)
      .eq("status", order.status);

    if (updateErr) {
      return redirectToReceipt({
        state: "invalid",
        code: receiptCode,
      });
    }

    // Kirim Remote Push ke HP Customer (non-blocking)
    if (order.user_id) {
      const { data: tokenRow } = await adminClient
        .from("user_push_tokens")
        .select("expo_push_token")
        .eq("user_id", order.user_id)
        .maybeSingle();

      if (tokenRow?.expo_push_token) {
        await fetch("https://exp.host/--/api/v2/push/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: tokenRow.expo_push_token,
            sound: "default",
            title: "Pembayaran Terverifikasi!",
            body: `Pesanan ${receiptCode} sudah LUNAS dan sedang diproses.`,
            data: { screen: "/orders" },
          }),
        }).catch(() => {});
      }
    }

    return redirectToReceipt({
      state: "ok",
      code: receiptCode,
      name: order.customer_name || "Pelanggan Bidheng",
      method: order.payment_method || "QRIS",
      type: order.delivery_type || "Pick-up",
      status: "LUNAS",
      total: String(order.total_amount ?? order.total_price ?? 0),
    });
  } catch (_err) {
    return redirectToReceipt({ state: "invalid" });
  }
});
