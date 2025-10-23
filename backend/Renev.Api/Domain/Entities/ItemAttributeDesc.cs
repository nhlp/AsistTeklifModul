using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Renev.Api.Domain.Entities;

/// <summary>
/// Ürün Özellik Tanımları (Nebim'den gelen cdItemAttributeDesc tablosu)
/// AttributeTypeCode=1: Ürün Ana Grubu
/// AttributeTypeCode=5: Model
/// </summary>
[Table("cdItemAttributeDesc")]
public class ItemAttributeDesc
{
    [Key]
    public Guid RowGuid { get; set; } = Guid.NewGuid();

    public byte ItemTypeCode { get; set; } // 1=Ürün, 2=Malzeme vs.

    public byte AttributeTypeCode { get; set; } // 1=Ana Grup, 5=Model

    [NotMapped]
    public string LangCode { get; set; }


    [MaxLength(20)]
    [Required]
    public string AttributeCode { get; set; } = string.Empty;

    [MaxLength(100)]
    public string AttributeDescription { get; set; } = string.Empty;

    [MaxLength(50)]
    public string? CreatedUserName { get; set; }

    public DateTime? CreatedDate { get; set; }

    [MaxLength(50)]
    public string? LastUpdatedUserName { get; set; }

    public DateTime? LastUpdatedDate { get; set; }

    // Local tracking
    public DateTime LocalCreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime LocalUpdatedAt { get; set; } = DateTime.UtcNow;
}