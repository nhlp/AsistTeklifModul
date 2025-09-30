// src/auth/AuthContext.tsx
import React, { createContext, useContext, useEffect, useState } from 'react';
import apiClient, { authService } from '../api/apiClient';

// User tipi
type User = { id: string; userName: string; email: string; roles?: string[] };

type AuthCtx = {
    user: User | null;
    isAuthenticated: boolean;
    loading: boolean;
    login: (email: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
};

const Ctx = createContext<AuthCtx | undefined>(undefined);

// Token'ı API client'a uygula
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
                const me = await authService.me();
                console.log("Kullanıcı bilgisi başarıyla alındı:", me); 
                setUser(me as User);
            } catch(error) {
             console.error("Kullanıcı bilgileri alınamadı (authService.me failed):", error); 
              setUser(null);
                localStorage.removeItem('access_token');
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    const login = async (email: string, password: string) => {
        const response = await authService.login(email, password);
        const token = response.token;

        if (!token) {
            throw new Error("Login yanıtında token bulunamadı.");
        }

        localStorage.setItem('access_token', token);
        applyToken();

        const me = await authService.me();
        setUser(me as User);
    };

    const logout = async () => {
        await authService.logout();
        localStorage.removeItem('access_token');
        applyToken();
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
