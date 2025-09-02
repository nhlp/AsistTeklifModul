// src/App.tsx
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { ThemeContextProvider } from './contexts/ThemeContext'; // YENİ
import ProtectedRoute from './auth/ProtectedRoute';

import MainLayout from './layouts/MainLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import CustomerListPage from './pages/Customers/CustomerListPage';
import CustomerCreatePage from './pages/Customers/CustomerCreatePage';

export default function App() {
  return (
    <ThemeContextProvider> {/* YENİ: Theme provider'ı en üstte */}
      <AuthProvider>
        <Routes>
          {/* Public */}
          <Route path="/login" element={<LoginPage onLoginSuccess={function (): void {
            throw new Error('Function not implemented.');
          }} />} />

          {/* Protected */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <DashboardPage />
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customers"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <CustomerListPage />
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customers/create"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <CustomerCreatePage />
                </MainLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/customers/edit/:id"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <CustomerCreatePage />
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customers/profiles"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <div>Müşteri Profilleri Sayfası</div>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customers/reports"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <div>Müşteri Raporları Sayfası</div>
                </MainLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/orders"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <div>Sipariş Listesi Sayfası</div>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/new"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <div>Yeni Sipariş Sayfası</div>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/shipping"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <div>Kargo Takip Sayfası</div>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/reports"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <div>Sipariş Raporları Sayfası</div>
                </MainLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/inventory/products"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <div>Ürün Listesi Sayfası</div>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/inventory/stock"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <div>Stok Yönetimi Sayfası</div>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/inventory/categories"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <div>Kategori Yönetimi Sayfası</div>
                </MainLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/settings/user"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <div>Kullanıcı Ayarları Sayfası</div>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings/security"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <div>Güvenlik Ayarları Sayfası</div>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings/notifications"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <div>Bildirim Ayarları Sayfası</div>
                </MainLayout>
              </ProtectedRoute>
            }
          />

          {/* Fallbacks */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </ThemeContextProvider>
  );
}