using System.ComponentModel.DataAnnotations;
using Renev.Api.Domain.Enums;

namespace Renev.Api.Domain.Entities;

public class Order
{
    public Guid Id { get; set; } = Guid.NewGuid();

    // --- NEBIM HEADER ALANLARI ---
    [MaxLength(100)]
    public string? OrderNumber { get; set; } // Nebim'den dönecek sipariş no

    [Required]
    public Guid? CustomerId { get; set; }

    [MaxLength(30)]
    [Required]
    public string CustomerCode { get; set; } = string.Empty; // CurrAccCode

    [MaxLength(100)]
    public string CustomerName { get; set; } = string.Empty;

    // Sipariş Bilgileri
    public DateTime OrderDate { get; set; } = DateTime.Now;
    public DateTime? DeliveryDate { get; set; }

    [MaxLength(5)]
    [Required]
    public string OfficeCode { get; set; } = "M"; // appsettings'ten gelecek

    [MaxLength(10)]
    [Required]
    public string WarehouseCode { get; set; } = "M"; // appsettings'ten

    // Teslimat Bilgileri
    [MaxLength(10)]
    public string? DeliveryCompanyCode { get; set; } // Kargo şirketi

    public ShipmentMethodCode ShipmentMethod { get; set; } = ShipmentMethodCode.AnindaTeslim;

    [MaxLength(10)]
    public string? RoundsmanCode { get; set; } // Teslimatçı kodu

    // Finansal Bilgiler
    [MaxLength(10)]
    [Required]
    public string TaxTypeCode { get; set; } = string.Empty; // Vergi tip kodu

    [MaxLength(10)]
    [Required]
    public string CurrencyCode { get; set; } = "TRY";

    // Tutarlar
    public decimal GrossAmount { get; set; } = 0; // Brüt tutar
    public decimal DiscountAmount { get; set; } = 0; // İskonto tutarı
    public decimal NetAmount { get; set; } = 0; // Net tutar
    public decimal VatAmount { get; set; } = 0; // KDV tutarı
    public decimal TotalAmount { get; set; } = 0; // Toplam (Net + KDV)

    // Dip İskonto
    [MaxLength(10)]
    public string? DiscountTypeCode { get; set; }
    public decimal DiscountRate { get; set; } = 0;
    public bool IsDiscountPercentage { get; set; } = true;

    // Açıklama
    [MaxLength(500)]
    public string? Description { get; set; }

    // Durum Bilgileri
    public OrderStatus Status { get; set; } = OrderStatus.Draft; // Taslak, Onaylandı, Gönderildi vs.
    public bool IsCompleted { get; set; } = false;

    // Nebim Senkronizasyon
    public bool IsSyncedWithNebim { get; set; } = false;
    public DateTime? LastNebimSyncAt { get; set; }
    public string? LastNebimSyncError { get; set; }
    [MaxLength(50)]
    public string? NebimOrderId { get; set; } // Nebim'deki ID
    // Onay Bilgileri - YENİ ALANLAR
    public DateTime? ApprovedAt { get; set; }

    [MaxLength(100)]
    public string? ApprovedBy { get; set; }

    public DateTime? RejectedAt { get; set; }

    [MaxLength(100)]
    public string? RejectedBy { get; set; }

    [MaxLength(500)]
    public string? RejectionReason { get; set; }



    // Siparişin tipi. 5: Toptan Satış (Standart), 11: Mağaza Sipariş (Sözleşmeli)
    public int NebimModelType { get; set; } = 5;

    // Model 11 için zorunlu olan "Müşteri Depo Kodu" (Örn: IO_001)
    [MaxLength(30)]
    public string? CustomerWarehouseCode { get; set; }

    // Model 11 için kredili satış bayrağı
    public bool IsCreditSale { get; set; } = false;




    // Audit
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public string CreatedBy { get; set; } = string.Empty;
    public DateTime? UpdatedAt { get; set; }
    public string? UpdatedBy { get; set; }

    public bool IsDeleted { get; set; } = false;
    public DateTime? DeletedAt { get; set; }





    // İlişkiler
    public Customer? Customer { get; set; } = null!;
    public ICollection<OrderLine> OrderLines { get; set; } = new List<OrderLine>();


    //(Contract ilişkisi için)

    // --- SÖZLEŞME İLİŞKİSİ (YENİ) ---
    public Guid? ContractId { get; set; } // Hangi sözleşmeden oluştu
    [MaxLength(50)]
    public string? ContractNumber { get; set; } // Referans
    public CustomerContract? CustomerContract { get; set; } // Navigation property

}