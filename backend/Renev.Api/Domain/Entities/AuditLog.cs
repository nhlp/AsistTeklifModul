// Domain/Entities/AuditLog.cs
using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Domain.Entities;

public class AuditLog
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    [MaxLength(100)]
    public string UserId { get; set; } = string.Empty;

    [MaxLength(100)]
    public string UserName { get; set; } = string.Empty;

    [MaxLength(100)]
    public string UserEmail { get; set; } = string.Empty;

    [Required]
    [MaxLength(50)]
    public string Action { get; set; } = string.Empty; // CREATE, UPDATE, DELETE, VIEW, LOGIN, LOGOUT

    [Required]
    [MaxLength(50)]
    public string EntityType { get; set; } = string.Empty; // Customer, Product, Order, Invoice

    [MaxLength(100)]
    public string? EntityId { get; set; }

    [MaxLength(200)]
    public string? EntityName { get; set; } // Örn: "John Doe" veya "Ürün ABC"

    public string? OldValues { get; set; } // JSON - Değişiklik öncesi
    public string? NewValues { get; set; } // JSON - Değişiklik sonrası
    public string? ChangedFields { get; set; } // JSON - Hangi alanlar değişti

    [MaxLength(45)]
    public string IpAddress { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? UserAgent { get; set; }

    [MaxLength(100)]
    public string? Endpoint { get; set; } // Hangi API endpoint'i çağrıldı

    public int? ResponseStatusCode { get; set; } // HTTP response kodu

    public TimeSpan? ExecutionTime { get; set; } // İşlemin ne kadar sürdüğü

    [MaxLength(500)]
    public string? ErrorMessage { get; set; } // Hata varsa mesajı

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}