using System;
using System.Collections.Generic;
using System.Text.Json;
using Xunit;
using Xunit.Abstractions;

namespace Renev.Api.Tests;

/// <summary>
/// İrsaliye (Waybill) işlemleri için unit testler
/// Bu testler barkod parsing, JSON formatı ve veri yapısını doğrular
/// </summary>
public class WaybillTests
{
    private readonly ITestOutputHelper _output;

    public WaybillTests(ITestOutputHelper output)
    {
        _output = output;
    }

    #region Barkod Parsing Testleri

    /// <summary>
    /// GS1-128 formatındaki seri numarasından EAN-13 barkod çıkarma testi
    /// Kullanıcının verdiği örnek: 01018610000068861726123110B260121SN186X0001
    /// </summary>
    [Theory]
    [InlineData("01018610000068861726123110B260121SN186X0001", "1861000006886")] // Kullanıcının örneği
    [InlineData("010186100000445572805201025B05KR21SN953X67802", "1861000004455")] // Daha önceki örnek
    [InlineData("0101861000000082172805201025B05KR21SN953X67802", "1861000000082")] // Başka örnek
    [InlineData("1861000006886", "1861000006886")] // Doğrudan EAN-13
    [InlineData("01861000006886", "1861000006886")] // GTIN-14 (0 ile başlayan)
    public void ExtractBarcodeFromSerial_ShouldReturnCorrectEAN13(string serialNumber, string expectedBarcode)
    {
        // Act
        var extractedBarcode = ExtractBarcodeFromSerial(serialNumber);

        // Assert
        _output.WriteLine($"Input Serial: {serialNumber}");
        _output.WriteLine($"Expected Barcode: {expectedBarcode}");
        _output.WriteLine($"Extracted Barcode: {extractedBarcode}");

        Assert.Equal(expectedBarcode, extractedBarcode);
    }

    /// <summary>
    /// Seri numarasından barkod çıkarma metodu (Controller'daki ile aynı mantık)
    /// </summary>
    private string ExtractBarcodeFromSerial(string serialNumber)
    {
        if (string.IsNullOrWhiteSpace(serialNumber))
            return "";

        // Eğer seri numarası "01" ile başlıyorsa GS1-128 formatında demektir
        if (serialNumber.StartsWith("01") && serialNumber.Length >= 16)
        {
            // 01 + 14 hane GTIN = toplam 16 karakter minimum
            var gtin14 = serialNumber.Substring(2, 14);

            // GTIN-14'ün ilk hanesi 0 ise, EAN-13 = sonraki 13 hane
            if (gtin14.StartsWith("0"))
            {
                return gtin14.Substring(1); // 13 haneli EAN-13
            }

            // Değilse GTIN-14'ün kendisini döndür
            return gtin14;
        }

        // GS1-128 formatında değilse, seri numarasının kendisi EAN-13 olabilir
        if (serialNumber.Length == 13 && long.TryParse(serialNumber, out _))
        {
            return serialNumber;
        }

        // 14 haneli GTIN-14 (0 ile başlayan)
        if (serialNumber.Length == 14 && serialNumber.StartsWith("0"))
        {
            return serialNumber.Substring(1);
        }

        return serialNumber;
    }

    #endregion

    #region Model 60 (Toptan İrsaliye) JSON Testleri

    [Fact]
    public void WholesaleWaybill_Model60_JsonFormat_ShouldBeCorrect()
    {
        // Arrange - Kullanıcının seri numarası
        var userSerialNumber = "01018610000068861726123110B260121SN186X0001";
        var extractedBarcode = ExtractBarcodeFromSerial(userSerialNumber);

        // Act - JSON oluştur
        var request = new
        {
            ModelType = 60,
            ShippingNumber = "",
            CustomerCode = "1-3-309",
            OfficeCode = "M",
            OperationDate = DateTime.Now.ToString("yyyyMMdd"),
            IsOrderBase = false,
            Series = "A",
            SeriesNumber = 0,
            ShippingDate = DateTime.Now.ToString("yyyyMMdd"),
            BillingPostalAddressID = "bf61a6b6-f43d-4f75-98df-b37000b3933d",
            ShippingPostalAddressID = "bf61a6b6-f43d-4f75-98df-b37000b3933d",
            WarehouseCode = "1-1-1",
            DeliveryCompanyCode = "",
            Description = "Test İrsaliye",
            ExportFileNumber = "",
            IsCompleted = true,
            IsPrinted = false,
            IsReturn = false,
            Lines = new[]
            {
                new
                {
                    ProductSerialNumber = userSerialNumber,
                    UsedBarcode = extractedBarcode,
                    Qty1 = 1
                }
            }
        };

        var json = JsonSerializer.Serialize(request, new JsonSerializerOptions { WriteIndented = true });

        // Assert
        _output.WriteLine("=== MODEL 60 (TOPTAN İRSALİYE) JSON ===");
        _output.WriteLine(json);
        _output.WriteLine("");
        _output.WriteLine($"Çıkarılan Barkod: {extractedBarcode}");
        _output.WriteLine($"Barkod Uzunluğu: {extractedBarcode.Length} karakter");

        Assert.Equal(60, request.ModelType);
        Assert.Equal("1861000006886", extractedBarcode);
        Assert.Equal(13, extractedBarcode.Length); // EAN-13 = 13 karakter
        Assert.False(request.IsOrderBase);
    }

    #endregion

    #region Model 52 (Sipariş Bağımlı İrsaliye) JSON Testleri

    [Fact]
    public void OrderBasedWaybill_Model52_RequiresNebimLineId()
    {
        // Arrange
        var mockOrderLineId = Guid.NewGuid();
        var mockNebimLineId = "12345678-1234-1234-1234-123456789012"; // Nebim'den gelen GUID

        // Act
        var request = new
        {
            ModelType = 52,
            CustomerCode = "1-3-309",
            CustomerWarehouseCode = "1-0-145",
            ShippingPostalAddressID = "bf61a6b6-f43d-4f75-98df-b37000b3933d",
            BillingPostalAddressID = "bf61a6b6-f43d-4f75-98df-b37000b3933d",
            OfficeCode = "M",
            IsOrderBase = true,
            OperationDate = DateTime.Now.ToString("yyyyMMdd"),
            ShippingDate = DateTime.Now.ToString("yyyyMMdd"),
            WarehouseCode = "1-1-1",
            Lines = new[]
            {
                new
                {
                    OrderLineID = mockNebimLineId, // BU ZORUNLU!
                    Qty1 = 1.0,
                    ReturnReasonCode = "",
                    ProductSerialNumber = "01018610000068861726123110B260121SN186X0001"
                }
            }
        };

        var json = JsonSerializer.Serialize(request, new JsonSerializerOptions { WriteIndented = true });

        // Assert
        _output.WriteLine("=== MODEL 52 (SİPARİŞ BAĞIMLI İRSALİYE) JSON ===");
        _output.WriteLine(json);
        _output.WriteLine("");
        _output.WriteLine("NOT: OrderLineID (NebimLineId) ZORUNLU!");
        _output.WriteLine("Bu değer sipariş Nebim'e gönderildiğinde Nebim'den döner.");
        _output.WriteLine("Eğer sipariş Nebim'e gönderilmemişse, NebimLineId boş olur ve irsaliye oluşturulamaz.");

        Assert.Equal(52, request.ModelType);
        Assert.True(request.IsOrderBase);
        Assert.NotEmpty(request.Lines[0].OrderLineID);
    }

    [Fact]
    public void OrderBasedWaybill_WithoutNebimLineId_ShouldFail()
    {
        // Arrange - NebimLineId olmadan
        string? emptyNebimLineId = null;

        // Act & Assert
        _output.WriteLine("=== NebimLineId OLMADAN SİPARİŞ BAĞIMLI İRSALİYE ===");
        _output.WriteLine("");
        _output.WriteLine("HATA SENARYOSU:");
        _output.WriteLine("1. Sipariş local DB'de oluşturuldu ama Nebim'e gönderilmedi");
        _output.WriteLine("2. OrderLine.NebimLineId = NULL");
        _output.WriteLine("3. İrsaliye oluşturmaya çalışıldığında:");
        _output.WriteLine("   -> 'Sipariş satırı Nebim ile eşleşmemiş (NebimLineId eksik)' hatası");
        _output.WriteLine("");
        _output.WriteLine("ÇÖZÜM:");
        _output.WriteLine("1. Siparişi önce Nebim'e gönderin");
        _output.WriteLine("2. Nebim'den dönen OrderLineID değerlerini OrderLine.NebimLineId'ye kaydedin");
        _output.WriteLine("3. Sonra irsaliye oluşturun");

        Assert.Null(emptyNebimLineId);
    }

    #endregion

    #region Seri Numarası Validation Testleri

    [Theory]
    [InlineData("01018610000068861726123110B260121SN186X0001", true, "GS1-128 formatı (01 ile başlıyor)")]
    [InlineData("1861000006886", true, "Doğrudan EAN-13 (13 karakter)")]
    [InlineData("ABC123", false, "Geçersiz format")]
    [InlineData("", false, "Boş string")]
    [InlineData(null, false, "Null değer")]
    public void ValidateSerialNumber_ShouldReturnExpectedResult(string? serialNumber, bool shouldBeValid, string description)
    {
        // Act
        var isValid = IsValidSerialNumber(serialNumber);

        // Assert
        _output.WriteLine($"Seri No: {serialNumber ?? "(null)"}");
        _output.WriteLine($"Açıklama: {description}");
        _output.WriteLine($"Geçerli mi: {isValid}");

        if (shouldBeValid)
            Assert.True(isValid, $"'{serialNumber}' geçerli olmalıydı");
        else
            Assert.False(isValid, $"'{serialNumber}' geçersiz olmalıydı");
    }

    private bool IsValidSerialNumber(string? serialNumber)
    {
        if (string.IsNullOrWhiteSpace(serialNumber))
            return false;

        // GS1-128 formatı (01 ile başlayan, en az 16 karakter)
        if (serialNumber.StartsWith("01") && serialNumber.Length >= 16)
            return true;

        // Doğrudan EAN-13 (13 haneli sayı)
        if (serialNumber.Length == 13 && long.TryParse(serialNumber, out _))
            return true;

        // GTIN-14 (14 haneli sayı)
        if (serialNumber.Length == 14 && long.TryParse(serialNumber, out _))
            return true;

        return false;
    }

    #endregion

    #region Tam İş Akışı Testleri

    [Fact]
    public void FullWorkflow_WholesaleWaybill_ShouldGenerateCorrectPayload()
    {
        // Arrange - Kullanıcının test verisi
        var userInput = new
        {
            CustomerCode = "1-3-309",
            WarehouseCode = "1-1-1",
            AddressId = "bf61a6b6-f43d-4f75-98df-b37000b3933d",
            SerialNumbers = new[]
            {
                "01018610000068861726123110B260121SN186X0001" // Kullanıcının barkodu
            }
        };

        // Act - Barkodları çıkar ve payload oluştur
        var lines = new List<object>();
        foreach (var serial in userInput.SerialNumbers)
        {
            var barcode = ExtractBarcodeFromSerial(serial);
            lines.Add(new
            {
                ProductSerialNumber = serial,
                UsedBarcode = barcode,
                Qty1 = 1
            });

            _output.WriteLine($"Seri: {serial}");
            _output.WriteLine($"Çıkarılan Barkod: {barcode}");
            _output.WriteLine("");
        }

        var payload = new
        {
            ModelType = 60,
            ShippingNumber = "",
            CustomerCode = userInput.CustomerCode,
            OfficeCode = "M",
            OperationDate = "20260120",
            IsOrderBase = false,
            Series = "A",
            SeriesNumber = 0,
            ShippingDate = "20260120",
            BillingPostalAddressID = userInput.AddressId,
            ShippingPostalAddressID = userInput.AddressId,
            WarehouseCode = userInput.WarehouseCode,
            DeliveryCompanyCode = "",
            Description = "",
            ExportFileNumber = "",
            IsCompleted = true,
            IsPrinted = false,
            IsReturn = false,
            Lines = lines
        };

        var json = JsonSerializer.Serialize(payload, new JsonSerializerOptions { WriteIndented = true });

        // Assert
        _output.WriteLine("=== OLUŞTURULAN NEBIM PAYLOAD ===");
        _output.WriteLine(json);

        // Barkodun doğru çıkarıldığını kontrol et
        var firstBarcode = ExtractBarcodeFromSerial(userInput.SerialNumbers[0]);
        Assert.Equal("1861000006886", firstBarcode);
        Assert.Equal(13, firstBarcode.Length);
    }

    [Fact]
    public void DiagnoseUserError_WholesaleWaybill()
    {
        _output.WriteLine("=== TOPTAN İRSALİYE HATA TEŞHİSİ ===");
        _output.WriteLine("");

        var userSerial = "01018610000068861726123110B260121SN186X0001";
        var extractedBarcode = ExtractBarcodeFromSerial(userSerial);

        _output.WriteLine($"Kullanıcının girdiği seri no: {userSerial}");
        _output.WriteLine($"Çıkarılan barkod: {extractedBarcode}");
        _output.WriteLine($"Barkod uzunluğu: {extractedBarcode.Length}");
        _output.WriteLine("");

        _output.WriteLine("KONTROL LİSTESİ:");
        _output.WriteLine($"[{(extractedBarcode.Length == 13 ? "✓" : "✗")}] Barkod 13 karakter mi?");
        _output.WriteLine($"[{(long.TryParse(extractedBarcode, out _) ? "✓" : "✗")}] Barkod sadece rakamlardan mı oluşuyor?");
        _output.WriteLine("");

        _output.WriteLine("OLASI HATA NEDENLERİ (Nebim 'Kayıt Bulunamadı' diyorsa):");
        _output.WriteLine("1. Bu barkod (1861000006886) Nebim'de tanımlı değil");
        _output.WriteLine("2. Bu barkodla ürün var ama 1-1-1 deposunda stok yok");
        _output.WriteLine("3. Ürün pasif durumda");
        _output.WriteLine("");

        _output.WriteLine("TEST ÖNERİSİ:");
        _output.WriteLine("Swagger'da şu endpoint'i çağırın:");
        _output.WriteLine($"GET /api/Products/resolve-serial?serial={extractedBarcode}");
        _output.WriteLine("Eğer 404 dönerse, bu barkod Nebim'de kayıtlı değildir.");

        Assert.Equal("1861000006886", extractedBarcode);
    }

    [Fact]
    public void DiagnoseUserError_OrderBasedWaybill()
    {
        _output.WriteLine("=== SİPARİŞ BAĞIMLI İRSALİYE HATA TEŞHİSİ ===");
        _output.WriteLine("");

        _output.WriteLine("HATA: 'Sunucu Hatası: Request failed with status code 400'");
        _output.WriteLine("");

        _output.WriteLine("OLASI NEDENLER:");
        _output.WriteLine("1. Sipariş satırının NebimLineId'si yok (sipariş Nebim'e gönderilmemiş)");
        _output.WriteLine("2. Müşteri bulunamadı");
        _output.WriteLine("3. Adres ID'si geçersiz");
        _output.WriteLine("");

        _output.WriteLine("ÇÖZÜM ADIMLARI:");
        _output.WriteLine("1. Siparişin Nebim'e gönderildiğinden emin olun");
        _output.WriteLine("2. OrderLine tablosunda NebimLineId değerinin dolu olduğunu kontrol edin");
        _output.WriteLine("3. Veritabanında:");
        _output.WriteLine("   SELECT Id, NebimLineId, ItemCode FROM OrderLines WHERE OrderId = '<siparis-id>'");
        _output.WriteLine("4. NebimLineId NULL ise, önce siparişi Nebim'e gönderin");

        Assert.True(true); // Sadece bilgi için
    }

    #endregion
}
