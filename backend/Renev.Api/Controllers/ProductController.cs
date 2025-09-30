// Controllers/ProductsController.cs
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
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

    public ProductsController(
        INebimV3Service nebimService,
        ILogger<ProductsController> logger)
    {
        _nebimService = nebimService;
        _logger = logger;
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
}