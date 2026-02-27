using Microsoft.AspNetCore.Mvc;
using Renev.Api.Domain.Entities;
using Renev.Api.Services;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ProductGroupPricesController : ControllerBase
{
    private readonly IProductGroupPriceService _service;

    public ProductGroupPricesController(IProductGroupPriceService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var result = await _service.GetAllPricesAsync();
        return Ok(result);
    }

    [HttpGet("{groupCode}")]
    public async Task<IActionResult> GetByCode(string groupCode)
    {
        var result = await _service.GetPriceByGroupCodeAsync(groupCode);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpPost]
    public async Task<IActionResult> SetPrice([FromBody] SetPriceRequest request)
    {
        if (string.IsNullOrEmpty(request.ProductGroupCode))
            return BadRequest("Product Group Code is required");

        var result = await _service.SetPriceAsync(request.ProductGroupCode, request.Price, request.CurrencyCode);
        return Ok(result);
    }

    [HttpDelete("{groupCode}")]
    public async Task<IActionResult> Delete(string groupCode)
    {
        await _service.DeletePriceAsync(groupCode);
        return Ok();
    }
}

public class SetPriceRequest
{
    public string ProductGroupCode { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public string CurrencyCode { get; set; } = "USD";
}
