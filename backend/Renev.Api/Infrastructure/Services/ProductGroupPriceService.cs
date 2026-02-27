using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Infrastructure.Persistence;

namespace Renev.Api.Services;

public class ProductGroupPriceService : IProductGroupPriceService
{
    private readonly RenevDbContext _context;

    public ProductGroupPriceService(RenevDbContext context)
    {
        _context = context;
    }

    public async Task<List<ProductGroupPrice>> GetAllPricesAsync()
    {
        return await _context.ProductGroupPrices.OrderBy(p => p.ProductGroupCode).ToListAsync();
    }

    public async Task<ProductGroupPrice?> GetPriceByGroupCodeAsync(string groupCode)
    {
        return await _context.ProductGroupPrices
            .FirstOrDefaultAsync(p => p.ProductGroupCode == groupCode);
    }

    public async Task<ProductGroupPrice> SetPriceAsync(string groupCode, decimal price, string currencyCode)
    {
        var existing = await _context.ProductGroupPrices
            .FirstOrDefaultAsync(p => p.ProductGroupCode == groupCode);

        if (existing == null)
        {
            var newPrice = new ProductGroupPrice
            {
                ProductGroupCode = groupCode,
                Price = price,
                CurrencyCode = currencyCode,
                CreatedAt = DateTime.UtcNow.AddHours(3)
            };
            _context.ProductGroupPrices.Add(newPrice);
            await _context.SaveChangesAsync();
            return newPrice;
        }
        else
        {
            existing.Price = price;
            existing.CurrencyCode = currencyCode;
            existing.UpdatedAt = DateTime.UtcNow.AddHours(3);
            await _context.SaveChangesAsync();
            return existing;
        }
    }

    public async Task DeletePriceAsync(string groupCode)
    {
        var existing = await _context.ProductGroupPrices
            .FirstOrDefaultAsync(p => p.ProductGroupCode == groupCode);

        if (existing != null)
        {
            _context.ProductGroupPrices.Remove(existing);
            await _context.SaveChangesAsync();
        }
    }
}
