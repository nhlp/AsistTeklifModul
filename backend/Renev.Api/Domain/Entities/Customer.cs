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

    // YENİ: Sürüm bilgisi (Excel toplu aktarımdan gelir, uygulamaya özel)
    [MaxLength(100)]
    public string? Surum { get; set; }
    // YENİ: Müşteri Adayı mı yoksa müşteri mi?
    public bool IsProspect { get; set; } = false;
    // YENİ: Müşteri adayı için özel kod (PC-XXXXX formatında)
    [MaxLength(20)]
    public string? ProspectCode { get; set; }

    // --- MÜŞTERİ ADAYI TAKİP SÜRECİ ---
    public LeadStatus? LeadStatus { get; set; }
    public DateTime? AdayOnayTarihi { get; set; } // Onaylandı -> 15 günlük sayacın başlangıcı
    public DateTime? FirsatAcilisTarihi { get; set; } // Fırsat girildi -> 120 günlük sayacın başlangıcı
    [MaxLength(2000)]
    public string? Not { get; set; }
    public Guid? SorumluKullaniciId { get; set; } // Bildirimlerin gideceği kullanıcı
    public User? SorumluKullanici { get; set; }
    public DateTime? LeadReminderSentAt { get; set; } // Süre dolmadan hatırlatma bildiriminin en son gönderildiği an (tekrar spam olmasın diye)

    // Excel toplu aktarımdan gelen, adayla ilgili serbest metin alanlar
    [MaxLength(200)]
    public string? Kaynak { get; set; } // Adayın kaynağı (TELEMARKETİNG, NEBİM PARTNER, kişi adı vb.)
    [MaxLength(100)]
    public string? OnayDurumu { get; set; } // Excel'deki onay durumu metni (ONAY / RED / ...)
    [MaxLength(100)]
    public string? SonDurum { get; set; } // Excel'deki son durum metni, sistemin LeadStatus akışından bağımsız, serbest metin

    // Excel'deki sayaç sütunlarının birebir kopyası (sistemin kendi hesapladığı KalanGun'dan bağımsız,
    // salt-okunur — sadece içe aktarılan Excel'de ne yazıyorsa onu göstermek için)
    public DateTime? ExcelKalanSureTarihi { get; set; } // Excel "Kalan Süre" sütunu (tarih)
    public int? ExcelKalanGun { get; set; } // Excel "Kalan Süre/Gün" sütunu (sayı, negatif olabilir)
    public DateTime? ExcelFirsatGecerlilikTarihi { get; set; } // Excel "Fırsat Geçerlilik Tarihi" sütunu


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
    public ICollection<CustomerContact> Contacts { get; set; } = new List<CustomerContact>();
}