// Domain/Entities/PaymentDocumentFile.cs
using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Domain.Entities;

/// <summary>
/// Ödeme Belgesi Dosyası (PDF, Excel, Word, Resim)
/// </summary>
public class PaymentDocumentFile
{
    public Guid Id { get; set; } = Guid.NewGuid();

    // Ödeme Kaydı İlişkisi
    [Required]
    public Guid PaymentDocumentId { get; set; }

    // Dosya Bilgileri
    [Required]
    [MaxLength(255)]
    public string OriginalFileName { get; set; } = string.Empty;

    [Required]
    [MaxLength(255)]
    public string StoredFileName { get; set; } = string.Empty;

    [Required]
    [MaxLength(500)]
    public string FilePath { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string ContentType { get; set; } = string.Empty;

    public long FileSize { get; set; }

    [MaxLength(500)]
    public string? Description { get; set; }

    // Audit
    public DateTime UploadedAt { get; set; } = DateTime.UtcNow;

    [Required]
    [MaxLength(100)]
    public string UploadedBy { get; set; } = string.Empty;

    public bool IsDeleted { get; set; } = false;
    public DateTime? DeletedAt { get; set; }

    // Navigation Property
    public PaymentDocument PaymentDocument { get; set; } = null!;
}