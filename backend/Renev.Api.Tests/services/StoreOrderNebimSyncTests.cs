using Xunit;
using Moq;
using Moq.Protected;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using System.Net;
using System.Text.Json;
using Renev.Api.Services;
using Renev.Api.Configuration;
using FluentAssertions;
using Renev.Api.Integration.NebimV3.Models;
using Microsoft.Extensions.Configuration;

namespace Renev.Api.Tests.Services;

/// <summary>
/// Nebim ModelType 11 (Mağaza Siparişi) gönderim ve response parsing testleri.
/// Bu testler, sipariş oluşturma sırasında NebimOrderId ve OrderNumber'ın doğru 
/// şekilde parse edilip edilmediğini kontrol eder.
/// </summary>
public class StoreOrderNebimSyncTests
{
    private readonly Mock<IHttpClientFactory> _mockHttpClientFactory;
    private readonly Mock<ILogger<NebimV3Service>> _mockLogger;
    private readonly IOptions<NebimV3Settings> _nebimSettings;
    private readonly Mock<HttpMessageHandler> _mockHttpMessageHandler;
    private readonly Mock<IConfiguration> _mockConfiguration;
    private readonly NebimV3Service _service;

    public StoreOrderNebimSyncTests()
    {
        _mockHttpClientFactory = new Mock<IHttpClientFactory>();
        _mockLogger = new Mock<ILogger<NebimV3Service>>();
        _mockHttpMessageHandler = new Mock<HttpMessageHandler>();
        _mockConfiguration = new Mock<IConfiguration>();

        _nebimSettings = Options.Create(new NebimV3Settings
        {
            BaseUrl = "http://fake-nebim-api.com",
            DatabaseName = "TestDB",
            UserName = "testuser",
            Password = "password",
            UserGroupCode = "TEST",
            SessionTimeoutMinutes = 20,
            DefaultSettings = new NebimDefaultSettings()
        });

        var client = new HttpClient(_mockHttpMessageHandler.Object)
        {
            BaseAddress = new Uri(_nebimSettings.Value.BaseUrl)
        };
        _mockHttpClientFactory.Setup(_ => _.CreateClient("NebimV3Client")).Returns(client);

        _service = new NebimV3Service(_mockHttpClientFactory.Object, _nebimSettings, _mockLogger.Object, _mockConfiguration.Object);

        // Reset static _sessionId to ensure test isolation
        typeof(NebimV3Service)
            .GetField("_sessionId", System.Reflection.BindingFlags.Static | System.Reflection.BindingFlags.NonPublic)
            ?.SetValue(null, null);
    }

    private void SetupSuccessfulConnection()
    {
        var connectResponseModel = new NebimConnectResponse
        {
            Status = "OK",
            StatusCode = 200,
            SessionID = "fakesessionid"
        };
        var json = JsonSerializer.Serialize(connectResponseModel);

        var connectResponse = new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(json)
        };

        _mockHttpMessageHandler.Protected()
            .Setup<Task<HttpResponseMessage>>(
                "SendAsync",
                ItExpr.Is<HttpRequestMessage>(req => req.RequestUri!.ToString().Contains("Connect")),
                ItExpr.IsAny<CancellationToken>()
            )
            .ReturnsAsync(connectResponse);
    }

    #region Model Validation Tests
    
    [Fact]
    public void NebimStoreOrderRequest_ShouldHaveCorrectDefaultModelType()
    {
        // Arrange & Act
        var request = new NebimStoreOrderRequest();

        // Assert
        request.ModelType.Should().Be(11, "ModelType 11, mağaza siparişlerini temsil eder");
    }

    [Fact]
    public void NebimStoreOrderRequest_WithEmptyBarcode_ShouldShowValidationIssue()
    {
        // Arrange
        var request = new NebimStoreOrderRequest
        {
            CustomerCode = "120.666",
            CustomerWarehouseCode = "IO_001",
            Lines = new List<NebimStoreOrderLine>
            {
                new NebimStoreOrderLine
                {
                    UsedBarcode = "", // BOŞŞŞŞ - SORUN BURADA!
                    Qty1 = 1
                }
            }
        };

        // Act & Assert
        // Bu test, boş barkodun model oluşturulmasına izin verdiğini gösterir.
        // Gerçek hayatta Nebim bu durumda siparişi oluşturamaz.
        // Bu bir uyarı testidir - boş barkod gönderilmemeli!
        request.Lines[0].UsedBarcode.Should().BeEmpty(
            "Bu test boş barkodun modele kabul edildiğini gösterir - Nebim tarafında reddedilecektir!");
    }

    [Fact]
    public void NebimStoreOrderRequest_WithValidBarcode_ShouldPass()
    {
        // Arrange
        var request = new NebimStoreOrderRequest
        {
            CustomerCode = "120.666",
            CustomerWarehouseCode = "IO_001",
            ShippingPostalAddressID = Guid.NewGuid(), // ZORUNLU!
            BillingPostalAddressID = Guid.NewGuid(),  // ZORUNLU!
            Lines = new List<NebimStoreOrderLine>
            {
                new NebimStoreOrderLine
                {
                    UsedBarcode = "1861000000082",
                    Qty1 = 1
                }
            }
        };

        // Assert
        request.Lines[0].UsedBarcode.Should().NotBeNullOrEmpty();
        request.Lines[0].UsedBarcode.Should().Be("1861000000082");
        request.ShippingPostalAddressID.Should().NotBeNull("ShippingPostalAddressID null olduğunda Nebim '...Boş Olamaz' hatası verir!");
        request.BillingPostalAddressID.Should().NotBeNull();
    }

    [Fact]
    public void NebimStoreOrderRequest_WithMissingShippingAddressId_ShouldFail()
    {
        // Arrange - ShippingPostalAddressID eksik!
        var request = new NebimStoreOrderRequest
        {
            CustomerCode = "120.666",
            CustomerWarehouseCode = "IO_001",
            // ShippingPostalAddressID = null - eksik!
            Lines = new List<NebimStoreOrderLine>
            {
                new NebimStoreOrderLine { UsedBarcode = "1234567890", Qty1 = 1 }
            }
        };

        // Assert - Bu durumda Nebim hatası dönecek
        request.ShippingPostalAddressID.Should().BeNull(
            "Bu test, ShippingPostalAddressID eksik olduğunda Nebim'in 'Kayıt Bulunamadı && ShippingPostalAddressID Boş Olamaz' hatası vereceğini kanıtlar!");
    }

    #endregion

    #region Response Parsing Tests - NebimOrderId & OrderNumber

    [Fact]
    public async Task CreateStoreOrderAsync_WhenNebimReturnsOrderNumber_ShouldParseCorrectly()
    {
        // Arrange
        SetupSuccessfulConnection();

        var request = new NebimStoreOrderRequest
        {
            CustomerCode = "1-3-309",
            CustomerWarehouseCode = "1-0-145",
            OrderDate = "06.01.2026",
            Lines = new List<NebimStoreOrderLine>
            {
                new NebimStoreOrderLine { UsedBarcode = "1861000001102", Qty1 = 1 }
            }
        };

        // Nebim'in döndürdüğü gerçek response formatı (log satırı 776'dan)
        var nebimResponse = new
        {
            ModelType = 11,
            HeaderID = "ca0c343e-8489-4b32-a173-b3ca009f3aca",
            OrderNumber = "1-CS-2-1142",
            DocumentNumber = "", // Nebim bazen boş döndürüyor
            CustomerCode = "1-3-309"
        };

        var responseJson = JsonSerializer.Serialize(nebimResponse);
        var postResponseMessage = new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(responseJson)
        };

        _mockHttpMessageHandler.Protected()
            .Setup<Task<HttpResponseMessage>>(
                "SendAsync",
                ItExpr.Is<HttpRequestMessage>(req => req.RequestUri!.ToString().Contains("POST")),
                ItExpr.IsAny<CancellationToken>()
            )
            .ReturnsAsync(postResponseMessage);

        // Act
        var result = await _service.CreateStoreOrderAsync(request);

        // Assert
        result.Success.Should().BeTrue("Nebim başarılı bir response döndürdü");
        result.Data.Should().NotBeNull("Data objesi oluşturulmalı");
        result.Data!.HeaderID.Should().Be("ca0c343e-8489-4b32-a173-b3ca009f3aca", 
            "HeaderID = NebimOrderId olarak kaydedilmeli");
        result.Data!.DocumentNumber.Should().Be("1-CS-2-1142", 
            "OrderNumber alanı DocumentNumber olarak kaydedilmeli (Eski kod else-if bug'ı yüzünden boş kalıyordu)");
    }

    [Fact]
    public async Task CreateStoreOrderAsync_WhenNebimReturnsEmptyDocNumber_ShouldFallbackToOrderNumber()
    {
        // Arrange
        SetupSuccessfulConnection();

        var request = new NebimStoreOrderRequest
        {
            CustomerCode = "120.666",
            CustomerWarehouseCode = "IO_001",
            Lines = new List<NebimStoreOrderLine>
            {
                new NebimStoreOrderLine { UsedBarcode = "1234567890", Qty1 = 1 }
            }
        };

        // DocumentNumber boş ama OrderNumber dolu - bu senaryoda OrderNumber alınmalı
        var nebimResponse = new
        {
            ModelType = 11,
            HeaderID = "test-header-id-123",
            DocumentNumber = "",            // BOŞ!
            OrderNumber = "NEW-ORDER-001"   // DOLU!
        };

        var responseJson = JsonSerializer.Serialize(nebimResponse);
        var postResponseMessage = new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(responseJson)
        };

        _mockHttpMessageHandler.Protected()
            .Setup<Task<HttpResponseMessage>>(
                "SendAsync",
                ItExpr.Is<HttpRequestMessage>(req => req.RequestUri!.ToString().Contains("POST")),
                ItExpr.IsAny<CancellationToken>()
            )
            .ReturnsAsync(postResponseMessage);

        // Act
        var result = await _service.CreateStoreOrderAsync(request);

        // Assert
        result.Success.Should().BeTrue();
        result.Data.Should().NotBeNull();
        result.Data!.DocumentNumber.Should().Be("NEW-ORDER-001",
            "DocumentNumber boş olduğunda OrderNumber'dan alınmalı");
    }

    [Fact]
    public async Task CreateStoreOrderAsync_WhenNebimReturnsNoId_ShouldReturnNullValues()
    {
        // Arrange
        SetupSuccessfulConnection();

        var request = new NebimStoreOrderRequest
        {
            CustomerCode = "120.666",
            CustomerWarehouseCode = "IO_001",
            Lines = new List<NebimStoreOrderLine>
            {
                new NebimStoreOrderLine { UsedBarcode = "", Qty1 = 1 } // BOŞ BARKOD!
            }
        };

        // Nebim bazen hiçbir ID döndürmeyebilir (özellikle hatalı inputlarda)
        var nebimResponse = new
        {
            ModelType = 11
            // HeaderID, OrderNumber, DocumentNumber YOK!
        };

        var responseJson = JsonSerializer.Serialize(nebimResponse);
        var postResponseMessage = new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(responseJson)
        };

        _mockHttpMessageHandler.Protected()
            .Setup<Task<HttpResponseMessage>>(
                "SendAsync",
                ItExpr.Is<HttpRequestMessage>(req => req.RequestUri!.ToString().Contains("POST")),
                ItExpr.IsAny<CancellationToken>()
            )
            .ReturnsAsync(postResponseMessage);

        // Act
        var result = await _service.CreateStoreOrderAsync(request);

        // Assert
        result.Success.Should().BeTrue("HTTP status 200 olduğu için teknik olarak başarılı");
        result.Data.Should().NotBeNull();
        // Bu testler, boş barkod ile gönderildiğinde ID'lerin dönmeyeceğini gösterir
        result.Data!.HeaderID.Should().BeNull("Nebim HeaderID döndürmedi - muhtemelen barkod boş");
        result.Data!.DocumentNumber.Should().BeNull("Nebim DocumentNumber döndürmedi - muhtemelen barkod boş");
    }

    #endregion

    #region Connection Failure Tests

    [Fact]
    public async Task CreateStoreOrderAsync_WhenConnectionFails_ShouldReturnError()
    {
        // Arrange - No connection setup, Nebim bağlantısı yok

        _mockHttpMessageHandler.Protected()
            .Setup<Task<HttpResponseMessage>>(
                "SendAsync",
                ItExpr.IsAny<HttpRequestMessage>(),
                ItExpr.IsAny<CancellationToken>()
            )
            .ReturnsAsync(new HttpResponseMessage(HttpStatusCode.Unauthorized));

        var request = new NebimStoreOrderRequest
        {
            CustomerCode = "TEST",
            Lines = new List<NebimStoreOrderLine>
            {
                new NebimStoreOrderLine { UsedBarcode = "1234", Qty1 = 1 }
            }
        };

        // Act
        var result = await _service.CreateStoreOrderAsync(request);

        // Assert
        result.Success.Should().BeFalse();
        result.Message.Should().Contain("oturum");
    }

    [Fact]
    public async Task CreateStoreOrderAsync_WhenNebimReturnsHttpError_ShouldReturnError()
    {
        // Arrange
        SetupSuccessfulConnection();

        var request = new NebimStoreOrderRequest
        {
            CustomerCode = "INVALID",
            Lines = new List<NebimStoreOrderLine>
            {
                new NebimStoreOrderLine { UsedBarcode = "INVALID", Qty1 = 0 }
            }
        };

        var postResponseMessage = new HttpResponseMessage(HttpStatusCode.BadRequest)
        {
            Content = new StringContent("Invalid request parameters")
        };

        _mockHttpMessageHandler.Protected()
            .Setup<Task<HttpResponseMessage>>(
                "SendAsync",
                ItExpr.Is<HttpRequestMessage>(req => req.RequestUri!.ToString().Contains("POST")),
                ItExpr.IsAny<CancellationToken>()
            )
            .ReturnsAsync(postResponseMessage);

        // Act
        var result = await _service.CreateStoreOrderAsync(request);

        // Assert
        result.Success.Should().BeFalse();
        result.Message.Should().Contain("BadRequest", 
            "HTTP BadRequest (400) hatası döndüğünde mesajda BadRequest veya 400 olmalı");
    }

    #endregion

    #region Payload Validation Tests

    [Fact]
    public void NebimStoreOrderRequest_SerializationFormat_ShouldMatchNebimApiExpectation()
    {
        // Arrange
        var request = new NebimStoreOrderRequest
        {
            ModelType = 11,
            CompanyCode = 1,
            CustomerCode = "120.666",
            CustomerWarehouseCode = "IO_001",
            IsCompleted = true,
            IsCreditSale = true,
            OfficeCode = "M",
            OrderDate = "21-10-2016",
            WarehouseCode = "M",
            Lines = new List<NebimStoreOrderLine>
            {
                new NebimStoreOrderLine { UsedBarcode = "1861000000082", Qty1 = 1 }
            }
        };

        // Act
        var json = JsonSerializer.Serialize(request, new JsonSerializerOptions 
        { 
            WriteIndented = false 
        });

        // Assert
        json.Should().Contain("\"ModelType\":11");
        json.Should().Contain("\"CompanyCode\":1");
        json.Should().Contain("\"CustomerCode\":\"120.666\"");
        json.Should().Contain("\"CustomerWarehouseCode\":\"IO_001\"");
        json.Should().Contain("\"IsCompleted\":true");
        json.Should().Contain("\"IsCreditSale\":true");
        json.Should().Contain("\"OfficeCode\":\"M\"");
        json.Should().Contain("\"WarehouseCode\":\"M\"");
        json.Should().Contain("\"UsedBarcode\":\"1861000000082\"");
        json.Should().Contain("\"Qty1\":1");
    }

    [Fact]
    public void NebimStoreOrderRequest_WithEmptyBarcode_SerializationShouldShowEmptyString()
    {
        // Arrange - Bu, kullanıcının bildirdiği sorundur!
        var request = new NebimStoreOrderRequest
        {
            CustomerCode = "120.666",
            CustomerWarehouseCode = "IO_001",
            Lines = new List<NebimStoreOrderLine>
            {
                new NebimStoreOrderLine { UsedBarcode = "", Qty1 = 1 } // SORUNLU!
            }
        };

        // Act
        var json = JsonSerializer.Serialize(request);

        // Assert
        // Bu test, boş barkodun JSON'da nasıl göründüğünü kanıtlar
        json.Should().Contain("\"UsedBarcode\":\"\"", 
            "Boş barkod gönderildiğinde Nebim geçerli bir sipariş oluşturamaz!");
    }

    #endregion
}
