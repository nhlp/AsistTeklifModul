using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;
using Renev.Api.Controllers;
using Renev.Api.Dtos;
using Renev.Api.Integration.NebimV3.Models;
using Renev.Api.Services;
using System.Security.Claims;

namespace Renev.Api.Tests.Controllers;

public class StoreOrdersControllerTests
{
    private readonly Mock<INebimV3Service> _nebimServiceMock;
    private readonly Mock<IContractService> _contractServiceMock;
    private readonly Mock<IOrderService> _orderServiceMock;
    private readonly Mock<Microsoft.Extensions.Logging.ILogger<StoreOrdersController>> _loggerMock;
    private readonly StoreOrdersController _controller;

    public StoreOrdersControllerTests()
    {
        _nebimServiceMock = new Mock<INebimV3Service>();
        _contractServiceMock = new Mock<IContractService>();
        _orderServiceMock = new Mock<IOrderService>();
        _loggerMock = new Mock<Microsoft.Extensions.Logging.ILogger<StoreOrdersController>>();

        _controller = new StoreOrdersController(
            _nebimServiceMock.Object,
            _contractServiceMock.Object,
            _loggerMock.Object,
            _orderServiceMock.Object
        );

        // Setup User context
        var user = new ClaimsPrincipal(new ClaimsIdentity(new Claim[]
        {
            new Claim(ClaimTypes.NameIdentifier, "test-user-id")
        }, "mock"));

        _controller.ControllerContext = new ControllerContext()
        {
            HttpContext = new DefaultHttpContext() { User = user }
        };
    }

    [Fact]
    public async Task CreateStoreOrder_WithTaxType1_ShouldMapCorrectVatRate()
    {
        // Arrange
        var input = new CreateStoreOrderDto
        {
            CustomerCode = "C123",
            CustomerWarehouseCode = "W1",
            TaxTypeCode = "1", // 20% VAT
            Lines = new List<CreateStoreOrderLineDto>
            {
                new CreateStoreOrderLineDto
                {
                    ItemCode = "ITEM1",
                    Barcode = "BARCODE1",
                    Quantity = 2,
                    UnitPrice = 100
                }
            }
        };

        // Mock OrderService.CreateOrderAsync to capture the passed DTO
        CreateOrderDto capturedDto = null;
        _orderServiceMock.Setup(s => s.CreateOrderAsync(It.IsAny<CreateOrderDto>(), It.IsAny<string>()))
            .Callback<CreateOrderDto, string>((dto, userId) => capturedDto = dto)
            .ReturnsAsync(new OrderDetailDto(Guid.NewGuid(), "ORD-1", Guid.Empty, "C", "N", DateTime.Now, DateTime.Now, "", "", "", Renev.Api.Domain.Enums.ShipmentMethodCode.AnindaTeslim, "", "4", "TRY", 0,0,0,0,0,"",0,false,"", Renev.Api.Domain.Enums.OrderStatus.Pending, false, false, null, null, "", null, "", null, "", "", DateTime.Now, "", DateTime.Now, "", new List<OrderLineDto>()));

        // Mock OrderService.ChangeOrderStatusAsync
        _orderServiceMock.Setup(s => s.ChangeOrderStatusAsync(It.IsAny<ChangeOrderStatusDto>(), It.IsAny<string>()))
             .ReturnsAsync((OrderDetailDto)null);

        // Mock OrderService.SyncOrderToNebimAsync
        _orderServiceMock.Setup(s => s.SyncOrderToNebimAsync(It.IsAny<Guid>()))
            .ReturnsAsync(new NebimOrderResponseDto(true, "Success", "HEADER1", "DOC1", null));

        // Act
        var result = await _controller.CreateStoreOrder(input);

        // Assert
        capturedDto.Should().NotBeNull();
        capturedDto.OrderLines.Should().HaveCount(1);
        
        // This fails currently! Because code sets VatRate 0.
        // We assert what we EXPECT (20) to confirm it fails or to pass after fix.
        capturedDto.OrderLines[0].VatRate.Should().Be(20); 
    }
}
