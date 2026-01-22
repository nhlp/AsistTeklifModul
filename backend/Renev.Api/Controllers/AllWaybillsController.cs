using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Infrastructure.Persistence;

namespace Renev.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class AllWaybillsController : ControllerBase
{
    private readonly RenevDbContext _context;
    private readonly ILogger<AllWaybillsController> _logger;

    public AllWaybillsController(
        RenevDbContext context,
        ILogger<AllWaybillsController> logger)
    {
        _context = context;
        _logger = logger;
    }

    /// <summary>
    /// Tüm irsaliyeleri (Sipariş bazlı + Toptan) birleşik bir listede döner
    /// </summary>
    [HttpGet]
    public async Task<IActionResult> GetAllWaybills()
    {
        try
        {
            // Sipariş bazlı irsaliyeler
            var orderBasedWaybills = await _context.Waybills
                .Include(w => w.Customer)
                .OrderByDescending(w => w.CreatedAt)
                .Select(w => new UnifiedWaybillDto
                {
                    Id = w.Id,
                    WaybillNumber = w.WaybillNumber,
                    CustomerCode = w.CustomerCode,
                    CustomerName = w.Customer.CurrAccDescription,
                    OperationDate = w.OperationDate,
                    ShippingDate = w.ShippingDate,
                    WarehouseCode = w.WarehouseCode,
                    WarehouseName = w.WarehouseName,
                    TargetWarehouseCode = w.TargetWarehouseCode,
                    TargetWarehouseName = w.TargetWarehouseName,
                    Description = w.Description ?? "",
                    CreatedAt = w.CreatedAt,
                    WaybillType = "ORDER_BASED" // Sipariş bazlı
                })
                .ToListAsync();

            // Toptan irsaliyeler
            var wholesaleWaybills = await _context.WholesaleWaybills
                .Include(w => w.Customer)
                .OrderByDescending(w => w.CreatedAt)
                .Select(w => new UnifiedWaybillDto
                {
                    Id = w.Id,
                    WaybillNumber = w.WaybillNumber,
                    CustomerCode = w.CustomerCode,
                    CustomerName = w.Customer.CurrAccDescription,
                    OperationDate = w.OperationDate,
                    ShippingDate = w.ShippingDate,
                    WarehouseCode = w.WarehouseCode,
                    WarehouseName = w.WarehouseName,
                    TargetWarehouseCode = w.TargetWarehouseCode,
                    TargetWarehouseName = w.TargetWarehouseName,
                    Description = w.Description ?? "",
                    CreatedAt = w.CreatedAt,
                    WaybillType = "WHOLESALE" // Toptan
                })
                .ToListAsync();

            // Birleştir ve tarihe göre sırala
            var allWaybills = orderBasedWaybills
                .Concat(wholesaleWaybills)
                .OrderByDescending(w => w.CreatedAt)
                .ToList();

            return Ok(allWaybills);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Tüm irsaliyeler getirilirken hata oluştu");
            return StatusCode(500, new { message = "Sunucu hatası: " + ex.Message });
        }
    }
}

// --- DTO ---
public class UnifiedWaybillDto
{
    public Guid Id { get; set; }
    public string WaybillNumber { get; set; } = string.Empty;
    public string CustomerCode { get; set; } = string.Empty;
    public string CustomerName { get; set; } = string.Empty;
    public DateTime OperationDate { get; set; }
    public DateTime ShippingDate { get; set; }
    public string WarehouseCode { get; set; } = string.Empty;
    public string WarehouseName { get; set; } = string.Empty;
    public string TargetWarehouseCode { get; set; } = string.Empty;
    public string TargetWarehouseName { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    
    /// <summary>
    /// İrsaliye tipi: "ORDER_BASED" (Sipariş bazlı) veya "WHOLESALE" (Toptan)
    /// </summary>
    public string WaybillType { get; set; } = string.Empty;
}
