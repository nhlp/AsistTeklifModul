using System.Text.Json.Serialization;

namespace Renev.Api.Integration.NebimV3.Models;

// Nebim'e Gidecek Model 11 JSON Yapısı
public class NebimStoreOrderRequest
{
    public int ModelType { get; set; } = 11;
    public int CompanyCode { get; set; } = 1;
    public string CustomerCode { get; set; } = string.Empty;
    public string CustomerWarehouseCode { get; set; } = string.Empty;
    public bool IsCompleted { get; set; } = true;
    public bool IsCreditSale { get; set; } = true;
    public string OfficeCode { get; set; } = "M";
    public string OrderDate { get; set; } = string.Empty; // dd-MM-yyyy
    public string WarehouseCode { get; set; } = "M";
    
    // FIX: Nebim Model 11 için de bu alanlar ZORUNLU!
    // Eksik olduğunda "ShippingPostalAddressID Boş Olamaz" hatası veriyor.
    public Guid? ShippingPostalAddressID { get; set; }
    public Guid? BillingPostalAddressID { get; set; }
    
    public List<NebimStoreOrderLine> Lines { get; set; } = new();
}

public class NebimStoreOrderLine
{
    
    public string UsedBarcode { get; set; } = string.Empty;
    public double Qty1 { get; set; }
}
// Frontend'den Controller'a gelecek veri için DTO
public class CreateStoreOrderDto
{
    public string CustomerCode { get; set; }
    public string? CustomerName { get; set; }
    public string CustomerWarehouseCode { get; set; }
    public string OrderDate { get; set; } = string.Empty;
    public string TaxTypeCode { get; set; } = "4"; // Varsayılan
    public string CurrencyCode { get; set; } = "EUR"; // Varsayılan
    public Guid? ContractId { get; set; } // Contract Reference
    public string? ContractNumber { get; set; }
    public List<CreateStoreOrderLineDto> Lines { get; set; }
}

public class CreateStoreOrderLineDto
{
    public string Barcode { get; set; } // Ürün Barkodu
    public string ItemCode { get; set; } = string.Empty;
    public string? ItemDescription { get; set; }
    public double Quantity { get; set; }
    public decimal? UnitPrice { get; set; }
    
    // Line Details
    public string? ColorCode { get; set; }
    public string? ColorDescription { get; set; }
    public string? ItemDim1Code { get; set; } // Beden
    public string? LotCode { get; set; }
}
// Nebim'den Dönecek Cevap Modeli
public class NebimStoreOrderResponse
{
    // Nebim'in oluşturduğu kaydın veritabanındaki Unique ID'si
    public string? HeaderID { get; set; }

    // Oluşan Fiş Numarası
    public string? DocumentNumber { get; set; }
}