// GÜNCELLENDİ: Domain/Entities/PaymentDocument.cs
using Renev.Api.Domain.Enums;
using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Domain.Entities;

public class PaymentDocument
{
    public Guid Id { get; set; } = Guid.NewGuid();
    [Required]
    public Guid ContractId { get; set; }

    [Required]
    [MaxLength(100)]
    public string PaymentDocumentNumber { get; set; } = string.Empty;
    [Required]
    public decimal PaidAmount { get; set; }
    public DateTime PaymentDate { get; set; } = DateTime.Now;
    public PaymentMethodType PaymentMethod { get; set; } = PaymentMethodType.Cash;

    [MaxLength(500)]
    public string? Notes { get; set; }

    // --- YENİ ALANLAR (Frontend'e göre) ---

    [MaxLength(20)]
    public string? OfficeCode { get; set; }

    // Nakit (99)
    [MaxLength(30)]
    public string? CashAccountCode { get; set; }
    public int? CashTransTypeCode { get; set; }
    [MaxLength(10)]
    public string? DocCurrencyCode { get; set; }
    [MaxLength(10)]
    public string? LocalCurrencyCode { get; set; }

    // Kredi Kartı (91)
    [MaxLength(10)]
    public string? CreditCardTypeCode { get; set; }
    public int? InstallmentCount { get; set; }
    [MaxLength(20)]
    public string? AcquirerBankCode { get; set; } // POS Bankası
    [MaxLength(20)]
    public string? IssuerBankCode { get; set; } // Kart Bankası
    public int? CreditCardPaymentTypeCode { get; set; }

    // Banka (160)
    [MaxLength(30)]
    public string? BankCurrAccCode { get; set; } // Bizim Banka Hesabımız
    [MaxLength(34)] // IBAN
    public string? Iban { get; set; }
    [MaxLength(20)]
    public string? ReceiverBankCode { get; set; }
    [MaxLength(20)]
    public string? ReceiverBankBranchCode { get; set; }
    public DateTime? TransferDueDate { get; set; }

    // Çek (130) & Senet (145)
    [MaxLength(50)]
    public string? ChequeCode { get; set; } // Çek/Senet Numarası (Eski adı)
    [MaxLength(20)]
    public string? BankCode { get; set; }
    [MaxLength(20)]
    public string? BankBranchCode { get; set; }
    public DateTime? DueDate { get; set; }
    [MaxLength(10)]
    public string? CurrencyCode { get; set; }

    // Cari Hesap (Tümü için ortak)
    [MaxLength(50)]
    public string? CurrAccCode { get; set; }
    public int? CurrAccTypeCode { get; set; }

    // --- NEBIM Referansları ---
    [MaxLength(100)]
    public string? NebimDocumentNumber { get; set; } // Nebim Fiş/Fatura No
    [MaxLength(100)]
    public string? NebimChequeId { get; set; } // Nebim Çek/Senet ID

    // Audit
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    [Required]
    [MaxLength(100)]
    public string CreatedBy { get; set; } = string.Empty;
    public DateTime? UpdatedAt { get; set; }
    [MaxLength(100)]
    public string? UpdatedBy { get; set; }
    public bool IsDeleted { get; set; } = false;
    public DateTime? DeletedAt { get; set; }

    // Navigation Properties
    public CustomerContract Contract { get; set; } = null!;
    public ICollection<PaymentDocumentFile> Files { get; set; } = new List<PaymentDocumentFile>();
}