// src/auth/ProtectedRoute.tsx
import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from './AuthContext';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { isAuthenticated, loading } = useAuth();
    if (loading) return null;          // istersen loader koyabilirsin
    if (!isAuthenticated) return <Navigate to="/login" replace />;
    return <>{children}</>;
};

export default ProtectedRoute;
