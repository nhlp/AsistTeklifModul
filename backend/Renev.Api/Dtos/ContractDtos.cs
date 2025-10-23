using System.ComponentModel.DataAnnotations;
using Renev.Api.Domain.Enums;

namespace Renev.Api.Dtos;

// ============= CONTRACT LINE DTOs =============

public record CreateContractLineDto(
    [MaxLength(200)] string ItemDescription,
    decimal Qty,
    decimal UnitPrice,
    decimal DiscountRate,
    decimal VatRate,
    string? LineDescription
);

public record ContractLineDto(
    Guid Id,
    int LineNumber,
    string ItemDescription,
    string ProductGroupCode,
    string ProductGroupDescription,
    string ModelCode,
    string ModelDescription,
    decimal Qty,
    decimal RemainingQty,
    decimal UsedQty,
    decimal UnitPrice,
    decimal DiscountRate,
    decimal DiscountAmount,
    decimal LineAmount,
    decimal NetAmount,
    decimal VatRate,
    decimal VatAmount,
    decimal TotalAmount,
    string? LineDescription
);

// ============= CONTRACT HEADER DTOs =============

public record ContractDetailDto(
    Guid Id,
    string? ContractNumber,
    Guid QuoteId,
    string? QuoteNumber,
    Guid? CustomerId,
    string CustomerCode,
    string CustomerName,
    DateTime ContractDate,
    DateTime? StartDate,
    DateTime? EndDate,
    string CurrencyCode,
    string TaxTypeCode,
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
    ContractStatus Status,
    bool IsPaymentDocumentEntered,
    //DateTime? PaymentDocumentEnteredAt,
    //string? PaymentDocumentEnteredBy,
    //string? PaymentDocumentNumber,
    decimal? PaidAmount,
    decimal? RemainingAmount,
    bool IsConvertedToOrder,
    int ConvertedOrderCount,
    DateTime? RejectedAt,
    string? RejectedBy,
    string? RejectionReason,
    bool IsEmailSent,
    DateTime? EmailSentAt,
    string? EmailSentTo,
    DateTime CreatedAt,
    string CreatedBy,
    DateTime? UpdatedAt,
    string? UpdatedBy,
    List<ContractLineDto> ContractLines
);

public record ContractListItemDto(
    Guid Id,
    string? ContractNumber,
    string? QuoteNumber,
    string CustomerCode,
    string CustomerName,
    
    DateTime ContractDate,
    DateTime? EndDate,
    string CurrencyCode,
    decimal TotalAmount,
    decimal PaidAmount,             
    decimal RemainingAmount,        
    ContractStatus Status,
    bool IsPaymentDocumentEntered,
    bool IsConvertedToOrder,
    int ConvertedOrderCount,
    int LineCount,
    DateTime CreatedAt
);

public record UpdateContractDto(
    Guid Id,
    DateTime? StartDate,
    DateTime? EndDate,
    string? Description,
    string? Notes
);

public record ContractSearchFilterDto(
    string? ContractNumber,
    string? QuoteNumber,
    string? CustomerCode,
    DateTime? ContractDateFrom,
    DateTime? ContractDateTo,
    ContractStatus? Status,
    bool? IsPaymentDocumentEntered,
    bool? IsConvertedToOrder,
    string? ProductGroupCode,
    string? ModelCode,
    int Skip = 0,
    int Take = 50
);

public record ContractSearchResultDto(
    List<ContractListItemDto> Contracts,
    int TotalCount,
    int Skip,
    int Take,
    bool HasMore
);

// ============= PAYMENT DOCUMENT DTO =============

public record EnterPaymentDocumentDto(
    [Required] Guid ContractId,
    [Required][MaxLength(100)] string PaymentDocumentNumber,
    [Required] decimal PaidAmount,
    string? Notes
);// ============= PAYMENT DOCUMENT DTOs =============

/// <summary>
/// Ödeme kaydı oluşturma DTO
/// </summary>
public record CreatePaymentDocumentDto(
    [Required] Guid ContractId,
    [Required][MaxLength(100)] string PaymentDocumentNumber,
    [Required] decimal PaidAmount,
    DateTime? PaymentDate,
    string? Notes
);

/// <summary>
/// Ödeme kaydı detay DTO
/// </summary>
public record PaymentDocumentDto(
    Guid Id,
    Guid ContractId,
    string PaymentDocumentNumber,
    decimal PaidAmount,
    DateTime PaymentDate,
    string? Notes,
    DateTime CreatedAt,
    string CreatedBy,
    string CreatedByName,
    List<PaymentDocumentFileDto> Files
);

/// <summary>
/// Ödeme dosyası DTO
/// </summary>
public record PaymentDocumentFileDto(
    Guid Id,
    Guid PaymentDocumentId,
    string OriginalFileName,
    string ContentType,
    long FileSize,
    string? Description,
    DateTime UploadedAt,
    string UploadedBy,
    string UploadedByName
);

/// <summary>
/// Dosya yükleme response DTO
/// </summary>
public record UploadFileResponseDto(
    Guid FileId,
    string OriginalFileName,
    string ContentType,
    long FileSize,
    DateTime UploadedAt
);

/// <summary>
/// Ödeme geçmişi listesi DTO
/// </summary>
public record PaymentHistoryDto(
    List<PaymentDocumentDto> Payments,
    decimal TotalPaid,
    decimal RemainingAmount,
    int PaymentCount
);

// ============= ORDER CONVERSION DTO =============

public record ConvertContractToOrderDto(
    [Required] Guid ContractId,
    string? OrderNotes
);

// ============= EMAIL DTO =============

public record SendContractEmailDto(
    [Required] Guid ContractId,
    [Required][EmailAddress] string ToEmail,
    string? CcEmail,
    string? Subject,
    string? CustomMessage
);
