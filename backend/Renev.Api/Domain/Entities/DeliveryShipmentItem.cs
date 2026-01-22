using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Renev.Api.Domain.Entities;

public class DeliveryShipmentItem
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid DeliveryShipmentId { get; set; }
    [ForeignKey(nameof(DeliveryShipmentId))]
    public DeliveryShipment DeliveryShipment { get; set; } = null!;

    [Required]
    [MaxLength(100)]
    public string SerialNumber { get; set; } = string.Empty;

    [MaxLength(200)]
    public string? ItemDescription { get; set; }
}
