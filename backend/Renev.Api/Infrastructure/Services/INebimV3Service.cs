// Dosya: Renev.Api/Services/INebimV3Service.cs

using Renev.Api.Domain.Entities;
using Renev.Api.Integration.NebimV3.Models; // Bu using ifadesi önemli

namespace Renev.Api.Services;

public interface INebimV3Service
{
    // DEĞİŞTİ: Metotların dönüş tipleri, sınıf ile aynı olacak şekilde güncellendi.
    // Artık ilkel bir tuple yerine, zengin NebimApiResponse nesnesi döndürecekler.
    Task<NebimApiResponse<CustomerActionResponse>?> CreateCustomerAsync(Customer customer);
    Task<NebimApiResponse<CustomerActionResponse>?> UpdateCustomerAsync(Customer customer);
	Task<NebimApiResponse<CustomerActionResponse>?> DeactivateCustomerAsync(Customer customer);
	
}