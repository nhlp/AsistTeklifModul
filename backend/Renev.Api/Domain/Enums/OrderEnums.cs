namespace Renev.Api.Domain.Enums;

// Sipariş durumları
public enum OrderStatus
{
    Draft = 0,           // Taslak
    Pending = 1,         // Onay Bekliyor
    Approved = 2,        // Onaylandı
    Processing = 3,      // İşleniyor
    Shipped = 4,         // Kargoya Verildi
    Delivered = 5,       // Teslim Edildi
    Cancelled = 6,       // İptal Edildi
    Returned = 7,        // İade Edildi
    PendingContract = 8  // Sözleşme Bekliyor (Konsinye)
}

// Teslimat tipleri (Nebim'deki ShipmentMethodCode)
public enum ShipmentMethodCode
{
    AnindaTeslim = 1,    // Anında Teslim
    KargoSirketi = 2,    // Kargo Şirketi ile
    Teslimatci = 3       // Teslimatçı ile
}