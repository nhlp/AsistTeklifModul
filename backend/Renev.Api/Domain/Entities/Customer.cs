namespace Renev.Api.Domain.Entities;

public class Customer
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required string CompanyName { get; set; } // Firma Adı
    public string? ContactPerson { get; set; } // Yetkili Kişi (opsiyonel)
    public string? Email { get; set; }
    public string? PhoneNumber { get; set; }
    public string? Address { get; set; }
    public string? TaxOffice { get; set; } // Vergi Dairesi
    public string? TaxNumber { get; set; } // Vergi Numarası
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;


}
