// Key: Backend'den gelen kod
// Value: Ekranda görünecek Türkçe metin ve açıklama
export const PERMISSION_TRANSLATIONS: Record<string, { label: string; desc: string }> = {
    // --- TEKLİF ---
    "Permissions.Quotes.View": { label: "Teklif Görüntüleme", desc: "Teklif listesini ve detaylarını görebilir." },
    "Permissions.Quotes.Create": { label: "Teklif Oluşturma", desc: "Yeni teklif oluşturabilir." },
    "Permissions.Quotes.Edit": { label: "Teklif Düzenleme", desc: "Taslak teklifleri düzenleyebilir." },
    "Permissions.Quotes.ApproveManager": { label: "Teklif Onayı (Müdür)", desc: "Satış Müdürü onayını verebilir." },
    "Permissions.Quotes.ApproveOwner": { label: "Teklif Onayı (Patron)", desc: "İşletme Sahibi onayını verebilir." },
    "Permissions.Quotes.Cancel": { label: "Teklif İptali", desc: "Teklifi iptal edebilir." },

    // --- SÖZLEŞME ---
    "Permissions.Contracts.View": { label: "Sözleşme Görüntüleme", desc: "Sözleşmeleri görebilir." },
    "Permissions.Contracts.Activate": { label: "Sözleşme Aktifleştirme", desc: "Ödeme sonrası sözleşmeyi aktif yapabilir." },
    "Permissions.Contracts.ReviseFinancial": { label: "Finansal Revize", desc: "Ödeme girilmiş sözleşmeyi revize edebilir (Sadece Finans)." },
    "Permissions.Contracts.Edit": { label: "Sözleşme Düzenleme", desc: "Revize istenen sözleşmeyi düzenleyebilir." },

    // --- SİPARİŞ ---
    // src/constants/permissionTranslations.ts içine:

    "Permissions.Orders.Edit": { label: "Sipariş Düzenleme/Silme", desc: "Siparişleri düzenleyebilir, silebilir veya durumunu değiştirebilir." },
    "Permissions.Orders.View": { label: "Sipariş Görüntüleme", desc: "Siparişleri görebilir." },
    "Permissions.Orders.Create": { label: "Sipariş Oluşturma", desc: "Aktif sözleşmeden sipariş geçebilir." },
    "Permissions.Orders.Validate": { label: "Sipariş Onayı", desc: "Depo/Stok onayı verebilir." },

    // --- DEPO & KURYE ---
    "Permissions.Warehouse.View": { label: "Depo Ekranı", desc: "Depo hazırlık ekranını görebilir." },
    "Permissions.Warehouse.ManageStock": { label: "Stok Yönetimi", desc: "Stok hareketlerini yönetebilir." },
    "Permissions.Warehouse.AssignCourier": { label: "Kurye Atama", desc: "Siparişi kuryeye zimmetleyebilir." },

    // --- FİNANS ---
    "Permissions.Finance.ViewDashboard": { label: "Finans Paneli", desc: "Finansal özetleri görebilir." },
    "Permissions.Finance.EnterPayment": { label: "Ödeme Girişi", desc: "Tahsilat makbuzu girebilir." },
    "Permissions.Finance.ReviseAfterPayment": { label: "Kritik Revize", desc: "Ödeme sonrası işlem yetkisi." },

    // --- CRM ---
    "Permissions.Customers.View": { label: "Müşteri Görüntüleme", desc: "Müşteri listesini görebilir." },
    "Permissions.Customers.Create": { label: "Müşteri Oluşturma", desc: "Yeni cari kartı açabilir." },
    "Permissions.Customers.PospectsCreate": { label: "Müşteri Adayı Oluşturma", desc: "Yeni cari adayı kartı açabilir." },

    // --- İRSALİYE ---
    "Permissions.Waybills.View": { label: "İrsaliye Görüntüleme", desc: "İrsaliye listesini görebilir." },
    "Permissions.Waybills.Create": { label: "İrsaliye Oluşturma", desc: "Yeni irsaliye oluşturabilir." },

    "Permissions.Customers.Edit": { label: "Müşteri Düzenleme", desc: "Müşteri bilgilerini güncelleyebilir." },



    // --- TESLİMAT ---
    "Permissions.Delivery.Admin": { label: "Sevkiyat Yönetimi (Admin)", desc: "Tüm teslimat süreçlerini yönetebilir ve kurye atayabilir." },
    "Permissions.Delivery.CourierScreen": { label: "Kurye Ekranı", desc: "Kurye teslimat ekranına erişebilir ve işlem yapabilir." },

    // --- ÜRÜN ---
    "Permissions.Products.Search": { label: "Ürün Arama", desc: "Gelişmiş ürün arama sayfasına erişebilir." },

    // --- YÖNETİM ---
    "Permissions.Auth.ViewRoles": { label: "Rolleri Görme", desc: "Sistem rollerini inceleyebilir." },
    "Permissions.Auth.ManageRoles": { label: "Rol Yönetimi", desc: "Rol oluşturup silebilir." },
    "Permissions.Auth.ManageUsers": { label: "Kullanıcı Yönetimi", desc: "Kullanıcı oluşturup yetki atayabilir." },
    "Permissions.Auth.ViewLogs": {
        label: "İşlem Kayıtlarını Görme", desc: "Sistemdeki tüm audit log kayıtlarını inceleyebilir."
    },
};

// Yardımcı fonksiyon
export const getPermissionLabel = (perm: string) => PERMISSION_TRANSLATIONS[perm]?.label || perm;
export const getPermissionDesc = (perm: string) => PERMISSION_TRANSLATIONS[perm]?.desc || "";

// Grup başlıkları çevirisi
export const GROUP_TRANSLATIONS: Record<string, string> = {
    "QUOTES": "TEKLİF YÖNETİMİ",
    "CONTRACTS": "SÖZLEŞME YÖNETİMİ",
    "ORDERS": "SİPARİŞ YÖNETİMİ",
    "WAREHOUSE": "DEPO & STOK",
    "FINANCE": "FİNANS",
    "CUSTOMERS": "MÜŞTERİ İLİŞKİLERİ (CRM)",
    "WAYBILLS": "İRSALİYE",
    "AUTH": "KULLANICI VE YETKİ",
    "DELIVERY": "TESLİMAT VE KURYE",
    "PRODUCTS": "ÜRÜN YÖNETİMİ",
    "GENERAL": "GENEL"
};