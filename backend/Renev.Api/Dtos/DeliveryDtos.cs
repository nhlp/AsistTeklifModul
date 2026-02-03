using Renev.Api.Domain.Enums;

namespace Renev.Api.Dtos;

public class DeliveryShipmentDto
{
    public Guid Id { get; set; }
    public Guid? WaybillId { get; set; }
    public string? WaybillNumber { get; set; }
    public Guid? WholesaleWaybillId { get; set; }
    public string? WholesaleWaybillNumber { get; set; }
    
    public string CustomerName { get; set; } = string.Empty;
    public string AddressText { get; set; } = string.Empty;

    public Guid? CourierUserId { get; set; }
    public string? CourierName { get; set; }

    public DeliveryStatus Status { get; set; }
    public string StatusDescription => Status.ToString();

    public DateTime CreatedAt { get; set; }
    public DateTime? DeliveredAt { get; set; }
    public string? ValidationCode { get; set; }
    public string SourceType { get; set; } = "Waybill";
}

public class AssignCourierDto
{
    public List<Guid> WaybillIds { get; set; } = new(); // Can correspond to Waybill.Id or WholesaleWaybill.Id
    // We need to know WHICH type of waybill it is, or we use DeliveryShipment IDs if they process already started?
    // User requested "Pending Shipments" list. If they are just Waybills without DeliveryShipment, we pass Waybill IDs.
    // To distinguish, maybe we pass objects: { Id: Guid, Type: "Waybill" | "Wholesale" }?
    // Or simpler: The backend creates DeliveryShipment ONLY when assigned?
    // Let's assume the UI sends a list of items to assign.
    
    public Guid CourierUserId { get; set; }
    
    // Simplification: The "Pending List" returns a unified DTO.
    // The assign action should probably take { WaybillId, IsWholesale } pairs.
}

public class AssignCourierRequestItem
{
    public Guid Id { get; set; } // WaybillId or WholesaleWaybillId
    public bool IsWholesale { get; set; }
}

public class AssignCourierRequest
{
    public List<AssignCourierRequestItem> Items { get; set; } = new();
    public Guid CourierId { get; set; }
}

public class TakeCustodyRequest
{
    public List<Guid> DeliveryShipmentIds { get; set; } = new();
}

public class CompleteDeliveryRequest
{
    public Guid DeliveryShipmentId { get; set; }
    public string OtpCode { get; set; } = string.Empty;
    public string? Latitude { get; set; }
    public string? Longitude { get; set; }
}

public class FailDeliveryRequest
{
    public Guid DeliveryShipmentId { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string? Latitude { get; set; }
    public string? Longitude { get; set; }
}

public class DeliveryDetailDto
{
    public Guid Id { get; set; }
    public string WaybillNumber { get; set; } = string.Empty;
    public string CustomerName { get; set; } = string.Empty;
    public string AddressText { get; set; } = string.Empty;
    public string SourceType { get; set; } = string.Empty;
    public DeliveryStatus Status { get; set; }
    
    public List<DeliveryTimelineEventDto> Timeline { get; set; } = new();
    public List<DeliveryItemDto> Items { get; set; } = new();
    public string? FailureReason { get; set; }
}

public class DeliveryTimelineEventDto
{
    public string Status { get; set; } = string.Empty;
    public DateTime Timestamp { get; set; }
    public string Description { get; set; } = string.Empty;
    public string User { get; set; } = string.Empty;
    public bool IsCompleted { get; set; }
}

public class DeliveryItemDto
{
    public string ProductCode { get; set; } = string.Empty;
    public string ProductName { get; set; } = string.Empty;
    public decimal Quantity { get; set; }
    public string SerialNumber { get; set; } = string.Empty;
}
