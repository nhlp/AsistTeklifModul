using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Domain.Entities;

public class PriceListVersion
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    [MaxLength(200)]
    public string Name { get; set; } = string.Empty; // e.g., "Nebim V3 Standart Sürüm"

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<PriceListItem> Items { get; set; } = new List<PriceListItem>();
}
