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
import LeadListPage from './pages/Customers/LeadListPage';
import LeadFormPage from './pages/Customers/LeadFormPage';
import CurrentCustomerOpportunityListPage from './pages/SalesOpportunities/CurrentCustomerOpportunityListPage';
import ProspectOpportunityListPage from './pages/SalesOpportunities/ProspectOpportunityListPage';
import ProductSearchPage from './pages/Products/ProductSearchPage';
import AuditLogsPage from './pages/AuditLogsPage';
import OrderCreatePage from './pages/Orders/OrderCreatePage';
import OrderListPage from './pages/Orders/OrderListPage';

import QuoteListPage from './pages/Quotes/QuoteListPage';
import QuoteCreatePage from './pages/Quotes/QuoteCreatePage';
import WaybillCreatePage from './pages/Waybills/WaybillCreatePage';
import WaybillDetailPage from './pages/Waybills/WaybillDetailPage';
import WholesaleWaybillCreatePage from './pages/Waybills/WholesaleWaybillCreatePage';
import WholesaleWaybillDetailPage from './pages/Waybills/WholesaleWaybillDetailPage';
import AllWaybillsListPage from './pages/Waybills/AllWaybillsListPage';
import DeliveryAdminPage from './pages/Delivery/DeliveryAdminPage';
import CourierPage from './pages/Delivery/CourierPage';

import ContractListPage from './pages/Contracts/ContractListPage';
import PreparationListPage from './pages/Warehouse/PreparationListPage';
import PreparationDetailPage from './pages/Warehouse/PreparationDetailPage';
import FinanceDashboardPage from './pages/Finance/FinanceDashboardPage';
import IndependentPaymentPage from './pages/Finance/IndependentPaymentPage';
import PaymentListPage from './pages/Finance/PaymentListPage';
import ReportsPage from './pages/Finance/ReportsPage';

import RolesPage from './pages/Settings/RolesPage';
import UsersPage from './pages/Settings/UsersPage';
import PermissionRoute from './auth/PermissionRoute';
import ProfilePage from './pages/Settings/ProfilePage';
import ProductGroupPriceListPage from './pages/Settings/ProductGroupPriceListPage';
import PriceListUploadPage from './pages/Settings/PriceListUploadPage';
import NewQuoteCreatePage from './pages/Quotes/NewQuoteCreatePage';
import { TitleWrapper } from './components/TitleWrapper';

export default function App() {
  return (
    <ThemeContextProvider>
      <AuthProvider>
        <Routes>
          {/* Public */}
          <Route path="/login" element={<LoginPage />} />

          {/* Protected */}

          <Route path="/audit-logs" element={
            <ProtectedRoute>
              <PermissionRoute requiredPermission="Permissions.Auth.ViewLogs">
                <MainLayout>
                  <TitleWrapper title="İşlem Kayıtları">
                    <AuditLogsPage />
                  </TitleWrapper>
                </MainLayout>
              </PermissionRoute>
            </ProtectedRoute>
          } />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <TitleWrapper title="Profilim">
                    <ProfilePage />
                  </TitleWrapper>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route path="/settings/roles" element={
            <ProtectedRoute>
              <PermissionRoute requiredPermission="Permissions.Auth.ViewRoles">
                <MainLayout>
                  <TitleWrapper title="Rol Yönetimi">
                    <RolesPage />
                  </TitleWrapper>
                </MainLayout>
              </PermissionRoute>
            </ProtectedRoute>
          } />

          <Route path="/settings/users" element={
            <ProtectedRoute>
              <PermissionRoute requiredPermission="Permissions.Auth.ManageUsers">
                <MainLayout>
                  <TitleWrapper title="Kullanıcı Yönetimi">
                    <UsersPage />
                  </TitleWrapper>
                </MainLayout>
              </PermissionRoute>
            </ProtectedRoute>
          } />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <MainLayout>
                  {/* Anasayfa default title */}
                  <DashboardPage />
                </MainLayout>
              </ProtectedRoute>
            }
          />
          {/* Duplicate audit-logs route removed (it was present twice in original file) */}

          <Route
            path="/orders/new"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.Orders.Create">
                  <MainLayout>
                    <TitleWrapper title="Sipariş Oluştur">
                      <OrderCreatePage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/edit/:id"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.Orders.Edit">
                  <MainLayout>
                    <TitleWrapper title="Sipariş Düzenle">
                      <OrderCreatePage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />

          <Route
            path="/orders"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.Orders.View">
                  <MainLayout>
                    <TitleWrapper title="Sipariş Listesi">
                      <OrderListPage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />

          {/* --- WAYBILL ROUTE ADDED --- */}
          <Route
            path="/waybills/create"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.Waybills.Create">
                  <MainLayout>
                    <TitleWrapper title="İrsaliye Oluştur">
                      <WaybillCreatePage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />



          <Route
            path="/waybills/:id"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.Waybills.View">
                  <MainLayout>
                    <TitleWrapper title="İrsaliye Detayı">
                      <WaybillDetailPage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />

          {/* --- WHOLESALE WAYBILL ROUTES --- */}
          <Route
            path="/waybills/wholesale/create"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.Waybills.Create">
                  <MainLayout>
                    <TitleWrapper title="Toptan İrsaliye Oluştur">
                      <WholesaleWaybillCreatePage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />

          <Route
            path="/waybills/wholesale/:id"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.Waybills.View">
                  <MainLayout>
                    <TitleWrapper title="Toptan İrsaliye Detayı">
                      <WholesaleWaybillDetailPage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />

          {/* --- UNIFIED WAYBILLS LIST (All Types) --- */}
          <Route
            path="/waybills/all"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.Waybills.View">
                  <MainLayout>
                    <TitleWrapper title="Tüm İrsaliyeler">
                      <AllWaybillsListPage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />


          {/* --- DELIVERY / COURIER ROUTES --- */}
          <Route
            path="/delivery/admin"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.Delivery.Admin">
                  <MainLayout>
                    <TitleWrapper title="Sevkiyat Yönetimi">
                      <DeliveryAdminPage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/courier"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.Delivery.CourierScreen">
                  <MainLayout>
                    <TitleWrapper title="Kurye Ekranı">
                      <CourierPage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />

          {/* --- WAREHOUSE PREPARATION ROUTES --- */}
          <Route
            path="/warehouse/preparation"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.Warehouse.View">
                  <MainLayout>
                    <TitleWrapper title="Hazırlık Listesi">
                      <PreparationListPage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/warehouse/preparation/:id"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.Warehouse.View">
                  <MainLayout>
                    <TitleWrapper title="Hazırlık Detayı">
                      <PreparationDetailPage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />

          <Route
            path="/customers"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.Customers.View">
                  <MainLayout>
                    <TitleWrapper title="Müşteri Listesi">
                      <CustomerListPage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customers/create"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.Customers.Create">
                  <MainLayout>
                    <TitleWrapper title="Yeni Müşteri">
                      <CustomerFormPage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />

          <Route
            path="/customers/edit/:id"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.Customers.Edit">
                  <MainLayout>
                    <TitleWrapper title="Müşteri Düzenle">
                      <CustomerFormPage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customers/prospects/create"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.Customers.PospectsCreate">
                  <MainLayout>
                    <TitleWrapper title="Yeni Aday Oluştur">
                      <ProspectCreatePage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/leads"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.Customers.View">
                  <MainLayout>
                    <TitleWrapper title="Müşteri Adayları">
                      <LeadListPage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/leads/create"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.Customers.PospectsCreate">
                  <MainLayout>
                    <TitleWrapper title="Yeni Müşteri Adayı">
                      <LeadFormPage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/leads/edit/:id"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.Customers.Edit">
                  <MainLayout>
                    <TitleWrapper title="Müşteri Adayını Düzenle">
                      <LeadFormPage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/sales-opportunities/current"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.SalesOpportunities.View">
                  <MainLayout>
                    <TitleWrapper title="Güncel Müşteri Fırsatları">
                      <CurrentCustomerOpportunityListPage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/sales-opportunities/prospects"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.SalesOpportunities.View">
                  <MainLayout>
                    <TitleWrapper title="Müşteri Adayı Fırsatları">
                      <ProspectOpportunityListPage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customers/profiles"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <TitleWrapper title="Müşteri Profilleri">
                    <div>Müşteri Profilleri Sayfası</div>
                  </TitleWrapper>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customers/reports"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <TitleWrapper title="Müşteri Raporları">
                    <div>Müşteri Raporları Sayfası</div>
                  </TitleWrapper>
                </MainLayout>
              </ProtectedRoute>
            }
          />


          <Route
            path="/orders/shipping"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <TitleWrapper title="Kargo Takip">
                    <div>Kargo Takip Sayfası</div>
                  </TitleWrapper>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/reports"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <TitleWrapper title="Sipariş Raporları">
                    <div>Sipariş Raporları Sayfası</div>
                  </TitleWrapper>
                </MainLayout>
              </ProtectedRoute>
            }
          />


          <Route
            path="/products"
            element={
              <ProtectedRoute>
                <PermissionRoute requiredPermission="Permissions.Products.Search">
                  <MainLayout>
                    <TitleWrapper title="Ürün Ara">
                      <ProductSearchPage />
                    </TitleWrapper>
                  </MainLayout>
                </PermissionRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/quotes"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <TitleWrapper title="Teklif Listesi">
                    <QuoteListPage />
                  </TitleWrapper>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/quotes/new"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <TitleWrapper title="Yeni Teklif Oluştur">
                    <NewQuoteCreatePage />
                  </TitleWrapper>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/quotes/old/new"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <TitleWrapper title="Teklif Oluştur (Eski)">
                    <QuoteCreatePage />
                  </TitleWrapper>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/quotes/edit/:id"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <TitleWrapper title="Teklif Düzenle">
                    <NewQuoteCreatePage />
                  </TitleWrapper>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/contracts"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <TitleWrapper title="Sözleşme Listesi">
                    <ContractListPage />
                  </TitleWrapper>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/contracts/:id"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <TitleWrapper title="Sözleşme Listesi">
                    <ContractListPage />
                  </TitleWrapper>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/stock"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <TitleWrapper title="Stok Yönetimi">
                    <div>Stok Yönetimi Sayfası</div>
                  </TitleWrapper>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/categories"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <TitleWrapper title="Kategori Yönetimi">
                    <div>Kategori Yönetimi Sayfası</div>
                  </TitleWrapper>
                </MainLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/settings/user"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <TitleWrapper title="Kullanıcı Ayarları">
                    <div>Kullanıcı Ayarları Sayfası</div>
                  </TitleWrapper>
                </MainLayout>
              </ProtectedRoute>
            }
          />

          {/* FINANCE ROUTES */}
          <Route
            path="/finance"
            element={
              <ProtectedRoute>
                {/* Dashboard permission check can be added if needed */}
                <MainLayout>
                  <FinanceDashboardPage />
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/finance/payments/new"
            element={
              <ProtectedRoute>
                {/* Use a broad permission for now or specific */}
                <MainLayout>
                  <TitleWrapper title="Bağımsız Ödeme Girişi">
                    <IndependentPaymentPage />
                  </TitleWrapper>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/finance/payments"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <TitleWrapper title="Ödeme Listesi">
                    <PaymentListPage />
                  </TitleWrapper>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/finance/reports"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <TitleWrapper title="Finansal Raporlar">
                    <ReportsPage />
                  </TitleWrapper>
                </MainLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/settings/security"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <TitleWrapper title="Güvenlik Ayarları">
                    <div>Güvenlik Ayarları Sayfası</div>
                  </TitleWrapper>
                </MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings/notifications"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <TitleWrapper title="Bildirim Ayarları">
                    <div>Bildirim Ayarları Sayfası</div>
                  </TitleWrapper>
                </MainLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/settings/prices"
            element={
              <ProtectedRoute>
                {/* İleride permission eklenebilir: Permissions.Settings.ManagePrices */}
                <MainLayout>
                  <TitleWrapper title="Ürün Grubu Fiyat Listesi">
                    <ProductGroupPriceListPage />
                  </TitleWrapper>
                </MainLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/settings/pricelist-upload"
            element={
              <ProtectedRoute>
                <MainLayout>
                  <TitleWrapper title="Fiyat Listesi Yükleme">
                    <PriceListUploadPage />
                  </TitleWrapper>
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