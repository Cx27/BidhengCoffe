import { Alert, Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { CoffeeOrder } from '@/services/orderService';

export interface ReceiptMeta {
  customerLabel: string;
  customerEmail?: string | null;
  isGuest?: boolean;
}

export function formatRupiah(amount: number): string {
  return `Rp ${Number(amount || 0).toLocaleString('id-ID')}`;
}

export function buildReceiptCode(order: CoffeeOrder): string {
  const shortId = order.id ? order.id.slice(0, 6).toUpperCase() : 'BUILD0';
  return `STRUK-BDH-${shortId}`;
}

export function buildReceiptHtml(order: CoffeeOrder, meta: ReceiptMeta): string {
  const receiptCode = buildReceiptCode(order);
  const formattedDate = new Date(order.created_at).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body {
            font-family: 'Courier New', Courier, monospace;
            background: #f5f5f4;
            padding: 24px;
            color: #18181b;
          }
          .receipt {
            max-width: 360px;
            margin: 0 auto;
            background: #ffffff;
            border: 1px dashed #27272a;
            padding: 20px;
          }
          .center { text-align: center; }
          .brand { font-size: 20px; font-weight: 800; letter-spacing: 1px; }
          .muted { font-size: 11px; color: #52525b; }
          .divider { border-top: 1px dashed #a1a1aa; margin: 12px 0; }
          .row { display: flex; justify-content: space-between; font-size: 12px; margin: 6px 0; }
          .total { font-size: 15px; font-weight: 800; }
          .badge {
            display: inline-block;
            padding: 2px 8px;
            font-size: 11px;
            font-weight: 700;
            border: 1px solid #18181b;
            text-transform: uppercase;
          }
          .footer-note {
            margin-top: 14px;
            padding-top: 10px;
            border-top: 1px dashed #a1a1aa;
            font-size: 10px;
            color: #71717a;
            text-align: center;
          }
        </style>
      </head>
      <body>
        <div class="receipt">
          <div class="center">
            <div class="brand">BIDHENG COFFE</div>
            <div class="muted">Malang • Tactical Brew &amp; Roastery</div>
            <div class="muted" style="margin-top: 4px;">${receiptCode}</div>
          </div>

          <div class="divider"></div>

          <div class="row"><span>Tanggal</span><span>${formattedDate}</span></div>
          <div class="row"><span>Pemesan</span><span>${meta.customerLabel}</span></div>
          ${meta.customerEmail
      ? `<div class="row"><span>Akun</span><span>${meta.customerEmail}</span></div>`
      : ''
    }
          <div class="row">
            <span>Status</span>
            <span class="badge">${order.status === 'completed' ? 'COMPLETED' : 'PENDING'}</span>
          </div>

          <div class="divider"></div>

          <div class="row">
            <span><strong>${order.item_name}</strong></span>
            <span>x${order.quantity}</span>
          </div>
          <div class="row total">
            <span>TOTAL BAYAR</span>
            <span>${formatRupiah(order.total_price)}</span>
          </div>

          <div class="footer-note">
            STRUK ONLINE FIKSI (MASA BUILD APLIKASI)<br/>
            Terima kasih telah mampir di Bidheng Coffe!
          </div>
        </div>
      </body>
    </html>
  `;
}

export async function downloadOrderReceipt(
  order: CoffeeOrder,
  meta: ReceiptMeta
): Promise<void> {
  try {
    const html = buildReceiptHtml(order, meta);

    if (Platform.OS === 'web') {
      await Print.printAsync({ html });
      return;
    }

    const { uri } = await Print.printToFileAsync({ html });
    const canShare = await Sharing.isAvailableAsync();

    if (canShare) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: `Unduh ${buildReceiptCode(order)}`,
        UTI: 'com.adobe.pdf',
      });
    } else {
      Alert.alert('Struk Dibuat', `File struk tersimpan di:\n${uri}`);
    }
  } catch (error: any) {
    Alert.alert('Gagal Mengunduh Struk', error?.message || 'Terjadi kesalahan saat membuat struk.');
  }
}