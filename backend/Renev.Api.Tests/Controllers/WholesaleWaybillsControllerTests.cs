using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Moq;
using Renev.Api.Services;
using Renev.Api.Controllers;
using Renev.Api.Domain.Entities;
using Renev.Api.Domain.Enums;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Integration.NebimV3.Models;
using Renev.Api.Services;
using Newtonsoft.Json;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Xunit;
using Xunit.Abstractions;

namespace Renev.Api.Tests.Controllers
{
    public class WholesaleWaybillsControllerTests
    {
        private readonly Mock<INebimV3Service> _mockNebimService;
        private readonly Mock<ILogger<WholesaleWaybillsController>> _mockLogger;
        private readonly RenevDbContext _context;
        private readonly WholesaleWaybillsController _controller;
        private readonly ITestOutputHelper _output;

        public WholesaleWaybillsControllerTests(ITestOutputHelper output)
        {
            _output = output;
            _mockNebimService = new Mock<INebimV3Service>();
            _mockLogger = new Mock<ILogger<WholesaleWaybillsController>>();

            var options = new DbContextOptionsBuilder<RenevDbContext>()
                .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
                .Options;
            _context = new RenevDbContext(options);

            _controller = new WholesaleWaybillsController(_mockNebimService.Object, _context, _mockLogger.Object);
            
            var httpContext = new DefaultHttpContext();
            httpContext.User = new System.Security.Claims.ClaimsPrincipal(
                new System.Security.Claims.ClaimsIdentity(
                    new[] { new System.Security.Claims.Claim(System.Security.Claims.ClaimTypes.Name, "TestUser") },
                    "TestAuth"
                )
            );
            _controller.ControllerContext = new ControllerContext { HttpContext = httpContext };
        }

        private string GenerateSerialNumber(string barcode)
        {
            // Format: 010 + Barcode(13) + RandomSuffix
            return $"010{barcode}2805201025B05KR21SN953X67802";
        }

        /// <summary>
        /// Çalışan Swagger JSON'u (Referans)
        /// </summary>
        private string GetWorkingSwaggerJson()
        {
            return @"{
  ""ModelType"": 60,
  ""ShippingNumber"": """",
  ""CustomerCode"": ""1-3-67"",
  ""OfficeCode"": ""M"",
  ""OperationDate"": ""20260115"",
  ""IsOrderBase"": false,
  ""Series"": ""A"",
  ""SeriesNumber"": 449399,
  ""ShippingDate"": ""20260115"",
  ""BillingPostalAddressID"": ""31FF90C2-5CDB-4A72-BB6A-B08900F3031F"",
  ""ShippingPostalAddressID"": ""31FF90C2-5CDB-4A72-BB6A-B08900F3031F"",
  ""WarehouseCode"": ""1-1-1"",
  ""DeliveryCompanyCode"": """",
  ""Description"": ""test-renev"",
  ""ExportFileNumber"": """",
  ""IsCompleted"": true,
  ""IsPrinted"": false,
  ""IsReturn"": false,
  ""Lines"": [
    {
      ""ProductSerialNumber"": ""0101861000004455172805201025B05KR21SN953X67802"",
      ""UsedBarcode"": ""1861000004455"",
      ""Qty1"": 1
    }
  ]
}";
        }

        [Fact]
        public async Task Create_ShouldMatchWorkingSwaggerPayload_ExactMapping()
        {
            // ========================================
            // AMAÇ: UI'dan gönderilen veri ile Swagger'dan çalışan JSON'un 
            // birebir aynı olup olmadığını kontrol et
            // ========================================

            _output.WriteLine("=== Wholesale Waybill Mapping Test ===");
            _output.WriteLine("");
            _output.WriteLine("Çalışan Swagger JSON (Referans):");
            _output.WriteLine(GetWorkingSwaggerJson());
            _output.WriteLine("");

            // Arrange - Çalışan JSON'daki verilerle aynı input
            var barcode = "1861000004455";
            var serialNumber = $"010{barcode}2805201025B05KR21SN953X67802";
            var customerCode = "1-3-67";
            var addressId = "31FF90C2-5CDB-4A72-BB6A-B08900F3031F";
            
            // Seed Customer
            var customer = new Customer 
            { 
                Id = Guid.NewGuid(), 
                CurrAccCode = customerCode,
                CurrAccDescription = "Test Customer",
                CustomerType = CustomerTypeCode.ToptanMusteri
            };
            _context.Customers.Add(customer);
            await _context.SaveChangesAsync();

            var dto = new CreateWholesaleWaybillDto
            {
                CustomerId = customerCode,
                WarehouseCode = "1-1-1",
                TargetWarehouseCode = "",
                ShippingPostalAddressId = addressId,
                BillingPostalAddressId = addressId,
                OperationDate = new DateTime(2026, 1, 15),
                ShippingDate = new DateTime(2026, 1, 15),
                Description = "test-renev",
                Lines = new List<CreateWholesaleWaybillLineDto>
                {
                    new CreateWholesaleWaybillLineDto
                    {
                        SerialNumber = serialNumber,
                        Barcode = barcode,
                        ItemCode = "ITEM01"
                    }
                }
            };

            NebimWaybillRequest? capturedRequest = null;
            _mockNebimService.Setup(x => x.CreateWaybillAsync(It.IsAny<NebimWaybillRequest>()))
                .Callback<NebimWaybillRequest>(req => capturedRequest = req)
                .ReturnsAsync(new NebimApiResponse<NebimWaybillResponse> 
                { 
                    Success = true, 
                    Data = new NebimWaybillResponse { ShippingNumber = "A-449399", HeaderID = "HID-123" }
                });

            // Act
            var result = await _controller.Create(dto);

            // Assert
            capturedRequest.Should().NotBeNull();

            _output.WriteLine("Controller'ın Ürettiği JSON:");
            _output.WriteLine(JsonConvert.SerializeObject(capturedRequest, Formatting.Indented));
            _output.WriteLine("");

            // ========================================
            // KRİTİK KONTROLLER - Çalışan JSON ile karşılaştırma
            // ========================================

            _output.WriteLine("=== MAPPING KONTROLLERI ===");

            // 1. ModelType - EN ÖNEMLİ!
            _output.WriteLine($"✓ ModelType kontrolü: Beklenen=60, Gelen={capturedRequest.ModelType}");
            capturedRequest.ModelType.Should().Be(60, 
                "ModelType 60 olmalı (Çalışan Swagger JSON'a göre). Controller'da 52 kullanılıyor!");

            // 2. IsOrderBase
            _output.WriteLine($"✓ IsOrderBase kontrolü: Beklenen=false, Gelen={capturedRequest.IsOrderBase}");
            capturedRequest.IsOrderBase.Should().BeFalse("Sipariş bağımsız irsaliye için false olmalı");

            // 3. CustomerCode
            _output.WriteLine($"✓ CustomerCode kontrolü: Beklenen={customerCode}, Gelen={capturedRequest.CustomerCode}");
            capturedRequest.CustomerCode.Should().Be(customerCode);

            // 4. WarehouseCode
            _output.WriteLine($"✓ WarehouseCode kontrolü: Beklenen=1-1-1, Gelen={capturedRequest.WarehouseCode}");
            capturedRequest.WarehouseCode.Should().Be("1-1-1");

            // 5. OfficeCode
            _output.WriteLine($"✓ OfficeCode kontrolü: Beklenen=M, Gelen={capturedRequest.OfficeCode}");
            capturedRequest.OfficeCode.Should().Be("M");

            // 6. Tarih formatları
            _output.WriteLine($"✓ OperationDate formatı: Beklenen=20260115, Gelen={capturedRequest.OperationDate}");
            capturedRequest.OperationDate.Should().Be("20260115", "Tarih formatı yyyyMMdd olmalı");
            
            _output.WriteLine($"✓ ShippingDate formatı: Beklenen=20260115, Gelen={capturedRequest.ShippingDate}");
            capturedRequest.ShippingDate.Should().Be("20260115", "Tarih formatı yyyyMMdd olmalı");

            // 7. Address IDs
            _output.WriteLine($"✓ ShippingPostalAddressID: Beklenen={addressId}, Gelen={capturedRequest.ShippingPostalAddressID}");
            capturedRequest.ShippingPostalAddressID.Should().Be(addressId);
            
            _output.WriteLine($"✓ BillingPostalAddressID: Beklenen={addressId}, Gelen={capturedRequest.BillingPostalAddressID}");
            capturedRequest.BillingPostalAddressID.Should().Be(addressId);

            // 8. Description
            _output.WriteLine($"✓ Description: Beklenen=test-renev, Gelen={capturedRequest.Description}");
            capturedRequest.Description.Should().Be("test-renev");

            // 9. Flags
            _output.WriteLine($"✓ IsCompleted: Beklenen=true, Gelen={capturedRequest.IsCompleted}");
            capturedRequest.IsCompleted.Should().BeTrue();
            
            _output.WriteLine($"✓ IsPrinted: Beklenen=false, Gelen={capturedRequest.IsPrinted}");
            capturedRequest.IsPrinted.Should().BeFalse();
            
            _output.WriteLine($"✓ IsReturn: Beklenen=false, Gelen={capturedRequest.IsReturn}");
            capturedRequest.IsReturn.Should().BeFalse();

            // 10. Line verisi - EN KRİTİK!
            _output.WriteLine("");
            _output.WriteLine("=== LİNE (SATIR) VERİSİ KONTROLLERI ===");
            capturedRequest.Lines.Should().HaveCount(1);
            
            var line = capturedRequest.Lines.First();
            _output.WriteLine($"✓ ProductSerialNumber: Beklenen={serialNumber}, Gelen={line.ProductSerialNumber}");
            line.ProductSerialNumber.Should().Be(serialNumber, 
                "SerialNumber -> ProductSerialNumber mapping'i doğru olmalı");

            _output.WriteLine($"✓ UsedBarcode: Beklenen={barcode}, Gelen={line.UsedBarcode}");
            line.UsedBarcode.Should().Be(barcode, 
                "Barcode -> UsedBarcode mapping'i doğru olmalı");

            _output.WriteLine($"✓ Qty1: Beklenen=1, Gelen={line.Qty1}");
            line.Qty1.Should().Be(1);

            // 11. Empty/Default değerler
            _output.WriteLine("");
            _output.WriteLine("=== BOŞ ALANLAR KONTROLLERI ===");
            _output.WriteLine($"✓ DeliveryCompanyCode: Boş olmalı, Gelen='{capturedRequest.DeliveryCompanyCode}'");
            capturedRequest.DeliveryCompanyCode.Should().BeEmpty();
            
            _output.WriteLine($"✓ ExportFileNumber: Boş olmalı, Gelen='{capturedRequest.ExportFileNumber}'");
            capturedRequest.ExportFileNumber.Should().BeEmpty();

            _output.WriteLine($"✓ Line.OrderLineID: Boş olmalı (sipariş bağımsız), Gelen='{line.OrderLineID}'");
            line.OrderLineID.Should().BeEmpty("Sipariş bağımsız irsaliye için OrderLineID boş olmalı");

            _output.WriteLine($"✓ Line.ReturnReasonCode: Boş olmalı, Gelen='{line.ReturnReasonCode}'");
            line.ReturnReasonCode.Should().BeEmpty();

            _output.WriteLine("");
            _output.WriteLine("=== TEST SONUÇLARI ===");
            _output.WriteLine("Tüm mapping kontrolleri tamamlandı!");
        }

        [Fact]
        public async Task Create_WithMultipleLines_ShouldMapAllCorrectly()
        {
            // Arrange - Birden fazla satır ile test
            var customerCode = "1-3-67";
            var customer = new Customer 
            { 
                Id = Guid.NewGuid(), 
                CurrAccCode = customerCode,
                CurrAccDescription = "Test Customer",
                CustomerType = CustomerTypeCode.ToptanMusteri
            };
            _context.Customers.Add(customer);
            await _context.SaveChangesAsync();

            var barcode1 = "1861000004455";
            var barcode2 = "1861000009999";
            var serial1 = $"010{barcode1}2805201025B05KR21SN953X67802";
            var serial2 = $"010{barcode2}2805201025B05KR21SN953X67803";

            var dto = new CreateWholesaleWaybillDto
            {
                CustomerId = customerCode,
                WarehouseCode = "1-1-1",
                TargetWarehouseCode = "",
                ShippingPostalAddressId = "31FF90C2-5CDB-4A72-BB6A-B08900F3031F",
                BillingPostalAddressId = "31FF90C2-5CDB-4A72-BB6A-B08900F3031F",
                OperationDate = DateTime.Now,
                ShippingDate = DateTime.Now,
                Description = "Multi-line test",
                Lines = new List<CreateWholesaleWaybillLineDto>
                {
                    new CreateWholesaleWaybillLineDto { SerialNumber = serial1, Barcode = barcode1 },
                    new CreateWholesaleWaybillLineDto { SerialNumber = serial2, Barcode = barcode2 }
                }
            };

            NebimWaybillRequest? capturedRequest = null;
            _mockNebimService.Setup(x => x.CreateWaybillAsync(It.IsAny<NebimWaybillRequest>()))
                .Callback<NebimWaybillRequest>(req => capturedRequest = req)
                .ReturnsAsync(new NebimApiResponse<NebimWaybillResponse> 
                { 
                    Success = true, 
                    Data = new NebimWaybillResponse { ShippingNumber = "WS-123", HeaderID = "HID-123" }
                });

            // Act
            var result = await _controller.Create(dto);

            // Assert
            capturedRequest.Lines.Should().HaveCount(2);
            capturedRequest.Lines[0].ProductSerialNumber.Should().Be(serial1);
            capturedRequest.Lines[0].UsedBarcode.Should().Be(barcode1);
            capturedRequest.Lines[1].ProductSerialNumber.Should().Be(serial2);
            capturedRequest.Lines[1].UsedBarcode.Should().Be(barcode2);
        }

        [Fact]
        public async Task Create_WithoutBarcode_ShouldFallbackToSerialNumber()
        {
            // Arrange - Barkod çözülemediğinde, seriyi UsedBarcode'a da yazmalı
            var customerCode = "1-3-67";
            var customer = new Customer 
            { 
                Id = Guid.NewGuid(), 
                CurrAccCode = customerCode,
                CurrAccDescription = "Test Customer",
                CustomerType = CustomerTypeCode.ToptanMusteri
            };
            _context.Customers.Add(customer);
            await _context.SaveChangesAsync();

            var serialNumber = "0101861000004455172805201025B05KR21SN953X67802";

            var dto = new CreateWholesaleWaybillDto
            {
                CustomerId = customerCode,
                WarehouseCode = "1-1-1",
                TargetWarehouseCode = "",
                ShippingPostalAddressId = "31FF90C2-5CDB-4A72-BB6A-B08900F3031F",
                BillingPostalAddressId = "31FF90C2-5CDB-4A72-BB6A-B08900F3031F",
                OperationDate = DateTime.Now,
                ShippingDate = DateTime.Now,
                Description = "No barcode test",
                Lines = new List<CreateWholesaleWaybillLineDto>
                {
                    new CreateWholesaleWaybillLineDto 
                    { 
                        SerialNumber = serialNumber,
                        Barcode = null // Barkod yok!
                    }
                }
            };

            NebimWaybillRequest? capturedRequest = null;
            _mockNebimService.Setup(x => x.CreateWaybillAsync(It.IsAny<NebimWaybillRequest>()))
                .Callback<NebimWaybillRequest>(req => capturedRequest = req)
                .ReturnsAsync(new NebimApiResponse<NebimWaybillResponse> 
                { 
                    Success = true, 
                    Data = new NebimWaybillResponse { ShippingNumber = "WS-123", HeaderID = "HID-123" }
                });

            // Act
            var result = await _controller.Create(dto);

            // Assert
            var line = capturedRequest.Lines.First();
            line.ProductSerialNumber.Should().Be(serialNumber);
            line.UsedBarcode.Should().Be(serialNumber, "Barkod yoksa, UsedBarcode alanına seri numarası yazılmalı (fallback)");
        }
    }
}
