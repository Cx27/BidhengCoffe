import React, { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Keyboard,
    RefreshControl,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useCart } from './context/CartContext';
import {
    CoffeeOrder,
    createCoffeeOrder,
    deleteCoffeeOrder,
    fetchCoffeeOrders,
    OrderStatus,
    updateCoffeeOrderStatus,
} from '@/services/orderService';
import { buildReceiptCode, downloadOrderReceipt, formatRupiah } from '@/utils/receiptGenerator';

export default function OrdersAndReceiptScreen() {
    const { user, isGuest, signOut } = useAuth();
    const cart = useCart() as any;
    const cartItems: any[] = Array.isArray(cart?.items) ? cart.items : [];

    const [orders, setOrders] = useState<CoffeeOrder[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [refreshing, setRefreshing] = useState<boolean>(false);
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [downloadingId, setDownloadingId] = useState<string | null>(null);

    const [itemName, setItemName] = useState<string>('');
    const [quantityText, setQuantityText] = useState<string>('1');
    const [totalPriceText, setTotalPriceText] = useState<string>('25000');

    const customerLabel =
        user?.user_metadata?.callsign ||
        user?.email?.split('@')[0] ||
        (isGuest ? 'Guest Brew' : 'Customer');

    const loadOrders = useCallback(async () => {
        if (!user?.id) {
            setOrders([]);
            setLoading(false);
            setRefreshing(false);
            return;
        }

        try {
            const rows = await fetchCoffeeOrders(user.id);
            setOrders(rows);
        } catch (error: any) {
            Alert.alert('Gagal Memuat Pesanan', error?.message || 'Tidak dapat mengambil data dari Supabase.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [user?.id]);

    useEffect(() => {
        setLoading(true);
        loadOrders();
    }, [loadOrders]);

    const handleRefresh = () => {
        setRefreshing(true);
        loadOrders();
    };

    const handleFillFromCart = () => {
        if (cartItems.length === 0) {
            Alert.alert('Keranjang Kosong', 'Tambahkan menu kopi terlebih dahulu di halaman utama.');
            return;
        }

        const summary = cartItems
            .map((item) => `${item.name ?? item.title ?? 'Kopi Bidheng'} (${item.quantity ?? 1})`)
            .join(', ');
        const totalQty = cartItems.reduce((acc, item) => acc + Number(item.quantity ?? 1), 0);
        const totalAmount = cartItems.reduce(
            (acc, item) => acc + Number(item.price ?? 18000) * Number(item.quantity ?? 1),
            0
        );

        setItemName(summary);
        setQuantityText(String(totalQty || 1));
        setTotalPriceText(String(totalAmount || 18000));
    };

    const handleCreateOrder = async () => {
        if (!user?.id) {
            Alert.alert(
                'Mode Guest Aktif',
                'Simpan riwayat ke database Supabase memerlukan akun login. Silakan login atau daftar dulu.'
            );
            return;
        }

        const cleanItemName = itemName.trim();
        if (!cleanItemName) {
            Alert.alert('Nama Item Kosong', 'Masukkan nama menu kopi atau catatan pesanan.');
            return;
        }

        const qty = Math.max(1, parseInt(quantityText, 10) || 1);
        const total = Math.max(0, parseInt(totalPriceText, 10) || 0);

        try {
            setSubmitting(true);
            await createCoffeeOrder({
                userId: user.id,
                itemName: cleanItemName,
                quantity: qty,
                totalPrice: total,
            });

            setItemName('');
            setQuantityText('1');
            setTotalPriceText('25000');
            Keyboard.dismiss();
            await loadOrders();
            Alert.alert('Nota Tersimpan', 'Pesanan & struk digital berhasil dicatat ke Supabase.');
        } catch (error: any) {
            Alert.alert('Gagal Menyimpan Pesanan', error?.message || 'Terjadi kesalahan saat insert.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleToggleStatus = async (order: CoffeeOrder) => {
        const previousOrders = orders;
        const nextStatus: OrderStatus = order.status === 'completed' ? 'pending' : 'completed';

        setOrders((prev) =>
            prev.map((row) => (row.id === order.id ? { ...row, status: nextStatus } : row))
        );

        try {
            await updateCoffeeOrderStatus(order.id, nextStatus);
        } catch (error: any) {
            setOrders(previousOrders);
            Alert.alert('Gagal Update Status', error?.message || 'Perubahan dikembalikan.');
            loadOrders();
        }
    };

    const handleDeleteOrder = async (orderId: string) => {
        const previousOrders = orders;

        setOrders((prev) => prev.filter((row) => row.id !== orderId));

        try {
            await deleteCoffeeOrder(orderId);
        } catch (error: any) {
            setOrders(previousOrders);
            Alert.alert('Gagal Menghapus', error?.message || 'Data dikembalikan.');
            loadOrders();
        }
    };

    const handleDownloadReceipt = async (order: CoffeeOrder) => {
        setDownloadingId(order.id);
        await downloadOrderReceipt(order, {
            customerLabel,
            customerEmail: user?.email,
            isGuest,
        });
        setDownloadingId(null);
    };

    const renderOrderItem = ({ item }: { item: CoffeeOrder }) => {
        const isDone = item.status === 'completed';
        const isDownloading = downloadingId === item.id;

        return (
            <View style={styles.receiptCard}>
                <View style={styles.receiptTopRow}>
                    <View>
                        <Text style={styles.receiptCode}>{buildReceiptCode(item)}</Text>
                        <Text style={styles.receiptDate}>
                            {new Date(item.created_at).toLocaleString('id-ID', {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                            })}
                        </Text>
                    </View>

                    <TouchableOpacity
                        style={[styles.statusBadge, isDone ? styles.statusDone : styles.statusPending]}
                        onPress={() => handleToggleStatus(item)}
                    >
                        <Text style={styles.statusBadgeText}>
                            {isDone ? 'COMPLETED' : 'PENDING'}
                        </Text>
                    </TouchableOpacity>
                </View>

                <View style={styles.dashedLine} />

                <View style={styles.itemRow}>
                    <Text style={styles.itemTitle} numberOfLines={2}>
                        {item.item_name}
                    </Text>
                    <Text style={styles.itemQty}>x{item.quantity}</Text>
                </View>

                <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>TOTAL NOTA (SIMULASI BUILD)</Text>
                    <Text style={styles.totalValue}>{formatRupiah(item.total_price)}</Text>
                </View>

                <View style={styles.actionRow}>
                    <TouchableOpacity
                        style={styles.downloadBtn}
                        onPress={() => handleDownloadReceipt(item)}
                        disabled={isDownloading}
                    >
                        {isDownloading ? (
                            <ActivityIndicator size="small" color="#09090b" />
                        ) : (
                            <Text style={styles.downloadBtnText}>Download Struk</Text>
                        )}
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.deleteBtn}
                        onPress={() => handleDeleteOrder(item.id)}
                    >
                        <Text style={styles.deleteBtnText}>Hapus</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <View style={styles.container}>
                <View style={styles.topBar}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                        <Text style={styles.backBtnText}>← Menu Kopi</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.signOutBtn} onPress={signOut}>
                        <Text style={styles.signOutBtnText}>{isGuest ? 'Keluar Guest' : 'Sign Out'}</Text>
                    </TouchableOpacity>
                </View>

                <View style={styles.userBanner}>
                    <Text style={styles.bannerTitle}>Nota &amp; Struk Online BidhengCoffe</Text>
                    <Text style={styles.bannerSub}>
                        {isGuest
                            ? 'Mode Guest • Login akun untuk menyimpan & mengisolasi nota di Supabase'
                            : `Akun: ${customerLabel} (${user?.email ?? '-'})`}
                    </Text>
                </View>

                <View style={styles.formCard}>
                    <View style={styles.formHeaderRow}>
                        <Text style={styles.formLabel}>BUAT NOTA / PESANAN BARU</Text>
                        {cartItems.length > 0 && (
                            <TouchableOpacity onPress={handleFillFromCart}>
                                <Text style={styles.fillCartLink}>Isi dari Keranjang ({cartItems.length})</Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    <TextInput
                        style={styles.input}
                        placeholder="Contoh: Kopi Tubruk Bidheng + V60 Gayo"
                        placeholderTextColor="#71717a"
                        value={itemName}
                        onChangeText={setItemName}
                    />

                    <View style={styles.rowInputs}>
                        <TextInput
                            style={[styles.input, styles.halfInput]}
                            placeholder="Qty"
                            placeholderTextColor="#71717a"
                            value={quantityText}
                            onChangeText={setQuantityText}
                            keyboardType="numeric"
                        />
                        <TextInput
                            style={[styles.input, styles.halfInput]}
                            placeholder="Total (Rp)"
                            placeholderTextColor="#71717a"
                            value={totalPriceText}
                            onChangeText={setTotalPriceText}
                            keyboardType="numeric"
                        />
                    </View>

                    <TouchableOpacity
                        style={[styles.submitBtn, submitting && styles.disabled]}
                        onPress={handleCreateOrder}
                        disabled={submitting}
                    >
                        {submitting ? (
                            <ActivityIndicator size="small" color="#09090b" />
                        ) : (
                            <Text style={styles.submitBtnText}>Simpan &amp; Terbitkan Struk</Text>
                        )}
                    </TouchableOpacity>
                </View>

                {loading ? (
                    <View style={styles.centerState}>
                        <ActivityIndicator size="small" color="#fafafa" />
                        <Text style={styles.stateText}>Menyinkronkan riwayat nota...</Text>
                    </View>
                ) : (
                    <FlatList
                        data={orders}
                        keyExtractor={(item) => item.id}
                        renderItem={renderOrderItem}
                        contentContainerStyle={styles.listContent}
                        refreshControl={
                            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#fafafa" />
                        }
                        ListEmptyComponent={
                            <View style={styles.centerState}>
                                <Text style={styles.stateTitle}>Belum ada nota tersimpan</Text>
                                <Text style={styles.stateText}>
                                    {isGuest
                                        ? 'Masuk dengan akun terdaftar untuk melihat dan mengunduh struk pribadi Anda.'
                                        : 'Buat pesanan baru di atas untuk menghasilkan struk digital yang bisa diunduh.'}
                                </Text>
                            </View>
                        }
                    />
                )}
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: '#09090b' },
    container: { flex: 1, paddingHorizontal: 16, paddingTop: 8, maxWidth: 480, width: '100%', alignSelf: 'center' },
    topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    backBtn: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#18181b', borderWidth: 1, borderColor: '#27272a' },
    backBtnText: { color: '#fafafa', fontSize: 12, fontWeight: '700' },
    signOutBtn: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#18181b', borderWidth: 1, borderColor: '#3f3f46' },
    signOutBtnText: { color: '#fbbf24', fontSize: 12, fontWeight: '700' },
    userBanner: { marginBottom: 12 },
    bannerTitle: { color: '#fafafa', fontSize: 18, fontWeight: '800' },
    bannerSub: { color: '#a1a1aa', fontSize: 12, marginTop: 2 },
    formCard: { backgroundColor: '#121215', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#27272a', marginBottom: 14 },
    formHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
    formLabel: { color: '#a1a1aa', fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
    fillCartLink: { color: '#d97706', fontSize: 11, fontWeight: '700' },
    input: { backgroundColor: '#18181b', color: '#fafafa', height: 40, borderRadius: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: '#27272a', fontSize: 13, marginBottom: 8 },
    rowInputs: { flexDirection: 'row', gap: 8 },
    halfInput: { flex: 1 },
    submitBtn: { backgroundColor: '#fafafa', height: 42, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
    submitBtnText: { color: '#09090b', fontWeight: '800', fontSize: 13 },
    disabled: { opacity: 0.5 },
    listContent: { paddingBottom: 24 },
    receiptCard: { backgroundColor: '#18181b', borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#27272a' },
    receiptTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    receiptCode: { color: '#fafafa', fontSize: 13, fontWeight: '800' },
    receiptDate: { color: '#71717a', fontSize: 11, marginTop: 2 },
    statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
    statusPending: { backgroundColor: '#422006' },
    statusDone: { backgroundColor: '#052e16' },
    statusBadgeText: { color: '#fafafa', fontSize: 10, fontWeight: '800' },
    dashedLine: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#3f3f46', marginVertical: 10 },
    itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
    itemTitle: { color: '#fafafa', fontSize: 14, fontWeight: '700', flex: 1, marginRight: 8 },
    itemQty: { color: '#d4d4d8', fontSize: 13, fontWeight: '700' },
    totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    totalLabel: { color: '#71717a', fontSize: 10, fontWeight: '700' },
    totalValue: { color: '#fbbf24', fontSize: 15, fontWeight: '800' },
    actionRow: { flexDirection: 'row', gap: 8 },
    downloadBtn: { flex: 1, backgroundColor: '#fafafa', height: 38, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
    downloadBtnText: { color: '#09090b', fontSize: 12, fontWeight: '800' },
    deleteBtn: { paddingHorizontal: 14, height: 38, borderRadius: 8, justifyContent: 'center', alignItems: 'center', backgroundColor: '#27272a' },
    deleteBtnText: { color: '#f87171', fontSize: 12, fontWeight: '700' },
    centerState: { alignItems: 'center', marginTop: 28, paddingHorizontal: 16 },
    stateTitle: { color: '#fafafa', fontSize: 14, fontWeight: '700', marginBottom: 4 },
    stateText: { color: '#71717a', fontSize: 12, textAlign: 'center', lineHeight: 17 },
});