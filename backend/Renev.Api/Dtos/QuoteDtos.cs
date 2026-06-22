using Renev.Api.Domain.Entities;
using Renev.Api.Domain.Enums;
using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Dtos;

// ============= QUOTE LINE DTOs =============

public record CreateQuoteLineDto(

    string ProductGroupCode,
    string ProductGroupDescription,
    string ModelCode,
    string ModelDescription,
    decimal Qty,
    decimal UnitPrice,
    decimal NetPrice,              // Kullanıcının girdiği indirimli fiyat
    decimal VatRate,
    [Required][MaxLength(10)] string CurrencyCode,  // Satır bazında para birimi
    decimal? ExchangeRate          // Kur bilgisi (TL dışında seçilirse)
                                   // LineDescription KALDIRILDI
);

public record QuoteLineDto(
    Guid Id,
    int LineNumber,

    string ProductGroupCode,
    string ProductGroupDescription,
    string ModelCode,
    string ModelDescription,
    decimal Qty,
    decimal UnitPrice,
    decimal NetPrice,              // İndirimli fiyat
    decimal DiscountRate,          // Hesaplanmış iskonto yüzdesi
    decimal DiscountAmount,
    decimal LineAmount,
    decimal NetAmount,
    decimal VatRate,
    decimal VatAmount,
    decimal TotalAmount,
    string CurrencyCode,           // Satır bazında para birimi
    decimal? ExchangeRate,         // Kur bilgisi
    decimal TotalAmountInTRY       // TL karşılığı (Nebim için)
                                   // LineDescription KALDIRILDI
);

// ============= PAYMENT PLAN DTOs =============

public record PaymentPlanItemDto(
    Guid? Id,
    int InstallmentNumber,
    DateTime DueDate,
    decimal Amount,
    string PaymentMethod,
    string? Notes,
    // Yeni Eklenen Alanlar:
    [Required][MaxLength(10)] string CurrencyCode,
    decimal ExchangeRate,
    decimal AmountInTRY
);


// ✅ YENİ: CreatePaymentPlanItemDto (Frontend'den Backend'e gelen giriş)
// Frontend'in yönettiği listeyi kaybetmemek için bu yapıyı kullanıyoruz.
public record CreatePaymentPlanItemDto(
    int InstallmentNumber,
    DateTime DueDate,
    decimal Amount,
    string PaymentMethod,
    string? Notes,
    [Required][MaxLength(10)] string CurrencyCode,
    decimal? ExchangeRate,
    decimal AmountInTRY // Frontend'in hesapladığı bakiye kontrolü için gerekli TL tutarı
);


// ============= QUOTE HEADER DTOs =============

public record CreateQuoteDto(
    [Required] string CustomerCode,
    string CustomerName,
    [Required] string ProductGroupCode,
    string ProductGroupDescription,
    [Required] string ModelCode,
    string ModelDescription,
    DateTime QuoteDate,
    DateTime? ValidUntil,
    string? DiscountTypeCode,
    decimal DiscountRate,
    bool IsDiscountPercentage,
    string? Description,
    string? Notes,
    [Required] List<CreateQuoteLineDto> QuoteLines,
    List<CreatePaymentPlanItemDto>? PaymentPlanItems,
    string? SoftwareVersionCode = null,          // "Baslangic" / "Standart" / "Ileri" / "Kurumsal"
    decimal CampaignDiscountAmount = 0            // İlk alım kampanya indirimi
)
{
    public bool IsValid() => QuoteLines != null && QuoteLines.Count > 0;
}

public record QuoteDetailDto(
    Guid Id,
    string? QuoteNumber,
    Guid? CustomerId,
    string CustomerCode,
    string CustomerName,
    string? CustomerEmail, // ✅ YENİ: Müşteri Email'i
    string ProductGroupCode,
    string ProductGroupDescription,
    string ModelCode,
    string ModelDescription,
    DateTime QuoteDate,
    DateTime? ValidUntil,
    decimal GrossAmount,
    decimal DiscountAmount,
    decimal NetAmount,
    decimal VatAmount,
    decimal TotalAmount,
    string? DiscountTypeCode,
    decimal DiscountRate,
    bool IsDiscountPercentage,
    string? Description,
    string? Notes,
    QuoteStatus Status,
    DateTime? SalesManagerApprovedAt,
    string? SalesManagerApprovedBy,
    DateTime? OwnerApprovedAt,
    string? OwnerApprovedBy,
    DateTime? RejectedAt,
    string? RejectedBy,
    string? RejectionReason,
    bool IsConvertedToContract,
    Guid? ContractId,
    bool IsEmailSent,
    DateTime? EmailSentAt,
    string? EmailSentTo,
    DateTime CreatedAt,
    string CreatedBy,
    DateTime? UpdatedAt,
    string? UpdatedBy,
    List<QuoteLineDto> QuoteLines,
    List<PaymentPlanItemDto>? PaymentPlan,
    string? RevisionNote,
    string? SoftwareVersionCode,             // "Baslangic" / "Standart" / "Ileri" / "Kurumsal"
    decimal CampaignDiscountAmount,          // İlk alım kampanya indirimi
    decimal MonthlyMaintenanceFee            // Hesaplanan aylık bakım ücreti
);

public record QuoteListItemDto(
    Guid Id,
    string? QuoteNumber,
    string CustomerCode,
    string CustomerName,
    string ProductGroupDescription,
    string ModelDescription,
    DateTime QuoteDate,
    DateTime? ValidUntil,
    decimal TotalAmount,
    QuoteStatus Status,
    bool IsConvertedToContract,
    Guid? ContractId,
    int LineCount,
    DateTime CreatedAt
);

public record UpdateQuoteDto(
    Guid Id,
    string CustomerCode,
    string CustomerName,
    string ProductGroupCode,
    string ProductGroupDescription,
    string ModelCode,
    string ModelDescription,
    DateTime QuoteDate,
    DateTime? ValidUntil,
    string? DiscountTypeCode,
    decimal DiscountRate,
    bool IsDiscountPercentage,
    string? Description,
    string? Notes,
    List<CreateQuoteLineDto> QuoteLines,
    List<CreatePaymentPlanItemDto>? PaymentPlanItems,
    string? SoftwareVersionCode = null,
    decimal CampaignDiscountAmount = 0
);

public record ChangeQuoteStatusDto(
    [Required] Guid QuoteId,
    [Required] QuoteStatus NewStatus,
    string? Reason
);

public record QuoteSearchFilterDto(
    string? QuoteNumber,
    string? CustomerCode,
    DateTime? QuoteDateFrom,
    DateTime? QuoteDateTo,
    QuoteStatus? Status,
    bool? IsConvertedToContract,
    string? ProductGroupCode,
    string? ModelCode,
    string? SearchTerm,
    int Skip = 0,
    int Take = 50
);

public record QuoteSearchResultDto(
    List<QuoteListItemDto> Quotes,
    int TotalCount,
    int Skip,
    int Take,
    bool HasMore
);

// ============= CALCULATION DTOs =============

public record QuoteCalculationDto(
    decimal GrossAmount,
    decimal LineDiscountAmount,
    decimal SubTotal,
    decimal BottomDiscountAmount,
    decimal NetAmount,
    decimal VatAmount,
    decimal TotalAmount,
    decimal MonthlyMaintenanceFee,
    List<QuoteLineCalculationDto> Lines
);

public record QuoteLineCalculationDto(

    decimal Qty,
    decimal UnitPrice,
    decimal NetPrice,              // İndirimli fiyat
    decimal LineAmount,
    decimal DiscountRate,          // Hesaplanmış
    decimal DiscountAmount,
    decimal NetAmount,
    decimal VatRate,
    decimal VatAmount,
    decimal TotalAmount,
    string CurrencyCode,           // Satır bazında
    decimal? ExchangeRate,         // Kur
    decimal TotalAmountInTRY       // TL karşılığı
);

// ============= CONVERSION DTO =============

public record ConvertQuoteToContractDto(
    [Required] Guid QuoteId,
    DateTime? StartDate,
    DateTime? EndDate,
    string? AdditionalNotes
);

// ============= EMAIL DTO =============

public record SendQuoteEmailDto(
    [Required] Guid QuoteId,
    [Required] string ToEmail, // [EmailAddress] kaldırıldı, çoklu gönderim için
    string? CcEmail,
    string? Subject,
    string? CustomMessage,
    bool IncludePaymentPlan         // Ödeme planını email'e dahil et
);