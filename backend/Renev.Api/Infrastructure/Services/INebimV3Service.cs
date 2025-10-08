// Dosya: Renev.Api/Services/INebimV3Service.cs

using Renev.Api.Domain.Entities;
using Renev.Api.Dtos;
using Renev.Api.Integration.NebimV3.Models; // Bu using ifadesi önemli

namespace Renev.Api.Services;

public interface INebimV3Service
{
    // DEĞİŞTİ: Metotların dönüş tipleri, sınıf ile aynı olacak şekilde güncellendi.
    // Artık ilkel bir tuple yerine, zengin NebimApiResponse nesnesi döndürecekler.
    Task<NebimApiResponse<CustomerActionResponse>?> CreateCustomerAsync(Customer customer);
    Task<NebimApiResponse<CustomerActionResponse>?> UpdateCustomerAsync(Customer customer);
	Task<NebimApiResponse<CustomerActionResponse>?> DeactivateCustomerAsync(Customer customer);
    // YENİ: Ürün arama için RunQuery metoduB
    Task<NebimProductQueryResponseDto> RunQueryAsync(NebimProductQueryDto queryRequest);

    // YENİ: Ürün arama için özel metod
    Task<ProductSearchResponseDto> SearchProductsAsync(ProductSearchFilterDto filter);

    // YENİ: Ürün autocomplete için
    Task<List<ProductAutocompleteDto>> GetProductAutocompleteAsync(string searchTerm, int maxResults = 20);
    Task<NebimGenericResponseDto> RunProcedureAsync(NebimProcedureRequestDto procRequest);
    // Sipariş için Nebim metodları
    Task<NebimOrderResponseDto> CreateOrderInNebimAsync(NebimOrderRequestDto orderRequest);
    Task<List<NebimPostalAddressDto>> GetCustomerPostalAddressesAsync(string currAccCode);
}