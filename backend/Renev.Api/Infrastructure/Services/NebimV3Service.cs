// Services/NebimV3Service.cs
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;
using Renev.Api.Configuration;
using Renev.Api.Domain.Entities;
using Renev.Api.Domain.Enums;
using Renev.Api.Dtos;
using Renev.Api.Integration.NebimV3.Models;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Web;

namespace Renev.Api.Services;

public class NebimV3Service : INebimV3Service
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<NebimV3Service> _logger;
    private readonly NebimV3Settings _nebimSettings;
    private readonly IConfiguration _configuration;
    private static string? _sessionId;
    private static DateTime _sessionExpiresAt;

    public NebimV3Service(
        IHttpClientFactory httpClientFactory,
        IOptions<NebimV3Settings> nebimSettings,
        ILogger<NebimV3Service> logger,
        IConfiguration configuration)
    {
        _httpClientFactory = httpClientFactory;
        _logger = logger;
        _nebimSettings = nebimSettings.Value;
        _configuration = configuration;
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


    // Services/NebimV3Service.cs

    private object CreateCustomerPayload(Customer customer, bool isUpdate = false)
    {
        var defaults = _nebimSettings.DefaultSettings;
        var payload = new Dictionary<string, object?>();

        bool isRetail = customer.CustomerType == CustomerTypeCode.PerakendeMusteri;

        payload["ModelType"] = isRetail ? 3 : 2;

        // ÖNEMLİ: CurrAccCode SADECE TOPTAN İÇİN
        if (!isRetail)
        {
            if (isUpdate && !string.IsNullOrEmpty(customer.CurrAccCode))
            {
                payload["CurrAccCode"] = customer.CurrAccCode;
            }
            else if (!isUpdate && !string.IsNullOrEmpty(customer.CurrAccCode))
            {
                payload["CurrAccCode"] = customer.CurrAccCode;
            }
        }

        // DEBUG LOG EKLE
        _logger.LogWarning("=== CUSTOMER TYPE DEBUG ===");
        _logger.LogWarning("IsRetail: {IsRetail}", isRetail);
        _logger.LogWarning("CustomerType: {CustomerType}", customer.CustomerType);
        _logger.LogWarning("CurrAccCode in payload: {HasCode}", payload.ContainsKey("CurrAccCode"));
        if (payload.ContainsKey("CurrAccCode"))
        {
            _logger.LogWarning("CurrAccCode value: {Value}", payload["CurrAccCode"]);
        }
        _logger.LogWarning("=== END DEBUG ===");

        // Ortak alanlar
        payload["OfficeCode"] = defaults.OfficeCode;
        payload["CreditLimit"] = customer.CreditLimit;
        payload["CurrencyCode"] = defaults.CurrencyCode;

        if (isRetail)
        {
            // PERAKENDE
            payload["FirstName"] = customer.FirstName;
            payload["LastName"] = customer.LastName;
            payload["IdentityNum"] = customer.IdentityNum; // TC Kimlik
            payload["RetailSalePriceGroupCode"] = defaults.RetailSalePriceGroupCode;
            payload["CurrAccDescription"] = $"{customer.FirstName?.Trim()} {customer.LastName?.Trim()}".Trim();
        }
        else
        {
            // TOPTAN
            payload["CurrAccDescription"] = customer.CurrAccDescription;
            payload["CustomerTypeCode"] = (int)customer.CustomerType;
            payload["TaxOfficeCode"] = customer.TaxOffice;
            payload["TaxNumber"] = customer.TaxNumber;
            payload["MersisNum"] = customer.MersisNum;
            payload["IdentityNum"] = customer.IdentityNum;

            if (!string.IsNullOrEmpty(defaults.WholeSalePriceGroupCode))
            {
                payload["WholeSalePriceGroupCode"] = defaults.WholeSalePriceGroupCode;
            }
        }

        // Adresler - gereksiz değişken SİL
        payload["PostalAddresses"] = customer.Addresses
            .Where(a => !string.IsNullOrWhiteSpace(a.Address))
            .Select(a => new
            {
                AddressTypeCode = string.IsNullOrEmpty(a.AddressTypeCode) ? "2" : a.AddressTypeCode,
                CountryCode = string.IsNullOrEmpty(a.CountryCode) ? "TR" : a.CountryCode,
                StateCode = a.StateCode ?? "TR.01",
                CityCode = a.CityCode ?? "TR.34",
                DistrictCode = a.DistrictCode ?? "TR.03401",
                Address = a.Address
            }).ToList();

        // İletişim
        payload["Communications"] = customer.Communications
            .Where(c => !string.IsNullOrWhiteSpace(c.CommAddress))
            .Select(c => new
            {
                CommunicationTypeCode = (int)c.CommunicationType,
                c.CommAddress
            }).ToList();

        _logger.LogInformation("Created Nebim payload for {Action}. ModelType: {ModelType}, IsRetail: {IsRetail}, CurrAccCodeIncluded: {HasCode}",
            isUpdate ? "UPDATE" : "CREATE", payload["ModelType"], isRetail, payload.ContainsKey("CurrAccCode"));

        return payload;
    }

    private async Task<NebimApiResponse<CustomerActionResponse>?> PostRequestAsync(string sessionId, object payload, bool isRetry = false)
    {
        var client = _httpClientFactory.CreateClient("NebimV3Client");
        
        var jsonPayload = JsonSerializer.Serialize(payload, new JsonSerializerOptions { WriteIndented = false });

        _logger.LogInformation("=== NEBIM PAYLOAD DEBUG ===");
        _logger.LogInformation("Sending to Nebim (Retry: {IsRetry}):", isRetry);
        _logger.LogInformation("{Payload}", jsonPayload);
        _logger.LogInformation("=== END PAYLOAD DEBUG ===");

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

    private async Task<NebimApiResponse<CustomerActionResponse>> ParseNebimResponse(string responseContent, string? sessionId = null, object? payload = null, bool isRetry = false)
    {
        var jsonResponse = JsonSerializer.Deserialize<JsonElement>(responseContent);

        // İlk olarak CurrAccCode'u ara (başarılı response olabilir)
        if (jsonResponse.TryGetProperty("CurrAccCode", out var codeElement))
        {
            var currAccCode = codeElement.GetString();

            if (!string.IsNullOrEmpty(currAccCode))
            {
                _logger.LogInformation("SUCCESS! Customer created/updated with CurrAccCode: {Code}", currAccCode);

                var postalAddresses = new List<NebimPostalAddressDto>();

                if (jsonResponse.TryGetProperty("PostalAddresses", out var addressesElement) &&
                    addressesElement.ValueKind == JsonValueKind.Array)
                {
                    foreach (var addrElement in addressesElement.EnumerateArray())
                    {
                        if (addrElement.TryGetProperty("PostalAddressID", out var idElement))
                        {
                            var postalAddressId = ParseGuid(idElement);

                            if (postalAddressId != Guid.Empty)
                            {
                                var address = GetJsonStringValue(addrElement, "Address");
                                var addressTypeCode = GetJsonStringValue(addrElement, "AddressTypeCode");
                                var cityCode = GetJsonStringValue(addrElement, "CityCode");
                                var districtCode = GetJsonStringValue(addrElement, "DistrictCode");

                                postalAddresses.Add(new NebimPostalAddressDto(
                                    postalAddressId,
                                    address,
                                    addressTypeCode,
                                    cityCode,
                                    districtCode
                                ));

                                _logger.LogInformation(
                                    "Parsed PostalAddress: ID={PostalAddressId}, Type={Type}, Address={Address}",
                                    postalAddressId,
                                    addressTypeCode,
                                    address.Substring(0, Math.Min(30, address.Length))
                                );
                            }
                        }
                    }
                }
            
            _logger.LogInformation("Parsed {Count} postal addresses from Nebim response", postalAddresses.Count);

            return new NebimApiResponse<CustomerActionResponse>
            {
                Success = true,
                Message = "Müşteri başarıyla oluşturuldu/güncellendi",
                Data = new CustomerActionResponse
                {
                    CurrAccCode = currAccCode,
                    Message = "Success",
                    PostalAddresses = postalAddresses // ✨ Yeni alan
                }
            };
        }
    }
        // StatusCode kontrolü - Eğer CurrAccCode yoksa hata kontrol et
        if (jsonResponse.TryGetProperty("StatusCode", out var statusCodeElement))
        {
            var statusCode = statusCodeElement.GetInt32();
            _logger.LogInformation("Nebim StatusCode: {StatusCode}", statusCode);

            if (statusCode == 400)
            {
                if (jsonResponse.TryGetProperty("ExceptionMessage", out var errorElement))
                {
                    var errorMsg = errorElement.GetString();
                    if (!string.IsNullOrEmpty(errorMsg))
                    {
                        _logger.LogError("Nebim V3 POST request returned an exception: {Error}", errorMsg);

                        // SESSION HATASI KONTROLÜ - aynen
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
    
private Guid ParseGuid(JsonElement element)
    {
        if (element.ValueKind == JsonValueKind.String)
        {
            var strValue = element.GetString();
            if (Guid.TryParse(strValue, out var guid))
                return guid;
        }
        return Guid.Empty;
    }

    private string GetJsonStringValue(JsonElement element, string propertyName)
    {
        if (element.TryGetProperty(propertyName, out var prop) &&
            prop.ValueKind == JsonValueKind.String)
        {
            return prop.GetString() ?? string.Empty;
        }
        return string.Empty;
    }
    public async Task<NebimProductQueryResponseDto> RunQueryAsync(NebimProductQueryDto queryRequest)
    {
        var sessionId = await GetSessionIdAsync();
        if (string.IsNullOrEmpty(sessionId))
        {
            return new NebimProductQueryResponseDto(
                false,
                "Nebim V3 ile oturum açılamadı.",
                null
            );
        }

        var client = _httpClientFactory.CreateClient("NebimV3Client");

        try
        {
            // Nebim RunQuery payload - ModelType 32
            var payload = new
            {
                ModelType = 32,
                QueryName = queryRequest.QueryName,
                Criteria = queryRequest.Criteria ?? "",
                Skip = queryRequest.Skip,
                Take = queryRequest.Take
            };

            var jsonPayload = JsonSerializer.Serialize(payload);
            var encodedJson = HttpUtility.UrlEncode(jsonPayload);
            var url = $"/(S({sessionId}))/IntegratorService/RunQuery?json={encodedJson}";

            _logger.LogInformation("Running Nebim query: {QueryName} with criteria: {Criteria}",
                queryRequest.QueryName, queryRequest.Criteria);

            var response = await client.GetAsync(url);
            var responseContent = await response.Content.ReadAsStringAsync();

            _logger.LogDebug("Nebim RunQuery Response Status: {StatusCode}, Content: {Content}",
                response.StatusCode, responseContent);

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("Nebim RunQuery failed. Status: {StatusCode}, Response: {Content}",
                    response.StatusCode, responseContent);

                return new NebimProductQueryResponseDto(
                    false,
                    $"HTTP {response.StatusCode}: {responseContent}",
                    null
                );
            }

            // JSON response'u parse et
            var jsonDocument = JsonDocument.Parse(responseContent);
            var root = jsonDocument.RootElement;

            // Nebim array response mı yoksa error object mi kontrol et
            if (root.ValueKind == JsonValueKind.Array)
            {
                // Başarılı response - array formatında data geldi
                var dataList = new List<Dictionary<string, object>>();

                foreach (var item in root.EnumerateArray())
                {
                    var dict = new Dictionary<string, object>();
                    foreach (var property in item.EnumerateObject())
                    {
                        dict[property.Name] = property.Value.ValueKind switch
                        {
                            JsonValueKind.String => property.Value.GetString() ?? "",
                            JsonValueKind.Number => property.Value.GetDecimal(),
                            JsonValueKind.True => true,
                            JsonValueKind.False => false,
                            JsonValueKind.Null => null,
                            _ => property.Value.ToString()
                        };
                    }
                    dataList.Add(dict);
                }

                _logger.LogInformation("Nebim query successful. Returned {Count} records", dataList.Count);

                return new NebimProductQueryResponseDto(true, "Success", dataList);
            }
            else if (root.ValueKind == JsonValueKind.Object)
            {
                // Error response kontrolü
                if (root.TryGetProperty("StatusCode", out var statusCode) && statusCode.GetInt32() == 400)
                {
                    var errorMessage = root.TryGetProperty("ExceptionMessage", out var errorElement)
                        ? errorElement.GetString() ?? "Bilinmeyen hata"
                        : "Sorgu çalıştırılamadı";

                    _logger.LogError("Nebim query error: {Error}", errorMessage);
                    return new NebimProductQueryResponseDto(false, errorMessage, null);
                }

                // Tek kayıt döndüren sorgu olabilir
                var singleResult = new List<Dictionary<string, object>>();
                var dict = new Dictionary<string, object>();
                foreach (var property in root.EnumerateObject())
                {
                    dict[property.Name] = property.Value.ValueKind switch
                    {
                        JsonValueKind.String => property.Value.GetString() ?? "",
                        JsonValueKind.Number => property.Value.GetDecimal(),
                        JsonValueKind.True => true,
                        JsonValueKind.False => false,
                        JsonValueKind.Null => null,
                        _ => property.Value.ToString()
                    };
                }
                singleResult.Add(dict);

                return new NebimProductQueryResponseDto(true, "Success", singleResult);
            }

            return new NebimProductQueryResponseDto(false, "Beklenmeyen response formatı", null);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception during Nebim RunQuery");
            return new NebimProductQueryResponseDto(false, ex.Message, null);
        }
    }

    public async Task<ProductSearchResponseDto> SearchProductsAsync(ProductSearchFilterDto filter)
    {
        try
        {
            // SQL criteria oluştur
            var criteria = BuildProductSearchCriteria(filter);

            var queryRequest = new NebimProductQueryDto(
                "GetProducts", // Bu query name'i Nebim'de tanımlı olmalı
                criteria,
                filter.Skip,
                filter.Take
            );

            var response = await RunQueryAsync(queryRequest);

            if (!response.Success || response.Data == null)
            {
                _logger.LogWarning("Product search failed: {Message}", response.Message);
                return new ProductSearchResponseDto(new List<ProductListItemDto>(), 0, filter.Skip, filter.Take, false);
            }

            // Nebim data'sını DTO'ya dönüştür
            var products = response.Data.Select(MapToProductListItem).ToList();

            var hasMore = products.Count == filter.Take; // Eğer istenen kadar kayıt geldiyse daha fazla olabilir

            _logger.LogInformation("Product search completed. Found {Count} products", products.Count);

            return new ProductSearchResponseDto(products, products.Count, filter.Skip, filter.Take, hasMore);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in product search");
            return new ProductSearchResponseDto(new List<ProductListItemDto>(), 0, filter.Skip, filter.Take, false);
        }
    }

    public async Task<List<ProductAutocompleteDto>> GetProductAutocompleteAsync(string searchTerm, int maxResults = 20)
    {
        if (string.IsNullOrWhiteSpace(searchTerm) || searchTerm.Length < 2)
        {
            return new List<ProductAutocompleteDto>();
        }

        try
        {
            var criteria = $"ItemDescription LIKE '%{searchTerm.Replace("'", "''")}%' OR ItemCode LIKE '%{searchTerm.Replace("'", "''")}%'";

            var queryRequest = new NebimProductQueryDto(
                "GetProducts",
                criteria,
                0,
                maxResults
            );

            var response = await RunQueryAsync(queryRequest);

            if (!response.Success || response.Data == null)
            {
                return new List<ProductAutocompleteDto>();
            }

            return response.Data.Select(data => new ProductAutocompleteDto(
                GetStringValue(data, "ItemCode"),
                BuildDisplayName(data),
                GetStringValue(data, "ProductAtt01Desc"), // Brand
                GetStringValue(data, "ProductHierarchyLevel01"), // Category
                GetIntValue(data, "ItemDimTypeCode") > 0 // HasVariants
            )).ToList();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in product autocomplete search");
            return new List<ProductAutocompleteDto>();
        }
    }

    // Yardımcı metodlar
    private string BuildProductSearchCriteria(ProductSearchFilterDto filter)
    {
        var conditions = new List<string>();
        if (!string.IsNullOrWhiteSpace(filter.SearchTerm))
        {
            var searchTerm = filter.SearchTerm.Replace("'", "''");
            // SADECE AÇIKLAMADA ARA
            conditions.Add($"ItemDescription LIKE '%{searchTerm}%'");
        }


        return conditions.Count > 0 ? string.Join(" AND ", conditions) : "";
    }

    private ProductListItemDto MapToProductListItem(Dictionary<string, object> data)
    {
        return new ProductListItemDto(
            GetStringValue(data, "ItemCode"),
            GetStringValue(data, "ItemDescription"),
            GetStringValue(data, "ProductAtt01Desc"), // Brand
            GetStringValue(data, "ProductHierarchyLevel01"), // Category
            GetStringValue(data, "SrbDepo"), // StockQuantity
            GetStringValue(data, "ProductTypeDescription"),
            GetBoolValue(data, "IsBlocked"),
            GetIntValue(data, "ItemDimTypeCode") > 0 // HasVariants
        );
    }

    private string BuildDisplayName(Dictionary<string, object> data)
    {
        var code = GetStringValue(data, "ItemCode");
        var description = GetStringValue(data, "ItemDescription");
        var brand = GetStringValue(data, "ProductAtt01Desc");

        var displayName = $"{code} - {description}";
        if (!string.IsNullOrWhiteSpace(brand))
        {
            displayName += $" - {brand}";
        }

        return displayName;
    }

    // JSON data'dan değer çekme yardımcı metodları
    private string GetStringValue(Dictionary<string, object> data, string key)
    {
        return data.TryGetValue(key, out var value) ? value?.ToString() ?? "" : "";
    }

    private int GetIntValue(Dictionary<string, object> data, string key)
    {
        if (data.TryGetValue(key, out var value))
        {
            return value switch
            {
                int intValue => intValue,
                decimal decValue => (int)decValue,
                string strValue when int.TryParse(strValue, out var parsed) => parsed,
                _ => 0
            };
        }
        return 0;
    }

    private bool GetBoolValue(Dictionary<string, object> data, string key)
    {
        if (data.TryGetValue(key, out var value))
        {
            return value switch
            {
                bool boolValue => boolValue,
                string strValue when bool.TryParse(strValue, out var parsed) => parsed,
                int intValue => intValue != 0,
                decimal decValue => decValue != 0,
                _ => false
            };
        }
        return false;
    }


    public async Task<NebimGenericResponseDto> RunProcedureAsync(NebimProcedureRequestDto procRequest)
    {
        var sessionId = await GetSessionIdAsync();
        if (string.IsNullOrEmpty(sessionId))
        {
            return new NebimGenericResponseDto(
                false,
                "Nebim V3 ile oturum açılamadı.",
                null
            );
        }

        var client = _httpClientFactory.CreateClient("NebimV3Client");

        try
        {
            // PHP'deki gibi RunProc endpoint'i - ModelType yok
            var payload = new
            {
                ProcName = procRequest.ProcName,
                Parameters = procRequest.Parameters.Select(p => new
                {
                    Name = p.Key,
                    Value = p.Value
                }).ToList()
            };

            var jsonPayload = JsonSerializer.Serialize(payload);
            var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");
            var url = $"/(S({sessionId}))/IntegratorService/RunProc";

            _logger.LogInformation("Running Nebim SP: {ProcName} with {ParamCount} parameters",
                procRequest.ProcName, procRequest.Parameters.Count);
            _logger.LogDebug("SP Payload: {Payload}", jsonPayload);

            var response = await client.PostAsync(url, content);
            var responseContent = await response.Content.ReadAsStringAsync();

            _logger.LogDebug("Nebim RunProc Response Status: {StatusCode}",
                response.StatusCode);

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("Nebim RunProc failed. Status: {StatusCode}, Response: {Content}",
                    response.StatusCode, responseContent);

                return new NebimGenericResponseDto(
                    false,
                    $"HTTP {response.StatusCode}: {responseContent}",
                    null
                );
            }

            // Parse response
            var jsonDocument = JsonDocument.Parse(responseContent);
            var root = jsonDocument.RootElement;

            // Array response (normal durum)
            if (root.ValueKind == JsonValueKind.Array)
            {
                var dataList = new List<Dictionary<string, object>>();

                foreach (var item in root.EnumerateArray())
                {
                    var dict = new Dictionary<string, object>();
                    foreach (var property in item.EnumerateObject())
                    {
                        dict[property.Name] = property.Value.ValueKind switch
                        {
                            JsonValueKind.String => property.Value.GetString() ?? "",
                            JsonValueKind.Number => property.Value.GetDecimal(),
                            JsonValueKind.True => true,
                            JsonValueKind.False => false,
                            JsonValueKind.Null => DBNull.Value,
                            _ => property.Value.ToString()
                        };
                    }
                    dataList.Add(dict);
                }

                _logger.LogInformation("Nebim SP successful. Returned {Count} records", dataList.Count);
                return new NebimGenericResponseDto(true, "Success", dataList);
            }

            // Error object response
            if (root.ValueKind == JsonValueKind.Object)
            {
                if (root.TryGetProperty("StatusCode", out var statusCode) && statusCode.GetInt32() == 400)
                {
                    var errorMessage = root.TryGetProperty("ExceptionMessage", out var errorElement)
                        ? errorElement.GetString() ?? "Bilinmeyen hata"
                        : "SP çalıştırılamadı";

                    _logger.LogError("Nebim SP error: {Error}", errorMessage);
                    return new NebimGenericResponseDto(false, errorMessage, null);
                }
            }

            return new NebimGenericResponseDto(false, "Beklenmeyen response formatı", null);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception during Nebim RunProc");
            return new NebimGenericResponseDto(false, ex.Message, null);
        }
    }
    // ============= ORDER OPERATIONS =============

    public async Task<NebimOrderResponseDto> CreateOrderInNebimAsync(NebimOrderRequestDto orderRequest)
    {
        var sessionId = await GetSessionIdAsync();
        if (string.IsNullOrEmpty(sessionId))
        {
            return new NebimOrderResponseDto(
                false,
                "Nebim V3 ile oturum açılamadı.",
                null,
                null,
                new List<string> { "Session oluşturulamadı" }
            );
        }

        var client = _httpClientFactory.CreateClient("NebimV3Client");

        try
        {
            // Nebim payload oluştur
            var payload = new
            {
                ModelType = orderRequest.ModelType,
                CustomerCode = orderRequest.CustomerCode ?? "",  // Null kontrolü
                OrderDate = orderRequest.OrderDate,
                OfficeCode = orderRequest.OfficeCode ?? "M",
                WarehouseCode = orderRequest.WarehouseCode ?? "M",
                StoreCode = orderRequest.StoreCode, // null olabilir
                DeliveryCompanyCode = orderRequest.DeliveryCompanyCode ?? "", // Boş string
                ShipmentMethodCode = orderRequest.ShipmentMethodCode,
                IsCompleted = orderRequest.IsCompleted,
                IsSalesViaInternet = orderRequest.IsSalesViaInternet,
                DocumentNumber = orderRequest.DocumentNumber ?? "",
                Description = orderRequest.Description ?? "",

                // ⚠️ ÖNEMLİ: Guid'i string'e çevir
                ShippingPostalAddressID = orderRequest.ShippingPostalAddressID,
                BillingPostalAddressID = orderRequest.BillingPostalAddressID,

                Lines = orderRequest.Lines.Select(l => new
                {
                    ColorCode = l.ColorCode ?? "",
                    ItemCode = l.ItemCode ?? "",
                    ItemDim1Code = l.ItemDim1Code ?? "",
                    UsedBarcode = l.UsedBarcode ?? "",
                    Qty1 = l.Qty1,
                    LDisRate1 = l.LDisRate1,
                    PriceVI = l.PriceVI, 
                    LineDescription = l.LineDescription ?? ""
                }).ToList(),

                Discounts = orderRequest.Discounts,
                Payments = orderRequest.Payments
            };

            var jsonOptions = new JsonSerializerOptions
            {
                DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
                WriteIndented = true
            };

            var jsonPayload = JsonSerializer.Serialize(orderRequest, jsonOptions);

            _logger.LogWarning("=== GÖNDERILEN NEBIM ORDER PAYLOAD ===");
            _logger.LogWarning("{Payload}", jsonPayload);
            _logger.LogWarning("=== END PAYLOAD ===");
            _logger.LogInformation("Creating order in Nebim V3. ModelType: {ModelType}", orderRequest.ModelType);

            var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");
            var url = $"/(S({sessionId}))/IntegratorService/POST";

            var response = await client.PostAsync(url, content);
            var responseContent = await response.Content.ReadAsStringAsync();

            _logger.LogInformation("RAW NEBIM RESPONSE: {Content}", responseContent);

            _logger.LogInformation("Nebim Order Response Status: {StatusCode}", response.StatusCode);
            _logger.LogDebug("Nebim Order Response: {Content}", responseContent);

            if (!response.IsSuccessStatusCode)
            {
                return new NebimOrderResponseDto(
                    false,
                    $"HTTP {response.StatusCode}: {responseContent}",
                    null,
                    null,
                    new List<string> { responseContent }
                );
            }

            // Response'u parse et
            var jsonResponse = JsonSerializer.Deserialize<JsonElement>(responseContent);

            // Başarılı mı kontrol et
            if (jsonResponse.TryGetProperty("StatusCode", out var statusCode))
            {
                var code = statusCode.GetInt32();

                if (code == 400)
                {
                    var errorMsg = jsonResponse.TryGetProperty("ExceptionMessage", out var err)
                        ? err.GetString()
                        : "Bilinmeyen hata";

                    _logger.LogError("Nebim order creation failed: {Error}", errorMsg);

                    return new NebimOrderResponseDto(
                        false,
                        errorMsg ?? "Sipariş oluşturulamadı",
                        null,
                        null,
                        new List<string> { errorMsg ?? "Bilinmeyen hata" }
                    );
                }
            }

            // Sipariş numarasını çıkar (başarılı response'ta olmalı)
            string? orderNumber = null;
            string? nebimOrderId = null;

            // 1. ÖNCELİK: Nebim'in oluşturduğu gerçek sipariş numarasını al (OrderNumber)
            if (jsonResponse.TryGetProperty("OrderNumber", out var orderNumElement) && orderNumElement.ValueKind == JsonValueKind.String)
            {
                orderNumber = orderNumElement.GetString();
                _logger.LogInformation("Successfully parsed 'OrderNumber' from Nebim response: {NebimOrderNumber}", orderNumber);
            }
            // 2. Fallback: Eğer 'OrderNumber' yoksa, gönderdiğimiz 'DocumentNumber'ı al (bu istenmeyen durum)
            else if (jsonResponse.TryGetProperty("DocumentNumber", out var docNumElement) && docNumElement.ValueKind == JsonValueKind.String)
            {
                orderNumber = docNumElement.GetString();
                _logger.LogWarning("'OrderNumber' not found in response, falling back to 'DocumentNumber'.");
            }

            // Nebim'in sipariş için atadığı benzersiz ID'yi al (HeaderID)
            if (jsonResponse.TryGetProperty("HeaderID", out var headerIdElement) && headerIdElement.ValueKind == JsonValueKind.String)
            {
                nebimOrderId = headerIdElement.GetString();
                _logger.LogInformation("Successfully parsed 'HeaderID' from Nebim response: {NebimHeaderID}", nebimOrderId);
            }

            if (string.IsNullOrEmpty(orderNumber))
            {
                _logger.LogError("Nebim order created but NO order number ('OrderNumber' or 'DocumentNumber') returned. Response: {Response}",
                    responseContent.Substring(0, Math.Min(500, responseContent.Length)));
            }

            // DTO'yu doğru verilerle doldurarak döndür
            return new NebimOrderResponseDto(
                true,
                "Sipariş başarıyla oluşturuldu",
                orderNumber,      // <-- Artık doğru değer (örn: "1-WS-2-13") burada olacak
                nebimOrderId,     // <-- Nebim'in HeaderID'si
                null
            );
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception during Nebim order creation");
            return new NebimOrderResponseDto(
                false,
                ex.Message,
                null,
                null,
                new List<string> { ex.Message }
            );
        }
    }

    /// <summary>
    /// Müşterinin PostalAddress ID'lerini Nebim veritabanından çeker
    /// </summary>
    public async Task<List<NebimPostalAddressDto>> GetCustomerPostalAddressesAsync(string currAccCode)
    {
        if (string.IsNullOrWhiteSpace(currAccCode))
        {
            _logger.LogWarning("CurrAccCode is null or empty, cannot fetch postal addresses");
            return new List<NebimPostalAddressDto>();
        }

        var addresses = new List<NebimPostalAddressDto>();
        var connectionString = _configuration.GetConnectionString("NebimConnection");

        if (string.IsNullOrEmpty(connectionString))
        {
            _logger.LogError("NebimConnection string is not configured!");
            return addresses;
        }

        try
        {
            using var connection = new SqlConnection(connectionString);
            await connection.OpenAsync();

            var sql = @"
                SELECT 
                    PostalAddressID,
                    Address,
                    AddressTypeCode,
                    CityCode,
                    DistrictCode,
                    CountryCode
                FROM prCurrAccPostalAddress WITH(NOLOCK)
                WHERE CurrAccCode = @CurrAccCode
                  AND IsBlocked = 0
                ORDER BY AddressTypeCode";

            using var command = new SqlCommand(sql, connection);
            command.Parameters.AddWithValue("@CurrAccCode", currAccCode);

            using var reader = await command.ExecuteReaderAsync();

            while (await reader.ReadAsync())
            {
                var postalAddressId = reader.GetGuid(reader.GetOrdinal("PostalAddressID"));
                var address = reader.IsDBNull(reader.GetOrdinal("Address"))
                    ? string.Empty
                    : reader.GetString(reader.GetOrdinal("Address"));
                var addressTypeCode = reader.IsDBNull(reader.GetOrdinal("AddressTypeCode"))
                    ? string.Empty
                    : reader.GetString(reader.GetOrdinal("AddressTypeCode"));
                var cityCode = reader.IsDBNull(reader.GetOrdinal("CityCode"))
                    ? null
                    : reader.GetString(reader.GetOrdinal("CityCode"));
                var districtCode = reader.IsDBNull(reader.GetOrdinal("DistrictCode"))
                    ? null
                    : reader.GetString(reader.GetOrdinal("DistrictCode"));

                addresses.Add(new NebimPostalAddressDto(
                    postalAddressId,
                    address,
                    addressTypeCode,
                    cityCode,
                    districtCode
                ));
            }

            _logger.LogInformation(
                "Found {Count} postal addresses for customer {CurrAccCode} in Nebim database",
                addresses.Count,
                currAccCode
            );

            return addresses;
        }
        catch (SqlException sqlEx)
        {
            _logger.LogError(sqlEx,
                "SQL error while fetching postal addresses for customer {CurrAccCode}",
                currAccCode);
            return addresses;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex,
                "Error fetching postal addresses for customer {CurrAccCode}",
                currAccCode);
            return addresses;
        }
    }

    // Services/NebimV3Service.cs - ParseNebimOrderResponse metodunu düzelt

   
}