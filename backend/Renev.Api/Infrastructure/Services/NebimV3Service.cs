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

    // ============= OTURUM YÖNETİMİ =============

    private async Task<string?> GetSessionIdAsync()
    {
        if (!string.IsNullOrEmpty(_sessionId) && _sessionExpiresAt > DateTime.UtcNow.AddHours(3))
        {
            _logger.LogDebug("Using existing session: {SessionId}", _sessionId);
            return _sessionId;
        }

        _logger.LogInformation("Creating a new Nebim V3 session using JSON body method...");
        var client = _httpClientFactory.CreateClient("NebimV3Client");

        try
        {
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
                _sessionExpiresAt = DateTime.UtcNow.AddHours(3).AddMinutes(_nebimSettings.SessionTimeoutMinutes);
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

    // ============= ÖDEME FİŞİ METODLARI (130, 145, 99, 91, 160) =============

    // DÜZELTİLDİ: Artık NebimPaymentResponse döndürüyor
    public async Task<NebimApiResponse<NebimPaymentResponse>> CreateChequeAsync(NebimChequeRequest request)
    {
        var sessionId = await GetSessionIdAsync();
        if (string.IsNullOrEmpty(sessionId))
        {
            // DÜZELTİLDİ: Dönüş tipi
            return new NebimApiResponse<NebimPaymentResponse>
            {
                Success = false,
                Message = "Nebim V3 ile oturum açılamadı."
            };
        }

        var client = _httpClientFactory.CreateClient("NebimV3Client");

        try
        {
            var jsonOptions = new JsonSerializerOptions { DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull };
            var jsonPayload = JsonSerializer.Serialize(request, jsonOptions);
            _logger.LogInformation("Creating Nebim Cheque (Model 130). Payload: {Payload}", jsonPayload);

            var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");
            var url = $"/(S({sessionId}))/IntegratorService/POST";

            var response = await client.PostAsync(url, content);
            var responseContent = await response.Content.ReadAsStringAsync();

            _logger.LogInformation("Nebim Cheque Response: {Response}", responseContent);

            if (!response.IsSuccessStatusCode)
            {
                // DÜZELTİLDİ: Dönüş tipi
                return new NebimApiResponse<NebimPaymentResponse>
                {
                    Success = false,
                    Message = $"HTTP {response.StatusCode}: {responseContent}"
                };
            }

            // DÜZELTİLDİ: Yeni genel parser'ı kullan
            return ParseNebimPaymentResponse(responseContent);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception during Nebim cheque creation");
            // DÜZELTİLDİ: Dönüş tipi
            return new NebimApiResponse<NebimPaymentResponse>
            {
                Success = false,
                Message = ex.Message
            };
        }
    }

    // DÜZELTİLDİ: Artık NebimPaymentResponse döndürüyor
    public async Task<NebimApiResponse<NebimPaymentResponse>> CreatePromissoryNoteAsync(NebimPromissoryNoteRequest request)
    {
        var sessionId = await GetSessionIdAsync();
        if (string.IsNullOrEmpty(sessionId))
        {
            // DÜZELTİLDİ: Dönüş tipi
            return new NebimApiResponse<NebimPaymentResponse>
            {
                Success = false,
                Message = "Nebim V3 ile oturum açılamadı."
            };
        }

        var client = _httpClientFactory.CreateClient("NebimV3Client");

        try
        {
            var jsonOptions = new JsonSerializerOptions { DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull };
            var jsonPayload = JsonSerializer.Serialize(request, jsonOptions);
            _logger.LogInformation("Creating Nebim Promissory Note (Model 145). Payload: {Payload}", jsonPayload);

            var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");
            var url = $"/(S({sessionId}))/IntegratorService/POST";

            var response = await client.PostAsync(url, content);
            var responseContent = await response.Content.ReadAsStringAsync();

            _logger.LogInformation("Nebim Promissory Note Response: {Response}", responseContent);

            if (!response.IsSuccessStatusCode)
            {
                // DÜZELTİLDİ: Dönüş tipi
                return new NebimApiResponse<NebimPaymentResponse>
                {
                    Success = false,
                    Message = $"HTTP {response.StatusCode}: {responseContent}"
                };
            }

            // DÜZELTİLDİ: Yeni genel parser'ı kullan
            return ParseNebimPaymentResponse(responseContent);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception during Nebim promissory note creation");
            // DÜZELTİLDİ: Dönüş tipi
            return new NebimApiResponse<NebimPaymentResponse>
            {
                Success = false,
                Message = ex.Message
            };
        }
    }

      public async Task<NebimApiResponse<NebimPaymentResponse>> CreateChequeTransactionAsync(NebimChequeTransactionRequest request)
    {
        var sessionId = await GetSessionIdAsync();
        if (string.IsNullOrEmpty(sessionId))
        {
            return new NebimApiResponse<NebimPaymentResponse>
            {
                Success = false,
                Message = "Nebim V3 ile oturum açılamadı."
            };
        }

        var client = _httpClientFactory.CreateClient("NebimV3Client");

        try
        {
            var jsonOptions = new JsonSerializerOptions { DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull };
            var jsonPayload = JsonSerializer.Serialize(request, jsonOptions);
            _logger.LogInformation("Creating Nebim Cheque/Note Transaction (Model 131). Payload: {Payload}", jsonPayload);

            var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");
            var url = $"/(S({sessionId}))/IntegratorService/POST";

            var response = await client.PostAsync(url, content);
            var responseContent = await response.Content.ReadAsStringAsync();

            _logger.LogInformation("Nebim Cheque/Note Transaction Response: {Response}", responseContent);

            if (!response.IsSuccessStatusCode)
            {
                return new NebimApiResponse<NebimPaymentResponse>
                {
                    Success = false,
                    Message = $"HTTP {response.StatusCode}: {responseContent}"
                };
            }

            return ParseNebimPaymentResponse(responseContent);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception during Nebim cheque/note transaction creation");
            return new NebimApiResponse<NebimPaymentResponse>
            {
                Success = false,
                Message = ex.Message
            };
        }
    }
    /// <summary>
    /// Nebim V3'e Nakit Tahsilat Fişi (ModelType 99) gönderir.
    /// </summary>
    public async Task<NebimApiResponse<NebimPaymentResponse>> CreateCashPaymentAsync(NebimCashPaymentRequest request)
    {
        var sessionId = await GetSessionIdAsync();
        if (string.IsNullOrEmpty(sessionId))
        {
            return new NebimApiResponse<NebimPaymentResponse> { Success = false, Message = "Nebim V3 ile oturum açılamadı." };
        }

        var client = _httpClientFactory.CreateClient("NebimV3Client");
        try
        {
            var jsonOptions = new JsonSerializerOptions { DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull };
            var jsonPayload = JsonSerializer.Serialize(request, jsonOptions);

            _logger.LogInformation("Creating Nebim Cash Payment (Model 99). Payload: {Payload}", jsonPayload);

            var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");
            var url = $"/(S({sessionId}))/IntegratorService/POST";

            var response = await client.PostAsync(url, content);
            var responseContent = await response.Content.ReadAsStringAsync();

            _logger.LogInformation("Nebim Cash Payment Response: {Response}", responseContent);

            if (!response.IsSuccessStatusCode)
            {
                return new NebimApiResponse<NebimPaymentResponse>
                {
                    Success = false,
                    Message = $"HTTP {response.StatusCode}: {responseContent}",
                    RawResponse = responseContent
                };
            }

            return ParseNebimPaymentResponse(responseContent);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception during Nebim cash payment creation");
            return new NebimApiResponse<NebimPaymentResponse>
            {
                Success = false,
                Message = ex.Message,
                RawResponse = ex.ToString()
            };
        }
    }

    /// <summary>
    /// Nebim V3'e Kredi Kartı Tahsilat Fişi (ModelType 91) gönderir.
    /// </summary>
    public async Task<NebimApiResponse<NebimPaymentResponse>> CreateCreditCardPaymentAsync(NebimCreditCardPaymentRequest request)
    {
        var sessionId = await GetSessionIdAsync();
        if (string.IsNullOrEmpty(sessionId))
        {
            return new NebimApiResponse<NebimPaymentResponse> { Success = false, Message = "Nebim V3 ile oturum açılamadı." };
        }

        var client = _httpClientFactory.CreateClient("NebimV3Client");
        try
        {
            var jsonOptions = new JsonSerializerOptions { DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull };
            var jsonPayload = JsonSerializer.Serialize(request, jsonOptions);

            _logger.LogInformation("Creating Nebim Credit Card Payment (Model 91). Payload: {Payload}", jsonPayload);

            var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");
            var url = $"/(S({sessionId}))/IntegratorService/POST";

            var response = await client.PostAsync(url, content);
            var responseContent = await response.Content.ReadAsStringAsync();

            _logger.LogInformation("Nebim Credit Card Payment Response: {Response}", responseContent);

            if (!response.IsSuccessStatusCode)
            {
                return new NebimApiResponse<NebimPaymentResponse>
                {
                    Success = false,
                    Message = $"HTTP {response.StatusCode}: {responseContent}",
                    RawResponse = responseContent
                };
            }

            return ParseNebimPaymentResponse(responseContent);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception during Nebim credit card payment creation");
            return new NebimApiResponse<NebimPaymentResponse>
            {
                Success = false,
                Message = ex.Message,
                RawResponse = ex.ToString()
            };
        }
    }

    /// <summary>
    /// Nebim V3'e Banka Tahsilat Fişi (ModelType 160) gönderir.
    /// </summary>
    public async Task<NebimApiResponse<NebimPaymentResponse>> CreateBankTransferAsync(NebimBankTransferRequest request)
    {
        var sessionId = await GetSessionIdAsync();
        if (string.IsNullOrEmpty(sessionId))
        {
            return new NebimApiResponse<NebimPaymentResponse> { Success = false, Message = "Nebim V3 ile oturum açılamadı." };
        }

        var client = _httpClientFactory.CreateClient("NebimV3Client");
        try
        {
            var jsonOptions = new JsonSerializerOptions { DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull };
            var jsonPayload = JsonSerializer.Serialize(request, jsonOptions);

            _logger.LogInformation("Creating Nebim Bank Transfer (Model 160). Payload: {Payload}", jsonPayload);

            var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");
            var url = $"/(S({sessionId}))/IntegratorService/POST";

            var response = await client.PostAsync(url, content);
            var responseContent = await response.Content.ReadAsStringAsync();

            _logger.LogInformation("Nebim Bank Transfer Response: {Response}", responseContent);

            if (!response.IsSuccessStatusCode)
            {
                return new NebimApiResponse<NebimPaymentResponse>
                {
                    Success = false,
                    Message = $"HTTP {response.StatusCode}: {responseContent}",
                    RawResponse = responseContent
                };
            }

            return ParseNebimPaymentResponse(responseContent);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception during Nebim bank transfer creation");
            return new NebimApiResponse<NebimPaymentResponse>
            {
                Success = false,
                Message = ex.Message,
                RawResponse = ex.ToString()
            };
        }
    }


    /// <summary>
    /// Nebim Ödeme Fişi (91, 99, 160, 130, 145) yanıtlarını işleyen GENEL yardımcı metot.
    /// </summary>
    private NebimApiResponse<NebimPaymentResponse> ParseNebimPaymentResponse(string responseContent)
    {
        try
        {
            var jsonResponse = JsonSerializer.Deserialize<JsonElement>(responseContent);

            // 1. Hata Kontrolü (ExceptionMessage)
            if (jsonResponse.TryGetProperty("StatusCode", out var statusCodeEl) && statusCodeEl.GetInt32() == 400)
            {
                var errorMsg = "Bilinmeyen Nebim Hatası (StatusCode 400)";
                if (jsonResponse.TryGetProperty("ExceptionMessage", out var err))
                {
                    errorMsg = err.GetString();
                }

                _logger.LogError("Nebim payment creation failed: {Error}", errorMsg);
                return new NebimApiResponse<NebimPaymentResponse>
                {
                    Success = false,
                    Message = errorMsg,
                    RawResponse = responseContent
                };
            }

            // 2. Başarı Kontrolü (HeaderID,  ChequeID)
            string? headerId = null;
            if (jsonResponse.TryGetProperty("HeaderID", out var headerIdEl))
                headerId = headerIdEl.GetString();

      
            string? series = null;
            if (jsonResponse.TryGetProperty("Series", out var seriesEl))
                series = seriesEl.GetString();

            string? seriesNumber = null;
            if (jsonResponse.TryGetProperty("SeriesNumber", out var seriesNumEl))
                seriesNumber = seriesNumEl.GetString();

            // Çek/Senet için
            // Çek/Senet için (ID'yi ChequeCode veya ChequeID'den al)
            string? chequeId = null;
            if (jsonResponse.TryGetProperty("ChequeCode", out var codeEl) && codeEl.ValueKind == JsonValueKind.String)
                chequeId = codeEl.GetString();
            else if (jsonResponse.TryGetProperty("ChequeID", out var idEl) && idEl.ValueKind == JsonValueKind.String)
                chequeId = idEl.GetString();

            string? chequeCode = null;
            if (jsonResponse.TryGetProperty("ChequeCode", out var codeEli))
                chequeCode = codeEl.GetString();

            // Eğer ana ID'lerden biri (HeaderID,  ChequeID) geldiyse başarılı say
            if (!string.IsNullOrEmpty(headerId) | !string.IsNullOrEmpty(chequeId) || !string.IsNullOrEmpty(chequeCode))
            {
                // Loglamaya ChequeCode'u da ekleyelim
                _logger.LogInformation("Nebim payment created successfully. HeaderID: {HeaderID}, ChequeID: {ChequeID}, ChequeCode: {ChequeCode}",
                    headerId,  chequeId, chequeCode);

                return new NebimApiResponse<NebimPaymentResponse>
                {
                    Success = true,
                    Message = "Ödeme fişi başarıyla oluşturuldu",
                    Data = new NebimPaymentResponse
                    {
                        HeaderID = headerId,
                    
                        Series = series,
                        SeriesNumber = seriesNumber,
                        ChequeID = chequeId,
                        ChequeCode = chequeCode
                    },
                    RawResponse = responseContent
                };
            }

            _logger.LogWarning("Nebim response was 'Success' but required fields (HeaderID,  ChequeID) were missing. Raw: {Raw}", responseContent);
            return new NebimApiResponse<NebimPaymentResponse>
            {
                Success = false,
                Message = "Fiş oluşturuldu ancak Nebim'den fiş numarası/ID alınamadı.",
                RawResponse = responseContent
            };
        }
        catch (JsonException jsonEx)
        {
            _logger.LogError(jsonEx, "Failed to parse Nebim payment response JSON.");
            return new NebimApiResponse<NebimPaymentResponse>
            {
                Success = false,
                Message = "Nebim'den gelen yanıt (JSON) okunamadı.",
                RawResponse = responseContent
            };
        }
    }



    // ============= WAYBILL (İRSALİYE) METHODS =============
    
    public async Task<NebimApiResponse<NebimWaybillResponse>> CreateWaybillAsync(NebimWaybillRequest request)
    {
        var sessionId = await GetSessionIdAsync();
        if (string.IsNullOrEmpty(sessionId))
        {
            return new NebimApiResponse<NebimWaybillResponse> { Success = false, Message = "Nebim V3 ile oturum açılamadı." };
        }

        var client = _httpClientFactory.CreateClient("NebimV3Client");
        try
        {
            var jsonOptions = new JsonSerializerOptions { DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull };
            var jsonPayload = JsonSerializer.Serialize(request, jsonOptions);

            _logger.LogInformation("Creating Nebim Waybill (Model 52). Payload: {Payload}", jsonPayload);

            var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");
            var url = $"/(S({sessionId}))/IntegratorService/POST";

            var response = await client.PostAsync(url, content);
            var responseContent = await response.Content.ReadAsStringAsync();

            _logger.LogInformation("Nebim Waybill Response: {Response}", responseContent);

            if (!response.IsSuccessStatusCode)
            {
                return new NebimApiResponse<NebimWaybillResponse>
                {
                    Success = false,
                    Message = $"HTTP {response.StatusCode}: {responseContent}",
                    RawResponse = responseContent
                };
            }

            return ParseNebimWaybillResponse(responseContent);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception during Nebim waybill creation");
            return new NebimApiResponse<NebimWaybillResponse>
            {
                Success = false,
                Message = ex.Message,
                RawResponse = ex.ToString()
            };
        }
    }

    public async Task<NebimApiResponse<NebimWaybillResponse>> CreateWholesaleWaybillAsync(NebimWholesaleWaybillRequest request)
    {
        var sessionId = await GetSessionIdAsync();
        if (string.IsNullOrEmpty(sessionId))
        {
            return new NebimApiResponse<NebimWaybillResponse> { Success = false, Message = "Nebim V3 ile oturum açılamadı." };
        }

        var client = _httpClientFactory.CreateClient("NebimV3Client");
        try
        {
            var jsonOptions = new JsonSerializerOptions { DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull };
            var jsonPayload = JsonSerializer.Serialize(request, jsonOptions);

            _logger.LogInformation("Creating Nebim Wholesale Waybill (Model 60). Payload: {Payload}", jsonPayload);

            var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");
            var url = $"/(S({sessionId}))/IntegratorService/POST";

            var response = await client.PostAsync(url, content);
            var responseContent = await response.Content.ReadAsStringAsync();

            _logger.LogInformation("Nebim Wholesale Waybill Response: {Response}", responseContent);

            if (!response.IsSuccessStatusCode)
            {
                return new NebimApiResponse<NebimWaybillResponse>
                {
                    Success = false,
                    Message = $"HTTP {response.StatusCode}: {responseContent}",
                    RawResponse = responseContent
                };
            }

            return ParseNebimWaybillResponse(responseContent);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception during Nebim wholesale waybill creation");
            return new NebimApiResponse<NebimWaybillResponse>
            {
                Success = false,
                Message = ex.Message,
                RawResponse = ex.ToString()
            };
        }
    }

    private NebimApiResponse<NebimWaybillResponse> ParseNebimWaybillResponse(string responseContent)
    {
        try
        {
            var jsonResponse = JsonSerializer.Deserialize<JsonElement>(responseContent);
            
             // 1. Check for Error
            if (jsonResponse.TryGetProperty("StatusCode", out var statusCodeEl) && statusCodeEl.GetInt32() == 400)
            {
                var errorMsg = "Bilinmeyen Nebim Hatası (StatusCode 400)";
                if (jsonResponse.TryGetProperty("ExceptionMessage", out var err))
                    errorMsg = err.GetString();
                else if (jsonResponse.TryGetProperty("Message", out var msg))
                    errorMsg = msg.GetString();
                
                return new NebimApiResponse<NebimWaybillResponse>
                {
                    Success = false,
                    Message = errorMsg,
                    RawResponse = responseContent
                };
            }

            // 2. Check for Success (HeaderID and ShippingNumber)
            string? headerId = null;
             if (jsonResponse.TryGetProperty("HeaderID", out var headerIdEl))
                headerId = headerIdEl.GetString();

            string? shippingNumber = null;
            if (jsonResponse.TryGetProperty("ShippingNumber", out var shipNumEl))
                shippingNumber = shipNumEl.GetString();

             if (!string.IsNullOrEmpty(headerId))
            {
                _logger.LogInformation("Waybill created. ID: {HeaderID}, No: {No}", headerId, shippingNumber);
                return new NebimApiResponse<NebimWaybillResponse>
                {
                    Success = true,
                    Message = "İrsaliye başarıyla oluşturuldu.",
                    Data = new NebimWaybillResponse
                    {
                        HeaderID = headerId,
                        ShippingNumber = shippingNumber ?? ""
                    },
                    RawResponse = responseContent
                };
            }
            
            return new NebimApiResponse<NebimWaybillResponse>
            {
                Success = false,
                Message = "İrsaliye oluşturuldu ancak ID alınamadı.",
                RawResponse = responseContent
            };
        }
        catch (JsonException ex)
        {
             return new NebimApiResponse<NebimWaybillResponse>
            {
                Success = false,
                Message = "JSON Parse Hatası: " + ex.Message,
                RawResponse = responseContent
            };
        }
    }

    // ============= MÜŞTERİ METODLARI =============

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

        var payload = CreateDeactivatePayload(customer);
        return await PostRequestAsync(sessionId, payload, isRetry: false);
    }

    private object CreateDeactivatePayload(Customer customer)
    {
        var defaults = _nebimSettings.DefaultSettings;

        var payload = new
        {
            ModelType = customer.CustomerType == CustomerTypeCode.PerakendeMusteri ? 3 : 2,
            CurrAccCode = customer.CurrAccCode,
            IsActive = false, // Müşteriyi pasif yap
            CurrAccDescription = $"[PASIF] {customer.CurrAccDescription}",

            // Diğer mevcut bilgiler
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
        var payload = new Dictionary<string, object?>();

        bool isRetail = customer.CustomerType == CustomerTypeCode.PerakendeMusteri;

        payload["ModelType"] = isRetail ? 3 : 2;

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

        // Ortak alanlar
        payload["OfficeCode"] = defaults.OfficeCode;
        payload["CreditLimit"] = customer.CreditLimit;
        payload["CurrencyCode"] = defaults.CurrencyCode;

        if (isRetail)
        {
            payload["FirstName"] = customer.FirstName;
            payload["LastName"] = customer.LastName;
            payload["IdentityNum"] = customer.IdentityNum; // TC Kimlik
            payload["RetailSalePriceGroupCode"] = defaults.RetailSalePriceGroupCode;
            payload["CurrAccDescription"] = $"{customer.FirstName?.Trim()} {customer.LastName?.Trim()}".Trim();
        }
        else
        {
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

            _logger.LogWarning("JSON POST failed (Status: {StatusCode}), trying query parameter method...", postResponse.StatusCode);

            // YÖNTEM 2: Query Parameter ile GET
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
                                    postalAddressId, address, addressTypeCode, cityCode, districtCode
                                ));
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
                        PostalAddresses = postalAddresses
                    }
                };
            }
        }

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
        }

        _logger.LogWarning("No success indicators found (CurrAccCode or StatusCode 400). Raw: {Raw}", responseContent.Substring(0, Math.Min(200, responseContent.Length)));
        return new NebimApiResponse<CustomerActionResponse>
        {
            Success = false,
            Message = $"Beklenmeyen Nebim response formatı."
        };
    }

    // ============= SORGULAMA METODLARI =============

    public async Task<NebimProductQueryResponseDto> RunQueryAsync(NebimProductQueryDto queryRequest)
    {
        var sessionId = await GetSessionIdAsync();
        if (string.IsNullOrEmpty(sessionId))
        {
            return new NebimProductQueryResponseDto(false, "Nebim V3 ile oturum açılamadı.", null);
        }

        var client = _httpClientFactory.CreateClient("NebimV3Client");

        try
        {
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

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("Nebim RunQuery failed. Status: {StatusCode}, Response: {Content}",
                    response.StatusCode, responseContent);
                return new NebimProductQueryResponseDto(false, $"HTTP {response.StatusCode}: {responseContent}", null);
            }

            var jsonDocument = JsonDocument.Parse(responseContent);
            var root = jsonDocument.RootElement;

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
                            _ => property.Value.ToString() ?? ""
                        };
                    }
                    dataList.Add(dict);
                }
                _logger.LogInformation("Nebim query successful. Returned {Count} records", dataList.Count);
                return new NebimProductQueryResponseDto(true, "Success", dataList);
            }
            else if (root.ValueKind == JsonValueKind.Object)
            {
                if (root.TryGetProperty("StatusCode", out var statusCode) && statusCode.GetInt32() == 400)
                {
                    var errorMessage = root.TryGetProperty("ExceptionMessage", out var errorElement)
                        ? errorElement.GetString() ?? "Bilinmeyen hata"
                        : "Sorgu çalıştırılamadı";
                    _logger.LogError("Nebim query error: {Error}", errorMessage);
                    return new NebimProductQueryResponseDto(false, errorMessage, null);
                }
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
            var criteria = BuildProductSearchCriteria(filter);
            var queryRequest = new NebimProductQueryDto("GetProducts", criteria, filter.Skip, filter.Take);
            var response = await RunQueryAsync(queryRequest);

            if (!response.Success || response.Data == null)
            {
                _logger.LogWarning("Product search failed: {Message}", response.Message);
                return new ProductSearchResponseDto(new List<ProductListItemDto>(), 0, filter.Skip, filter.Take, false);
            }

            var products = response.Data.Select(MapToProductListItem).ToList();
            var hasMore = products.Count == filter.Take;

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
            var queryRequest = new NebimProductQueryDto("GetProducts", criteria, 0, maxResults);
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
             GetIntValue(data, "ItemDimTypeCode") > 0,
             0, // StockQty (Bu metod stok dönmüyor)
             0, // SalePrice (Bu metod fiyat dönmüyor)

             // --- EKLENEN KISIM ---
             GetStringValue(data, "ProductAtt01"), // ProductGroupCode
             GetStringValue(data, "ProductAtt05")  // ModelCode
         )).ToList();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in product autocomplete search");
            return new List<ProductAutocompleteDto>();
        }
    }

    public async Task<NebimGenericResponseDto> RunProcedureAsync(NebimProcedureRequestDto procRequest)
    {
        var sessionId = await GetSessionIdAsync();
        if (string.IsNullOrEmpty(sessionId))
        {
            return new NebimGenericResponseDto(false, "Nebim V3 ile oturum açılamadı.", null);
        }

        var client = _httpClientFactory.CreateClient("NebimV3Client");

        try
        {
            var payload = new
            {
                ProcName = procRequest.ProcName,
                Parameters = procRequest.Parameters.Select(p => new { Name = p.Key, Value = p.Value }).ToList()
            };

            var jsonPayload = JsonSerializer.Serialize(payload);
            var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");
            var url = $"/(S({sessionId}))/IntegratorService/RunProc";

            _logger.LogInformation("Running Nebim SP: {ProcName} with {ParamCount} parameters",
                procRequest.ProcName, procRequest.Parameters.Count);
            _logger.LogDebug("SP Payload: {Payload}", jsonPayload);

            var response = await client.PostAsync(url, content);
            var responseContent = await response.Content.ReadAsStringAsync();

            _logger.LogDebug("Nebim RunProc Response Status: {StatusCode}", response.StatusCode);

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("Nebim RunProc failed. Status: {StatusCode}, Response: {Content}",
                    response.StatusCode, responseContent);
                return new NebimGenericResponseDto(false, $"HTTP {response.StatusCode}: {responseContent}", null);
            }

            var jsonDocument = JsonDocument.Parse(responseContent);
            var root = jsonDocument.RootElement;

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
                            _ => property.Value.ToString() ?? ""
                        };
                    }
                    dataList.Add(dict);
                }
                _logger.LogInformation("Nebim SP successful. Returned {Count} records", dataList.Count);
                return new NebimGenericResponseDto(true, "Success", dataList);
            }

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

    // Nebimde müşteri arama

    // NebimV3Service.cs içindeki SearchNebimCustomersAsync metodunu bununla değiştir:

    public async Task<List<NebimCustomerDto>> SearchNebimCustomersAsync(string searchTerm)
    {
        // 1. Parametre kontrolü - Boş ise boş string olarak gönder (SP tümünü/ilk N taneyi dönebilir)
        if (searchTerm == null) searchTerm = "";
        // string.IsNullOrWhiteSpace kontrolünü kaldırıyoruz ki boş aramada da sonuç dönsün

        // 2. Prosedür isteğini hazırla
        // SQL tarafında SP adını ne koyduysan aynısı olmalı (örn: sp_Renev_CustomerSearch)
        var procRequest = new NebimProcedureRequestDto(
            "sp_Renev_CustomerSearch",
            new Dictionary<string, object>
            {
            { "Search", searchTerm }
            }
        );

        // 3. Mevcut RunProcedureAsync metodunu çağır (Session yönetimi vs. orada zaten var)
        var response = await RunProcedureAsync(procRequest);

        // 4. Yanıtı Kontrol Et
        if (!response.Success || response.Data == null)
        {
            _logger.LogWarning("Customer search returned no data or failed. Message: {Message}", response.Message);
            return new List<NebimCustomerDto>();
        }

        // 5. Yanıtı (Dictionary) senin DTO'na çevir
        // Helper metodlarını (GetStringValue, GetDecimal vb.) kullanarak güvenli dönüşüm yapıyoruz.
        var customers = response.Data.Select(row => new NebimCustomerDto
        {
            CurrAccCode = GetStringValue(row, "CurrAccCode"),
            CurrAccDescription = GetStringValue(row, "CurrAccDescription"),
            OfficeCode = GetStringValue(row, "OfficeCode"),
            CreditLimit = GetDecimalValue(row, "CreditLimit"),
            Email = GetStringValue(row, "Email"),
            Phone = GetStringValue(row, "Phone") 
        }).ToList();

        _logger.LogInformation("Customer search found {Count} records via Nebim Integrator.", customers.Count);

        return customers;
    }

    // 2. Müşteriye Ait Depoları Çekme
    public async Task<List<NebimWarehouseDto>> GetCustomerWarehousesAsync(string currAccCode)
    {
        // 1. Parametre kontrolü
        if (string.IsNullOrWhiteSpace(currAccCode))
        {
            return new List<NebimWarehouseDto>();
        }

        // 2. Prosedür isteğini hazırla
        var procRequest = new NebimProcedureRequestDto(
            "sp_Renev_GetCustomerWarehouses", // SQL'de oluşturduğun SP adı
            new Dictionary<string, object>
            {
            { "CurrAccCode", currAccCode }
            }
        );

        // 3. Integrator servisine istek at
        var response = await RunProcedureAsync(procRequest);

        // 4. Hata kontrolü
        if (!response.Success || response.Data == null)
        {
            _logger.LogWarning("Warehouse fetch returned no data or failed. Message: {Message}", response.Message);
            return new List<NebimWarehouseDto>();
        }

        // 5. Gelen veriyi DTO'ya çevir
        var warehouses = response.Data.Select(row => new NebimWarehouseDto
        {
            WarehouseCode = GetStringValue(row, "WarehouseCode"),
            WarehouseDescription = GetStringValue(row, "WarehouseDescription")
            // SQL'de ISNULL kullandığımız için burada ekstra kontrol yapmaya gerek kalmadı
        }).ToList();

        _logger.LogInformation("Fetched {Count} warehouses for customer {Customer}", warehouses.Count, currAccCode);

        return warehouses;
    }

    public async Task<NebimFetchedOrderDto?> GetOrderDetailsFromNebimAsync(string orderNumber)
    {
        if (string.IsNullOrWhiteSpace(orderNumber)) return null;

        _logger.LogInformation("Fetching order details from Nebim for Order: {OrderNumber}", orderNumber);

        var procRequest = new NebimProcedureRequestDto("sp_Renev_GetOrderDetails", new Dictionary<string, object> { { "OrderNumber", orderNumber } });

        var response = await RunProcedureAsync(procRequest);
        if (!response.Success || response.Data == null || !response.Data.Any())
        {
             _logger.LogWarning("GetOrderDetailsFromNebimAsync: No data found or error for order {OrderNumber}. Message: {Message}", orderNumber, response.Message);
             return null;
        }

        var firstRow = response.Data.First();
        var result = new NebimFetchedOrderDto
        {
            HeaderId = GetStringValue(firstRow, "HeaderID"),
            OrderNumber = GetStringValue(firstRow, "OrderNumber"),
            Lines = response.Data.Select(row => new NebimFetchedOrderLineDto
            {
                LineId = GetStringValue(row, "LineID"),
                ItemCode = GetStringValue(row, "ItemCode"),
                Qty = GetDecimalValue(row, "Qty1"),
                ShippedQty = GetDecimalValue(row, "ShippedQty1"),
                Barcode = GetStringValue(row, "UsedBarcode"),
                LineDescription = GetStringValue(row, "LineDescription")
            }).ToList()
        };
        
        _logger.LogInformation("Fetched {LineCount} lines for order {OrderNumber} from Nebim.", result.Lines.Count, orderNumber);
        return result;
    }

    // ============= FATURA / SİPARİŞ METODLARI =============


    public async Task<NebimOrderResponseDto> CreateOrderInNebimAsync(NebimOrderRequestDto orderRequest)
    {
        var sessionId = await GetSessionIdAsync();
        if (string.IsNullOrEmpty(sessionId))
        {
            return new NebimOrderResponseDto(false, "Nebim V3 ile oturum açılamadı.", null, null, new List<string> { "Session oluşturulamadı" });
        }

        var client = _httpClientFactory.CreateClient("NebimV3Client");

        try
        {
            var jsonOptions = new JsonSerializerOptions
            {
                DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
                WriteIndented = true
            };
            var jsonPayload = JsonSerializer.Serialize(orderRequest, jsonOptions);

            _logger.LogWarning("=== GÖNDERILEN NEBIM ORDER PAYLOAD ===");
            _logger.LogWarning("{Payload}", jsonPayload);
            _logger.LogWarning("=== END PAYLOAD ===");

            var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");
            var url = $"/(S({sessionId}))/IntegratorService/POST";

            var response = await client.PostAsync(url, content);
            var responseContent = await response.Content.ReadAsStringAsync();

            _logger.LogInformation("RAW NEBIM ORDER RESPONSE: {Content}", responseContent);

            if (!response.IsSuccessStatusCode)
            {
                return new NebimOrderResponseDto(false, $"HTTP {response.StatusCode}: {responseContent}", null, null, new List<string> { responseContent });
            }

            var jsonResponse = JsonSerializer.Deserialize<JsonElement>(responseContent);

            if (jsonResponse.TryGetProperty("StatusCode", out var statusCode))
            {
                if (statusCode.GetInt32() == 400)
                {
                    var errorMsg = jsonResponse.TryGetProperty("ExceptionMessage", out var err) ? err.GetString() : "Bilinmeyen hata";
                    _logger.LogError("Nebim order creation failed: {Error}", errorMsg);
                    return new NebimOrderResponseDto(false, errorMsg ?? "Sipariş oluşturulamadı", null, null, new List<string> { errorMsg ?? "Bilinmeyen hata" });
                }
            }

            // -------------------------------------------------------------
            // FIX: NEBIM V3 ÖZEL DESERIALIZATION (SÖZLEŞMELİ SİPARİŞ - MODEL 5)
            // -------------------------------------------------------------
            // Nebim V3, normal siparişlerde de Data objesi İÇİNDE DEĞİL
            // direkt ROOT objesinde döndürüyor olabilir.
            // Örnek: {"OrderNumber":"...", "HeaderID":"...", ...}
            // -------------------------------------------------------------

            string? orderNumber = null;
            // FIX: Önce OrderNumber'ı kontrol et (Dolu gelme ihtimali daha yüksek)
            if (jsonResponse.TryGetProperty("OrderNumber", out var orderNumElement) && orderNumElement.ValueKind == JsonValueKind.String)
            {
                orderNumber = orderNumElement.GetString();
            }

            // Eğer OrderNumber boşsa DocumentNumber'a bak
            if (string.IsNullOrWhiteSpace(orderNumber) && 
                jsonResponse.TryGetProperty("DocumentNumber", out var docNumElement) && 
                docNumElement.ValueKind == JsonValueKind.String)
            {
                orderNumber = docNumElement.GetString();
            }

            string? nebimOrderId = null;
            if (jsonResponse.TryGetProperty("HeaderID", out var headerIdElement) && headerIdElement.ValueKind == JsonValueKind.String)
                nebimOrderId = headerIdElement.GetString();

            if (string.IsNullOrEmpty(orderNumber))
            {
                _logger.LogError("Nebim order created but NO order number returned. Response: {Response}", responseContent.Substring(0, Math.Min(500, responseContent.Length)));
            }

            return new NebimOrderResponseDto(true, "Sipariş başarıyla oluşturuldu", orderNumber, nebimOrderId, null);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception during Nebim order creation");
            return new NebimOrderResponseDto(false, ex.Message, null, null, new List<string> { ex.Message });
        }
    }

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
                    PostalAddressID, Address, AddressTypeCode, 
                    CityCode, DistrictCode, CountryCode
                FROM prCurrAccPostalAddress WITH(NOLOCK)
                WHERE CurrAccCode = @CurrAccCode AND IsBlocked = 0
                ORDER BY AddressTypeCode";

            using var command = new SqlCommand(sql, connection);
            command.Parameters.AddWithValue("@CurrAccCode", currAccCode);

            using var reader = await command.ExecuteReaderAsync();

            while (await reader.ReadAsync())
            {
                addresses.Add(new NebimPostalAddressDto(
                    reader.GetGuid(reader.GetOrdinal("PostalAddressID")),
                    reader.IsDBNull(reader.GetOrdinal("Address")) ? string.Empty : reader.GetString(reader.GetOrdinal("Address")),
                    reader.IsDBNull(reader.GetOrdinal("AddressTypeCode")) ? string.Empty : reader.GetString(reader.GetOrdinal("AddressTypeCode")),
                    reader.IsDBNull(reader.GetOrdinal("CityCode")) ? null : reader.GetString(reader.GetOrdinal("CityCode")),
                    reader.IsDBNull(reader.GetOrdinal("DistrictCode")) ? null : reader.GetString(reader.GetOrdinal("DistrictCode"))
                ));
            }

            _logger.LogInformation("Found {Count} postal addresses for customer {CurrAccCode} in Nebim database", addresses.Count, currAccCode);
            return addresses;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error fetching postal addresses for customer {CurrAccCode}", currAccCode);
            return addresses;
        }
    }

    // 1. SÖZLEŞME KRİTERLERİNE GÖRE ÜRÜN ÇEKME (INTEGRATOR METHOD)
    public async Task<List<ProductAutocompleteDto>> GetProductsByContractCriteriaAsync(List<ProductContractCriteriaDto> criteriaList, string searchTerm = "", string warehouseCode = "1-1-1")
    {
        // LOG BAŞLANGIÇ
        _logger.LogInformation(">>> GetProductsByContractCriteriaAsync STARTED <<<");
        _logger.LogInformation("Parameters -> SearchTerm: '{Search}', Warehouse: '{Wh}', CriteriaCount: {Count}",
            searchTerm, warehouseCode, criteriaList?.Count ?? 0);

        // 1. Validasyon
        if (criteriaList == null || !criteriaList.Any())
        {
            _logger.LogWarning("CriteriaList is empty or null. Returning empty list.");
            return new List<ProductAutocompleteDto>();
        }

        // 2. JSON Serialize
        var jsonCriteria = JsonSerializer.Serialize(criteriaList);

        // JSON verisinin doğru oluştuğundan emin olmak için logluyoruz
        _logger.LogDebug("Serialized Criteria JSON: {Json}", jsonCriteria);

        // 3. Prosedür İsteğini Hazırla
        var procRequest = new NebimProcedureRequestDto(
            "sp_Renev_GetProductsByContract",
            new Dictionary<string, object>
            {
            { "CriteriaJson", jsonCriteria },
            { "Search", searchTerm ?? "" },
            { "WarehouseCode", warehouseCode }
            }
        );

        // 4. İstek At
        _logger.LogInformation("Calling RunProcedureAsync for sp_Renev_GetProductsByContract...");
        var response = await RunProcedureAsync(procRequest);

        // Yanıt Kontrolü ve Detaylı Hata Loglama
        if (!response.Success)
        {
            _logger.LogError("!!! NEBIM SP ERROR !!!");
            _logger.LogError("Message: {Message}", response.Message);

            // Eğer data null değilse ama success false ise datayı da görelim (nadir durum)
            if (response.Data != null)
            {
                _logger.LogError("Partial Data content: {Data}", JsonSerializer.Serialize(response.Data));
            }

            return new List<ProductAutocompleteDto>();
        }

        if (response.Data == null)
        {
            _logger.LogWarning("Nebim response was Success=true but Data is NULL.");
            return new List<ProductAutocompleteDto>();
        }

        _logger.LogInformation("Nebim SP returned {RowCount} rows. Starting mapping...", response.Data.Count);

        // 5. Mapping (Try-Catch ekliyoruz ki mapping hatası olursa anlayalım)
        var products = new List<ProductAutocompleteDto>();

        try
        {
            products = response.Data.Select(row => new ProductAutocompleteDto(
                GetStringValue(row, "ItemCode"),
                GetStringValue(row, "ItemDescription"),
                GetStringValue(row, "ProductAtt01Desc"),
                GetStringValue(row, "ProductHierarchyLevel01"),
                GetIntValue(row, "ItemDimTypeCode") > 0,
                GetDecimalValue(row, "StockQty"),
                GetDecimalValue(row, "SalePrice"),
                GetStringValue(row, "ProductAtt01"),
                GetStringValue(row, "ProductAtt05"),
                GetStringValue(row, "Barcode")
            )).ToList();

            _logger.LogInformation("Mapping completed successfully. Returning {Count} products.", products.Count);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "!!! MAPPING ERROR !!! Error while converting Nebim Dictionary to ProductAutocompleteDto.");
            // İlk satırı loglayıp hangi veride patladığını görelim
            if (response.Data.Any())
            {
                _logger.LogError("Sample Row Data: {Row}", JsonSerializer.Serialize(response.Data.First()));
            }
            throw; // Hatayı yukarı fırlat veya boş liste dön
        }

        return products;
    }

    // Helper for DataReader 
    private string GetStringValueFromReader(SqlDataReader reader, string colName)
    {
        return reader.IsDBNull(reader.GetOrdinal(colName)) ? "" : reader.GetString(reader.GetOrdinal(colName));
    }
    private int GetIntValueFromReader(SqlDataReader reader, string colName)
    {
        return reader.IsDBNull(reader.GetOrdinal(colName)) ? 0 : reader.GetByte(reader.GetOrdinal(colName)); // ItemDimTypeCode genelde tinyint(byte) olur
    }


    // 2. MAĞAZA SİPARİŞİ (MODEL 11) GÖNDERME
    public async Task<NebimApiResponse<NebimStoreOrderResponse>> CreateStoreOrderAsync(NebimStoreOrderRequest request)
    {
        var sessionId = await GetSessionIdAsync();
        if (string.IsNullOrEmpty(sessionId))
        {
            return new NebimApiResponse<NebimStoreOrderResponse> { Success = false, Message = "Nebim V3 oturumu açılamadı." };
        }

        var client = _httpClientFactory.CreateClient("NebimV3Client");
        try
        {
            var jsonOptions = new JsonSerializerOptions { DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull };
            var jsonPayload = JsonSerializer.Serialize(request, jsonOptions);

            _logger.LogInformation("Sending Store Order (Model 11). Payload: {Payload}", jsonPayload);

            var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");
            var url = $"/(S({sessionId}))/IntegratorService/POST";

            var response = await client.PostAsync(url, content);
            var responseContent = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                return new NebimApiResponse<NebimStoreOrderResponse>
                {
                    Success = false,
                    Message = $"HTTP {response.StatusCode}: {responseContent}",
                    RawResponse = responseContent
                };
            }

            // -------------------------------------------------------------
            // FIX: NEBIM V3 ÖZEL DESERIALIZATION (MODEL 11)
            // -------------------------------------------------------------
            // Nebim V3, Model 11 (Store Order) için Data objesi İÇİNDE DEĞİL
            // direkt ROOT objesinde döndürüyor.
            // Örnek: {"OrderNumber":"1-CS-2-1138", "HeaderID":"...", ...}
            // -------------------------------------------------------------
            
            var jsonResponse = JsonSerializer.Deserialize<JsonElement>(responseContent);
            _logger.LogInformation("Store Order Response Raw: {Response}", responseContent);

            // Başarılıysa HeaderID ve DocumentNumber döner
            string? headerId = null;
            if (jsonResponse.TryGetProperty("HeaderID", out var headerIdEl)) 
                headerId = headerIdEl.GetString();

            string? docNum = null;
            // FIX: Önce OrderNumber'ı kontrol et (Dolu gelme ihtimali daha yüksek)
            // Nebim bazen hem DocumentNumber="" hem OrderNumber="123" dönüyor.
            // Eski kod else-if ile DocumentNumber'a takılıp OrderNumber'ı kaçırıyordu.
            if (jsonResponse.TryGetProperty("OrderNumber", out var orderNumEl) && orderNumEl.ValueKind == JsonValueKind.String)
            {
                docNum = orderNumEl.GetString();
            }

            // Eğer OrderNumber boşsa DocumentNumber'a bak
            if (string.IsNullOrWhiteSpace(docNum) &&
                jsonResponse.TryGetProperty("DocumentNumber", out var docNumEl) && 
                docNumEl.ValueKind == JsonValueKind.String)
            {
                docNum = docNumEl.GetString();
            }

            return new NebimApiResponse<NebimStoreOrderResponse>
            {
                Success = true,
                Message = "Mağaza siparişi başarıyla oluşturuldu.",
                Data = new NebimStoreOrderResponse { HeaderID = headerId, DocumentNumber = docNum }
            };
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception during store order creation");
            return new NebimApiResponse<NebimStoreOrderResponse> { Success = false, Message = ex.Message };
        }
    }

    // ============= TEST METODU =============

    public async Task<string> SendRawJsonToNebimAsync(Dictionary<string, object> payload)
    {
        var sessionId = await GetSessionIdAsync();
        if (string.IsNullOrEmpty(sessionId))
        {
            _logger.LogError("[RAW TEST] Nebim V3 ile oturum açılamadı.");
            return "{\"success\": false, \"message\": \"Nebim V3 ile oturum açılamadı.\"}";
        }

        var client = _httpClientFactory.CreateClient("NebimV3Client");

        try
        {
            var jsonPayload = JsonSerializer.Serialize(payload);
            _logger.LogWarning("[RAW TEST] Nebim'e GÖNDERİLEN HAM JSON: {Payload}", jsonPayload);

            var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");
            var url = $"/(S({sessionId}))/IntegratorService/POST";

            var response = await client.PostAsync(url, content);
            var responseContent = await response.Content.ReadAsStringAsync();

            _logger.LogWarning("[RAW TEST] Nebim'den GELEN HAM YANIT (Status: {StatusCode}): {Response}",
                response.StatusCode, responseContent);

            return responseContent;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[RAW TEST] Nebim'e gönderme sırasında kritik hata oluştu.");
            return $"{{\"success\": false, \"message\": \"Exception: {ex.Message}\"}}";
        }
    }

    // ============= GENEL YARDIMCI METODLAR =============

    private Guid ParseGuid(JsonElement element)
    {
        if (element.ValueKind == JsonValueKind.String)
        {
            if (Guid.TryParse(element.GetString(), out var guid))
                return guid;
        }
        return Guid.Empty;
    }

    private string GetJsonStringValue(JsonElement element, string propertyName)
    {
        if (element.TryGetProperty(propertyName, out var prop) && prop.ValueKind == JsonValueKind.String)
        {
            return prop.GetString() ?? string.Empty;
        }
        return string.Empty;
    }



    private int GetIntValue<T>(IDictionary<string, T> data, string key)
    {
        if (data.TryGetValue(key, out var val) && val is object value)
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

    private bool GetBoolValue<T>(IDictionary<string, T> data, string key)
    {
        if (data.TryGetValue(key, out var val) && val is object value)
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

    private string BuildProductSearchCriteria(ProductSearchFilterDto filter)
    {
        var conditions = new List<string>();
        if (!string.IsNullOrWhiteSpace(filter.SearchTerm))
        {
            var searchTerm = filter.SearchTerm.Replace("'", "''");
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
    public async Task<NebimStockResult> GetProductStockAsync(string itemCode, string? colorCode = null, string? itemDim1Code = null, string? warehouseCode = null, string? lotCode = null)
    {
        warehouseCode ??= _nebimSettings.DefaultSettings.DefaultWarehouseCode;

        try
        {
            var query = $@"
                SELECT 
                    ISNULL(SUM(Qty1 - ResQty1), 0) as AvailableStock, 
                    ISNULL(SUM(ResQty1), 0) as ReservedStock 
                FROM trInventory WITH(NOLOCK)
                WHERE ItemCode = '{itemCode}' 
                AND WarehouseCode = '{warehouseCode}'
            ";

            if (!string.IsNullOrEmpty(colorCode))
                query += $" AND ColorCode = '{colorCode}'";
            
            if (!string.IsNullOrEmpty(itemDim1Code))
                query += $" AND ItemDim1Code = '{itemDim1Code}'";

            // YENİ: Lot (Seri No) Filtresi
            if (!string.IsNullOrEmpty(lotCode))
                query += $" AND LotCode = '{lotCode}'";

            var sessionId = await GetSessionIdAsync();
             if (string.IsNullOrEmpty(sessionId)) return new NebimStockResult { Success = false, Message = "Oturum açılamadı" };

             var client = _httpClientFactory.CreateClient("NebimV3Client");
             var content = new StringContent(JsonSerializer.Serialize(new { CustomQuery = query }), Encoding.UTF8, "application/json");
             var response = await client.PostAsync($"/(S({sessionId}))/IntegratorService/ExecuteQuery", content);
             
             if (response.IsSuccessStatusCode)
             {
                 var responseContent = await response.Content.ReadAsStringAsync();
                 var jsonResponse = JsonSerializer.Deserialize<Dictionary<string, object>>(responseContent);
                 
                 if (jsonResponse != null && jsonResponse.TryGetValue("Table", out var tableObj))
                 {
                      var rows = JsonSerializer.Deserialize<List<Dictionary<string, object>>>(tableObj.ToString()!);
                      if (rows != null && rows.Any())
                      {
                          var row = rows.First();
                          var avail = GetDecimalValue(row, "AvailableStock");
                          var res = GetDecimalValue(row, "ReservedStock");
                          return new NebimStockResult { Success = true, AvailableStock = (double)avail, ReservedStock = (double)res };
                      }
                 }
                 return new NebimStockResult { Success = true, AvailableStock = 0, ReservedStock = 0 };
             }
             else
             {
                 return new NebimStockResult { Success = false, Message = $"HTTP Error: {response.StatusCode}" };
             }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Stock check error");
            return new NebimStockResult { Success = false, Message = ex.Message };
        }
    }
    // ============= BATCH SYNC METODLARI =============

    public async Task<List<NebimStockDto>> GetBatchStockAsync(string warehouseCode)
    {
        try 
        {
            var sql = $@"
                SELECT 
                    ItemCode,
                    ISNULL(SUM(Qty1 - ResQty1), 0) as AvailableStock,
                    ISNULL(SUM(ResQty1), 0) as ReservedStock
                FROM trInventory WITH(NOLOCK)
                WHERE WarehouseCode = '{warehouseCode}'
                GROUP BY ItemCode
                HAVING SUM(Qty1) > 0 OR SUM(ResQty1) > 0
            ";

            var sessionId = await GetSessionIdAsync();
            if (string.IsNullOrEmpty(sessionId)) return new List<NebimStockDto>();

            var client = _httpClientFactory.CreateClient("NebimV3Client");
            var content = new StringContent(JsonSerializer.Serialize(new { CustomQuery = sql }), Encoding.UTF8, "application/json");
            var response = await client.PostAsync($"/(S({sessionId}))/IntegratorService/ExecuteQuery", content);

             if (response.IsSuccessStatusCode)
             {
                 var responseContent = await response.Content.ReadAsStringAsync();
                 var jsonResponse = JsonSerializer.Deserialize<Dictionary<string, object>>(responseContent);
                 
                 if (jsonResponse != null && jsonResponse.TryGetValue("Table", out var tableObj))
                 {
                      var rows = JsonSerializer.Deserialize<List<Dictionary<string, object>>>(tableObj.ToString()!);
                      if (rows != null)
                      {
                          return rows.Select(r => new NebimStockDto
                          {
                              ItemCode = GetStringValue(r, "ItemCode"),
                              AvailableStock = GetDecimalValue(r, "AvailableStock"),
                              ReservedStock = GetDecimalValue(r, "ReservedStock")
                          }).ToList();
                      }
                 }
             }
             else
             {
                 var errData = await response.Content.ReadAsStringAsync();
                _logger.LogError("GetBatchStockAsync failed. HTTP {Status} - {Content}. URL: {Url}", response.StatusCode, errData, $"/(S({sessionId}))/IntegratorService/ExecuteQuery");
             }
             return new List<NebimStockDto>();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Batch Stock Fetch Error");
            return new List<NebimStockDto>();
        }
    }

    public async Task<List<NebimBalanceDto>> GetBatchCustomerBalancesAsync()
    {
        try 
        {
            // Nebim'de bakiye hesaplama karmaşık olabilir. 
            // Burada prCurrAcc tablosundaki standart alanları veya bir View'ı kullanacağız.
            // Örnek: CreditLimit ve RiskBalance (Genelde hesaplanmış alan veya ayrı tablo)
            // Basitlik için CreditLimit alıyoruz. Gerçek bakiye için "trCurrAccTransaction" toplamı gerekebilir,
            // fakat performans için "prCurrAcc" üzerindeki kümülatif alanları (varsa) tercih ederiz.
            // Varsayım: prCurrAcc tablosunda "CreditLimit" var. Bakiye için sp_Renev_GetCustomerFinancialStatus mantığını toplu çalıştıran bir sorgu.
            
            // Eğer Nebim'de hazır bir "CurrentBalance" kolonu yoksa, bunu hesaplamak zor olabilir.
            // Şimdilik CreditLimit çekiyoruz. Bakiye için ayrı bir View olması önerilir.
            
            var sql = @"
                SELECT 
                    CurrAccCode,
                    CreditLimit,
                    0 as Balance -- TODO: Gerçek bakiye için View eklenmeli
                FROM prCurrAcc WITH(NOLOCK)
                WHERE CurrAccTypeCode IN (1, 2, 3, 4, 5) -- Müşteri tipleri
                AND IsBlocked = 0
            ";

            var sessionId = await GetSessionIdAsync();
            if (string.IsNullOrEmpty(sessionId)) return new List<NebimBalanceDto>();

            var client = _httpClientFactory.CreateClient("NebimV3Client");
            var content = new StringContent(JsonSerializer.Serialize(new { CustomQuery = sql }), Encoding.UTF8, "application/json");
            var response = await client.PostAsync($"/(S({sessionId}))/IntegratorService/ExecuteQuery", content);

             if (response.IsSuccessStatusCode)
             {
                 var responseContent = await response.Content.ReadAsStringAsync();
                 var jsonResponse = JsonSerializer.Deserialize<Dictionary<string, object>>(responseContent);
                 
                 if (jsonResponse != null && jsonResponse.TryGetValue("Table", out var tableObj))
                 {
                      var rows = JsonSerializer.Deserialize<List<Dictionary<string, object>>>(tableObj.ToString()!);
                      if (rows != null)
                      {
                          return rows.Select(r => new NebimBalanceDto
                          {
                              CurrAccCode = GetStringValue(r, "CurrAccCode"),
                              CreditLimit = GetDecimalValue(r, "CreditLimit"),
                              Balance = GetDecimalValue(r, "Balance")
                          }).ToList();
                      }
                 }
             }
             else
             {
                  var errData = await response.Content.ReadAsStringAsync();
                _logger.LogError("GetBatchCustomerBalancesAsync failed. HTTP {Status} - {Content}. URL: {Url}", response.StatusCode, errData, $"/(S({sessionId}))/IntegratorService/ExecuteQuery");
             }
             return new List<NebimBalanceDto>();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Batch Balance Fetch Error");
            return new List<NebimBalanceDto>();
        }
    }

    public async Task<FinancialStatusDto> GetCustomerFinancialStatusAsync(string currAccCode)
    {
        try
        {
            // SP: sp_Renev_GetCustomerFinancialStatus
            // Parametreler: @CurrAccCode, @CurrAccTypeCode (Opsiyonel)
            var procRequest = new NebimProcedureRequestDto(
                "sp_Renev_GetCustomerFinancialStatus",
                new Dictionary<string, object> 
                { 
                    { "CurrAccCode", currAccCode },
                    { "CurrAccTypeCode", null } // Null göndererek SP'nin bulmasını sağlıyoruz
                }
            );

            var response = await RunProcedureAsync(procRequest);

            if (response.Success && response.Data != null && response.Data.Any())
            {
                var row = response.Data.First();

                // SP Çıktıları:
                // CustomerCode, CustomerName, TotalDebit, TotalCredit, CurrentBalance, CreditLimit, RemainingLimit
                
                var balance = GetDecimalValue(row, "CurrentBalance");
                var totalDebit = GetDecimalValue(row, "TotalDebit");
                var totalCredit = GetDecimalValue(row, "TotalCredit");
                var limit = GetDecimalValue(row, "CreditLimit");
                var remainingLimit = GetDecimalValue(row, "RemainingLimit");
                
                return new FinancialStatusDto(
                    GetStringValue(row, "CustomerCode"),
                    GetStringValue(row, "CustomerName"),
                    GetStringValue(row, "Email"),
                    GetStringValue(row, "Phone"),
                    balance,
                    totalDebit,
                    totalCredit,
                    limit,
                    remainingLimit,
                    limit, // Risk Limiti (Şimdilik Kredi Limiti ile aynı)
                    balance, // Risk Bakiyesi (Şimdilik Güncel Bakiye)
                    0, // UnclosedInvoicesTotal (SP'ye eklenirse buraya map edilir)
                    DateTime.Now, // LastMovementDate (SP'ye eklenirse map edilir)
                    new List<FinancialMovementDto>()
                );
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting financial status for {CurrAccCode}", currAccCode);
        }

        return new FinancialStatusDto(currAccCode, "Bilinmiyor (Hata)", null, null, 0, 0, 0, 0, 0, 0, 0, 0, null, null);
    }
    
    private DateTime? TryGetDateTime<T>(IDictionary<string, T> data, string key)
    {
        if (data.TryGetValue(key, out var val) && val != null)
        {
             if (val is DateTime dt) return dt;
             if (DateTime.TryParse(val.ToString(), out var parsed)) return parsed;
        }
        return null;
    }
    
    private decimal GetDecimalValue<T>(IDictionary<string, T> data, string key)
    {
        if (data == null) return 0;
        
        // Key checking (case-insensitive for safety)
        var pair = data.FirstOrDefault(x => x.Key.Equals(key, StringComparison.OrdinalIgnoreCase));
        if (pair.Key == null) return 0; // Not found

        var value = pair.Value;
        if (value == null) return 0;

        if (value is decimal d) return d;
        if (value is double db) return (decimal)db;
        if (value is int i) return (decimal)i;
        if (value is long l) return (decimal)l;
        if (decimal.TryParse(value.ToString(), out var parsed)) return parsed;

        return 0;
    }

    private string GetStringValue<T>(IDictionary<string, T> data, string key)
    {
        if (data == null) return string.Empty;

         // Key checking (case-insensitive)
        var pair = data.FirstOrDefault(x => x.Key.Equals(key, StringComparison.OrdinalIgnoreCase));
        if (pair.Key == null) return string.Empty;

        return pair.Value?.ToString() ?? string.Empty;
    }
    public async Task<NebimFetchedWaybillDto?> GetWaybillDetailsFromNebimAsync(string shippingNumber)
    {
        if (string.IsNullOrWhiteSpace(shippingNumber)) return null;

        _logger.LogInformation("Fetching waybill details from Nebim for ShippingNumber: {ShippingNumber}", shippingNumber);

        // SQL Query to fetch header and line details
        var sql = $@"
            SELECT 
                H.HeaderID, H.ShippingNumber,
                L.LineID, L.ItemCode, L.ItemDescription, L.Qty1, L.UsedBarcode, 
                L.ColorCode, L.ItemDim1Code, L.UnitOfMeasureCode1, L.PriceVI
            FROM trShippingHeader H WITH(NOLOCK)
            JOIN trShippingLine L WITH(NOLOCK) ON H.HeaderID = L.HeaderID
            WHERE H.ShippingNumber = '{shippingNumber}'
        ";

        try 
        {
            var sessionId = await GetSessionIdAsync();
            if (string.IsNullOrEmpty(sessionId)) return null;

            var client = _httpClientFactory.CreateClient("NebimV3Client");
            var content = new StringContent(JsonSerializer.Serialize(new { CustomQuery = sql }), Encoding.UTF8, "application/json");
            var response = await client.PostAsync($"/(S({sessionId}))/IntegratorService/ExecuteQuery", content);

            if (!response.IsSuccessStatusCode)
            {
                var errContent = await response.Content.ReadAsStringAsync();
                _logger.LogError("GetWaybillDetailsFromNebimAsync failed. Status: {Status}, Response: {Resp}", response.StatusCode, errContent);
                return null;
            }

            var responseContent = await response.Content.ReadAsStringAsync();
            var jsonResponse = JsonSerializer.Deserialize<Dictionary<string, object>>(responseContent);

            // Access "Table" property which contains the rows
             if (jsonResponse != null && jsonResponse.TryGetValue("Table", out var tableObj))
            {
                 var tableJson = tableObj.ToString();
                 if(!string.IsNullOrEmpty(tableJson))
                 {
                    var rows = JsonSerializer.Deserialize<List<Dictionary<string, object>>>(tableJson);

                    if (rows != null && rows.Any())
                    {
                        var firstRow = rows.First();
                        var dto = new NebimFetchedWaybillDto
                        {
                            HeaderId = GetStringValue(firstRow, "HeaderID"),
                            ShippingNumber = GetStringValue(firstRow, "ShippingNumber"),
                            Lines = rows.Select(r => new NebimFetchedWaybillLineDto
                            {
                                LineId = GetStringValue(r, "LineID"),
                                ItemCode = GetStringValue(r, "ItemCode"),
                                ItemDescription = GetStringValue(r, "ItemDescription"),
                                Qty = GetDecimalValue(r, "Qty1"),
                                Barcode = GetStringValue(r, "UsedBarcode"),
                                ColorCode = GetStringValue(r, "ColorCode"),
                                ItemDim1Code = GetStringValue(r, "ItemDim1Code"),
                                Unit = GetStringValue(r, "UnitOfMeasureCode1"),
                                Price = GetDecimalValue(r, "PriceVI")
                            }).ToList()
                        };
                        
                        _logger.LogInformation("Fetched {Count} lines for waybill {No}", dto.Lines.Count, shippingNumber);
                        return dto;
                    }
                 }
            }

            return null;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception in GetWaybillDetailsFromNebimAsync");
            return null;
        }
    }

    // ============= KONTROL METODLARI =============

    public async Task<List<string>> CheckOrderLinesExistInNebimAsync(List<string> orderLineIds)
    {
        if (orderLineIds == null || !orderLineIds.Any())
        {
            return new List<string>();
        }

        var connectionString = _configuration.GetConnectionString("NebimConnection");
        if (string.IsNullOrEmpty(connectionString))
        {
            _logger.LogError("NebimConnection string is not configured!");
            return new List<string>();
        }

        var existingIds = new List<string>();

        try
        {
            using var connection = new SqlConnection(connectionString);
            await connection.OpenAsync();

            // SQL IN clause parameter limit handling (take first 2000 for safety)
            var idsToCheck = orderLineIds.Distinct().Take(2000).ToList();
            if(!idsToCheck.Any()) return existingIds;

            // Parametrik sorgu oluşturma
            var parameters = new List<string>();
            var sqlParams = new List<SqlParameter>();

            for (int i = 0; i < idsToCheck.Count; i++)
            {
                var paramName = $"@p{i}";
                parameters.Add(paramName);
                sqlParams.Add(new SqlParameter(paramName, idsToCheck[i]));
            }

            var sql = $@"
                SELECT OrderLineID 
                FROM stOrder WITH(NOLOCK)
                WHERE OrderLineID IN ({string.Join(",", parameters)})";

            using var command = new SqlCommand(sql, connection);
            foreach (var p in sqlParams)
            {
                command.Parameters.Add(p);
            }

            using var reader = await command.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                if (!reader.IsDBNull(0))
                {
                    existingIds.Add(reader.GetGuid(0).ToString());
                }
            }

            _logger.LogInformation("CheckOrderLinesExistInNebimAsync: Checked {Count} IDs, found {Found} existing in stOrder.", idsToCheck.Count, existingIds.Count);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error checking order lines in Nebim stOrder table.");
        }

        return existingIds;
    }
}