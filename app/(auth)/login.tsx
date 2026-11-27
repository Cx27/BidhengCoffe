import React, { useState } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    Alert,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';

export default function LoginScreen() {
    const { continueAsGuest } = useAuth();

    const [isRegistering, setIsRegistering] = useState<boolean>(false);
    const [email, setEmail] = useState<string>('');
    const [password, setPassword] = useState<string>('');
    const [callsign, setCallsign] = useState<string>('');
    const [loading, setLoading] = useState<boolean>(false);

    const handleAuth = async () => {
        const cleanEmail = email.trim();
        const cleanCallsign = callsign.trim();

        if (!cleanEmail || !password) {
            Alert.alert('Input Kurang Lengkap', 'Email dan password wajib diisi.');
            return;
        }

        if (password.length < 6) {
            Alert.alert('Password Terlalu Pendek', 'Gunakan password minimal 6 karakter.');
            return;
        }

        if (isRegistering && !cleanCallsign) {
            Alert.alert('Callsign Wajib Diisi', 'Masukkan callsign / nama panggilan untuk mendaftar.');
            return;
        }

        try {
            setLoading(true);

            if (isRegistering) {
                const { data, error } = await supabase.auth.signUp({
                    email: cleanEmail,
                    password,
                    options: {
                        data: {
                            callsign: cleanCallsign,
                            role: 'customer',
                        },
                    },
                });

                if (error) throw error;

                if (data.session) {
                    router.replace('/');
                } else {
                    Alert.alert(
                        'Registrasi Berhasil',
                        'Akun BidhengCoffe sudah dibuat. Silakan masuk menggunakan email dan password Anda.'
                    );
                    setIsRegistering(false);
                }
            } else {
                const { error } = await supabase.auth.signInWithPassword({
                    email: cleanEmail,
                    password,
                });

                if (error) throw error;

                router.replace('/');
            }
        } catch (error: any) {
            Alert.alert(
                isRegistering ? 'Gagal Mendaftar' : 'Gagal Masuk',
                error?.message || 'Terjadi kesalahan saat memproses autentikasi.'
            );
        } finally {
            setLoading(false);
        }
    };

    const handleGuestAccess = () => {
        if (loading) return;
        continueAsGuest();
        router.replace('/');
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <KeyboardAvoidingView
                style={styles.flex}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <ScrollView
                    contentContainerStyle={styles.container}
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={styles.card}>
                        <Text style={styles.brandBadge}>BIDHENG COFFE</Text>
                        <Text style={styles.title}>
                            {isRegistering ? 'Daftar Akun Baru' : 'Masuk ke BidhengCoffe'}
                        </Text>
                        <Text style={styles.subtitle}>
                            {isRegistering
                                ? 'Buat akun untuk menyimpan sesi dan riwayat kopi Anda.'
                                : 'Masuk dengan akun terdaftar atau lanjutkan sebagai Guest.'}
                        </Text>

                        {isRegistering && (
                            <View style={styles.fieldGroup}>
                                <Text style={styles.label}>CALLSIGN / NAMA PANGGILAN</Text>
                                <TextInput
                                    style={styles.input}
                                    placeholder="Contoh: Cx27"
                                    placeholderTextColor="#71717a"
                                    value={callsign}
                                    onChangeText={setCallsign}
                                    autoCapitalize="words"
                                    autoCorrect={false}
                                    editable={!loading}
                                />
                            </View>
                        )}

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>EMAIL</Text>
                            <TextInput
                                style={styles.input}
                                placeholder="nama@email.com"
                                placeholderTextColor="#71717a"
                                value={email}
                                onChangeText={setEmail}
                                keyboardType="email-address"
                                autoCapitalize="none"
                                autoCorrect={false}
                                editable={!loading}
                            />
                        </View>

                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>PASSWORD</Text>
                            <TextInput
                                style={styles.input}
                                placeholder="Minimal 6 karakter"
                                placeholderTextColor="#71717a"
                                value={password}
                                onChangeText={setPassword}
                                secureTextEntry
                                autoCapitalize="none"
                                autoCorrect={false}
                                editable={!loading}
                            />
                        </View>

                        <TouchableOpacity
                            style={[styles.primaryButton, loading && styles.disabledButton]}
                            onPress={handleAuth}
                            disabled={loading}
                            activeOpacity={0.85}
                        >
                            {loading ? (
                                <ActivityIndicator color="#09090b" size="small" />
                            ) : (
                                <Text style={styles.primaryButtonText}>
                                    {isRegistering ? 'Daftar Akun' : 'Login'}
                                </Text>
                            )}
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.guestButton}
                            onPress={handleGuestAccess}
                            disabled={loading}
                            activeOpacity={0.8}
                        >
                            <Text style={styles.guestButtonText}>Lanjut sebagai Guest</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.switchModeButton}
                            onPress={() => !loading && setIsRegistering((prev) => !prev)}
                            disabled={loading}
                        >
                            <Text style={styles.switchModeText}>
                                {isRegistering
                                    ? 'Sudah punya akun? Login di sini'
                                    : 'Belum punya akun? Register di sini'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: '#09090b',
    },
    flex: {
        flex: 1,
    },
    container: {
        flexGrow: 1,
        justifyContent: 'center',
        padding: 20,
    },
    card: {
        backgroundColor: '#121215',
        borderRadius: 16,
        padding: 20,
        borderWidth: 1,
        borderColor: '#27272a',
        maxWidth: 420,
        width: '100%',
        alignSelf: 'center',
    },
    brandBadge: {
        color: '#d97706',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1.4,
        marginBottom: 6,
    },
    title: {
        color: '#fafafa',
        fontSize: 22,
        fontWeight: '800',
        marginBottom: 4,
    },
    subtitle: {
        color: '#a1a1aa',
        fontSize: 13,
        lineHeight: 18,
        marginBottom: 18,
    },
    fieldGroup: {
        marginBottom: 12,
    },
    label: {
        color: '#a1a1aa',
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 0.8,
        marginBottom: 6,
    },
    input: {
        backgroundColor: '#18181b',
        color: '#fafafa',
        height: 44,
        borderRadius: 10,
        paddingHorizontal: 14,
        borderWidth: 1,
        borderColor: '#27272a',
        fontSize: 14,
    },
    primaryButton: {
        backgroundColor: '#fafafa',
        height: 46,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 6,
    },
    primaryButtonText: {
        color: '#09090b',
        fontSize: 14,
        fontWeight: '800',
    },
    guestButton: {
        backgroundColor: '#18181b',
        height: 44,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 10,
        borderWidth: 1,
        borderColor: '#3f3f46',
    },
    guestButtonText: {
        color: '#fafafa',
        fontSize: 13,
        fontWeight: '700',
    },
    switchModeButton: {
        marginTop: 16,
        alignItems: 'center',
        paddingVertical: 4,
    },
    switchModeText: {
        color: '#a1a1aa',
        fontSize: 13,
        fontWeight: '600',
    },
    disabledButton: {
        opacity: 0.55,
    },
});