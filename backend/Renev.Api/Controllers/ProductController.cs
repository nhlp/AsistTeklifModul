// Controllers/ProductsController.cs
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using Renev.Api.Dtos;
using Renev.Api.Services;

namespace Renev.Api.Controllers;


[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ProductsController : ControllerBase
{
    private readonly INebimV3Service _nebimService;
    private readonly ILogger<ProductsController> _logger;
    private readonly IMemoryCache _cache;
    public ProductsController(
       INebimV3Service nebimService,
       ILogger<ProductsController> logger,
       IMemoryCache cache) // EKLE
    {
        _nebimService = nebimService;
        _logger = logger;
        _cache = cache; // EKLE
    }

    /// <summary>
    /// Ürün arama - filtreli
    /// </summary>
    [HttpGet("search")]
    public async Task<ActionResult<ProductSearchResponseDto>> SearchProducts([FromQuery] ProductSearchFilterDto filter)
    {
        try
        {
            _logger.LogInformation("Product search requested with term: {SearchTerm}", filter.SearchTerm);
            
            var result = await _nebimService.SearchProductsAsync(filter);
            return Ok(result);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error during product search");
            return StatusCode(500, new { message = "Ürün arama sırasında hata oluştu.", detail = ex.Message });
        }
    }

    /// <summary>
    /// Ürün autocomplete - hızlı arama için
    /// </summary>
    [HttpGet("autocomplete")]
    public async Task<ActionResult<List<ProductAutocompleteDto>>> GetProductAutocomplete(
        [FromQuery] string searchTerm,
        [FromQuery] int maxResults = 20)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(searchTerm) || searchTerm.Length < 2)
            {
                return Ok(new List<ProductAutocompleteDto>());
            }

            var result = await _nebimService.GetProductAutocompleteAsync(searchTerm, maxResults);
            return Ok(result);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error during product autocomplete");
            return StatusCode(500, new { message = "Ürün arama önerisi sırasında hata oluştu." });
        }
    }

    /// <summary>
    /// Direkt Nebim sorgusu çalıştırma - advanced kullanım için
    /// </summary>
    [HttpPost("query")]
    public async Task<ActionResult<NebimProductQueryResponseDto>> RunQuery([FromBody] NebimProductQueryDto queryRequest)
    {
        try
        {
            if (!ModelState.IsValid)
            {
                return BadRequest(ModelState);
            }

            _logger.LogInformation("Running Nebim query: {QueryName}", queryRequest.QueryName);
            
            var result = await _nebimService.RunQueryAsync(queryRequest);
            return Ok(result);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error during Nebim query execution");
            return StatusCode(500, new { message = "Sorgu çalıştırılamadı.", detail = ex.Message });
        }
    }

    /// <summary>
    /// Ürün kategorileri - filtre dropdown'ları için
    /// </summary>
    [HttpGet("categories")]
    public async Task<ActionResult<List<string>>> GetProductCategories()
    {
        try
        {
            var queryRequest = new NebimProductQueryDto(
                "GetProductCategories", // Bu query Nebim'de tanımlanmalı
                "", // Criteria yok, tüm kategoriler
                0,
                1000 // Maksimum kategori sayısı
            );

            var response = await _nebimService.RunQueryAsync(queryRequest);
            
            if (!response.Success || response.Data == null)
            {
                _logger.LogWarning("Failed to fetch product categories: {Message}", response.Message);
                return Ok(new List<string>());
            }

            var categories = response.Data
                .Select(data => data.TryGetValue("ProductHierarchyLevel01", out var value) ? value?.ToString() : null)
                .Where(cat => !string.IsNullOrWhiteSpace(cat))
                .Distinct()
                .OrderBy(cat => cat)
                .ToList();

            return Ok(categories);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error fetching product categories");
            return StatusCode(500, new { message = "Kategori listesi alınamadı." });
        }
    }

    /// <summary>
    /// Ürün markaları - filtre dropdown'ları için
    /// </summary>
    [HttpGet("brands")]
    public async Task<ActionResult<List<string>>> GetProductBrands()
    {
        try
        {
            var queryRequest = new NebimProductQueryDto(
                "GetProductBrands", // Bu query Nebim'de tanımlanmalı
                "",
                0,
                1000
            );

            var response = await _nebimService.RunQueryAsync(queryRequest);
            
            if (!response.Success || response.Data == null)
            {
                _logger.LogWarning("Failed to fetch product brands: {Message}", response.Message);
                return Ok(new List<string>());
            }

            var brands = response.Data
                .Select(data => data.TryGetValue("ProductAtt01Desc", out var value) ? value?.ToString() : null)
                .Where(brand => !string.IsNullOrWhiteSpace(brand))
                .Distinct()
                .OrderBy(brand => brand)
                .ToList();

            return Ok(brands);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error fetching product brands");
            return StatusCode(500, new { message = "Marka listesi alınamadı." });
        }
    }

    /// <summary>
    /// Ürün tipleri - filtre için
    /// </summary>
    [HttpGet("product-types")]
    public async Task<ActionResult<List<object>>> GetProductTypes()
    {
        try
        {
            var queryRequest = new NebimProductQueryDto(
                "GetProductTypes", // Bu query Nebim'de tanımlanmalı
                "",
                0,
                100
            );

            var response = await _nebimService.RunQueryAsync(queryRequest);
            
            if (!response.Success || response.Data == null)
            {
                _logger.LogWarning("Failed to fetch product types: {Message}", response.Message);
                return Ok(new List<object>());
            }

            var productTypes = response.Data
                .Select(data => new
                {
                    Code = data.TryGetValue("ProductTypeCode", out var code) ? Convert.ToInt32(code) : 0,
                    Description = data.TryGetValue("ProductTypeDescription", out var desc) ? desc?.ToString() : ""
                })
                .Where(pt => pt.Code > 0 && !string.IsNullOrWhiteSpace(pt.Description))
                .DistinctBy(pt => pt.Code)
                .OrderBy(pt => pt.Description)
                .ToList();

            return Ok(productTypes);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error fetching product types");
            return StatusCode(500, new { message = "Ürün tipi listesi alınamadı." });
        }
    }

    /// <summary>
    /// Ürün arama - Stored Procedure ile (MobilSiparis_UrunAra)
    /// </summary>
    [HttpGet("search-sp")]
    public async Task<ActionResult<List<ProductSearchItemDto>>> SearchProductsWithSP(
        [FromQuery] string searchTerm,
        [FromQuery] string? customerCode = null,
        [FromQuery] string currencyCode = "TR")
    {
        try
        {
            if (string.IsNullOrWhiteSpace(searchTerm) || searchTerm.Length < 3)
            {
                return Ok(new List<ProductSearchItemDto>());
            }
            var cacheKey = $"sp_search_{searchTerm}_{customerCode}_{currencyCode}".ToLower();

            // CACHE'DEN DENE
            if (_cache.TryGetValue<List<ProductSearchItemDto>>(cacheKey, out var cachedProducts))
            {
                _logger.LogInformation("SP search returned from cache: {Count} products", cachedProducts!.Count);
                return Ok(cachedProducts);
            }
            _logger.LogInformation("SP Product search: {Term}, Customer: {Customer}, Currency: {Currency}",
                searchTerm, customerCode, currencyCode);

            var procRequest = new NebimProcedureRequestDto(
                "MobilSiparis_UrunAra",
                new Dictionary<string, object>
                {
                { "Arama", searchTerm },
                { "CurrAccCode", customerCode ?? string.Empty },
                { "DocCurrencyCode", currencyCode }
                }
            );

            var response = await _nebimService.RunProcedureAsync(procRequest);

            if (!response.Success || response.Data == null)
            {
                _logger.LogWarning("SP search failed: {Message}", response.Message);
                return Ok(new List<ProductSearchItemDto>());
            }

            // Map to DTO
            var products = response.Data.Select(MapToProductSearchItem).ToList();
            // CACHE'E KAYDET (10 dakika)
            _cache.Set(cacheKey, products, TimeSpan.FromMinutes(30));

            _logger.LogInformation("SP search successful. Found {Count} products", products.Count);

            return Ok(products);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error during SP product search");
            return StatusCode(500, new { message = "Ürün arama sırasında hata oluştu.", detail = ex.Message });
        }
    }

    // Helper method - Controller içinde private
    private ProductSearchItemDto MapToProductSearchItem(Dictionary<string, object> data)
    {
        return new ProductSearchItemDto
        {
            ItemCode = GetStringValue(data, "ItemCode"),
            ItemDescription = GetStringValue(data, "ItemDescription"),
            ColorCode = GetStringValue(data, "ColorCode"),
            ColorDescription = GetStringValue(data, "ColorDescription"),
            ItemDim1Code = GetStringValue(data, "ItemDim1Code"),
            ItemDim2Code = GetStringValue(data, "ItemDim2Code"),
            Barcode = GetStringValue(data, "Barcode"),
            LotCode = GetStringValue(data, "LotCode"),
            LotIcerigi = GetStringValue(data, "LotIcerigi"),
            InventoryQty1 = GetDecimalValue(data, "InventoryQty1"),
            Qty1 = GetDecimalValue(data, "Qty1"),
            SalePrice = GetDecimalValue(data, "SalePrice"),
            DocCurrencyCode = GetStringValue(data, "DocCurrencyCode")
        };
    }

    private string GetStringValue(Dictionary<string, object> data, string key)
    {
        return data.TryGetValue(key, out var value) ? value?.ToString() ?? "" : "";
    }

    private decimal GetDecimalValue(Dictionary<string, object> data, string key)
    {
        if (data.TryGetValue(key, out var value))
        {
            return value switch
            {
                decimal d => d,
                int i => i,
                long l => l,
                double d => (decimal)d,
                float f => (decimal)f,
                string s when decimal.TryParse(s, out var parsed) => parsed,
                _ => 0m
            };
        }
        return 0m;
    }
    [HttpGet("search-sp-v2")]
    public async Task<ActionResult<List<ProductSearchItemDto>>> SearchProductsOptimized(
    [FromQuery] string searchTerm,
    [FromQuery] string? customerCode = null,
    [FromQuery] string currencyCode = "EUR",
    [FromQuery] int maxResults = 50)
    {
        if (string.IsNullOrWhiteSpace(searchTerm) || searchTerm.Length < 3)
        {
            return Ok(new List<ProductSearchItemDto>());
        }

        var cacheKey = $"sp_v2_{searchTerm}_{customerCode}_{currencyCode}_{maxResults}".ToLower();

        // Cache kontrolü - 2 saat
        if (_cache.TryGetValue<List<ProductSearchItemDto>>(cacheKey, out var cachedProducts))
        {
            _logger.LogInformation("Cache hit: {Count} products", cachedProducts!.Count);
            return Ok(cachedProducts);
        }

        var procRequest = new NebimProcedureRequestDto(
            "Renev_ProductSearch",
            new Dictionary<string, object>
            {
            { "Arama", searchTerm },
            { "CurrAccCode", customerCode ?? string.Empty },
            { "DocCurrencyCode", currencyCode },
            { "MaxResults", maxResults }
            }
        );

        var response = await _nebimService.RunProcedureAsync(procRequest);

        if (!response.Success || response.Data == null)
        {
            _logger.LogWarning("SP returned no data");
            return Ok(new List<ProductSearchItemDto>());
        }

        var products = response.Data.Select(MapToProductSearchItem).ToList();

        // Cache'e kaydet - 2 saat
        _cache.Set(cacheKey, products, TimeSpan.FromHours(2));

        _logger.LogInformation("SP returned {Count} products", products.Count);
        return Ok(products);
    }
    /// <summary>
    /// Ürün detayı getir - Tüm bilgilerle
    /// </summary>
    /// <summary>
    /// Ürün detayı getir - Tüm bilgilerle
    /// </summary>
    [HttpGet("detail")]
    public async Task<ActionResult<ProductExtraDetailDto>> GetProductDetail(
        [FromQuery] string? itemCode = null,
        [FromQuery] string? colorCode = null,
        [FromQuery] string? itemDim1Code = null,
        [FromQuery] string? itemDim2Code = null,
        [FromQuery] string? barcode = null,
        [FromQuery] string? customerCode = null,
        [FromQuery] string currencyCode = "EUR",
        [FromQuery] string taxTypeCode = "4",
        [FromQuery] string userCode = "admin")
    {
        try
        {
            // En az bir arama kriteri olmalı
            if (string.IsNullOrEmpty(barcode) && string.IsNullOrEmpty(itemCode))
            {
                return BadRequest(new { message = "Barkod veya ürün kodu gereklidir." });
            }

            var result = await GetProductDetailInternal(
                itemCode, colorCode, itemDim1Code, itemDim2Code, barcode, 
                customerCode, currencyCode, taxTypeCode, userCode);

            if (result == null) return NotFound(new { message = "Ürün bulunamadı." });

            return Ok(result);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error fetching product detail");
            return StatusCode(500, new { message = "Ürün detayı alınırken hata oluştu.", detail = ex.Message });
        }
    }

    /// <summary>
    /// Seri Numara/Ürün Kodu/Barkod Çözümleme ve Ürün Bulma
    /// Öncelik Sırası: 1) Ürün Kodu, 2) GTIN-14, 3) EAN-13, 4) Ham Barkod, 5) SP Search
    /// </summary>
    [HttpGet("resolve-serial")]
    public async Task<ActionResult<ProductExtraDetailDto>> ResolveSerial([FromQuery] string serial)
    {
        try
        {
             if (string.IsNullOrWhiteSpace(serial)) return BadRequest("Seri numarası boş olamaz.");

             string inputSerial = serial.Trim();
             string? gtin14 = null;
             
             _logger.LogInformation("ResolveSerial called with input: {Serial}", inputSerial);
             
             // GS1-128 Basit Parsing (01 ile başlıyorsa sonraki 14 hane GTIN kabul edilir)
             // Örn: 0101861000004455... -> GTIN: 01861000004455
             if (inputSerial.StartsWith("01") && inputSerial.Length > 16)
             {
                 gtin14 = inputSerial.Substring(2, 14);
                 _logger.LogInformation("Extracted GTIN-14: {GTIN}", gtin14);
             }

             ProductExtraDetailDto? product = null;

             // ÖNCELİK 1: Ürün Kodu ile Arama (Kullanıcı istek)
             // Ürün kodu genelde harflerle başlar veya kısa formatdadır
             _logger.LogInformation("Step 1: Searching as ItemCode: {Code}", inputSerial);
             var searchResults = await SearchProductsWithSPInternal(inputSerial);
             
             if (searchResults != null && searchResults.Count > 0)
             {
                 var firstResult = searchResults.First();
                 _logger.LogInformation("Found product via ItemCode search: {ItemCode}", firstResult.ItemCode);
                 
                 // SP search sonucunu ProductExtraDetailDto'ya dönüştür
                 product = await GetProductDetailInternal(
                     itemCode: firstResult.ItemCode,
                     colorCode: firstResult.ColorCode,
                     itemDim1Code: firstResult.ItemDim1Code,
                     itemDim2Code: firstResult.ItemDim2Code,
                     barcode: firstResult.Barcode
                 );
             }

             // ÖNCELİK 2: GTIN-14 varsa dene (01861000004455)
             if (product == null && gtin14 != null)
             {
                 _logger.LogInformation("Step 2: Searching with GTIN-14: {GTIN}", gtin14);
                 product = await GetProductDetailInternal(barcode: gtin14);

                 // ÖNCELİK 3: Bulunamazsa ve 0 ile başlıyorsa, 0'ı atıp (EAN-13) dene (1861000004455)
                 if (product == null && gtin14.StartsWith("0"))
                 {
                     var gtin13 = gtin14.Substring(1);
                     _logger.LogInformation("Step 3: Searching with EAN-13: {EAN}", gtin13);
                     product = await GetProductDetailInternal(barcode: gtin13);
                 }
             }
             
             // ÖNCELİK 4: Hâlâ yoksa, ham seri no/barkod ile dene
             if (product == null && inputSerial != gtin14)
             {
                 _logger.LogInformation("Step 4: Searching with raw barcode: {Barcode}", inputSerial);
                 product = await GetProductDetailInternal(barcode: inputSerial);
             }

             // =========================================================================
             // ÖNCELİK 5: Hiçbir standart yöntemle bulunamadıysa SP Search (v2) dene
             // Bu, veritabanında barkod olarak kayıtlı ama "MobilSiparis_UrunDetayGetir" ile direkt çekilemeyen
             // veya farklı bir alanda eşleşen ürünleri bulabilir.
             // =========================================================================
             if (product == null)
             {
                _logger.LogInformation("Step 5: Fallback to Renev_ProductSearch (v2) for: {Term}", inputSerial);
                var procRequest = new NebimProcedureRequestDto(
                    "Renev_ProductSearch",
                    new Dictionary<string, object>
                    {
                        { "Arama", inputSerial },
                        { "CurrAccCode", string.Empty },
                        { "DocCurrencyCode", "EUR" },
                        { "MaxResults", 1 } // Sadece en iyi eşleşmeyi istiyoruz
                    }
                );

                var spResponse = await _nebimService.RunProcedureAsync(procRequest);
                
                if (spResponse.Success && spResponse.Data != null && spResponse.Data.Count > 0)
                {
                    // İlk eşleşen ürünü bulduk
                    var match = spResponse.Data.First();
                    var itemCode = GetStringValue(match, "ItemCode");
                    var colorCode = GetStringValue(match, "ColorCode");
                    var itemDim1Code = GetStringValue(match, "ItemDim1Code");
                    var itemDim2Code = GetStringValue(match, "ItemDim2Code");
                    var barcode = GetStringValue(match, "Barcode");
                    
                    _logger.LogInformation("Found product via Fallback Search! ItemCode: {ItemCode}", itemCode);

                    // Şimdi detaylarını çekelim
                    product = await GetProductDetailInternal(
                         itemCode: itemCode,
                         colorCode: colorCode,
                         itemDim1Code: itemDim1Code,
                         itemDim2Code: itemDim2Code,
                         barcode: barcode // Bulunan barkodu da gönderelim
                     );
                }
             }


             if (product == null) 
             {
                 _logger.LogWarning("Product not found for input: {Serial}", inputSerial);
                 return NotFound("Bu ürün kodu/seri no/barkod ile ürün bulunamadı.");
             }

             _logger.LogInformation("Successfully resolved product: {ItemCode}", product.ItemCode);
             return Ok(product);
        }
        catch (Exception ex)
        {
             _logger.LogError(ex, "ResolveSerial error for serial: {Serial}", serial);
             return StatusCode(500, new { message = "Ürün çözümlenemedi." });
        }
    }

    // Helper method for SP search (Ürün Kodu ve Barkod araması)
    private async Task<List<ProductSearchItemDto>?> SearchProductsWithSPInternal(string searchTerm)
    {
        try
        {
            var procRequest = new NebimProcedureRequestDto(
                "MobilSiparis_UrunAra",
                new Dictionary<string, object>
                {
                    { "Arama", searchTerm },
                    { "CurrAccCode", string.Empty },
                    { "DocCurrencyCode", "EUR" }
                }
            );

            var response = await _nebimService.RunProcedureAsync(procRequest);

            if (!response.Success || response.Data == null)
            {
                return null;
            }

            return response.Data.Select(MapToProductSearchItem).ToList();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in SearchProductsWithSPInternal");
            return null;
        }
    }

    // INTERNAL HELPER
    private async Task<ProductExtraDetailDto?> GetProductDetailInternal(
        string? itemCode = null,
        string? colorCode = null,
        string? itemDim1Code = null,
        string? itemDim2Code = null,
        string? barcode = null,
        string? customerCode = null,
        string currencyCode = "EUR",
        string taxTypeCode = "4",
        string userCode = "admin")
    {
             var procRequest = new NebimProcedureRequestDto(
                "MobilSiparis_UrunDetayGetir",
                new Dictionary<string, object>
                {
                { "Itemcode", itemCode ?? string.Empty },
                { "ColorCode", colorCode ?? string.Empty },
                { "ItemDim1Code", itemDim1Code ?? string.Empty },
                { "ItemDim2Code", itemDim2Code ?? string.Empty },
                { "Barcode", barcode ?? string.Empty },
                { "CurrAccCode", customerCode ?? string.Empty },
                { "CurrencyCode", currencyCode },
                { "TaxTypeCode", taxTypeCode },
                { "UserCode", userCode }
                }
            );

            var response = await _nebimService.RunProcedureAsync(procRequest);

            if (!response.Success || response.Data == null || response.Data.Count == 0)
            {
                return null;
            }

            var productData = response.Data.First();
            return MapToProductDetail(productData);
    }

    // ✅ HELPER METHOD: ProductDetail Mapping
    private ProductExtraDetailDto MapToProductDetail(Dictionary<string, object> data)
    {
        return new ProductExtraDetailDto
        {
            ItemCode = GetStringValue(data, "ItemCode"),
            ItemDescription = GetStringValue(data, "ItemDescription"),
            ColorCode = GetStringValue(data, "ColorCode"),
            ColorDescription = GetStringValue(data, "ColorDescription"),
            ItemDim1Code = GetStringValue(data, "ItemDim1Code"),
            ItemDim2Code = GetStringValue(data, "ItemDim2Code"),
            Barcode = GetStringValue(data, "Barcode"),

            // Stok bilgileri
            InventoryQty1 = GetDecimalValue(data, "InventoryQty1"),
            AvailableInventoryQty1 = GetDecimalValue(data, "AvailableInventoryQty1"),
            RemaningOrderQty = GetDecimalValue(data, "RemaningOrderQty"),

            // Fiyat bilgileri
            Price = GetDecimalValue(data, "Price"),
            PriceVI = GetDecimalValue(data, "PriceVI"),
            PriceTekil = GetDecimalValue(data, "PriceTekil"),
            MinPriceVI = GetDecimalValue(data, "MinPriceVI"),
            PurchasePrice = GetDecimalValue(data, "PurchasePrice"),
            KDV = GetDecimalValue(data, "KDV"),
            VatRate = GetDecimalValue(data, "VatRate"),

            // Para birimi
            DocCurrencyCode = GetStringValue(data, "DocCurrencyCode"),
            SaleCurrencyCode = GetStringValue(data, "SaleCurrencyCode"),
            PricegroupCode = GetStringValue(data, "PricegroupCode"),

            // Lot bilgileri
            LotQty1 = GetDecimalValue(data, "LotQty1"),
            LotIcerigi = GetStringValue(data, "LotIcerigi"),

            // Diğer
            Photo = GetStringValue(data, "Photo")
        };
    }
}