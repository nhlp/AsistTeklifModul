using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Renev.Api.Dtos;
using Renev.Api.Integration.NebimV3.Models;
using Renev.Api.Services;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class StoreOrdersController : ControllerBase
{
    private readonly INebimV3Service _nebimService;
    private readonly IContractService _contractService;

    public StoreOrdersController(INebimV3Service nebimService, IContractService contractService)
    {
        _nebimService = nebimService;
        _contractService = contractService;
    }

    // 1. Müşterinin Aktif Sözleşmelerini Getir
    [HttpGet("contracts/{customerCode}")]
    public async Task<IActionResult> GetContracts(string customerCode)
    {
        var contracts = await _contractService.GetActiveContractsByCustomerAsync(customerCode);
        return Ok(contracts);
    }

 
    // 2. Sözleşmedeki Kriterlere Göre Ürünleri Getir
    /*[HttpGet("products")]
    public async Task<IActionResult> GetProducts(
        [FromQuery] string groupCode,
        [FromQuery] string modelCode,
        [FromQuery] string warehouseCode = "1-0-138" // , string warehouseCode = "1-0-138")
    )
    {
        // groupCode -> ProductAtt01, modelCode -> ProductAtt05, warehouseCode -> Depo
        var products = await _nebimService.GetProductsByContractCriteriaAsync(groupCode, modelCode, "", warehouseCode);
        return Ok(products);
    }*/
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
        // Aynı grup/modelden birden fazla satır olabilir, SQL'e tekil göndermek performans için iyidir.
        var criteriaList = contract.ContractLines
            .Select(x => new ProductContractCriteriaDto
            {
                Group = x.ProductGroupCode,
                Model = x.ModelCode
            })
            .DistinctBy(x => new { x.Group, x.Model }) // .NET 6+ özelliği
            .ToList();

        if (!criteriaList.Any()) return Ok(new List<ProductAutocompleteDto>());

        // 3. Nebim'den bu kriterlere uyan, aranan kelimeyi içeren ve merkez stoğu olan ürünleri çek
        // Not: Merkez depo kodu sabit ise buraya yazılır, dinamikse parametre alınır.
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

        // --- 2. VALIDASYONLAR ---
        if (string.IsNullOrEmpty(input.CustomerCode) || string.IsNullOrEmpty(input.CustomerWarehouseCode))
        {
            return BadRequest("Müşteri kodu ve depo seçimi zorunludur.");
        }

        if (input.Lines == null || !input.Lines.Any())
        {
            return BadRequest("Sepette ürün yok.");
        }

        // Barkod Kontrolü: Barkodu olmayan ürün varsa işlemi durdur!
        foreach (var line in input.Lines)
        {
            if (string.IsNullOrWhiteSpace(line.Barcode))
            {
                var msg = $"HATA: '{line.ItemCode}' kodlu ürünün barkodu bulunamadı! Nebim'e barkodsuz kayıt gönderilemez.";
                return BadRequest(msg);
            }
        }

        // --- 3. NEBIM FORMATINA HAZIRLIK ---

        // Tarih Formatlama (dd-MM-yyyy)
        string formattedDate;
        if (DateTime.TryParse(input.OrderDate, out var parsedDate))
            formattedDate = parsedDate.ToString("dd-MM-yyyy");
        else
            formattedDate = DateTime.Now.ToString("dd-MM-yyyy");

        var nebimRequest = new NebimStoreOrderRequest
        {
            ModelType = 11,
            CompanyCode = 1,
            CustomerCode = input.CustomerCode,             // Örn: "120.666"
            CustomerWarehouseCode = input.CustomerWarehouseCode, // Örn: "IO_001"
            IsCompleted = true,
            IsCreditSale = true,
            OfficeCode = "M",       // Sabit veya parametrik
            WarehouseCode = "M",    // Sabit Merkez Depo
            OrderDate = formattedDate,
            Lines = input.Lines.Select(l => new NebimStoreOrderLine
            {
                // BURASI KRİTİK: Sadece Barcode gönderiyoruz.
                UsedBarcode = l.Barcode,
                Qty1 = l.Quantity
            }).ToList()
        };

        // --- 4. DETAYLI LOGLAMA (NEBIM'E NE GİDECEK?) ---
        var nebimJson = System.Text.Json.JsonSerializer.Serialize(nebimRequest);

        // --- 5. GÖNDERİM ---
        var result = await _nebimService.CreateStoreOrderAsync(nebimRequest);

        if (result.Success)
        {
            return Ok(new { message = "Sipariş başarıyla oluşturuldu.", documentNumber = result.Data.DocumentNumber });
        }
        else
        {
            // Hata mesajını frontend'e dönüyoruz
            return BadRequest(new { message = result.Message });
        }
    }
}