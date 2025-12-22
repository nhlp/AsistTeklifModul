import React from 'react';
import { useAuth } from './AuthContext';

type PermissionGuardProps = {
    permission: string; // Örn: "Permissions.Quotes.Create"
    children: React.ReactNode;
    fallback?: React.ReactNode; // Yetki yoksa ne gösterilsin? (Boş bırakırsan hiçbir şey göstermez)
};

export const PermissionGuard: React.FC<PermissionGuardProps> = ({ permission, children, fallback = null }) => {
    const { user } = useAuth();

    // Kullanıcıda bu permission var mı?
    // user.permissions dizisi backendden geliyor (Adım 1 ve 2 sayesinde)
    const hasPermission = user?.permissions?.includes(permission);

    if (hasPermission) {
        return <>{children}</>;
    }

    return <>{fallback}</>;
};
// Hook olarak kullanımı (Buton disable etmek için vs)
export const usePermission = (permission: string) => {
    const { user } = useAuth();
    return (user as any)?.permissions?.includes(permission) || false;
};