using Renev.Api.Domain.Enums;
using System.ComponentModel.DataAnnotations;
using System.Diagnostics.Contracts;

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
    public string ProductGroupCode { get; set; } = string.Empty; // AttributeCode (AttributeTypeCode=1)

    [MaxLength(100)]
    public string ProductGroupDescription { get; set; } = string.Empty;

    [MaxLength(20)]
    [Required]
    public string ModelCode { get; set; } = string.Empty; // AttributeCode (AttributeTypeCode=5)

    [MaxLength(100)]
    public string ModelDescription { get; set; } = string.Empty;

    // --- TARİH BİLGİLERİ ---
    public DateTime QuoteDate { get; set; } = DateTime.Now;
    public DateTime? ValidUntil { get; set; } // Geçerlilik süresi

    // --- FİYATLANDIRMA ---
    [MaxLength(10)]
    [Required]
    public string CurrencyCode { get; set; } = "TRY";

    [MaxLength(10)]
    [Required]
    public string TaxTypeCode { get; set; } = string.Empty;

    // Tutarlar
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
    public string? Notes { get; set; } // İç notlar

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
    public Guid? ContractId { get; set; } // İlişkili sözleşme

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

    // --- İLİŞKİLER ---
    public Customer? Customer { get; set; }
    public ICollection<QuoteLine> QuoteLines { get; set; } = new List<QuoteLine>();
    public CustomerContract? CustomerContract { get; set; } // 1-N ilişki için navigation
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
    // NOT: Teklif aşamasında sadece ana grup ve model var, 
    // ürün detayı sipariş aşamasında seçilecek
    // Bu satırlar genel bilgi amaçlı (örn: paket içeriği açıklaması)
    // YENİ: Ürün Ana Grubu ve Model (Quote'dan referans)
    [MaxLength(20)]
    public string ProductGroupCode { get; set; } = string.Empty;

    [MaxLength(100)]
    public string ProductGroupDescription { get; set; } = string.Empty;

    [MaxLength(20)]
    public string ModelCode { get; set; } = string.Empty;

    [MaxLength(100)]
    public string ModelDescription { get; set; } = string.Empty;

    [MaxLength(200)]
    public string ItemDescription { get; set; } = string.Empty;

    // --- MİKTAR VE FİYAT ---
    public decimal Qty { get; set; } = 1;
    public decimal UnitPrice { get; set; } = 0;

    // İskonto
    public decimal DiscountRate { get; set; } = 0;
    public decimal DiscountAmount { get; set; } = 0;

    // Tutarlar
    public decimal LineAmount { get; set; } = 0;
    public decimal NetAmount { get; set; } = 0;
    public decimal VatRate { get; set; } = 0;
    public decimal VatAmount { get; set; } = 0;
    public decimal TotalAmount { get; set; } = 0;

    [MaxLength(500)]
    public string? LineDescription { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }

    // İlişki
    public Quote Quote { get; set; } = null!;
    public CustomerContract? CustomerContract { get; set; } 
}

