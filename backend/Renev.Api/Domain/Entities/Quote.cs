using Renev.Api.Domain.Enums;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Renev.Api.Domain.Entities;

/// <summary>
/// Teklif (Quote) Entity
/// Müşteriye sunulan ilk teklifleri yönetir
/// </summary>
public class Quote
{
    public Guid Id { get; set; } = Guid.NewGuid();

    // Teklif Numarası (Otomatik oluşturulacak: TEK-2024-00001)
    [MaxLength(50)]
    public string? QuoteNumber { get; set; }

    // --- MÜŞTERİ BİLGİLERİ ---
    public Guid? CustomerId { get; set; }

    [MaxLength(30)]
    [Required]
    public string CustomerCode { get; set; } = string.Empty;

    [MaxLength(100)]
    public string CustomerName { get; set; } = string.Empty;

    // --- ÜRÜN ANA GRUBU VE MODEL (AttributeTypeCode=1 ve 5) ---
    [MaxLength(20)]
    [Required]
    public string ProductGroupCode { get; set; } = string.Empty;

    [MaxLength(100)]
    public string ProductGroupDescription { get; set; } = string.Empty;

    [MaxLength(20)]
    [Required]
    public string ModelCode { get; set; } = string.Empty;

    [MaxLength(100)]
    public string ModelDescription { get; set; } = string.Empty;

    // --- TARİH BİLGİLERİ ---
    public DateTime QuoteDate { get; set; } = DateTime.Now;
    public DateTime? ValidUntil { get; set; }

    // --- FİYATLANDIRMA ---
    // NOT: CurrencyCode artık satır bazında olduğu için header'da yok
    // NOT: TaxTypeCode kaldırıldı - KDV her zaman "dahil"

    // Tutarlar (TL cinsinden - tüm satırlar TL'ye çevrilip toplanacak)
    public decimal GrossAmount { get; set; } = 0;
    public decimal DiscountAmount { get; set; } = 0;
    public decimal NetAmount { get; set; } = 0;
    public decimal VatAmount { get; set; } = 0;
    public decimal TotalAmount { get; set; } = 0;

    // Dip İskonto
    [MaxLength(10)]
    public string? DiscountTypeCode { get; set; }
    public decimal DiscountRate { get; set; } = 0;
    public bool IsDiscountPercentage { get; set; } = true;

    // --- AÇIKLAMA ---
    [MaxLength(1000)]
    public string? Description { get; set; }

    [MaxLength(500)]
    public string? Notes { get; set; }

    // --- BAKIM ÜCRETİ ---
    // "Baslangic" → %50, "Standart" → %35, "Ileri" / "Kurumsal" → %24
    [MaxLength(20)]
    public string? SoftwareVersionCode { get; set; }

    public decimal CampaignDiscountAmount { get; set; } = 0;

    public decimal MonthlyMaintenanceFee { get; set; } = 0;

    // --- DURUM YÖNETİMİ ---
    public QuoteStatus Status { get; set; } = QuoteStatus.Draft;

    // Onay Bilgileri
    public DateTime? SalesManagerApprovedAt { get; set; }
    [MaxLength(100)]
    public string? SalesManagerApprovedBy { get; set; }

    public DateTime? OwnerApprovedAt { get; set; }
    [MaxLength(100)]
    public string? OwnerApprovedBy { get; set; }

    public DateTime? RejectedAt { get; set; }
    [MaxLength(100)]
    public string? RejectedBy { get; set; }
    [MaxLength(500)]
    public string? RejectionReason { get; set; }

    // Sözleşmeye dönüştürüldü mü?
    public bool IsConvertedToContract { get; set; } = false;
    public Guid? ContractId { get; set; }

    // --- MAİL GÖNDERME ---
    public bool IsEmailSent { get; set; } = false;
    public DateTime? EmailSentAt { get; set; }
    [MaxLength(200)]
    public string? EmailSentTo { get; set; }

    // --- AUDİT ---
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    [MaxLength(100)]
    public string CreatedBy { get; set; } = string.Empty;
    public DateTime? UpdatedAt { get; set; }
    [MaxLength(100)]
    public string? UpdatedBy { get; set; }

    public bool IsDeleted { get; set; } = false;
    public DateTime? DeletedAt { get; set; }

    // --- Revizyon ---
    /// <summary>
    /// Aktif revizyon notu (Draft durumundayken gösterilir)
    /// </summary>
    [MaxLength(1000)]
    public string? RevisionNote { get; set; }

    // --- EşzamanlılıK Kontrolü ---
    [Timestamp]
    public byte[]? RowVersion { get; set; }

    // --- İLİŞKİLER ---
    public Customer? Customer { get; set; }
    public ICollection<QuoteLine> QuoteLines { get; set; } = new List<QuoteLine>();
    public ICollection<PaymentPlanItem> PaymentPlanItems { get; set; } = new List<PaymentPlanItem>();
    public CustomerContract? CustomerContract { get; set; }
}

/// <summary>
/// Teklif Satırı (QuoteLine) Entity
/// </summary>
public class QuoteLine
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    public Guid QuoteId { get; set; }

    public int LineNumber { get; set; }

    // --- ÜRÜN BİLGİLERİ ---
    [MaxLength(20)]
    public string ProductGroupCode { get; set; } = string.Empty;

    [MaxLength(100)]
    public string ProductGroupDescription { get; set; } = string.Empty;

    [MaxLength(20)]
    public string ModelCode { get; set; } = string.Empty;

    [MaxLength(100)]
    public string ModelDescription { get; set; } = string.Empty;



    // --- MİKTAR VE FİYAT ---
    public decimal Qty { get; set; } = 1;
    public decimal UnitPrice { get; set; } = 0;       // Liste fiyatı
    public decimal NetPrice { get; set; } = 0;        // İndirimli fiyat (kullanıcı girecek)

    // İskonto (otomatik hesaplanacak)
    public decimal DiscountRate { get; set; } = 0;    // Yüzde olarak
    public decimal DiscountAmount { get; set; } = 0;  // Tutar olarak

    // --- PARA BİRİMİ VE KUR (SATIR BAZINDA) ---
    [MaxLength(10)]
    [Required]
    public string CurrencyCode { get; set; } = "TRY";

    public decimal? ExchangeRate { get; set; }        // TL dışında seçilirse doldurulacak

    // Tutarlar (satırın kendi para biriminde)
    public decimal LineAmount { get; set; } = 0;      // Qty * UnitPrice
    public decimal NetAmount { get; set; } = 0;       // Qty * NetPrice
    public decimal VatRate { get; set; } = 0;
    public decimal VatAmount { get; set; } = 0;
    public decimal TotalAmount { get; set; } = 0;     // NetAmount + VatAmount

    // --- TL KARŞILIĞI (Nebim için) ---
    public decimal TotalAmountInTRY { get; set; } = 0; // TotalAmount * ExchangeRate (ya da TotalAmount eğer TRY ise)

    // --- EK ALANLAR (Fiyat Listesi İçin) ---
    [Column(TypeName = "decimal(18,2)")]
    public decimal? PersonHour { get; set; }

    [Column(TypeName = "decimal(18,2)")]
    public decimal? PersonDay { get; set; }

    // NOT: LineDescription KALDIRILDI

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }

    // İlişki
    public Quote Quote { get; set; } = null!;
}

/// <summary>
/// Ödeme Planı Satırı (PaymentPlanItem) Entity
/// Teklif için ödeme planı yönetimi
/// </summary>
public class PaymentPlanItem
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    public Guid QuoteId { get; set; }

    public int InstallmentNumber { get; set; }        // Taksit numarası (1, 2, 3...)
    public DateTime DueDate { get; set; }             // Ödeme tarihi
    public decimal Amount { get; set; }               // Taksit tutarı

    [MaxLength(50)]
    public string PaymentMethod { get; set; } = string.Empty; // Çek, Senet, Nakit vb.

    [MaxLength(500)]
    public string? Notes { get; set; }

    // Döviz Bilgileri (Frontend'den gelen manuel veriyi saklamak için)
    [Required]
    [MaxLength(10)]
    public string CurrencyCode { get; set; } = "TRY";

    [Required]
    public decimal ExchangeRate { get; set; } = 1m; // TL için 1.0, diğerleri için güncel kur

    [Required]
    public decimal AmountInTRY { get; set; } // Tutarın TL karşılığı (Amount * ExchangeRate)

    // Audit
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Navigation Property
    public Quote Quote { get; set; } = null!;
}