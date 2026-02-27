using Renev.Api.Domain.Entities;

namespace Renev.Api.Services;

public interface IProductGroupPriceService
{
    Task<List<ProductGroupPrice>> GetAllPricesAsync();
    Task<ProductGroupPrice?> GetPriceByGroupCodeAsync(string groupCode);
    Task<ProductGroupPrice> SetPriceAsync(string groupCode, decimal price, string currencyCode);
    Task DeletePriceAsync(string groupCode);
}
