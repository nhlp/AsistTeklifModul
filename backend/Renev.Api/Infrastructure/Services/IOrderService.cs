using Renev.Api.Dtos;

namespace Renev.Api.Services;

public interface IOrderService
{
    // Sipariş CRUD
    Task<OrderDetailDto> CreateOrderAsync(CreateOrderDto dto, string userId);
    Task<OrderDetailDto> GetOrderByIdAsync(Guid orderId);
    Task<OrderSearchResultDto> SearchOrdersAsync(OrderSearchFilterDto filter);
    Task<OrderDetailDto> UpdateOrderAsync(UpdateOrderDto dto, string userId);
    Task<bool> DeleteOrderAsync(Guid orderId, string userId);

    // Sipariş durumu
    Task<OrderDetailDto> ChangeOrderStatusAsync(ChangeOrderStatusDto dto, string userId);

    // Nebim senkronizasyonu
    Task<NebimOrderResponseDto> SyncOrderToNebimAsync(Guid orderId);
    Task<List<OrderListItemDto>> GetUnsyncedOrdersAsync();
    Task<(int Checked, int Updated)> CheckNebimStatusAsync(); // YENİ: Toplu durum kontrolü

    // Hesaplama
    Task<OrderCalculationDto> CalculateOrderAsync(CreateOrderDto dto);

    // Müşteri siparişleri
    Task<List<OrderListItemDto>> GetCustomerOrdersAsync(Guid customerId, int skip = 0, int take = 50);
    Task<List<OrderListItemDto>> GetOrdersForWaybillAsync(string customerCode);

    // Depo & Seri Numarası Yönetimi
    Task AddSerialAsync(Guid orderId, Guid orderLineId, string serialNumber, string userId);
    Task RemoveSerialAsync(Guid orderId, Guid orderLineId, string serialNumber);
    Task CompletePreparationAsync(Guid orderId, string userId);
}