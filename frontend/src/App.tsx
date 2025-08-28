// Dosya Yolu: src/App.tsx - DÜZELTİLMİŞ HALİ

import { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import MainLayout from './layouts/MainLayout';

import CustomerListPage from './pages/Customers/CustomerListPage';
import CustomerCreatePage from './pages/Customers/CustomerCreatePage';

import { Box, CircularProgress, CssBaseline, ThemeProvider, createTheme } from '@mui/material';

// DÜZELTME 2: '../' yerine './' kullanıldı.
import apiClient from './api/apiClient';

// 'axios' importuna artık burada ihtiyacımız yok, çünkü apiClient kullanıyoruz.
// import axios from 'axios'; 


const theme = createTheme({
  palette: {
    background: { default: '#f4f6f8' },
  },
});

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  const handleLoginSuccess = () => setIsAuthenticated(true);
  const handleLogout = () => setIsAuthenticated(false);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        // App.tsx içinde /api/auth/me gibi tam yol yazmaya gerek yok,
        // apiClient zaten baseURL'i biliyor.
        await apiClient.get('/auth/me');
        setIsAuthenticated(true);
      } catch {
        setIsAuthenticated(false);
      }
    };
    checkAuth();
  }, []);

  if (isAuthenticated === null) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Routes>
        <Route
          path="/login"
          element={
            isAuthenticated ? <Navigate to="/" replace /> : <LoginPage onLoginSuccess={handleLoginSuccess} />
          }
        />
        <Route
          path="/*"
          element={
            isAuthenticated ? (
              <MainLayout onLogout={handleLogout}>
                <Routes>
                  <Route path="/" element={<DashboardPage />} />

                  <Route path="/customers" element={<CustomerListPage />} />
                  <Route path="/customers/new" element={<CustomerCreatePage />} />

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </MainLayout>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
      </Routes>
    </ThemeProvider>
  );
}