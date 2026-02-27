using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Domain.Entities;

/// <summary>
/// Revizyon Geçmişi (Audit Log) — "Kim, ne zaman, hangi notla revizyon istedi?"
/// EntityType: "Quote" veya "Contract"
/// </summary>
public class RevisionHistory
{
    public Guid Id { get; set; } = Guid.NewGuid();

    /// <summary>
    /// Revize edilen kaydın ID'si (QuoteId veya ContractId)
    /// </summary>
    [Required]
    public Guid EntityId { get; set; }

    /// <summary>
    /// "Quote" veya "Contract"
    /// </summary>
    [Required]
    [MaxLength(20)]
    public string EntityType { get; set; } = string.Empty;

    /// <summary>
    /// Revizyon notu / sebebi
    /// </summary>
    [MaxLength(1000)]
    public string? RevisionNote { get; set; }

    /// <summary>
    /// Revizyonu isteyen kullanıcının ID'si
    /// </summary>
    [Required]
    [MaxLength(100)]
    public string RequestedBy { get; set; } = string.Empty;

    /// <summary>
    /// Revizyonu isteyen kullanıcının adı (lookup yapılmadan saklanır)
    /// </summary>
    [MaxLength(200)]
    public string? RequestedByName { get; set; }

    /// <summary>
    /// Sözleşme satırlarının JSON snapshot'ı (revize anındaki hal)
    /// </summary>
    public string? OriginalLinesSnapshot { get; set; }

    /// <summary>
    /// Üst bilgi (Metadata) snapshot'ı (ValidUntil, Description vb.)
    /// </summary>
    public string? MetadataSnapshot { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
