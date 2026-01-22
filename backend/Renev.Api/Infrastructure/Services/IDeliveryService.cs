using Renev.Api.Dtos;
using Renev.Api.Domain.Entities;

namespace Renev.Api.Infrastructure.Services;

public interface IDeliveryService
{
    Task<List<DeliveryShipmentDto>> GetPendingShipmentsAsync();
    Task<List<DeliveryShipmentDto>> GetAllShipmentsAsync();
    Task<List<DeliveryShipmentDto>> GetMyDeliveriesAsync(Guid courierUserId);
    Task AssignCourierAsync(AssignCourierRequest request, Guid assignedByUserId);
    Task TakeCustodyAsync(List<Guid> deliveryShipmentIds, Guid courierUserId);
    Task InitiateDeliveryAsync(Guid deliveryShipmentId, Guid courierUserId); // Sends OTP
    Task CompleteDeliveryAsync(CompleteDeliveryRequest request, Guid courierUserId);
    Task FailDeliveryAsync(FailDeliveryRequest request, Guid courierUserId);
    Task<DeliveryDetailDto> GetDeliveryDetailAsync(Guid deliveryShipmentId);
}
