using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Renev.Api.Domain.Entities;

public class WholesaleWaybill
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [MaxLength(100)]
    public string WaybillNumber { get; set; } = string.Empty; // Nebim'den dönen İrsaliye No (ShippingNumber)

    [MaxLength(50)]
    public string NebimHeaderId { get; set; } = string.Empty; // Nebim'deki Header GUID

    [Required]
    public Guid CustomerId { get; set; }
    public Customer Customer { get; set; } = null!;

    [MaxLength(30)]
    public string CustomerCode { get; set; } = string.Empty;

    public DateTime OperationDate { get; set; }
    public DateTime ShippingDate { get; set; }

    [MaxLength(10)]
    public string WarehouseCode { get; set; } = string.Empty; 
    [MaxLength(100)]
    public string WarehouseName { get; set; } = string.Empty;

    [MaxLength(30)]
    public string TargetWarehouseCode { get; set; } = string.Empty;
    [MaxLength(100)]
    public string TargetWarehouseName { get; set; } = string.Empty;

    [MaxLength(50)]
    public string ShippingPostalAddressId { get; set; } = string.Empty;
    
    [MaxLength(50)]
    public string BillingPostalAddressId { get; set; } = string.Empty;

    // Address full text for display
    [MaxLength(1000)]
    public string? ShippingAddressText { get; set; }
    
    [MaxLength(1000)]
    public string? BillingAddressText { get; set; }

    // Series information
    [MaxLength(10)]
    public string Series { get; set; } = "A";
    
    public int SeriesNumber { get; set; }

    [MaxLength(500)]
    public string? Description { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public string CreatedBy { get; set; } = string.Empty;

    public ICollection<WholesaleWaybillLine> WholesaleWaybillLines { get; set; } = new List<WholesaleWaybillLine>();
}

public class WholesaleWaybillLine
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid WholesaleWaybillId { get; set; }
    public WholesaleWaybill WholesaleWaybill { get; set; } = null!;

    [Required]
    [MaxLength(100)]
    public string SerialNumber { get; set; } = string.Empty; 

    public decimal Quantity { get; set; } = 1;

    // Optional: Store resolved ItemCode/Description if available from Nebim response later
    [MaxLength(30)]
    public string? ItemCode { get; set; }
    
    [MaxLength(200)]
    public string? ItemDescription { get; set; }

    [MaxLength(50)]
    public string? Barcode { get; set; }

    [MaxLength(20)]
    public string? ColorCode { get; set; }

    [MaxLength(20)]
    public string? ItemDim1Code { get; set; }

    [MaxLength(10)]
    public string? Unit { get; set; }
}
