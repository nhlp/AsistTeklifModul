using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;

namespace Renev.Api.Services;

public interface IItemAttributeService
{
    Task<List<ProductGroupDto>> GetProductGroupsAsync();
    Task<List<ModelDto>> GetModelsAsync();
}

public class ItemAttributeService : IItemAttributeService
{
    private readonly RenevDbContext _context;
    private readonly ILogger<ItemAttributeService> _logger;

    public ItemAttributeService(
        RenevDbContext context,
        ILogger<ItemAttributeService> logger)
    {
        _context = context;
        _logger = logger;
    }

    /// <summary>
    /// Ürün Ana Gruplarını getir (AttributeTypeCode=1)
    /// </summary>
    public async Task<List<ProductGroupDto>> GetProductGroupsAsync()
    {
        _logger.LogInformation("Fetching product groups (AttributeTypeCode=1)");

        var groups = await _context.Set<ItemAttributeDesc>()
            .Where(x => x.AttributeTypeCode == 1 )
            .OrderBy(x => x.AttributeDescription)
            .Select(x => new ProductGroupDto
            {
                AttributeCode = x.AttributeCode,
                AttributeDescription = x.AttributeDescription
            })
            .ToListAsync();

        _logger.LogInformation("Found {Count} product groups", groups.Count);

        return groups;
    }

    /// <summary>
    /// Modelleri getir (AttributeTypeCode=5)
    /// </summary>
    public async Task<List<ModelDto>> GetModelsAsync()
    {
        _logger.LogInformation("Fetching models (AttributeTypeCode=5)");

        var models = await _context.Set<ItemAttributeDesc>()
            .Where(x => x.AttributeTypeCode == 5 )
            .OrderBy(x => x.AttributeDescription)
            .Select(x => new ModelDto
            {
                AttributeCode = x.AttributeCode,
                AttributeDescription = x.AttributeDescription
            })
            .ToListAsync();

        _logger.LogInformation("Found {Count} models", models.Count);

        return models;
    }
}