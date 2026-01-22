using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Services;
using System.Security.Claims;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class DeliveriesController : ControllerBase
{
    private readonly IDeliveryService _deliveryService;
    private readonly ILogger<DeliveriesController> _logger;

    public DeliveriesController(IDeliveryService deliveryService, ILogger<DeliveriesController> logger)
    {
        _deliveryService = deliveryService;
        _logger = logger;
    }

    private Guid GetUserId()
    {
        var idStr = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (Guid.TryParse(idStr, out var id)) return id;
        return Guid.Empty;
    }

    [HttpGet("pending")]
    public async Task<ActionResult<List<DeliveryShipmentDto>>> GetPendingShipments()
    {
        try
        {
            var result = await _deliveryService.GetPendingShipmentsAsync();
            return Ok(result);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting pending shipments");
            return StatusCode(500, new { message = "Bekleyen sevkiyatlar alınırken hata oluştu." });
        }
    }

    [HttpGet("all")]
    public async Task<ActionResult<List<DeliveryShipmentDto>>> GetAllShipments()
    {
        try
        {
            var result = await _deliveryService.GetAllShipmentsAsync();
            return Ok(result);
        }
        catch (Exception ex)
        {
             _logger.LogError(ex, "Error getting all shipments");
             return StatusCode(500, new { message = "Sevkiyat listesi alınırken hata oluştu.", detail = ex.Message });
        }
    }

    [HttpGet("my-deliveries")]
    public async Task<ActionResult<List<DeliveryShipmentDto>>> GetMyDeliveries()
    {
        try
        {
            var result = await _deliveryService.GetMyDeliveriesAsync(GetUserId());
            return Ok(result);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting my deliveries");
            return StatusCode(500, new { message = "Teslimatlarınız alınırken hata oluştu.", detail = ex.Message, inner = ex.InnerException?.Message });
        }
    }

    [HttpPost("assign")]
    public async Task<ActionResult> AssignCourier([FromBody] AssignCourierRequest request)
    {
        try
        {
            await _deliveryService.AssignCourierAsync(request, GetUserId());
            return Ok(new { message = "Kurye ataması yapıldı." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error assigning courier");
            return StatusCode(500, new { message = "Atama sırasında hata oluştu.", detail = ex.Message });
        }
    }

    [HttpPost("take-custody")]
    public async Task<ActionResult> TakeCustody([FromBody] TakeCustodyRequest request)
    {
        try
        {
            await _deliveryService.TakeCustodyAsync(request.DeliveryShipmentIds, GetUserId());
            return Ok(new { message = "Zimmet alındı." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error taking custody");
            return StatusCode(500, new { message = "Zimmet alma sırasında hata oluştu.", detail = ex.Message });
        }
    }

    [HttpPost("initiate")]
    public async Task<ActionResult> InitiateDelivery([FromBody] Guid deliveryShipmentId) // Using body for ID usually better wrapped in object, but for single ID works if Content-Type correct, or use URL params.
    // Better to use URL param for ID or object body.
    // Pattern used: POST /initiate?id=... or usually Body.
    // I'll make it object body: { "deliveryShipmentId": "..." } or simple FromQuery
    {
        // Let's change signature to accept object for consistency or FromQuery
        return StatusCode(400, "Use [HttpPost(\"initiate/{id}\")] instead"); 
    }

    [HttpPost("initiate/{id}")]
    public async Task<ActionResult> InitiateDeliveryCombined(Guid id)
    {
        try
        {
            await _deliveryService.InitiateDeliveryAsync(id, GetUserId());
            return Ok(new { message = "Doğrulama kodu gönderildi." });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error initiating delivery");
            return StatusCode(500, new { message = "Teslimat başlatılamadı.", detail = ex.Message });
        }
    }

    [HttpPost("complete")]
    public async Task<ActionResult> CompleteDelivery([FromBody] CompleteDeliveryRequest request)
    {
        try
        {
            await _deliveryService.CompleteDeliveryAsync(request, GetUserId());
            return Ok(new { message = "Teslimat başarıyla tamamlandı." });
        }
        catch (Exception ex)
        {
             _logger.LogError(ex, "Error completing delivery");
             return StatusCode(500, new { message = "Teslimat tamamlanamadı.", detail = ex.Message });
        }
    }

    [HttpPost("fail")]
    public async Task<ActionResult> FailDelivery([FromBody] FailDeliveryRequest request)
    {
        try
        {
            await _deliveryService.FailDeliveryAsync(request, GetUserId());
            return Ok(new { message = "Teslimat 'Teslim Edilemedi' olarak işaretlendi." });
        }
         catch (Exception ex)
        {
             _logger.LogError(ex, "Error failing delivery");
             return StatusCode(500, new { message = "İşlem hatası.", detail = ex.Message });
        }
    }
    [HttpGet("{id}")]
    public async Task<ActionResult<DeliveryDetailDto>> GetDeliveryDetail(Guid id)
    {
        try
        {
            var result = await _deliveryService.GetDeliveryDetailAsync(id);
            return Ok(result);
        }
        catch (Exception ex)
        {
             _logger.LogError(ex, "Error getting delivery detail");
             return StatusCode(500, new { message = "Detaylar alınırken hata oluştu.", detail = ex.Message });
        }
    }
}
