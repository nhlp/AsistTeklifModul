// Domain/Entities/PaymentDocument.cs
using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Domain.Entities;

/// <summary>
/// Sözleşme Ödeme Kaydı - Her ödeme girişi ayrı bir kayıt
/// </summary>
public class PaymentDocument
{
    public Guid Id { get; set; } = Guid.NewGuid();

    // Sözleşme İlişkisi
    [Required]
    public Guid ContractId { get; set; }

    // Ödeme Bilgileri
    [Required]
    [MaxLength(100)]
    public string PaymentDocumentNumber { get; set; } = string.Empty;

    [Required]
    public decimal PaidAmount { get; set; }

    public DateTime PaymentDate { get; set; } = DateTime.Now;

    [MaxLength(500)]
    public string? Notes { get; set; }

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