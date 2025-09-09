// src/auth/AuthContext.tsx DOSYASININ YENİ İÇERİĞİ

import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiLogin, apiLogout, apiMe } from '../api/apiClient';
import apiClient from '../api/apiClient'; // apiClient'ı default olarak import et

// User tipi aynı kalabilir
type User = { id: string; userName: string; email: string; roles?: string[] };

type AuthCtx = {
    user: User | null;
    isAuthenticated: boolean;
    loading: boolean;
    login: (email: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
};

const Ctx = createContext<AuthCtx | undefined>(undefined);

// --- YARDIMCI FONKSİYON ---
// Bu fonksiyon, tarayıcı her yenilendiğinde veya uygulama ilk açıldığında çalışır.
// localStorage'daki token'ı kontrol eder ve varsa, apiClient'ın default header'ına ekler.
const applyToken = (): string | null => {
    const token = localStorage.getItem('access_token');
    if (token) {
        apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
        delete apiClient.defaults.headers.common['Authorization'];
    }
    return token;
};


export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    // Uygulama ilk açıldığında token'ı kontrol et ve kullanıcıyı çek
    useEffect(() => {
        const token = applyToken();

        if (!token) {
            setLoading(false);
            return;
        }

        (async () => {
            try {
                const res = await apiMe();
                setUser(res.data as User);
            } catch {
                setUser(null);
                localStorage.removeItem('access_token'); // Geçersiz token'ı temizle
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    // --- DEĞİŞEN LOGIN MANTIĞI ---
    const login = async (email: string, password: string) => {
        // API'den token'ı alıyoruz (artık cookie setlenmiyor)
        const response = await apiLogin({ email, password });
        const token = response.data.token;

        if (!token) {
            throw new Error("Login yanıtında token bulunamadı.");
        }

        // Token'ı localStorage'a kaydet
        localStorage.setItem('access_token', token);

        // API client'ın bundan sonraki tüm isteklerde bu token'ı kullanmasını sağla
        applyToken();

        // Token'ı aldıktan sonra kullanıcı bilgilerini çek
        const res = await apiMe();
        setUser(res.data as User);
    };

    // --- DEĞİŞEN LOGOUT MANTIĞI ---
    const logout = async () => {
        await apiLogout(); // Sunucuda logout işlemleri (isteğe bağlı)

        // Lokaldeki token'ı ve kullanıcı bilgisini temizle
        localStorage.removeItem('access_token');
        applyToken(); // Header'ı temizle
        setUser(null);
    };

    return (
        <Ctx.Provider value={{ user, isAuthenticated: !!user, loading, login, logout }}>
            {children}
        </Ctx.Provider>
    );
};

export const useAuth = () => {
    const ctx = useContext(Ctx);
    if (!ctx) throw new Error('AuthProvider bulunamadı');
    return ctx;
};