using Renev.Api.Domain.Enums;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Renev.Api.Domain.Entities;

/// <summary>
/// Müşteri Sözleşmesi (CustomerContract) Entity
/// NOT: "Contract" ismi System.Diagnostics.Contracts ile çakışıyor, bu yüzden CustomerContract kullanıyoruz
/// </summary>
public class CustomerContract
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [MaxLength(50)]
    public string? ContractNumber { get; set; }

    // --- TEKLİF İLİŞKİSİ ---
    [Required]
    public Guid QuoteId { get; set; }

    [MaxLength(50)]
    public string? QuoteNumber { get; set; }

    // --- MÜŞTERİ BİLGİLERİ ---
    public Guid? CustomerId { get; set; }

    [MaxLength(30)]
    [Required]
    public string CustomerCode { get; set; } = string.Empty;

    [MaxLength(100)]
    public string CustomerName { get; set; } = string.Empty;

    // CustomerContract class içine, CustomerName'den sonra ekleyin:

    // --- TARİH BİLGİLERİ ---
    public DateTime ContractDate { get; set; } = DateTime.Now;
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }

    // --- FİYATLANDIRMA ---
    [MaxLength(10)]
    [Required]
    public string CurrencyCode { get; set; } = "TRY";

    [MaxLength(10)]
    [Required]
    public string TaxTypeCode { get; set; } = string.Empty;

    public decimal GrossAmount { get; set; } = 0;
    public decimal DiscountAmount { get; set; } = 0;
    public decimal NetAmount { get; set; } = 0;
    public decimal VatAmount { get; set; } = 0;
    public decimal TotalAmount { get; set; } = 0;

    [MaxLength(10)]
    public string? DiscountTypeCode { get; set; }
    public decimal DiscountRate { get; set; } = 0;
    public bool IsDiscountPercentage { get; set; } = true;

    // --- AÇIKLAMA ---
    [MaxLength(1000)]
    public string? Description { get; set; }

    [MaxLength(500)]
    public string? Notes { get; set; }
    
    // Revize talebi notu
    public string? RevisionNote { get; set; }

    // --- DURUM YÖNETİMİ ---
    public ContractStatus Status { get; set; } = ContractStatus.Active;
    // YENİ - Bunlar HESAPLANACAK (computed properties):
    // Navigation Property
    public ICollection<PaymentDocument> PaymentDocuments { get; set; } = new List<PaymentDocument>();

    // Computed Properties (Database'de sütun değil, sadece hesaplama)
    [NotMapped]
    public decimal PaidAmount => PaymentDocuments
        .Where(p => !p.IsDeleted)
        .Sum(p => p.PaidAmount);

    [NotMapped]
    public decimal RemainingAmount => TotalAmount - PaidAmount;

    [NotMapped]
    public bool IsPaymentDocumentEntered => PaymentDocuments.Any(p => !p.IsDeleted);

    [NotMapped]
    public int PaymentCount => PaymentDocuments.Count(p => !p.IsDeleted);
    // Ödeme Evrakı
    //public bool IsPaymentDocumentEntered { get; set; } = false;
    //public DateTime? PaymentDocumentEnteredAt { get; set; }
    //[MaxLength(100)]
    //public string? PaymentDocumentEnteredBy { get; set; }

    //[MaxLength(100)]
    //public string? PaymentDocumentNumber { get; set; }

    //public decimal? PaidAmount { get; set; } = 0;
    //public decimal? RemainingAmount { get; set; } = 0;

    // Sipariş İlişkisi
    public bool IsConvertedToOrder { get; set; } = false;
    public int ConvertedOrderCount { get; set; } = 0;

    public DateTime? RejectedAt { get; set; }
    [MaxLength(100)]
    public string? RejectedBy { get; set; }
    [MaxLength(500)]
    public string? RejectionReason { get; set; }

    // --- MAİL ---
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

    // --- Eşzamanlılık Kontrolü ---
    [Timestamp]
    public byte[]? RowVersion { get; set; }

    // --- İLİŞKİLER ---
    public Customer? Customer { get; set; }
    public Quote Quote { get; set; } = null!;
    public ICollection<CustomerContractLine> ContractLines { get; set; } = new List<CustomerContractLine>();
    public ICollection<Order> Orders { get; set; } = new List<Order>();
}

/// <summary>
/// Sözleşme Satırı
/// </summary>
public class CustomerContractLine
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    public Guid ContractId { get; set; }

    public int LineNumber { get; set; }

    [MaxLength(200)]
    public string ItemDescription { get; set; } = string.Empty;
    // --- ÜRÜN ANA GRUBU VE MODEL ---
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

    public decimal Qty { get; set; } = 1;
    public decimal UnitPrice { get; set; } = 0;

    public decimal RemainingQty { get; set; } = 1;
    public decimal UsedQty { get; set; } = 0;

    public decimal DiscountRate { get; set; } = 0;
    public decimal DiscountAmount { get; set; } = 0;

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
    public CustomerContract Contract { get; set; } = null!;
}