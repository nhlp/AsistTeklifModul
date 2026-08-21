using System.ComponentModel.DataAnnotations;
using Renev.Api.Domain.Enums;

namespace Renev.Api.Domain.Entities;

// Satış Fırsatları modülü — "Satış Fırsat Raporu" Excel'inin veritabanı karşılığı.
// Tek tabloda iki kategori (GuncelMusteri / MusteriAdayi) tutulur; her kategoriye özel alanlar
// diğer kategoride boş kalır (Excel'de de sayfalar arasında sütun seti farklıydı).
public class SalesOpportunity
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public SalesOpportunityCategory Category { get; set; }

    // Sistemde kayıtlı Müşteri/Müşteri Adayı (Customer, IsProspect ile ayrılır) — yeni kayıtlarda
    // seçim zorunlu. Excel'den içe aktarılan ve isimle eşleşmeyen eski kayıtlarda boş kalabilir;
    // bu yüzden isim ayrıca burada (MusteriAdi) anlık kopya olarak tutulur.
    public Guid? CustomerId { get; set; }
    public Customer? Customer { get; set; }

    [Required, MaxLength(200)]
    public string MusteriAdi { get; set; } = string.Empty;

    // --- Güncel Müşteri sayfasına özel ---
    public DateTime? TeklifTarihi { get; set; }
    [MaxLength(100)]
    public string? FirsatTipi { get; set; } // V3 / Özel Yazılım vb.
    [MaxLength(500)]
    public string? FirsatAciklamasi { get; set; }
    [MaxLength(100)]
    public string? Icerik { get; set; } // Lisans / Kullanıcı

    // --- Müşteri Adayı sayfasına özel ---
    [MaxLength(100)]
    public string? Il { get; set; }
    public DateTime? TeklifRandevuTarihi { get; set; }
    public decimal? SonNebimExtraBedeli { get; set; }

    // --- Ortak alanlar ---
    [MaxLength(50)]
    public string? DovizliTeklif { get; set; } // "1020 USD" gibi serbest metin
    public decimal? IlkTeklifBedeli { get; set; }
    public decimal? NebimExtraBedeli { get; set; }
    public decimal? SonTeklifBedeli { get; set; }
    [MaxLength(100)]
    public string? Durum { get; set; } // Teklif Verildi / SATILDI / İPTAL vb. — serbest metin
    [MaxLength(2000)]
    public string? Yorum { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
    public bool IsDeleted { get; set; } = false;
}
