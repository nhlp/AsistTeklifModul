// src/App.tsx
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { ThemeContextProvider } from './contexts/ThemeContext';
import ProtectedRoute from './auth/ProtectedRoute';

import MainLayout from './layouts/MainLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import CustomerListPage from './pages/Customers/CustomerListPage';
import ProspectCreatePage from './pages/Customers/ProspectCreatePage';
import CustomerFormPage from './pages/Customers/CustomerFormPage';
import ProductSearchPage from './pages/Products/ProductSearchPage';
import AuditLogsPage from './pages/AuditLogsPage';
import OrderCreatePage from './pages/Orders/OrderCreatePage';
import OrderListPage from './pages/Orders/OrderListPage';

import QuoteListPage from './pages/Quotes/QuoteListPage';
import QuoteCreatePage from './pages/Quotes/QuoteCreatePage';
import ContractListPage from './pages/Contracts/ContractListPage';

export default function App() {
  return (
    <ThemeContextProvider>
      <AuthProvider>
        <Routes>
          {/* Public */}
          <Route path="/login" element={<LoginPage />} />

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
            path="/audit-logs"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <AuditLogsPage />
                </MainLayout>
              </ProtectedRoute>
            } />
          <Route
            path="/orders/new"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <OrderCreatePage />
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/edit/:id"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <OrderCreatePage />
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <OrderListPage />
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
                  <CustomerFormPage />
                </MainLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/customers/edit/:id"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <CustomerFormPage />
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customers/prospects/create"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <ProspectCreatePage />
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
            path="/products"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <ProductSearchPage />
                </MainLayout>
              </ProtectedRoute>
            }
          />
        <Route
          path="/quotes"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <QuoteListPage />
                </MainLayout>
              </ProtectedRoute>
            }
          />
                  <Route
         path="/quotes/new" 
            element={
              <ProtectedRoute>
                <MainLayout>
                  <QuoteCreatePage />
                </MainLayout>
              </ProtectedRoute>
            }
          />
                  <Route
          path="/quotes/edit/:id"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <QuoteCreatePage />
                </MainLayout>
              </ProtectedRoute>
            }
          />
                  <Route
           path="/contracts"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <ContractListPage />
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/stock"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <div>Stok Yönetimi Sayfası</div>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/categories"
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