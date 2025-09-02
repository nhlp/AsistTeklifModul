// src/auth/AuthContext.tsx
import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiLogin, apiLogout, apiMe } from '../api/apiClient';

type User = { id: string; userName: string; email: string; roles?: string[] };

type AuthCtx = {
    user: User | null;
    isAuthenticated: boolean;
    loading: boolean;
    login: (email: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
};

const Ctx = createContext<AuthCtx | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    // Uygulama açılır açılmaz /me ile oturumu hydrate et
    useEffect(() => {
        (async () => {
            try {
                const res = await apiMe();         // { id, email } bekliyoruz
                setUser(res.data as User);
            } catch {
                setUser(null);
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    const login = async (email: string, password: string) => {
        await apiLogin({ email, password });   // cookie setlenir
        const res = await apiMe();             // sonra kullanıcıyı çek
        setUser(res.data as User);
    };

    const logout = async () => {
        await apiLogout();                     // cookie server'da silinir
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
