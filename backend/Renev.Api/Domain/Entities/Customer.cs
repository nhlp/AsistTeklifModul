using System.ComponentModel.DataAnnotations;
using Renev.Api.Domain.Enums; 

namespace Renev.Api.Domain.Entities;

public class Customer
{
    public Guid Id { get; set; } = Guid.NewGuid();

    // --- NEBIM ALANLARI (Birebir Eşleşme) ---
    [MaxLength(30)]
    public string? CurrAccCode { get; set; }

    [MaxLength(100)]
    public string? CurrAccDescription { get; set; } 

    [MaxLength(60)]
    public string? FirstName { get; set; } // Perakende müşteriler için 

    [MaxLength(60)]
    public string? LastName { get; set; } // Perakende müşteriler için 

    [MaxLength(20)]
    public string? IdentityNum { get; set; } 

    [MaxLength(100)]
    public string? TaxOffice { get; set; }

    [MaxLength(20)]
    public string? TaxNumber { get; set; }

    [MaxLength(20)]
    public string? MersisNum { get; set; } 

    public decimal CreditLimit { get; set; } = 0;
    public decimal Balance { get; set; } = 0; // Güncel Bakiye/Risk (Nebim'den)

    // YENİ: Müşteri tipini Nebim'deki gibi tutacağız.
    public CustomerTypeCode CustomerType { get; set; } 

    // --- UYGULAMAYA ÖZEL ALANLAR (Nebim'e Gönderilmeyecek) ---
    [EmailAddress]
    [MaxLength(100)]
    public string Email { get; set; } = string.Empty; // Nebim'de Communications altında, biz kolay erişim için burada da tutabiliriz.
    // YENİ: Müşteri Adayı mı yoksa müşteri mi?
    public bool IsProspect { get; set; } = false;
    // YENİ: Müşteri adayı için özel kod (PC-XXXXX formatında)
    [MaxLength(20)]
    public string? ProspectCode { get; set; }


    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
    public bool IsActive { get; set; } = true;
	public bool IsDeleted { get; set; } = false;
    public DateTime? DeletedAt { get; set; }
    public string? DeletedBy { get; set; }
	
	
    public bool IsSyncedWithNebim { get; set; } = false;
    public DateTime? LastNebimSyncAt { get; set; }
    public string? LastNebimSyncError { get; set; }

    // --- İLİŞKİLER ---
    public ICollection<CustomerAddress> Addresses { get; set; } = new List<CustomerAddress>();
    public ICollection<CustomerCommunication> Communications { get; set; } = new List<CustomerCommunication>();
}