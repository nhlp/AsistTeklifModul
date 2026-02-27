using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Domain.Entities;

public class ProductGroupPrice
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    [MaxLength(50)]
    public string ProductGroupCode { get; set; } = string.Empty;

    public decimal Price { get; set; }

    [MaxLength(3)]
    public string CurrencyCode { get; set; } = "USD"; // Varsayılan USD

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
}
