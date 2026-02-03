// Domain/Entities/Product.cs
using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Domain.Entities;

public class Product
{
    [Key]
    public Guid Id { get; set; }

    [Required]
    [MaxLength(30)]
    public string ProductCode { get; set; } = string.Empty; // ItemCode

    [MaxLength(100)]
    public string ProductDescription { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? ProductAtt01Desc { get; set; } // Marka vs.

    [MaxLength(100)]
    public string? ProductAtt02Desc { get; set; }

    [MaxLength(100)]
    public string? ProductAtt03Desc { get; set; }

    [MaxLength(100)]
    public string? ProductAtt04Desc { get; set; } // Önemli özellik

    [MaxLength(100)]
    public string? ProductAtt05Desc { get; set; }

    [MaxLength(100)]
    public string? ProductAtt06Desc { get; set; }

    [MaxLength(100)]
    public string? ProductAtt07Desc { get; set; }

    [MaxLength(100)]
    public string? ProductAtt08Desc { get; set; }

    public int ProductTypeCode { get; set; }

    [MaxLength(100)]
    public string? ProductTypeDescription { get; set; }

    public int ItemDimTypeCode { get; set; } // 0=Varyantsız, 1=Renk, 2=Renk-Beden

    [MaxLength(50)]
    public string? ItemDimTypeDescription { get; set; }

    [MaxLength(10)]
    public string? UnitOfMeasureCode1 { get; set; }

    // Hiyerarşi bilgileri
    [MaxLength(100)]
    public string? ProductHierarchyLevel01 { get; set; } // Ana kategori

    [MaxLength(100)]
    public string? ProductHierarchyLevel02 { get; set; }

    [MaxLength(100)]
    public string? ProductHierarchyLevel03 { get; set; }

    [MaxLength(100)]
    public string? ProductHierarchyLevel04 { get; set; }

    [MaxLength(100)]
    public string? ProductHierarchyLevel05 { get; set; }

    // Stok bilgisi (varchar olarak Nebim'den gelecek)
    [MaxLength(50)]
    public string? SrbDepo { get; set; } // Depo stok miktarı (String görsel)
    
    public decimal StockQty { get; set; } = 0; // Sayısal stok

    public DateTime CreatedDate { get; set; }
    public DateTime? LastUpdatedDate { get; set; }
    public bool IsBlocked { get; set; }

    // Local tracking
    public DateTime LocalCreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime LocalUpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation Properties - Gelecekte varyantlar için
    public virtual ICollection<ProductVariant>? Variants { get; set; }
}

// Domain/Entities/ProductVariant.cs - Renk-Beden kombinasyonları için
public class ProductVariant
{
    [Key]
    public Guid Id { get; set; }

    [Required]
    public Guid ProductId { get; set; }

    [MaxLength(10)]
    public string? ColorCode { get; set; }

    [MaxLength(50)]
    public string? ColorDescription { get; set; }

    [MaxLength(10)]
    public string? ItemDim1Code { get; set; } // Beden

    [MaxLength(10)]
    public string? ItemDim2Code { get; set; }

    [MaxLength(30)]
    public string? Barcode { get; set; }

    // Stok ve fiyat bilgileri
    public decimal? Price { get; set; }
    public int? StockQuantity { get; set; }
    public int? ReservedQuantity { get; set; }

    public DateTime LocalCreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime LocalUpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation Property
    public virtual Product Product { get; set; } = null!;
}