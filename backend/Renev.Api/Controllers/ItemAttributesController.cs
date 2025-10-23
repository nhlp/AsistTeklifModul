using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Renev.Api.Dtos;
using Renev.Api.Services;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ItemAttributesController : ControllerBase
{
    private readonly IItemAttributeService _itemAttributeService;
    private readonly ILogger<ItemAttributesController> _logger;

    public ItemAttributesController(
        IItemAttributeService itemAttributeService,
        ILogger<ItemAttributesController> logger)
    {
        _itemAttributeService = itemAttributeService;
        _logger = logger;
    }

    /// <summary>
    /// Ürün Ana Gruplarını getir (AttributeTypeCode=1)
    /// </summary>
    [HttpGet("product-groups")]
    public async Task<ActionResult<List<ProductGroupDto>>> GetProductGroups()
    {
        try
        {
            var groups = await _itemAttributeService.GetProductGroupsAsync();
            return Ok(groups);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting product groups");
            return StatusCode(500, new { message = "Ürün grupları getirilirken hata oluştu." });
        }
    }

    /// <summary>
    /// Modelleri getir (AttributeTypeCode=5)
    /// </summary>
    [HttpGet("models")]
    public async Task<ActionResult<List<ModelDto>>> GetModels()
    {
        try
        {
            var models = await _itemAttributeService.GetModelsAsync();
            return Ok(models);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting models");
            return StatusCode(500, new { message = "Modeller getirilirken hata oluştu." });
        }
    }
}