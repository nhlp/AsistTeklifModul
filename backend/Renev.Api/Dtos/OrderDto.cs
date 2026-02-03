using Renev.Api.Domain.Enums;
using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Renev.Api.Dtos;

// ============= ORDER LINE DTOs =============

// Sipariş satırı oluşturma DTO
public record CreateOrderLineDto(
    [Required] string ItemCode,
    string ItemDescription,
    string? ColorCode,
    string? ColorDescription,
    string? ItemDim1Code, // Beden
    string? ItemDim2Code,
    string? Barcode,
    string? LotCode, // LOT numarası - ÖNEMLİ!
    int LotQty, // LOT içindeki adet
    [Range(0, double.MaxValue)] decimal Qty,
    [Range(0, double.MaxValue)] decimal UnitPrice,
    [Range(0, 100)] decimal DiscountRate, // Satır iskontosu %
    decimal VatRate,
    decimal? MinPrice, // Minimum fiyat kontrolü için
    string? LineDescription
);

// Sipariş satırı response DTO
public record OrderLineDto(
    Guid Id,
    int LineNumber,
    string ItemCode,
    string ItemDescription,
    string? ColorCode,
    string? ColorDescription,
    string? ItemDim1Code,
    string? ItemDim2Code,
    string? Barcode,
    string? LotCode,
    int LotQty,
    decimal Qty,
    decimal ShippedQty,
    decimal RemainingQty,
    decimal UnitPrice,
    decimal DiscountRate,
    decimal DiscountAmount,
    decimal LineAmount,
    decimal NetAmount,
    decimal VatRate,
    decimal VatAmount,
    decimal TotalAmount,
    decimal AvailableStock,
    decimal ReservedStock,
    decimal? MinPrice,
    string? LineDescription,
    string? NebimLineId
);

// ============= ORDER HEADER DTOs =============

// Sipariş oluşturma DTO

public enum OrderOverLimitAction
{
    None = 0,           // Hata fırlat (Varsayılan)
    SeparateSale = 1,   // Münferit Satış (Stoktan düş, sözleşmeyi aşan kısmı yok say)
    WaitConsignment = 2 // Konsinye Beklet (Sözleşme Bekliyor statüsüne al)
}

public record CreateOrderDto(
    [Required] string CustomerCode,
    string CustomerName,
    DateTime OrderDate,
    DateTime? DeliveryDate,
    [Required] string OfficeCode,
    [Required] string WarehouseCode,
    string? DeliveryCompanyCode,
    ShipmentMethodCode ShipmentMethod,
    string? RoundsmanCode,
    [Required] string TaxTypeCode,
    [Required] string CurrencyCode,
    string? DiscountTypeCode,
    decimal DiscountRate,
    bool IsDiscountPercentage,
    string? Description,
    // Sözleşme referansı
    Guid? ContractId,
    string? ContractNumber,
    [Required] List<CreateOrderLineDto> OrderLines,

    int NebimModelType = 5, // Varsayılan 5, Konsinye 11 Frontendden
    string? CustomerWarehouseCode = null,
    bool IsCreditSale = false,
    OrderOverLimitAction OverLimitAction = OrderOverLimitAction.None // YENİ: Aşım aksiyonu
)
{
    public bool IsValid() => OrderLines != null && OrderLines.Count > 0;
}

// Sipariş detay DTO (tüm bilgilerle)

public record OrderDetailDto(
    Guid Id,
    string? OrderNumber,
    Guid? CustomerId,
    string CustomerCode,
    string CustomerName,
    DateTime OrderDate,
    DateTime? DeliveryDate,
    string OfficeCode,
    string WarehouseCode,
    string? DeliveryCompanyCode,
    ShipmentMethodCode ShipmentMethod,
    string? RoundsmanCode,
    string TaxTypeCode,
    string CurrencyCode,
    decimal GrossAmount,
    decimal DiscountAmount,
    decimal NetAmount,
    decimal VatAmount,
    decimal TotalAmount,
    string? DiscountTypeCode,
    decimal DiscountRate,
    bool IsDiscountPercentage,
    string? Description,
    OrderStatus Status,
    bool IsCompleted,
    bool IsSyncedWithNebim,
    DateTime? LastNebimSyncAt,
    string? LastNebimSyncError,
    string? NebimOrderId,

    // Onay/Red Bilgileri
    DateTime? ApprovedAt,
    string? ApprovedBy,        //  string (username)
    DateTime? RejectedAt,
    string? RejectedBy,        //  string (username)
    string? RejectionReason,

    // Sistem Bilgileri
    DateTime CreatedAt,
    string CreatedBy,          //  string (username)
    DateTime? UpdatedAt,
    string? UpdatedBy,         //  string (username)

    List<OrderLineDto> OrderLines
);

// Sipariş liste DTO (liste görünümü için basit)
public record OrderListItemDto(
Guid Id,
string? OrderNumber,
string CustomerCode,
string CustomerName,
DateTime OrderDate,
DateTime? DeliveryDate,
string CurrencyCode,
decimal TotalAmount,
OrderStatus Status,
bool IsSyncedWithNebim,
string? NebimOrderId, // Added NebimOrderId
int LineCount,
DateTime CreatedAt
);

// Sipariş güncelleme DTO
public record UpdateOrderDto(
    Guid Id,
    DateTime OrderDate, 
    DateTime? DeliveryDate,
    string? DeliveryCompanyCode,
    ShipmentMethodCode ShipmentMethod,
    string? RoundsmanCode,
    string? Description,
    string? DiscountTypeCode,
    decimal DiscountRate,
    bool IsDiscountPercentage,
    string TaxTypeCode, //  vergi tipi kaybolmasın

    Guid? ContractId,
    string? ContractNumber,

    List<CreateOrderLineDto> OrderLines
);

// Sipariş durum değiştirme DTO
public record ChangeOrderStatusDto(
    [Required] Guid OrderId,
    [Required] OrderStatus NewStatus,
    string? Reason  
);

// Sipariş arama/filtreleme DTO
public record OrderSearchFilterDto(
    string? OrderNumber,
    string? CustomerCode,
    DateTime? OrderDateFrom,
    DateTime? OrderDateTo,
    DateTime? DeliveryDateFrom,
    DateTime? DeliveryDateTo,
    OrderStatus? Status,
    bool? IsSyncedWithNebim,
    string? CurrencyCode,
    string? SearchTerm,
    int Skip = 0,
    int Take = 50
);

// Sipariş arama sonuç DTO
public record OrderSearchResultDto(
    List<OrderListItemDto> Orders,
    int TotalCount,
    int Skip,
    int Take,
    bool HasMore
);

// ============= NEBIM SYNC DTOs =============

// Nebim'e sipariş gönderme için DTO
public record NebimOrderRequestDto(
    int ModelType,
    string CustomerCode,
    string OfficeCode,
    string WarehouseCode,
    string? StoreCode,


    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    string? DeliveryCompanyCode,  // Null ise JSON'dan çıkar

    int ShipmentMethodCode,
    string OrderDate,
    bool IsCompleted,
    bool IsSalesViaInternet,
    string? DocumentNumber,

      [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    string? Description,  // Null ise JSON'dan çıkar

    Guid ShippingPostalAddressID,  
    Guid BillingPostalAddressID,  
    List<NebimOrderLineDto> Lines,
   [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    List<object>? Discounts,  // Null ise JSON'dan çıkar

    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    List<object>? Payments  // Null ise JSON'dan çıkar
);

// Nebim sipariş satırı
public record NebimOrderLineDto(
    string? ColorCode,
    string ItemCode,
    string? ItemDim1Code,
    string? UsedBarcode,
    decimal Qty1,
    decimal LDisRate1, // Satır iskonto %
    string PriceVI, // Fiyat (KDV Dahil)
    string? LineDescription
);

// Nebim LOT satırı (alternatif)
public record NebimSumLineDto(
    string LotBarcode,
    decimal Qty1
);

// Nebim dip iskonto
public record NebimDiscountDto(
    string DiscountTypeCode,
    decimal Value,
    string DiscountReasonCode,
    bool IsPercentage
);

// Nebim ödeme
public record NebimPaymentDto(
    int PaymentType, // 1: Nakit, 2: Kredi Kartı, 4: Havale, 7: Çek
    string? Code, // Kasa/Banka/Çek kodu
    string? CreditCardTypeCode,
    int InstallmentCount,
    string CurrencyCode,
    decimal Amount
);

// Nebim'den dönen sipariş response
public record NebimOrderResponseDto(
    bool Success,
    string? Message,
    string? OrderNumber,
    string? NebimOrderId,
    List<string>? Errors
);

// ============= CALCULATION DTOs =============

// Sipariş hesaplama sonucu (client-side validation için)
public record OrderCalculationDto(
    decimal GrossAmount,
    decimal LineDiscountAmount,
    decimal SubTotal, // Satır iskontoları sonrası
    decimal BottomDiscountAmount, // Dip iskonto
    decimal NetAmount, // İskontolar sonrası net
    decimal VatAmount, // KDV toplamı
    decimal TotalAmount, // Genel toplam
    List<OrderLineCalculationDto> Lines
);

// Satır hesaplama detayı
public record OrderLineCalculationDto(
    string ItemCode,
    decimal Qty,
    decimal UnitPrice,
    decimal LineAmount, // Qty * UnitPrice
    decimal DiscountRate,
    decimal DiscountAmount,
    decimal NetAmount, // İskonto sonrası
    decimal VatRate,
    decimal VatAmount,
    decimal TotalAmount // KDV dahil
);