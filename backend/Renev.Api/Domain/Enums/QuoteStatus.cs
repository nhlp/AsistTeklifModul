namespace Renev.Api.Domain.Enums;

/// <summary>
/// Teklif Durumları
/// </summary>
public enum QuoteStatus
{
    Draft = 0,                    // Taslak
    PendingSalesManager = 1,      // Satış Müdürü Onayı Bekliyor
    PendingOwner = 2,             // İşletme Sahibi Onayı Bekliyor
    Approved = 3,                 // Onaylandı
    Rejected = 4,                 // Reddedildi
    Cancelled = 5,                // İptal
    ConvertedToContract = 6       // Sözleşmeye Dönüştürüldü
}