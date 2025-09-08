
// Domain/Entities/OutboxMessage.cs - Güncellenmiş
using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Domain.Entities;

public class OutboxMessage
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [MaxLength(100)]
    public string Type { get; set; } = string.Empty;

    public string Content { get; set; } = string.Empty;

    public DateTime OccurredOnUtc { get; set; } = DateTime.UtcNow;
    public DateTime? ProcessedOnUtc { get; set; }

    [MaxLength(1000)]
    public string? Error { get; set; }

    public int RetryCount { get; set; } = 0;
    public int MaxRetryCount { get; set; } = 3;
    public DateTime? NextRetryAt { get; set; }

    // Ek metadata alanları
    [MaxLength(50)]
    public string? EntityId { get; set; }

    [MaxLength(100)]
    public string? EntityType { get; set; }

    [MaxLength(100)]
    public string? CorrelationId { get; set; }

    // Computed properties
    public bool IsProcessed => ProcessedOnUtc.HasValue;
    public bool HasErrors => !string.IsNullOrEmpty(Error);
    public bool CanRetry => RetryCount < MaxRetryCount && (!NextRetryAt.HasValue || NextRetryAt <= DateTime.UtcNow);
}