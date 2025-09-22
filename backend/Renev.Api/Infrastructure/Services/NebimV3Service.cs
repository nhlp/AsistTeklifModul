// Services/NebimV3Service.cs
using System.Text;
using System.Text.Json;
using System.Web;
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

    private async Task<string?> GetSessionIdAsync()
    {
        if (!string.IsNullOrEmpty(_sessionId) && _sessionExpiresAt > DateTime.UtcNow) 
        {
            _logger.LogDebug("Using existing session: {SessionId}", _sessionId);
            return _sessionId;
        }

        _logger.LogInformation("Creating a new Nebim V3 session using JSON body method...");
        var client = _httpClientFactory.CreateClient("NebimV3Client");

        try
        {
            // DÖKÜMANA GÖRE: JSON body ile Connect çağır
            var connectPayload = new
            {
                ModelType = 1,
                DatabaseName = _nebimSettings.DatabaseName,
                UserGroupCode = _nebimSettings.UserGroupCode,
                UserName = _nebimSettings.UserName,
                Password = _nebimSettings.Password
            };

            var jsonContent = JsonSerializer.Serialize(connectPayload);
            var content = new StringContent(jsonContent, Encoding.UTF8, "application/json");
            
            _logger.LogInformation("Connect JSON payload: {Payload}", jsonContent);

            // POST isteği ile Connect çağır
            var response = await client.PostAsync("/IntegratorService/Connect", content);
            var responseContent = await response.Content.ReadAsStringAsync();
            
            _logger.LogInformation("Nebim Connect Response Status: {StatusCode}", response.StatusCode);
            _logger.LogInformation("Nebim Connect Response: {Content}", responseContent);

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("Nebim V3 Connect API call failed. Status: {StatusCode}, Response: {Error}", 
                    response.StatusCode, responseContent);
                return null;
            }

            var connectResponse = JsonSerializer.Deserialize<NebimConnectResponse>(responseContent);

            if (connectResponse?.StatusCode == 200 && !string.IsNullOrEmpty(connectResponse.SessionID))
            {
                _sessionId = connectResponse.SessionID;
                _sessionExpiresAt = DateTime.UtcNow.AddMinutes(_nebimSettings.SessionTimeoutMinutes);
                _logger.LogInformation("Successfully obtained new Nebim V3 session: {SessionId}", _sessionId);
                return _sessionId;
            }

            _logger.LogWarning("Could not extract session ID from response. Response: {Response}", responseContent);
            return null;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to connect to Nebim V3.");
            return null;
        }
    }

    public async Task<NebimApiResponse<CustomerActionResponse>?> CreateCustomerAsync(Customer customer)
    {
        var sessionId = await GetSessionIdAsync();
        if (string.IsNullOrEmpty(sessionId))
        {
            return new NebimApiResponse<CustomerActionResponse> 
            { 
                Success = false, 
                Message = "Nebim V3 ile oturum açılamadı." 
            };
        }
        
        var payload = CreateCustomerPayload(customer);
        return await PostRequestAsync(sessionId, payload, isRetry: false);
    }

    public async Task<NebimApiResponse<CustomerActionResponse>?> UpdateCustomerAsync(Customer customer)
    {
        var sessionId = await GetSessionIdAsync();
        if (string.IsNullOrEmpty(sessionId))
        {
            return new NebimApiResponse<CustomerActionResponse> 
            { 
                Success = false, 
                Message = "Nebim V3 ile oturum açılamadı." 
            };
        }
        
        if (string.IsNullOrEmpty(customer.CurrAccCode))
        {
            return new NebimApiResponse<CustomerActionResponse> 
            { 
                Success = false, 
                Message = "Güncelleme için Nebim Müşteri Kodu (CurrAccCode) gereklidir." 
            };
        }
        
        var payload = CreateCustomerPayload(customer, isUpdate: true);
        return await PostRequestAsync(sessionId, payload, isRetry: false);
    }
public async Task<NebimApiResponse<CustomerActionResponse>?> DeactivateCustomerAsync(Customer customer)
{
    var sessionId = await GetSessionIdAsync();
    if (string.IsNullOrEmpty(sessionId))
    {
        return new NebimApiResponse<CustomerActionResponse> 
        { 
            Success = false, 
            Message = "Nebim V3 ile oturum açılamadı." 
        };
    }
    
    if (string.IsNullOrEmpty(customer.CurrAccCode))
    {
        return new NebimApiResponse<CustomerActionResponse> 
        { 
            Success = false, 
            Message = "Pasifleştirmek için Nebim Müşteri Kodu (CurrAccCode) gereklidir." 
        };
    }

    // Nebim V3'te "silme" genellikle pasifleştirme ile yapılır
    // İşlemle kullanılmayan bir durum kodu veya özel bir alan set edilerek yapılabilir
    var payload = CreateDeactivatePayload(customer);
    return await PostRequestAsync(sessionId, payload, isRetry: false);
}


private object CreateDeactivatePayload(Customer customer)
{
    var defaults = _nebimSettings.DefaultSettings;
    
    // Nebim V3'te müşteri pasifleştirme için özel payload
    // Bu genellikle müşteriyi "pasif" duruma getiren bir status veya flag ile yapılır
    var payload = new
    {
        ModelType = customer.CustomerType == CustomerTypeCode.PerakendeMusteri ? 3 : 2,
        CurrAccCode = customer.CurrAccCode, // Var olan kod ile update yapacak
        
        // Müşteriyi pasif hale getirmek için genellikle bu alanlar kullanılır:
        IsActive = false, // Eğer böyle bir alan varsa
        
        // Veya açıklama alanına pasif bilgisi ekleyebiliriz:
        CurrAccDescription = $"[PASIF] {customer.CurrAccDescription}",
        
        // Diğer mevcut bilgiler aynen kalır
        FirstName = customer.FirstName,
        LastName = customer.LastName,
        IdentityNum = customer.IdentityNum,
        OfficeCode = defaults.OfficeCode,
        WholeSalePriceGroupCode = string.IsNullOrEmpty(defaults.WholeSalePriceGroupCode) ? null : defaults.WholeSalePriceGroupCode,
        CreditLimit = 0, // Kredi limitini sıfırla
        CurrencyCode = defaults.CurrencyCode,
        CustomerTypeCode = (int)customer.CustomerType,
        TaxNumber = customer.TaxNumber,
        TaxOfficeCode = "001105", // Mevcut kod
        MersisNum = customer.MersisNum,
        
        PostalAddresses = customer.Addresses.Select(a => new
        {
            a.AddressTypeCode,
            a.CountryCode,
            a.StateCode,
            a.CityCode,
            a.DistrictCode,
            a.Address
        }).ToList(),
        
        Communications = customer.Communications.Select(c => new
        {
            CommunicationTypeCode = (int)c.CommunicationType,
            c.CommAddress
        }).ToList()
    };
    
    _logger.LogInformation("Created deactivate payload for customer: {CurrAccCode}", customer.CurrAccCode);
    return payload;
}


    private object CreateCustomerPayload(Customer customer, bool isUpdate = false)
    {
        var defaults = _nebimSettings.DefaultSettings;
        
        // DÖKÜMANA GÖRE: Doğru ModelType kullan
        var payload = new
        {
           ModelType = customer.CustomerType == CustomerTypeCode.PerakendeMusteri ? 3 : 2,
            CurrAccCode = isUpdate ? customer.CurrAccCode : (string?)null, // Update için gerekli
            CurrAccDescription = customer.CurrAccDescription,
            FirstName = customer.FirstName,
            LastName = customer.LastName,
            IdentityNum = customer.IdentityNum,
            OfficeCode = defaults.OfficeCode,
            
            // DÜZELTME: Boş WholeSalePriceGroupCode gönderme - null gönder veya hiç gönderme
            WholeSalePriceGroupCode = string.IsNullOrEmpty(defaults.WholeSalePriceGroupCode) ? null : defaults.WholeSalePriceGroupCode,
            
            CreditLimit = customer.CreditLimit,
            CurrencyCode = defaults.CurrencyCode,
            CustomerTypeCode = (int)customer.CustomerType,
            TaxNumber = customer.TaxNumber,
            
            // KRITIK DÜZELTME: TaxOffice aslında TaxOfficeCode olmalı ve kod formatında olmalı
            // Döküman sayfa 8: "TaxOfficeCode, V3'te tanımlı olan vergi dairesi kodlarından biri gönderilmelidir."
            // Örnek: "001105" gibi kod olmalı, "333Vergi Dairesi" değil
            TaxOfficeCode = "001105", // Geçici olarak bilinen bir kod kullan - sonra dinamik hale getirebiliriz
            
            MersisNum = customer.MersisNum,
            PostalAddresses = customer.Addresses.Select(a => new
            {
                a.AddressTypeCode,
                a.CountryCode,
                a.StateCode,
                a.CityCode,
                a.DistrictCode,
                a.Address
            }).ToList(),
            Communications = customer.Communications.Select(c => new
            {
                CommunicationTypeCode = (int)c.CommunicationType,
                c.CommAddress
            }).ToList()
        };
        
        _logger.LogInformation("Created customer payload with TaxOfficeCode: {TaxOfficeCode}, CustomerType: {CustomerType}", 
            "001105", payload.CustomerTypeCode, isUpdate ? "UPDATE" : "CREATE", customer.CurrAccCode ?? "NEW");
			

            
        return payload;
    }

    private async Task<NebimApiResponse<CustomerActionResponse>?> PostRequestAsync(string sessionId, object payload, bool isRetry = false)
    {
        var client = _httpClientFactory.CreateClient("NebimV3Client");
        
        var jsonPayload = JsonSerializer.Serialize(payload, new JsonSerializerOptions { WriteIndented = false });
        _logger.LogInformation("Sending to Nebim (Retry: {IsRetry}): {Payload}", isRetry, jsonPayload);
        
        try
        {
            // DÖKÜMANA GÖRE: İki yöntem deneyelim
            
            // YÖNTEM 1: JSON Body ile POST
            var jsonContent = new StringContent(jsonPayload, Encoding.UTF8, "application/json");
            var postUrl = $"/(S({sessionId}))/IntegratorService/POST";
            
            _logger.LogDebug("Trying JSON POST to: {PostUrl}", postUrl);
            var postResponse = await client.PostAsync(postUrl, jsonContent);
            var postResponseContent = await postResponse.Content.ReadAsStringAsync();
            
            if (postResponse.IsSuccessStatusCode)
            {
                _logger.LogInformation("JSON POST successful. Response: {Content}", postResponseContent);
                return await ParseNebimResponse(postResponseContent);
            }
            
            _logger.LogWarning("JSON POST failed, trying query parameter method...");
            
            // YÖNTEM 2: Query Parameter ile GET (mevcut yöntem)
            var encodedJson = HttpUtility.UrlEncode(jsonPayload);
            var getUrl = $"/(S({sessionId}))/IntegratorService/POST?json={encodedJson}";
            
            _logger.LogDebug("Trying GET with query param to: {GetUrl}", getUrl.Replace(encodedJson, "[JSON_DATA]"));
            var getResponse = await client.GetAsync(getUrl);
            var getResponseContent = await getResponse.Content.ReadAsStringAsync();
            
            _logger.LogInformation("Query param GET Response Status: {StatusCode}, Content: {Content}", 
                getResponse.StatusCode, getResponseContent);

            if (getResponse.IsSuccessStatusCode)
            {
                return await ParseNebimResponse(getResponseContent, sessionId, payload, isRetry);
            }
            else
            {
                _logger.LogError("Both POST methods failed. Last response: {StatusCode} - {Content}", 
                    getResponse.StatusCode, getResponseContent);
                return new NebimApiResponse<CustomerActionResponse> 
                { 
                    Success = false, 
                    Message = $"HTTP {getResponse.StatusCode}: {getResponseContent}" 
                };
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception during Nebim POST request");
            return new NebimApiResponse<CustomerActionResponse> 
            { 
                Success = false, 
                Message = ex.Message 
            };
        }
    }

    private async Task<NebimApiResponse<CustomerActionResponse>> ParseNebimResponse(
        string responseContent, 
        string? sessionId = null, 
        object? payload = null, 
        bool isRetry = false)
    {
        var jsonResponse = JsonSerializer.Deserialize<JsonElement>(responseContent);
        
        // İlk olarak CurrAccCode'u ara (başarılı response olabilir)
        if (jsonResponse.TryGetProperty("CurrAccCode", out var codeElement))
        {
            var currAccCode = codeElement.GetString();
            
            if (!string.IsNullOrEmpty(currAccCode))
            {
                _logger.LogInformation("SUCCESS! Customer created/updated with CurrAccCode: {Code}", currAccCode);
                
                return new NebimApiResponse<CustomerActionResponse>
                {
                    Success = true,
                    Message = "Müşteri başarıyla oluşturuldu/güncellendi",
                    Data = new CustomerActionResponse
                    {
                        CurrAccCode = currAccCode,
                        Message = "Success"
                    }
                };
            }
        }
        
        // StatusCode kontrolü - Eğer CurrAccCode yoksa hata kontrol et
        if (jsonResponse.TryGetProperty("StatusCode", out var statusCodeElement))
        {
            var statusCode = statusCodeElement.GetInt32();
            _logger.LogInformation("Nebim StatusCode: {StatusCode}", statusCode);
            
            // 400 = Başarısız, 200 = Başarılı
            if (statusCode == 400)
            {
                // Hata mesajını kontrol et
                if (jsonResponse.TryGetProperty("ExceptionMessage", out var errorElement))
                {
                    var errorMsg = errorElement.GetString();
                    if (!string.IsNullOrEmpty(errorMsg))
                    {
                        _logger.LogError("Nebim V3 POST request returned an exception: {Error}", errorMsg);
                        
                        // SESSION HATASI KONTROLÜ
                        if (!isRetry && sessionId != null && payload != null && 
                            (errorMsg.Contains("IncorrectUserNameOrPasswordException") || 
                             errorMsg.Contains("SessionExpired") || 
                             errorMsg.Contains("InvalidSession")))
                        {
                            _logger.LogWarning("Session expired or invalid, clearing session cache and retrying ONCE...");
                            _sessionId = null;
                            _sessionExpiresAt = DateTime.MinValue;
                            
                            var newSessionId = await GetSessionIdAsync();
                            if (!string.IsNullOrEmpty(newSessionId))
                            {
                                _logger.LogInformation("Retrying with new session (FINAL ATTEMPT)...");
                                return await PostRequestAsync(newSessionId, payload, isRetry: true);
                            }
                        }
                        
                        return new NebimApiResponse<CustomerActionResponse> 
                        { 
                            Success = false, 
                            Message = errorMsg 
                        };
                    }
                }
                
                // ExceptionMessage boşsa genel hata mesajı
                return new NebimApiResponse<CustomerActionResponse> 
                { 
                    Success = false, 
                    Message = "Nebim V3'te müşteri oluşturulamadı (StatusCode: 400)" 
                };
            }
            else if (statusCode == 200)
            {
                _logger.LogInformation("Nebim returned StatusCode 200 (Success) but no CurrAccCode at top level");
            }
        }
        
        // ModelType kontrolü - Eğer ModelType 2 ise başarılı customer response'u
        if (jsonResponse.TryGetProperty("ModelType", out var modelTypeElement))
        {
            var modelType = modelTypeElement.GetInt32();
            if (modelType == 2 || modelType == 3) // Customer model types
            {
                _logger.LogInformation("Received customer model response (ModelType: {ModelType})", modelType);
                
                // CurrAccCode tekrar ara (yukarıda bulunamadıysa)
                if (jsonResponse.TryGetProperty("CurrAccCode", out var code2Element))
                {
                    var currAccCode2 = code2Element.GetString();
                    if (!string.IsNullOrEmpty(currAccCode2))
                    {
                        _logger.LogInformation("SUCCESS! Found CurrAccCode in ModelType response: {Code}", currAccCode2);
                        
                        return new NebimApiResponse<CustomerActionResponse>
                        {
                            Success = true,
                            Message = "Müşteri başarıyla oluşturuldu",
                            Data = new CustomerActionResponse
                            {
                                CurrAccCode = currAccCode2,
                                Message = "Success"
                            }
                        };
                    }
                }
            }
        }
        
        // Hiçbir başarılı durum bulunamadı
        _logger.LogWarning("No success indicators found. Available properties: {Properties}", 
            string.Join(", ", jsonResponse.EnumerateObject().Select(p => p.Name)));
        
        return new NebimApiResponse<CustomerActionResponse> 
        { 
            Success = false, 
            Message = $"Beklenmeyen Nebim response formatı. Response başlangıcı: {responseContent.Substring(0, Math.Min(200, responseContent.Length))}..." 
        };
    }
}