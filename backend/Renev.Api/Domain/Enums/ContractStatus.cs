namespace Renev.Api.Domain.Enums;

/// <summary>
/// Sözleşme Durumları
/// </summary>
public enum ContractStatus
{
    Active = 0,              // Aktif (Ödeme evrakı girildi)
    Pending = 1,             // Beklemede (Ödeme evrakı bekleniyor)
    Cancelled = 2,           // İptal (Finans Müdürü tarafından)
    Completed = 3,           // Tamamlandı (Tüm siparişler oluşturuldu)
    Expired = 4,             // Süresi Doldu
    RevisionRequested = 5
}