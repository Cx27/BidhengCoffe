import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user: caller } } = await callerClient.auth.getUser();
    if (!caller || caller.app_metadata?.role !== "admin") {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { userId, status, receiptCode } = await req.json();

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: tokenRow } = await adminClient
      .from("user_push_tokens")
      .select("expo_push_token")
      .eq("user_id", userId)
      .maybeSingle();

    if (!tokenRow?.expo_push_token) {
      return new Response(JSON.stringify({ sent: false, reason: "No token" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const title =
      status === "LUNAS"
        ? "Pembayaran Terverifikasi!"
        : "Pesanan Kamu Selesai!";
    const body =
      status === "LUNAS"
        ? `Pesanan ${receiptCode} sudah LUNAS dan sedang diproses.`
        : `Pesanan ${receiptCode} selesai. Selamat menikmati kopimu!`;

    const expoRes = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: tokenRow.expo_push_token,
        sound: "default",
        title,
        body,
        data: { screen: "/orders" },
      }),
    });

    const result = await expoRes.json();
    return new Response(JSON.stringify({ sent: true, result }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
