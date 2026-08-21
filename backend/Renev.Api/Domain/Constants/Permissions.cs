using System.Collections.ObjectModel;

namespace Renev.Api.Domain.Constants;

public static class Permissions
{
    // Modüllere göre gruplandırılmış yetkiler

    public static class Auth
    {
        public const string ViewLogs = "Permissions.Auth.ViewLogs"; // AuditLogları görüntüleme
        public const string ViewRoles = "Permissions.Auth.ViewRoles";
        public const string ManageRoles = "Permissions.Auth.ManageRoles"; // Rol ekle/düzenle/sil
        public const string ManageUsers = "Permissions.Auth.ManageUsers"; // Kullanıcı oluştur/ata
    }

    public static class Products // Ürün Yönetimi
    {
        public const string Search = "Permissions.Products.Search";
        public const string ManagePrices = "Permissions.Products.ManagePrices"; // Fiyat Listesi Yönetimi
    }

    public static class Quotes // Teklif Yönetimi
    {
        public const string View = "Permissions.Quotes.View";
        public const string Create = "Permissions.Quotes.Create";
        public const string Edit = "Permissions.Quotes.Edit";
        public const string ApproveManager = "Permissions.Quotes.ApproveManager"; // Satış Müdürü Onayı
        public const string ApproveOwner = "Permissions.Quotes.ApproveOwner";     // İşletme Sahibi Onayı
        // Analiz Notu: Ödeme evrağı girildikten sonraki revize yetkisi Finans'a aittir.
        // Bu mantık kod tarafında kontrol edilecek ama yetki ismi burada dursun.
        public const string Cancel = "Permissions.Quotes.Cancel";
    }

    public static class Contracts // Sözleşme Yönetimi
    {
        public const string View = "Permissions.Contracts.View";
        public const string Activate = "Permissions.Contracts.Activate"; // Ödeme sonrası aktifleştirme
        public const string ReviseFinancial = "Permissions.Contracts.ReviseFinancial"; // Sadece Finans Müdürü
        public const string RequestRevision = "Permissions.Contracts.RequestRevision"; // Yönetici revize isteği
        public const string Edit = "Permissions.Contracts.Edit"; // Sözleşme Düzenleme/Revize Etme
    }

    public static class Orders // Sipariş Yönetimi
    {
        public const string Edit = "Permissions.Orders.Edit";

        public const string View = "Permissions.Orders.View";
        public const string Create = "Permissions.Orders.Create"; // Depo onayına düşecek
        public const string Validate = "Permissions.Orders.Validate"; // Depo/Sistem onayı
    }

    public static class Warehouse // Depo & Kurye
    {
        public const string View = "Permissions.Warehouse.View";
        public const string ManageStock = "Permissions.Warehouse.ManageStock";
        public const string AssignCourier = "Permissions.Warehouse.AssignCourier";
    }

    public static class Finance // Finans Modülü
    {
        public const string ViewDashboard = "Permissions.Finance.ViewDashboard";
        public const string EnterPayment = "Permissions.Finance.EnterPayment"; // Ödeme Girişi
        public const string ReviseAfterPayment = "Permissions.Finance.ReviseAfterPayment"; // Kritik Yetki
    }

    public static class Customers // CRM
    {
        public const string View = "Permissions.Customers.View";
        public const string Create = "Permissions.Customers.Create";
        public const string Edit = "Permissions.Customers.Edit";
        public const string PospectsCreate = "Permissions.Customers.PospectsCreate";
    }

    public static class SalesOpportunities // Satış Fırsatları (Excel "Satış Fırsat Raporu" karşılığı, Müşteri Adayı Takip Süreci'nden bağımsız)
    {
        public const string View = "Permissions.SalesOpportunities.View";
        public const string Create = "Permissions.SalesOpportunities.Create";
        public const string Edit = "Permissions.SalesOpportunities.Edit";
    }

    public static class Waybills // İrsaliye
    {
        public const string View = "Permissions.Waybills.View";
        public const string Create = "Permissions.Waybills.Create";
    }

    public static class Delivery // Sevkiyat
    {
        public const string CourierScreen = "Permissions.Delivery.CourierScreen";
        public const string Admin = "Permissions.Delivery.Admin";
    }

    // Frontend'de tüm listeyi göstermek için yardımcı metod
    public static List<string> GetAllPermissions()
    {
        var allPermissions = new List<string>();
        var nestedTypes = typeof(Permissions).GetNestedTypes();

        foreach (var type in nestedTypes)
        {
            var fields = type.GetFields(System.Reflection.BindingFlags.Public |
                                      System.Reflection.BindingFlags.Static |
                                      System.Reflection.BindingFlags.FlattenHierarchy);

            foreach (var field in fields)
            {
                var value = field.GetValue(null);
                if (value is string permission)
                {
                    allPermissions.Add(permission);
                }
            }
        }
        return allPermissions;
    }
}