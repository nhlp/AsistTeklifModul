using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Integration.NebimV3.Models;
using Renev.Api.Services;

namespace Renev.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class WaybillsController : ControllerBase
{
    private readonly INebimV3Service _nebimService;
    private readonly RenevDbContext _context;
    private readonly ILogger<WaybillsController> _logger;

    public WaybillsController(
        INebimV3Service nebimService,
        RenevDbContext context,
        ILogger<WaybillsController> logger)
    {
        _nebimService = nebimService;
        _context = context;
        _logger = logger;
    }

    [HttpPost]
    public async Task<IActionResult> CreateWaybill([FromBody] CreateWaybillDto dto)
    {
        try
        {
            // 1. Müşteri ve Adres Bilgilerini Kontrol Et
            Customer? customer = null;

            // Try ID first
            if (Guid.TryParse(dto.CustomerId, out var guidId))
            {
                customer = await _context.Customers.Include(c => c.Addresses).FirstOrDefaultAsync(c => c.Id == guidId);
            }

            // Fallback to Code
            if (customer == null)
            {
                customer = await _context.Customers.Include(c => c.Addresses).FirstOrDefaultAsync(c => c.CurrAccCode == dto.CustomerId);
            }

            if (customer == null)
                return NotFound($"Müşteri bulunamadı (ID/Code: {dto.CustomerId})");

            if (string.IsNullOrEmpty(customer.CurrAccCode))
                return BadRequest("Müşterinin Nebim kodu (CurrAccCode) eksik.");

            // 2. Sipariş Satırlarını ve Nebim Bağlantılarını Kontrol Et
            var lineIds = dto.Lines.Select(l => l.OrderLineId).ToList();
            var orderLines = await _context.OrderLines
                .Include(ol => ol.Order)
                .Where(ol => lineIds.Contains(ol.Id))
                .ToListAsync();

            var nebimLines = new List<NebimWaybillLine>();

            foreach (var lineDto in dto.Lines)
            {
                var dbLine = orderLines.FirstOrDefault(ol => ol.Id == lineDto.OrderLineId);
                if (dbLine == null)
                {
                    _logger.LogError("[WAYBILL] Sipariş satırı bulunamadı. ID: {OrderLineId}", lineDto.OrderLineId);
                    return BadRequest($"Sipariş satırı bulunamadı. ID: {lineDto.OrderLineId}");
                }

                // NebimLineId kontrolü - detaylı loglama
                _logger.LogWarning("[WAYBILL] OrderLine: Id={Id}, NebimLineId={NebimLineId}, ItemCode={ItemCode}, OrderNumber={OrderNo}",
                    dbLine.Id, dbLine.NebimLineId ?? "(NULL)", dbLine.ItemCode, dbLine.Order?.OrderNumber);

                if (string.IsNullOrEmpty(dbLine.NebimLineId))
                {
                    _logger.LogError("[WAYBILL] NebimLineId eksik! OrderLine.Id={Id}, Order.OrderNumber={OrderNo}",
                        dbLine.Id, dbLine.Order?.OrderNumber);
                    return BadRequest(new { 
                        message = $"Sipariş satırı Nebim ile eşleşmemiş (NebimLineId eksik). Sipariş No: {dbLine.Order?.OrderNumber}",
                        orderLineId = dbLine.Id,
                        itemCode = dbLine.ItemCode,
                        hint = "Önce siparişi Nebim'e gönderin veya Toptan İrsaliye (Model 60) kullanın."
                    });
                }

                // GUID'i büyük harfe çevir - Nebim V3 API case-sensitive olabilir
                var orderLineIdUpperCase = dbLine.NebimLineId.ToUpperInvariant();
                
                _logger.LogInformation("[WAYBILL] OrderLineID format: Original={Original}, UpperCase={Upper}",
                    dbLine.NebimLineId, orderLineIdUpperCase);

                nebimLines.Add(new NebimWaybillLine
                {
                    OrderLineID = orderLineIdUpperCase, // Büyük harfle gönder
                    Qty1 = (double)lineDto.Quantity,
                    ReturnReasonCode = "",
                    ProductSerialNumber = lineDto.SerialNumber ?? ""
                });
            }

            // 3. Nebim İsteğini Oluştur - GUID'leri büyük harfe çevir
            var nebimRequest = new NebimWaybillRequest
            {
                CustomerCode = customer.CurrAccCode,
                CustomerWarehouseCode = dto.TargetWarehouseCode,
                WarehouseCode = dto.WarehouseCode,
                OfficeCode = "M", // TODO: Config'den veya parametreden alınabilir
                
                // GUID'leri büyük harfe çevir - Nebim V3 API case-sensitive
                ShippingPostalAddressID = dto.ShippingPostalAddressId?.ToUpperInvariant() ?? "",
                BillingPostalAddressID = dto.BillingPostalAddressId?.ToUpperInvariant() ?? "",

                IsOrderBase = true,
                OperationDate = dto.OperationDate.ToString("yyyyMMdd"),
                ShippingDate = dto.ShippingDate.ToString("yyyyMMdd"),
                Description = dto.Description,
                
                Lines = nebimLines
            };

            // 4. Servise Gönder
            var result = await _nebimService.CreateWaybillAsync(nebimRequest);

            if (!result.Success)
            {
                // Nebim hata mesajını analiz et ve kullanıcıya yardımcı mesajlar ekle
                var userFriendlyMessage = result.Message;
                var possibleCauses = new List<string>();

                if (result.Message?.Contains("Kayıt Bulunamadı") == true || result.Message?.Contains("Bulunamadı") == true)
                {
                    userFriendlyMessage = "Nebim'de kayıt bulunamadı. İrsaliye oluşturulamadı.";
                    possibleCauses.Add("Sipariş satırı Nebim'de bulunamadı veya iptal edilmiş olabilir");
                    possibleCauses.Add("Ürün depoda stok olarak bulunmuyor olabilir");
                    possibleCauses.Add("Sipariş satırının NebimLineId'si geçersiz olabilir");
                    
                    _logger.LogError("[NEBIM ERROR] Kayıt Bulunamadı - OrderLineIDs: {LineIds}", 
                        string.Join(", ", nebimLines.Select(l => l.OrderLineID)));
                }
                else if (result.Message?.Contains("NotFilledMoreThanOneLineID") == true)
                {
                    userFriendlyMessage = "İrsaliye satırlarında LineID eksik.";
                    possibleCauses.Add("Sipariş satırı Nebim ile eşleşmemiş (NebimLineId eksik)");
                }

                return BadRequest(new { 
                    message = userFriendlyMessage, 
                    possibleCauses = possibleCauses,
                    raw = result.RawResponse 
                });
            }

            // 5. BAŞARILI İSE VERİTABANINA KAYDET
            try
            {
                var waybill = new Waybill
                {
                    Id = Guid.NewGuid(),
                    WaybillNumber = result.Data.ShippingNumber,
                    NebimHeaderId = result.Data.HeaderID,
                    CustomerId = customer.Id,
                    CustomerCode = customer.CurrAccCode,
                    OperationDate = dto.OperationDate,
                    ShippingDate = dto.ShippingDate,
                    WarehouseCode = dto.WarehouseCode,
                    WarehouseName = dto.WarehouseName ?? "Merkez Depo", // Default
                    TargetWarehouseCode = dto.TargetWarehouseCode,
                    TargetWarehouseName = dto.TargetWarehouseName ?? "",
                    ShippingPostalAddressId = dto.ShippingPostalAddressId,
                    BillingPostalAddressId = dto.BillingPostalAddressId,
                    Description = dto.Description,
                    CreatedAt = DateTime.UtcNow.AddHours(3),
                };

                foreach (var lineDto in dto.Lines)
                {
                    var dbLine = orderLines.First(x => x.Id == lineDto.OrderLineId);
                    waybill.WaybillLines.Add(new WaybillLine
                    {
                        Id = Guid.NewGuid(),
                        OrderLineId = lineDto.OrderLineId,
                        Quantity = lineDto.Quantity,
                    });
                }

                _context.Waybills.Add(waybill);
                await _context.SaveChangesAsync();
            }
            catch (Exception dbEx)
            {
                _logger.LogError(dbEx, "Nebim'e gitti ama DB'ye kaydedilemedi. Nebim No: {No}", result.Data.ShippingNumber);
            }

            return Ok(new
            {
                success = true,
                message = "İrsaliye başarıyla oluşturuldu.",
                shippingNumber = result.Data.ShippingNumber,
                headerId = result.Data.HeaderID
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Waybill creation failed");
            return StatusCode(500, new { message = "Sunucu hatası: " + ex.Message });
        }
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var waybills = await _context.Waybills
            .Include(w => w.Customer)
            .OrderByDescending(w => w.CreatedAt)
            .Select(w => new
            {
                w.Id,
                w.WaybillNumber,
                w.CustomerCode,
                CustomerName = w.Customer.CurrAccDescription,
                w.OperationDate,
                w.ShippingDate,
                w.WarehouseCode,
                w.WarehouseName, // Return Name
                w.TargetWarehouseCode,
                w.TargetWarehouseName, // Return Name
                w.Description,
                w.CreatedAt
            })
            .ToListAsync();

        return Ok(waybills);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(Guid id)
    {
        var waybill = await _context.Waybills
            .Include(w => w.Customer)
                .ThenInclude(c => c.Addresses) // Include addresses to resolve names
            .Include(w => w.WaybillLines)
                .ThenInclude(wl => wl.OrderLine)
                    .ThenInclude(ol => ol.Order)
            .FirstOrDefaultAsync(w => w.Id == id);

        if (waybill == null)
            return NotFound("İrsaliye bulunamadı.");

        // Resolve Address Texts
        string shipAddrText = waybill.ShippingPostalAddressId;
        string billAddrText = waybill.BillingPostalAddressId;

        // Try to find in Customer Addresses
        if (Guid.TryParse(waybill.ShippingPostalAddressId, out var shipGuid))
        {
            var addr = waybill.Customer.Addresses.FirstOrDefault(a => a.NebimPostalAddressId == shipGuid);
            if (addr != null) shipAddrText = $"{addr.Address} ({addr.CityCode}/{addr.DistrictCode})";
        }

        if (Guid.TryParse(waybill.BillingPostalAddressId, out var billGuid))
        {
            var addr = waybill.Customer.Addresses.FirstOrDefault(a => a.NebimPostalAddressId == billGuid);
            if (addr != null) billAddrText = $"{addr.Address} ({addr.CityCode}/{addr.DistrictCode})";
        }

        // DTO Mapping to avoid cycles and match frontend expectation
        var dto = new WaybillDetailDto
        {
            Id = waybill.Id,
            WaybillNumber = waybill.WaybillNumber,
            NebimHeaderId = waybill.NebimHeaderId,
            CustomerCode = waybill.CustomerCode,
            Customer = new CustomerSimpleDto { Name = waybill.Customer.CurrAccDescription },
            OperationDate = waybill.OperationDate,
            ShippingDate = waybill.ShippingDate,
            WarehouseCode = waybill.WarehouseCode,
            WarehouseName = waybill.WarehouseName,
            TargetWarehouseCode = waybill.TargetWarehouseCode,
            TargetWarehouseName = waybill.TargetWarehouseName,
            ShippingPostalAddressId = waybill.ShippingPostalAddressId, // Keep ID if needed
            BillingPostalAddressId = waybill.BillingPostalAddressId,   // Keep ID if needed
            ShippingAddressText = shipAddrText, // New
            BillingAddressText = billAddrText,   // New
            Description = waybill.Description,
            WaybillLines = waybill.WaybillLines.Select(wl => new WaybillDetailLineDto
            {
                Id = wl.Id,
                Quantity = wl.Quantity,
                OrderLine = new OrderLineSimpleDto
                {
                    ItemCode = wl.OrderLine.ItemCode,
                    ItemDescription = wl.OrderLine.ItemDescription,
                    Order = new OrderSimpleDto { OrderNumber = wl.OrderLine.Order.OrderNumber }
                }
            }).ToList()
        };

        return Ok(dto);
    }

    [HttpGet("customer-warehouses")]
    public async Task<IActionResult> GetCustomerWarehouses([FromQuery] string customerCode)
    {
        if (string.IsNullOrWhiteSpace(customerCode))
            return BadRequest("Customer Code required");

        var warehouses = await _nebimService.GetCustomerWarehousesAsync(customerCode);
        return Ok(warehouses);
    }
}

// --- DTOs ---

public class CreateWaybillDto
{
    public string CustomerId { get; set; }
    public string WarehouseCode { get; set; }
    public string? WarehouseName { get; set; } // New
    public string TargetWarehouseCode { get; set; }
    public string? TargetWarehouseName { get; set; } // New
    public string ShippingPostalAddressId { get; set; }
    public string BillingPostalAddressId { get; set; }
    public DateTime OperationDate { get; set; }
    public DateTime ShippingDate { get; set; }
    public string Description { get; set; }
    public List<CreateWaybillLineDto> Lines { get; set; }
}

public class CreateWaybillLineDto
{
    public Guid OrderLineId { get; set; }
    public decimal Quantity { get; set; }
    public string? SerialNumber { get; set; }
}

public class WaybillDetailDto
{
    public Guid Id { get; set; }
    public string WaybillNumber { get; set; }
    public string NebimHeaderId { get; set; }
    public string CustomerCode { get; set; }
    public CustomerSimpleDto Customer { get; set; }
    public DateTime OperationDate { get; set; }
    public DateTime ShippingDate { get; set; }
    public string WarehouseCode { get; set; }
    public string WarehouseName { get; set; }
    public string TargetWarehouseCode { get; set; }
    public string TargetWarehouseName { get; set; }
    public string ShippingPostalAddressId { get; set; }
    public string ShippingAddressText { get; set; } // New
    public string BillingPostalAddressId { get; set; }
    public string BillingAddressText { get; set; } // New
    public string Description { get; set; }
    public List<WaybillDetailLineDto> WaybillLines { get; set; }
}

public class WaybillDetailLineDto
{
    public Guid Id { get; set; }
    public decimal Quantity { get; set; }
    public OrderLineSimpleDto OrderLine { get; set; }
}

public class OrderLineSimpleDto
{
    public string ItemCode { get; set; }
    public string ItemDescription { get; set; }
    public OrderSimpleDto Order { get; set; }
}

public class OrderSimpleDto
{
    public string OrderNumber { get; set; }
}

public class CustomerSimpleDto
{
    public string Name { get; set; }
}
