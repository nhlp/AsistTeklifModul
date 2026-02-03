using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Renev.Api.Dtos;
using Renev.Api.Services;
using System.Security.Claims;
using Renev.Api.Domain.Constants;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class OrdersController : ControllerBase
{
    private readonly IOrderService _orderService;
    private readonly ILogger<OrdersController> _logger;

    public OrdersController(
        IOrderService orderService,
        ILogger<OrdersController> logger)
    {
        _orderService = orderService;
        _logger = logger;
    }

    private string GetUserId() => User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? "system";

    /// <summary>
    /// Yeni sipariş oluştur
    /// </summary>
    [HttpPost]
    public async Task<ActionResult<OrderDetailDto>> CreateOrder([FromBody] CreateOrderDto dto)
    {
        try
        {
            if (!dto.IsValid())
            {
                return BadRequest(new { message = "Sipariş en az 1 satır içermelidir." });
            }

            var userId = GetUserId();
            var order = await _orderService.CreateOrderAsync(dto, userId);

            _logger.LogInformation("Order created: {OrderId} by user {UserId}", order.Id, userId);

            return CreatedAtAction(nameof(GetOrderById), new { id = order.Id }, order);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating order");
            return StatusCode(500, new { message = "Sipariş oluşturulurken hata oluştu.", detail = ex.Message });
        }
    }

    /// <summary>
    /// Sipariş detayını getir
    /// </summary>
    [HttpGet("{id}")]
    public async Task<ActionResult<OrderDetailDto>> GetOrderById(Guid id)
    {
        try
        {
            var order = await _orderService.GetOrderByIdAsync(id);
            return Ok(order);
        }
        catch (KeyNotFoundException)
        {
            return NotFound(new { message = $"Sipariş bulunamadı: {id}" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting order {OrderId}", id);
            return StatusCode(500, new { message = "Sipariş getirilirken hata oluştu." });
        }
    }

    /// <summary>
    /// Sipariş ara/filtrele
    /// </summary>
    [HttpGet("search")]
    public async Task<ActionResult<OrderSearchResultDto>> SearchOrders([FromQuery] OrderSearchFilterDto filter)
    {
        try
        {
            var result = await _orderService.SearchOrdersAsync(filter);
            return Ok(result);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error searching orders");
            return StatusCode(500, new { message = "Sipariş arama sırasında hata oluştu." });
        }
    }

    /// <summary>
    /// İrsaliye için uygun (Nebim'de onaylı satırı olan) siparişleri getir
    /// </summary>
    [HttpGet("for-waybill")]
    public async Task<ActionResult<List<OrderListItemDto>>> GetOrdersForWaybill([FromQuery] string customerCode)
    {
        try
        {
            var orders = await _orderService.GetOrdersForWaybillAsync(customerCode);
            return Ok(new { orders = orders }); // Frontend expects { orders: [] } structure based on search response? 
                                                // Wait, search returns OrderSearchResultDto { orders: [], ... }
                                                // Previous code used: (res.data.orders || [])
                                                // So I should match that or return list directly and update frontend.
                                                // The new method returns List<OrderListItemDto>.
                                                // Let's return object { orders = orders } to match expected "orders" property if applicable.
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting orders for waybill");
            return StatusCode(500, new { message = "Siparişler getirilirken hata oluştu." });
        }
    }

    // Sipariş güncelleme (Satış temsilcisi yapabilir)
    [HttpPost("update/{id}")]
    [Authorize(Policy = Permissions.Orders.Edit)] //  DÜZENLEME YETKİSİ
    public async Task<ActionResult<OrderDetailDto>> UpdateOrder(Guid id, [FromBody] UpdateOrderDto dto)
    {
        try
        {
            if (id != dto.Id)
            {
                return BadRequest(new { message = "ID uyumsuzluğu." });
            }

            var userId = GetUserId();
            var order = await _orderService.UpdateOrderAsync(dto, userId);

            return Ok(order);
        }
        catch (KeyNotFoundException)
        {
            return NotFound(new { message = $"Sipariş bulunamadı: {id}" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating order {OrderId}", id);
            return StatusCode(500, new { message = "Sipariş güncellenirken hata oluştu." });
        }
    }

    // Sipariş silme
    [HttpPost("delete/{id}")]
    [Authorize(Policy = Permissions.Orders.Edit)] // SİLME YETKİSİ (Edit ile aynı tuttuk)
    public async Task<ActionResult> DeleteOrder(Guid id)
    {
        try
        {
            var userId = GetUserId();
            var success = await _orderService.DeleteOrderAsync(id, userId);

            if (!success)
            {
                return NotFound(new { message = $"Sipariş bulunamadı: {id}" });
            }

            return NoContent();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting order {OrderId}", id);
            return StatusCode(500, new { message = "Sipariş silinirken hata oluştu." });
        }
    }

    /// <summary>
    /// Sipariş durumu değiştir
    /// </summary>
    [HttpPost("change-status")]
    [Authorize(Policy = Permissions.Orders.Edit)]
    public async Task<ActionResult<OrderDetailDto>> ChangeStatus([FromBody] ChangeOrderStatusDto dto)
    {
        try
        {
            var userId = GetUserId();
            var order = await _orderService.ChangeOrderStatusAsync(dto, userId);

            return Ok(order);
        }
        catch (KeyNotFoundException)
        {
            return NotFound(new { message = $"Sipariş bulunamadı: {dto.OrderId}" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error changing order status");
            return StatusCode(500, new { message = "Sipariş durumu değiştirilirken hata oluştu." });
        }
    }

    // NEBİM ENTEGRASYONU
    // Analize göre: "Sipariş Onayı ve Validasyonu (Depo Ekibi)"
    // Bu yüzden bu endpoint'i Depo yetkisine bağlıyoruz.
    [HttpPost("{id}/sync-to-nebim")]
    [Authorize(Policy = Permissions.Orders.Validate)] //DEPO YETKİSİ
    public async Task<ActionResult<NebimOrderResponseDto>> SyncToNebim(Guid id)
    {
        try
        {
            var result = await _orderService.SyncOrderToNebimAsync(id);

            if (!result.Success)
            {
                return BadRequest(result);
            }

            return Ok(result);
        }
        catch (KeyNotFoundException)
        {
            return NotFound(new { message = $"Sipariş bulunamadı: {id}" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error syncing order {OrderId} to Nebim", id);
            return StatusCode(500, new { message = "Nebim senkronizasyonu sırasında hata oluştu." });
        }
    }

    /// <summary>
    /// Nebim'e senkronize edilmemiş siparişler
    /// </summary>
    [HttpGet("unsynced")]
    public async Task<ActionResult<List<OrderListItemDto>>> GetUnsyncedOrders()
    {
        try
        {
            var orders = await _orderService.GetUnsyncedOrdersAsync();
            return Ok(orders);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting unsynced orders");
            return StatusCode(500, new { message = "Senkronize edilmemiş siparişler getirilirken hata oluştu." });
        }
    }

    /// <summary>
    /// Nebim durumlarını toplu kontrol et ve düzelt
    /// </summary>
    [HttpPost("check-nebim-status")]
    public async Task<ActionResult> CheckNebimStatus()
    {
        try
        {
            var (checkedCount, updatedCount) = await _orderService.CheckNebimStatusAsync();
            return Ok(new { message = $"Kontrol tamamlandı. {checkedCount} sipariş kontrol edildi, {updatedCount} tanesi düzeltildi." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error checking nebim status");
            return StatusCode(500, new { message = "Durum kontrolü sırasında hata oluştu." });
        }
    }

    /// <summary>
    /// Sipariş hesaplama (kaydetmeden önce test için)
    /// </summary>
    [HttpPost("calculate")]
    public async Task<ActionResult<OrderCalculationDto>> CalculateOrder([FromBody] CreateOrderDto dto)
    {
        try
        {
            var calculation = await _orderService.CalculateOrderAsync(dto);
            return Ok(calculation);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error calculating order");
            return StatusCode(500, new { message = "Sipariş hesaplaması sırasında hata oluştu." });
        }
    }

    /// <summary>
    /// Müşterinin siparişlerini getir
    /// </summary>
    [HttpGet("customer/{customerId}")]
    public async Task<ActionResult<List<OrderListItemDto>>> GetCustomerOrders(
        Guid customerId,
        [FromQuery] int skip = 0,
        [FromQuery] int take = 50)
    {
        try
        {
            var orders = await _orderService.GetCustomerOrdersAsync(customerId, skip, take);
            return Ok(orders);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting customer orders for {CustomerId}", customerId);
            return StatusCode(500, new { message = "Müşteri siparişleri getirilirken hata oluştu." });
        }
    }

    // ============= DEPO / HAZIRLIK ENDPOINTLERİ =============

    [HttpPost("{id}/lines/{lineId}/serial")]
    public async Task<ActionResult> AddSerial(Guid id, Guid lineId, [FromBody] string serialNumber)
    {
        try
        {
            var userId = GetUserId();
            await _orderService.AddSerialAsync(id, lineId, serialNumber, userId);
            return Ok(new { message = "Seri numarası eklendi." });
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error adding serial");
            return StatusCode(500, new { message = "İşlem hatası" });
        }
    }

    [HttpPost("{id}/lines/{lineId}/serial/remove/{serialNumber}")]
    public async Task<ActionResult> RemoveSerial(Guid id, Guid lineId, string serialNumber)
    {
        try
        {
            await _orderService.RemoveSerialAsync(id, lineId, serialNumber);
            return NoContent();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error removing serial");
            return StatusCode(500, new { message = "İşlem hatası" });
        }
    }

    [HttpPost("{id}/complete-preparation")]
    public async Task<ActionResult> CompletePreparation(Guid id)
    {
        try
        {
            var userId = GetUserId();
            await _orderService.CompletePreparationAsync(id, userId);
            return Ok(new { message = "Sipariş hazırlığı tamamlandı ve sevk aşamasına geçildi." });
        }
         catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error completing preparation");
            return StatusCode(500, new { message = "İşlem hatası" });
        }
    }
}