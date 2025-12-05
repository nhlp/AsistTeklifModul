// Dtos/ProductDtos.cs
using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Dtos;

// Nebim'den gelen ürün arama sonucu için DTO
public record ProductSearchResultDto(
    string ProductCode,
    string ProductDescription,
    string? ProductAtt01Desc, // Marka
    string? ProductAtt04Desc, // Öne çıkan özellik
    string? ProductAtt08Desc, // Diğer özellik
    string? ProductHierarchyLevel01, // Ana kategori
    string? ProductHierarchyLevel02,
    string? ProductHierarchyLevel03,
    string? SrbDepo, // Stok miktarı (string olarak gelecek)
    int ProductTypeCode,
    string? ProductTypeDescription,
    int ItemDimTypeCode,
    string? ItemDimTypeDescription,
    string? UnitOfMeasureCode1,
    DateTime? CreatedDate,
    DateTime? LastUpdatedDate,
    bool IsBlocked
);

// Ürün arama filtresi için DTO
public record ProductSearchFilterDto(
    string? SearchTerm, // Genel arama
    string? ProductCode, // Ürün kodu ile arama
    string? ProductDescription, // Açıklama ile arama
    string? Brand, // Marka (ProductAtt01Desc)
    string? Category, // Kategori (ProductHierarchyLevel01)
    string? SubCategory, // Alt kategori (ProductHierarchyLevel02)
    int? ProductTypeCode, // Ürün tipi (1=Ürün, 2=Malzeme vs.)
    int? ItemDimTypeCode, // Varyant tipi (0=Varyantsız, 1=Renk, 2=Renk-Beden)
    bool? OnlyInStock, // Sadece stokta olanlar
    bool? ExcludeBlocked, // Bloke olanları hariç tut
    int Skip = 0, // Sayfalama için başlangıç
    int Take = 50 // Sayfalama için alınacak kayıt sayısı
);

// Ürün listesi için basit DTO
public record ProductListItemDto(
    string ProductCode,
    string ProductDescription,
    string? Brand, // ProductAtt01Desc
    string? Category, // ProductHierarchyLevel01
    string? StockQuantity, // SrbDepo
    string? ProductTypeDescription,
    bool IsBlocked,
    bool HasVariants // ItemDimTypeCode > 0
);

// Ürün detayı için DTO
public record ProductDetailDto(
    string ProductCode,
    string ProductDescription,
    string? ProductAtt01Desc,
    string? ProductAtt02Desc,
    string? ProductAtt03Desc,
    string? ProductAtt04Desc,
    string? ProductAtt05Desc,
    string? ProductAtt06Desc,
    string? ProductAtt07Desc,
    string? ProductAtt08Desc,
    int ProductTypeCode,
    string? ProductTypeDescription,
    int ItemDimTypeCode,
    string? ItemDimTypeDescription,
    string? UnitOfMeasureCode1,
    string? ProductHierarchyLevel01,
    string? ProductHierarchyLevel02,
    string? ProductHierarchyLevel03,
    string? ProductHierarchyLevel04,
    string? ProductHierarchyLevel05,
    string? SrbDepo,
    DateTime? CreatedDate,
    DateTime? LastUpdatedDate,
    bool IsBlocked,
    List<ProductVariantDto>? Variants
);

// Ürün varyantı için DTO
public record ProductVariantDto(
    string? ColorCode,
    string? ColorDescription,
    string? ItemDim1Code, // Beden
    string? ItemDim2Code,
    string? Barcode,
    decimal? Price,
    int? StockQuantity,
    int? ReservedQuantity
);

// Nebim RunQuery için kullanılacak DTO
public record NebimProductQueryDto(
    [Required] string QueryName,
    string? Criteria, // WHERE koşulları
    int Skip = 0,
    int Take = 50
);

// Nebim'den dönen Response için DTO
public record NebimProductQueryResponseDto(
    bool Success,
    string? Message,
    List<Dictionary<string, object>>? Data // Dinamik data için
);

// Ürün arama sonuç sayfası için DTO
public record ProductSearchResponseDto(
    List<ProductListItemDto> Products,
    int TotalCount,
    int Skip,
    int Take,
    bool HasMore
);

// Autocomplete için basit ürün DTO
public record ProductAutocompleteDto(
    string ItemCode,
    string ItemDescription,
    string Brand,
    string Category,
    bool HasVariants,
    decimal StockQty,
    decimal SalePrice,
    // --- YENİ EKLENEN ALANLAR ---
    string ProductGroupCode, // SQL'den gelen ProductAtt01
    string ModelCode ,        // SQL'den gelen ProductAtt05
    string Barcode = ""
);
public class ProductContractCriteriaDto
{
    public string Group { get; set; }
    public string Model { get; set; }
}

// ProductDtos.cs - Sona eklenecek

// Generic Nebim response (SP için)
public record NebimGenericResponseDto(
    bool Success,
    string? Message,
    List<Dictionary<string, object>>? Data
);

// SP çağrısı için request DTO
public record NebimProcedureRequestDto(
    string ProcName,
    Dictionary<string, object> Parameters
);

// SP'den dönen ürün search result (MobilSiparis_UrunAra)
public record ProductSearchItemDto
{
    public string ItemCode { get; init; } = string.Empty;
    public string ItemDescription { get; init; } = string.Empty;
    public string? ColorCode { get; init; }
    public string? ColorDescription { get; init; }
    public string? ItemDim1Code { get; init; }
    public string? ItemDim2Code { get; init; }
    public string Barcode { get; init; } = string.Empty;
    public string? LotCode { get; init; }
    public string? LotIcerigi { get; init; }
    public decimal InventoryQty1 { get; init; }
    public decimal Qty1 { get; init; }
    public decimal SalePrice { get; init; }
    public string DocCurrencyCode { get; init; } = string.Empty;

    // Frontend için display name
    public string DisplayName => BuildDisplayName();

    private string BuildDisplayName()
    {
        var parts = new List<string> { ItemCode, ItemDescription };

        if (!string.IsNullOrEmpty(ColorDescription))
            parts.Add(ColorDescription);

        if (!string.IsNullOrEmpty(ItemDim1Code))
            parts.Add(ItemDim1Code);

        return string.Join(" - ", parts);
    }
}

public record ProductExtraDetailDto
{
    // Temel bilgiler
    public string ItemCode { get; init; } = string.Empty;
    public string ItemDescription { get; init; } = string.Empty;
    public string ColorCode { get; init; } = string.Empty;
    public string ColorDescription { get; init; } = string.Empty;
    public string ItemDim1Code { get; init; } = string.Empty;
    public string ItemDim2Code { get; init; } = string.Empty;
    public string Barcode { get; init; } = string.Empty;

    // Stok bilgileri
    public decimal InventoryQty1 { get; init; }
    public decimal AvailableInventoryQty1 { get; init; }
    public decimal RemaningOrderQty { get; init; }

    // Fiyat bilgileri
    public decimal Price { get; init; } // KDV Hariç
    public decimal PriceVI { get; init; } // KDV Dahil
    public decimal PriceTekil { get; init; } // Tekil fiyat
    public decimal MinPriceVI { get; init; } // Minimum fiyat
    public decimal PurchasePrice { get; init; } // Alış fiyatı
    public decimal KDV { get; init; } // KDV tutarı
    public decimal VatRate { get; init; } // KDV oranı

    // Para birimi
    public string DocCurrencyCode { get; init; } = string.Empty;
    public string SaleCurrencyCode { get; init; } = string.Empty;
    public string PricegroupCode { get; init; } = string.Empty;

    // Lot bilgileri
    public decimal LotQty1 { get; init; }
    public string LotIcerigi { get; init; } = string.Empty;

    // Diğer
    public string Photo { get; init; } = string.Empty;
}
