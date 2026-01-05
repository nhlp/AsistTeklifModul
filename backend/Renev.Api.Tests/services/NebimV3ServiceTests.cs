using Xunit;
using Moq;
using Moq.Protected;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using System.Net;
using System.Text.Json;
using Renev.Api.Services;
using Renev.Api.Configuration;
using Renev.Api.Domain.Entities;
using Renev.Api.Domain.Enums;
using FluentAssertions;
using Renev.Api.Integration.NebimV3.Models;
using Microsoft.Extensions.Configuration;

namespace Renev.Api.Tests.Services;

public class NebimV3ServiceTests
{
    private readonly Mock<IHttpClientFactory> _mockHttpClientFactory;
    private readonly Mock<ILogger<NebimV3Service>> _mockLogger;
    private readonly IOptions<NebimV3Settings> _nebimSettings;
    private readonly Mock<HttpMessageHandler> _mockHttpMessageHandler;
    private readonly Mock<IConfiguration> _mockConfiguration;
    private readonly NebimV3Service _service;

    public NebimV3ServiceTests()
    {
        _mockHttpClientFactory = new Mock<IHttpClientFactory>();
        _mockLogger = new Mock<ILogger<NebimV3Service>>();
        _mockHttpMessageHandler = new Mock<HttpMessageHandler>();
        _mockConfiguration = new Mock<IConfiguration>();

        // Sahte Nebim Ayarları Oluşturma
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

    // Bu metot, Nebim'den sahte bir "başarılı oturum açma" yanıtı hazırlar.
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
                ItExpr.Is<HttpRequestMessage>(req => req.RequestUri.ToString().Contains("Connect")),
                ItExpr.IsAny<CancellationToken>()
            )
            .ReturnsAsync(connectResponse);
    }

    [Fact]
    public async Task CreateCustomerAsync_WhenConnectionSucceeds_ReturnsSuccessfulResponseWithCurrAccCode()
    {
        // Arrange (Hazırlık)
        SetupSuccessfulConnection();

        var customer = new Customer
        {
            Id = Guid.NewGuid(),
            CustomerType = CustomerTypeCode.ToptanMusteri,
            CurrAccDescription = "Test Toptan A.Ş."
        };

        var rawNebimResponse = new
        {
            CurrAccCode = "TOPTAN-123",
            PostalAddresses = new List<object>() 
        };
        var responseJson = JsonSerializer.Serialize(rawNebimResponse);

        var postResponseMessage = new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(responseJson)
        };

        // Nebim'in POST endpoint'ine bir istek gelirse, hazırladığımız sahte yanıtı döndür diyoruz.
        _mockHttpMessageHandler.Protected()
            .Setup<Task<HttpResponseMessage>>(
                "SendAsync",
                ItExpr.Is<HttpRequestMessage>(req => req.RequestUri.ToString().Contains("POST")),
                ItExpr.IsAny<CancellationToken>()
            )
            .ReturnsAsync(postResponseMessage);

        // Act (Eylem)
        var result = await _service.CreateCustomerAsync(customer);

        // Assert (Doğrulama)
        result.Should().NotBeNull();
        result.Success.Should().BeTrue();
        result.Data.Should().NotBeNull();
        result.Data.CurrAccCode.Should().Be("TOPTAN-123");
    }

    [Fact]
    public async Task CreateCustomerAsync_WhenConnectionFails_ReturnsFailedResponse()
    {
        // Arrange
        var customer = new Customer { Id = Guid.NewGuid(), CurrAccDescription = "Test", CustomerType = CustomerTypeCode.ToptanMusteri };

        // Bu sefer sahte bir "oturum açılamadı" yanıtı hazırlıyoruz.
        _mockHttpMessageHandler.Protected()
            .Setup<Task<HttpResponseMessage>>(
                "SendAsync",
                ItExpr.IsAny<HttpRequestMessage>(),
                ItExpr.IsAny<CancellationToken>()
            )
            .ReturnsAsync(new HttpResponseMessage(HttpStatusCode.Unauthorized));

        // Act
        var result = await _service.CreateCustomerAsync(customer);

        // Assert
        result.Should().NotBeNull();
        result.Success.Should().BeFalse();
        result.Message.Should().Contain("oturum açılamadı");
    }
}