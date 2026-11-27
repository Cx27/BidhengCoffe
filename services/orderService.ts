import { supabase } from '@/lib/supabase';

export type OrderStatus = 'pending' | 'completed';

export interface CoffeeOrder {
    id: string;
    user_id: string;
    item_name: string;
    quantity: number;
    total_price: number;
    status: OrderStatus;
    created_at: string;
}

export interface CreateCoffeeOrderInput {
    userId: string;
    itemName: string;
    quantity: number;
    totalPrice: number;
}

// READ: Ambil pesanan milik user yang login (dilindungi RLS + filter user_id)
export async function fetchCoffeeOrders(userId: string): Promise<CoffeeOrder[]> {
    const { data, error } = await supabase
        .from('coffee_orders')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

    if (error) throw error;
    return (data as CoffeeOrder[]) ?? [];
}

// CREATE: Simpan pesanan baru ke tabel coffee_orders
export async function createCoffeeOrder(input: CreateCoffeeOrderInput): Promise<CoffeeOrder> {
    const { data, error } = await supabase
        .from('coffee_orders')
        .insert([
            {
                user_id: input.userId,
                item_name: input.itemName,
                quantity: input.quantity,
                total_price: input.totalPrice,
                status: 'pending',
            },
        ])
        .select()
        .single();

    if (error) throw error;
    return data as CoffeeOrder;
}

// UPDATE: Ubah status pesanan ('pending' <-> 'completed')
export async function updateCoffeeOrderStatus(
    orderId: string,
    status: OrderStatus
): Promise<void> {
    const { error } = await supabase
        .from('coffee_orders')
        .update({ status })
        .eq('id', orderId);

    if (error) throw error;
}

// DELETE: Hapus data pesanan berdasarkan id
export async function deleteCoffeeOrder(orderId: string): Promise<void> {
    const { error } = await supabase
        .from('coffee_orders')
        .delete()
        .eq('id', orderId);

    if (error) throw error;
}


