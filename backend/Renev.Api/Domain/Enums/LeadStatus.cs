namespace Renev.Api.Domain.Enums;

// Müşteri adayı takip süreci durumları
public enum LeadStatus
{
    Aday = 1,           // Oluşturuldu, onay bekliyor
    Onaylandi = 2,      // Onaylandı, 15 günlük sayaç başladı
    FirsatGirildi = 3,  // Fırsat açıldı, 120 günlük sayaç başladı
    Kazanildi = 4,       // Gerçek müşteriye dönüştü
    Kaybedildi = 5,      // Kaybedildi
    SuresiDoldu = 6      // 15/120 gün süresi doldu, aksiyon alınmadı
}
