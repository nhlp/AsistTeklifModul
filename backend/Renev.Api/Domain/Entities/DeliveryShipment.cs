using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using Renev.Api.Domain.Enums;

namespace Renev.Api.Domain.Entities;

public class DeliveryShipment
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    // Link to Order-Based Waybill (Optional)
    public Guid? WaybillId { get; set; }
    [ForeignKey(nameof(WaybillId))]
    public Waybill? Waybill { get; set; }

    // Link to Wholesale Waybill (Optional)
    public Guid? WholesaleWaybillId { get; set; }
    [ForeignKey(nameof(WholesaleWaybillId))]
    public WholesaleWaybill? WholesaleWaybill { get; set; }

    // Assigned Courier
    public Guid? CourierUserId { get; set; }
    [ForeignKey(nameof(CourierUserId))]
    public User? CourierUser { get; set; }

    public DeliveryStatus Status { get; set; } = DeliveryStatus.ReadyForShipment;

    // Delivery Verification
    [MaxLength(100)]
    public string? CustomerEmail { get; set; }
    
    [MaxLength(10)]
    public string? DeliveryCode { get; set; } // OTP
    
    public DateTime? DeliveryCodeExpiresAt { get; set; }

    // Results
    public DateTime? DeliveredAt { get; set; }
    
    [MaxLength(50)]
    public string? DeliveryLatitude { get; set; }
    
    [MaxLength(50)]
    public string? DeliveryLongitude { get; set; }

    [MaxLength(500)]
    public string? DeliveryFailureReason { get; set; }

    // Audit
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    
    [MaxLength(100)]
    public string CreatedBy { get; set; } = string.Empty;

    public ICollection<DeliveryShipmentItem> Items { get; set; } = new List<DeliveryShipmentItem>();
}
