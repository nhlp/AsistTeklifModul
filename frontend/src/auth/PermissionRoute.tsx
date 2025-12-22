import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { Alert, Container } from '@mui/material';

interface PermissionRouteProps {
    children: React.ReactNode;
    requiredPermission: string;
}

const PermissionRoute: React.FC<PermissionRouteProps> = ({ children, requiredPermission }) => {
    const { user, loading } = useAuth();

    if (loading) return null; // Yükleniyor...

    // Yetki kontrolü
    const hasPermission = user?.permissions?.includes(requiredPermission);

    if (!hasPermission) {
        // Yetki yoksa dashboard'a atabilirsin veya Yetkisiz Erişim sayfası gösterebilirsin
        return (
            <Container sx={{ mt: 10 }}>
                <Alert severity="error" variant="filled">
                    Bu sayfaya erişim yetkiniz bulunmamaktadır.
                </Alert>
            </Container>
        );
        // Veya direkt yönlendir: return <Navigate to="/" replace />;
    }

    return <>{children}</>;
};

export default PermissionRoute;