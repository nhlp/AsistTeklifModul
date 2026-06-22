using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Renev.Api.Domain.Entities;

public class PriceListItem
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    public Guid VersionId { get; set; }

    [MaxLength(200)]
    public string Category { get; set; } = string.Empty; // e.g., "Nebim V3 ERP"

    [MaxLength(50)]
    public string? ItemCode { get; set; } // e.g., "L3ERP001"

    [Required]
    [MaxLength(500)]
    public string ItemName { get; set; } = string.Empty;

    [Column(TypeName = "decimal(18,2)")]
    public decimal UnitPrice { get; set; }

    [MaxLength(10)]
    public string CurrencyCode { get; set; } = "TRY";

    [Column(TypeName = "decimal(18,2)")]
    public decimal? PersonHour { get; set; }

    [Column(TypeName = "decimal(18,2)")]
    public decimal? PersonDay { get; set; }

    public int DisplayOrder { get; set; }

    [ForeignKey("VersionId")]
    public PriceListVersion Version { get; set; } = null!;
}
