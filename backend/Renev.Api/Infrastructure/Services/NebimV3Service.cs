// Dosya: Renev.Api/Services/NebimV3Service.cs

using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Options;
using Renev.Api.Configuration;
using Renev.Api.Domain.Entities;
using Renev.Api.Domain.Enums;
using Renev.Api.Integration.NebimV3.Models;

namespace Renev.Api.Services;

public class NebimV3Service : INebimV3Service
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<NebimV3Service> _logger;
    private readonly NebimV3Settings _nebimSettings;
    private static string? _sessionId;
    private static DateTime _sessionExpiresAt;

    public NebimV3Service(
        IHttpClientFactory httpClientFactory,
        IOptions<NebimV3Settings> nebimSettings,
        ILogger<NebimV3Service> logger)
    {
        _httpClientFactory = httpClientFactory;
        _logger = logger;
        _nebimSettings = nebimSettings.Value;
    }

    public async Task<NebimApiResponse<CustomerActionResponse>?> CreateCustomerAsync(Customer customer)
    {
        var sessionId = await GetSessionIdAsync();
        if (string.IsNullOrEmpty(sessionId))
        {
            return new NebimApiResponse<CustomerActionResponse> { Success = false, Message = "Nebim V3 ile oturum açılamadı." };
        }
        var payload = CreateCustomerPayload(customer);
        return await PostRequestAsync(sessionId, payload);
    }

    public async Task<NebimApiResponse<CustomerActionResponse>?> UpdateCustomerAsync(Customer customer)
    {
        var sessionId = await GetSessionIdAsync();
        if (string.IsNullOrEmpty(sessionId))
        {
            return new NebimApiResponse<CustomerActionResponse> { Success = false, Message = "Nebim V3 ile oturum açılamadı." };
        }
        if (string.IsNullOrEmpty(customer.CurrAccCode))
        {
            return new NebimApiResponse<CustomerActionResponse> { Success = false, Message = "Güncelleme için Nebim Müşteri Kodu (CurrAccCode) gereklidir." };
        }
        var payload = CreateCustomerPayload(customer, isUpdate: true);
        return await PostRequestAsync(sessionId, payload);
    }

    // ... GetSessionIdAsync metodu aynı kalabilir ...
    private async Task<string?> GetSessionIdAsync()
    {
        if (!string.IsNullOrEmpty(_sessionId) && _sessionExpiresAt > DateTime.UtcNow) return _sessionId;
        _logger.LogInformation("Creating a new Nebim V3 session.");
        var client = _httpClientFactory.CreateClient("NebimV3Client");
        var connectModel = new
        {
            ModelType = 1,
            DatabaseName = _nebimSettings.DatabaseName,
            UserGroupCode = _nebimSettings.UserGroupCode,
            UserName = _nebimSettings.UserName,
            Password = _nebimSettings.Password
        };
        var jsonContent = JsonSerializer.Serialize(connectModel);
        var requestUri = $"/IntegratorService/Connect?json={Uri.EscapeDataString(jsonContent)}";
        try
        {
            var response = await client.GetAsync(requestUri);
            if (!response.IsSuccessStatusCode)
            {
                var error = await response.Content.ReadAsStringAsync();
                _logger.LogError("Nebim V3 Connect API call failed. Status: {StatusCode}, Response: {Error}", response.StatusCode, error);
                return null;
            }
            var sessionMatch = Regex.Match(response.Headers.Location?.ToString() ?? "", @"\(S\(([^)]+)\)\)");
            if (sessionMatch.Success)
            {
                _sessionId = sessionMatch.Groups[1].Value;
                _sessionExpiresAt = DateTime.UtcNow.AddMinutes(_nebimSettings.SessionTimeoutMinutes);
                _logger.LogInformation("Successfully obtained new Nebim V3 session: {SessionId}", _sessionId);
                return _sessionId;
            }
            _logger.LogWarning("Could not extract session ID from response headers. Response Location: {Location}", response.Headers.Location);
            return null;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to connect to Nebim V3.");
            return null;
        }
    }


    private object CreateCustomerPayload(Customer customer, bool isUpdate = false)
    {
        var defaults = _nebimSettings.DefaultSettings;
        bool isRetailRequest = customer.CustomerType == CustomerTypeCode.PerakendeMusteri;

        // GÜNCELLENDİ: Tüm alanlar yeni entity yapısıyla uyumlu hale getirildi.
        var payload = new
        {
            ModelType = isRetailRequest ? 3 : 2,
            CurrAccCode = isUpdate ? customer.CurrAccCode : null,
            CurrAccDescription = isRetailRequest ? null : customer.CurrAccDescription,
            FirstName = isRetailRequest ? customer.FirstName : null,
            LastName = isRetailRequest ? customer.LastName : null,
            customer.IdentityNum,
            OfficeCode = defaults.OfficeCode,
            RetailSalePriceGroupCode = isRetailRequest ? defaults.RetailSalePriceGroupCode : null,
            WholeSalePriceGroupCode = isRetailRequest ? null : defaults.WholeSalePriceGroupCode,
            customer.CreditLimit,
            CurrencyCode = defaults.CurrencyCode,
            CustomerTypeCode = isRetailRequest ? (int?)null : (int)customer.CustomerType,
            customer.TaxNumber,
            TaxOfficeCode = customer.TaxOffice,
            customer.MersisNum,
            PostalAddresses = customer.Addresses.Select(a => new { a.AddressTypeCode, a.CountryCode, a.StateCode, a.CityCode, a.DistrictCode, a.Address }),
            Communications = customer.Communications.Select(c => new { CommunicationTypeCode = (int)c.CommunicationType, c.CommAddress })
        };

        return payload;
    }

    private async Task<NebimApiResponse<CustomerActionResponse>?> PostRequestAsync(string sessionId, object payload)
    {
        var client = _httpClientFactory.CreateClient("NebimV3Client");
        var jsonPayload = JsonSerializer.Serialize(payload, new JsonSerializerOptions { WriteIndented = true });
        var fullRequestUri = $"/(S({sessionId}))/IntegratorService/POST";
        var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");

        try
        {
            var response = await client.PostAsync(fullRequestUri, content);
            var responseContent = await response.Content.ReadAsStringAsync();

            if (response.IsSuccessStatusCode)
            {
                _logger.LogInformation("Successfully posted data to Nebim V3. Response: {Response}", responseContent);
                var apiResponse = JsonSerializer.Deserialize<NebimApiResponse<CustomerActionResponse>>(responseContent);
                if (apiResponse != null)
                {
                    apiResponse.Success = true;
                    return apiResponse;
                }
                return new NebimApiResponse<CustomerActionResponse> { Success = false, Message = "Nebim'den gelen yanıt anlaşılamadı." };
            }
            else
            {
                _logger.LogError("Nebim V3 POST request failed. Status: {StatusCode}, Response: {Response}, Payload: {Payload}", response.StatusCode, responseContent, jsonPayload);
                return new NebimApiResponse<CustomerActionResponse> { Success = false, Message = $"Nebim API hatası: {response.StatusCode} - {responseContent}" };
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception during Nebim V3 POST request. Payload: {Payload}", jsonPayload);
            return new NebimApiResponse<CustomerActionResponse> { Success = false, Message = $"Nebim API'ye erişilemiyor: {ex.Message}" };
        }
    }
}