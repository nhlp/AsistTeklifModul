using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Renev.Api.Dtos;
using Renev.Api.Integration.NebimV3.Models;
using Renev.Api.Services;
using Microsoft.Extensions.Logging;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class StoreOrdersController : ControllerBase
{
    private readonly INebimV3Service _nebimService;
    private readonly IContractService _contractService;
    private readonly ILogger<StoreOrdersController> _logger;
    private readonly IOrderService _orderService;

    public StoreOrdersController(
        INebimV3Service nebimService, 
        IContractService contractService,
        ILogger<StoreOrdersController> logger,
        IOrderService orderService)
    {
        _nebimService = nebimService;
        _contractService = contractService;
        _logger = logger;
        _orderService = orderService;
    }

    private string GetUserId() => User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? "system";

    // 1. Müşterinin Aktif Sözleşmelerini Getir
    [HttpGet("contracts/{customerCode}")]
    public async Task<IActionResult> GetContracts(string customerCode)
    {
        var contracts = await _contractService.GetActiveContractsByCustomerAsync(customerCode);
        return Ok(contracts);
    }

    // 3. Nebim Müşteri Arama (Canlı)
    [HttpGet("search-customers")]
    public async Task<IActionResult> SearchCustomers([FromQuery] string search)
    {
        if (string.IsNullOrWhiteSpace(search) || search.Length < 2)
            return Ok(new List<NebimCustomerDto>());

        var customers = await _nebimService.SearchNebimCustomersAsync(search);
        return Ok(customers);
    }

    // 4. Müşterinin Depolarını Getir
    [HttpGet("customer-warehouses/{currAccCode}")]
    public async Task<IActionResult> GetWarehouses(string currAccCode)
    {
        var warehouses = await _nebimService.GetCustomerWarehousesAsync(currAccCode);
        return Ok(warehouses);
    }

    [HttpGet("contract-products-search")]
    public async Task<IActionResult> SearchContractProducts(
    [FromQuery] Guid contractId,
    [FromQuery] string searchTerm)
    {
        // 1. Sözleşmeyi getir
        var contract = await _contractService.GetContractByIdAsync(contractId);
        if (contract == null) return NotFound("Sözleşme bulunamadı.");

        // 2. Sözleşmedeki Ürün Grubu ve Model kombinasyonlarını çıkar (Distinct)
        var criteriaList = contract.ContractLines
            .Select(x => new ProductContractCriteriaDto
            {
                Group = x.ProductGroupCode,
                Model = x.ModelCode
            })
            .DistinctBy(x => new { x.Group, x.Model }) 
            .ToList();

        if (!criteriaList.Any()) return Ok(new List<ProductAutocompleteDto>());

        // 3. Nebim'den bu kriterlere uyan, aranan kelimeyi içeren ve merkez stoğu olan ürünleri çek
        var nebimProducts = await _nebimService.GetProductsByContractCriteriaAsync(
            criteriaList,
            searchTerm,
            "1-1-1"
        );

        // 4. Fiyat Eşleştirme (Business Logic)
        var finalProducts = new List<ProductAutocompleteDto>();

        foreach (var product in nebimProducts)
        {
            // Bu ürünün sözleşmedeki karşılığını bul (Fiyatı almak için)
            var matchingLine = contract.ContractLines.FirstOrDefault(line =>
                line.ProductGroupCode == product.ProductGroupCode &&
                line.ModelCode == product.ModelCode);

            if (matchingLine != null)
            {
                // Record kullandığın için 'with' ile kopyalayıp fiyatı eziyoruz
                var contractProduct = product with
                {
                    SalePrice = matchingLine.UnitPrice
                };

                finalProducts.Add(contractProduct);
            }
        }

        return Ok(finalProducts);
    }


    // Renev.Api/Controllers/StoreOrdersController.cs

    [HttpPost("create-store-order")]
    public async Task<IActionResult> CreateStoreOrder([FromBody] CreateStoreOrderDto input)
    {
        // --- 1. DETAYLI LOGLAMA (FRONTEND'DEN NE GELDİ?) ---
        var inputJson = System.Text.Json.JsonSerializer.Serialize(input);
        _logger.LogInformation("CreateStoreOrder Request: {Input}", inputJson);

        // --- 2. VALIDASYONLAR ---
        if (string.IsNullOrEmpty(input.CustomerCode) || string.IsNullOrEmpty(input.CustomerWarehouseCode))
        {
            _logger.LogWarning("CreateStoreOrder Validation Failed: CustomerCode or CustomerWarehouseCode is empty.");
            return BadRequest("Müşteri kodu ve depo seçimi zorunludur.");
        }

        if (input.Lines == null || !input.Lines.Any())
        {
            _logger.LogWarning("CreateStoreOrder Validation Failed: Lines are empty.");
            return BadRequest("Sepette ürün yok.");
        }

        foreach (var line in input.Lines)
        {
            if (string.IsNullOrWhiteSpace(line.Barcode))
            {
                var msg = $"HATA: '{line.ItemCode}' kodlu ürünün barkodu bulunamadı! Nebim'e barkodsuz kayıt gönderilemez.";
                _logger.LogWarning("CreateStoreOrder Barcode Missing: {Message}", msg);
                return BadRequest(msg);
            }
        }

        try
        {
            // --- 3. LOCAL DB İÇİN SİPARİŞ OLUŞTURMA (IOrderService Kullanarak) ---
            // CreateOrderDto'ya map ediyoruz.
            // Not: Eksik alanlar için varsayılan değerler kullanıyoruz çünkü StoreOrder daha basit.
            
            DateTime parsedOrderDate = DateTime.Now;
            if (DateTime.TryParse(input.OrderDate, out var dt)) parsedOrderDate = dt;


            decimal vatRate = 0;
            if (input.TaxTypeCode == "1" || input.TaxTypeCode == "2")
            {
                vatRate = 20;
            }

            var createOrderDto = new CreateOrderDto(
                CustomerCode: input.CustomerCode,
                CustomerName: input.CustomerName ?? "", 
                OrderDate: parsedOrderDate,
                DeliveryDate: parsedOrderDate.AddDays(1),
                OfficeCode: "M", 
                WarehouseCode: "M", 
                DeliveryCompanyCode: "", // Yok
                ShipmentMethod: Renev.Api.Domain.Enums.ShipmentMethodCode.AnindaTeslim, // Varsayılan
                RoundsmanCode: "", 
                TaxTypeCode: input.TaxTypeCode ?? "4", 
                CurrencyCode: input.CurrencyCode ?? "EUR",
                DiscountTypeCode: "",
                DiscountRate: 0,
                IsDiscountPercentage: false,
                Description: "Mağaza Siparişi (Mobil/Web)",
                ContractId: null,
                ContractNumber: null,
                OrderLines: input.Lines.Select(l => new CreateOrderLineDto(
                    ItemCode: l.ItemCode,
                    ItemDescription: l.ItemDescription ?? "", 
                    ColorCode: "", 
                    ColorDescription: "", 
                    ItemDim1Code: "", 
                    ItemDim2Code: "", 
                    Barcode: l.Barcode,
                    LotCode: "", 
                    LotQty: 0, 
                    Qty: (decimal)l.Quantity,
                    UnitPrice: l.UnitPrice ?? 0, 
                    DiscountRate: 0,
                    VatRate: vatRate, // ✅ Correct Valid Type based on TaxTypeCode
                    MinPrice: 0,
                    LineDescription: ""
                )).ToList(),
                NebimModelType: 11, // MAĞAZA SİPARİŞİ
                CustomerWarehouseCode: input.CustomerWarehouseCode,
                IsCreditSale: true
            );

            var userId = GetUserId();
            // Local DB'ye kaydet (Status: Pending olacak)
            var localOrder = await _orderService.CreateOrderAsync(createOrderDto, userId);

            // --- 4. NEBIM'E GÖNDERİM ---
            // OrderService içindeki SyncOrderToNebimAsync metodunu kullanarak gönderebiliriz.
            // Bu metod zaten Model 11 kontrolü yapıyor.
            
            // Önce durumu Approved yapalım ki Sync çalışsın (kural gereği)
            await _orderService.ChangeOrderStatusAsync(new ChangeOrderStatusDto(localOrder.Id, Renev.Api.Domain.Enums.OrderStatus.Approved, null), userId);

            // Şimdi Nebim'e gönder
            var syncResult = await _orderService.SyncOrderToNebimAsync(localOrder.Id);

            if (syncResult.Success)
            {
                _logger.LogInformation("Nebim Store Order Created & Synced. DocNum: {DocNum}", syncResult.OrderNumber);
                return Ok(new { message = "Sipariş başarıyla oluşturuldu ve Nebim'e gönderildi.", documentNumber = syncResult.OrderNumber });
            }
            else
            {
                _logger.LogError("Nebim Store Order Synced Failed: {Message}", syncResult.Message);
                // Sipariş yerelde kaldı, kullanıcı listede "Hatalı" olarak görecek
                return BadRequest(new { message = "Sipariş yerel veritabanına kaydedildi ancak Nebim'e gönderilemedi: " + syncResult.Message });
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "CreateStoreOrder Critical Error");
            return StatusCode(500, new { message = "Sipariş oluşturulurken sunucu hatası: " + ex.Message });
        }
    }
}