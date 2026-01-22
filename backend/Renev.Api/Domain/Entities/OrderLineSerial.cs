
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Renev.Api.Domain.Entities;

public class OrderLineSerial
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    public Guid OrderLineId { get; set; }

    [MaxLength(100)]
    [Required]
    public string SerialNumber { get; set; } = string.Empty;

    public bool IsScanned { get; set; } = true;
    public DateTime ScannedAt { get; set; } = DateTime.UtcNow;
    
    [MaxLength(100)]
    public string? ScannedBy { get; set; }

    // Navigation
    public OrderLine OrderLine { get; set; } = null!;
}
