using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Domain.Entities;

public class OrderLine
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    public Guid OrderId { get; set; }

    public int LineNumber { get; set; } // Satır numarası (1, 2, 3...)

    // --- ÜRÜN BİLGİLERİ ---
    [MaxLength(30)]
    [Required]
    public string ItemCode { get; set; } = string.Empty;

    [MaxLength(100)]
    public string ItemDescription { get; set; } = string.Empty;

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

    // LOT BİLGİLERİ - ÇOK ÖNEMLİ!
    [MaxLength(30)]
    public string? LotCode { get; set; } // LOT numarası

    public int LotQty { get; set; } = 1; // LOT içindeki adet (örn: 1 koli = 12 adet)

    // --- MİKTAR VE FİYAT ---
    public decimal Qty { get; set; } = 1; // Sipariş miktarı
    public decimal UnitPrice { get; set; } = 0; // Birim fiyat (KDV Hariç)

    // İskonto
    public decimal DiscountRate { get; set; } = 0; // Satır iskontosu (%)
    public decimal DiscountAmount { get; set; } = 0; // İskonto tutarı

    // Tutarlar
    public decimal LineAmount { get; set; } = 0; // Satır tutarı (iskonto öncesi)
    public decimal NetAmount { get; set; } = 0; // Net tutar (iskonto sonrası)
    public decimal VatRate { get; set; } = 0; // KDV oranı (%)
    public decimal VatAmount { get; set; } = 0; // KDV tutarı
    public decimal TotalAmount { get; set; } = 0; // Toplam (Net + KDV)

    // Stok Bilgileri
    public decimal AvailableStock { get; set; } = 0; // Kullanılabilir stok
    public decimal ReservedStock { get; set; } = 0; // Açık sipariş

    // Minimum Fiyat Kontrolü (PHP'deki MinPriceVI)
    public decimal? MinPrice { get; set; }

    [MaxLength(200)]
    public string? LineDescription { get; set; }

    // Nebim Entegrasyon
    [MaxLength(50)]
    public string? NebimLineId { get; set; } // Nebim tarafındaki satır ID'si

    // Audit
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }

    // İlişki
    public Order Order { get; set; } = null!;
    public ICollection<OrderLineSerial> Serials { get; set; } = new List<OrderLineSerial>();
}