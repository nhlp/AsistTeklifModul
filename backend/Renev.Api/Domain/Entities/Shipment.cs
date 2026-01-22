
using Renev.Api.Domain.Enums;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Renev.Api.Domain.Entities;

public class Shipment
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    public Guid OrderId { get; set; }

    [MaxLength(100)]
    public string? CourierName { get; set; }

    [MaxLength(50)]
    public string? TrackingNumber { get; set; }

    [MaxLength(50)]
    public string Status { get; set; } = "Pending";

    public DateTime? ShippedAt { get; set; }
    public DateTime? EstimatedDeliveryDate { get; set; }
    
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    [MaxLength(100)]
    public string? CreatedBy { get; set; }

    // Navigation
    public Order Order { get; set; } = null!;
}
