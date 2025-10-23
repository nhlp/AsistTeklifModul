using Renev.Api.Domain.Entities;
using Renev.Api.Domain.Enums;
using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Dtos;

// ============= QUOTE LINE DTOs =============

public record CreateQuoteLineDto(
    [MaxLength(200)] string ItemDescription,
    string ProductGroupCode,    
    string ProductGroupDescription,
    string ModelCode,             
    string ModelDescription,      
    decimal Qty,
    decimal UnitPrice,
    decimal DiscountRate,
    decimal VatRate,
    string? LineDescription
);

public record QuoteLineDto(
    Guid Id,
    int LineNumber,
    string ItemDescription,
    string ProductGroupCode,     
    string ProductGroupDescription, 
    string ModelCode,          
    string ModelDescription,    

    decimal Qty,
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
    [Required] string CurrencyCode,
    [Required] string TaxTypeCode,
    string? DiscountTypeCode,
    decimal DiscountRate,
    bool IsDiscountPercentage,
    string? Description,
    string? Notes,
    [Required] List<CreateQuoteLineDto> QuoteLines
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
    string ProductGroupCode,
    string ProductGroupDescription,
    string ModelCode,
    string ModelDescription,
    DateTime QuoteDate,
    DateTime? ValidUntil,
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
    List<QuoteLineDto> QuoteLines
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
    string CurrencyCode,
    decimal TotalAmount,
    QuoteStatus Status,
    bool IsConvertedToContract,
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
    string CurrencyCode,
    string TaxTypeCode,
    string? DiscountTypeCode,
    decimal DiscountRate,
    bool IsDiscountPercentage,
    string? Description,
    string? Notes,
    List<CreateQuoteLineDto> QuoteLines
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
    List<QuoteLineCalculationDto> Lines
);

public record QuoteLineCalculationDto(
    string ItemDescription,
    decimal Qty,
    decimal UnitPrice,
    decimal LineAmount,
    decimal DiscountRate,
    decimal DiscountAmount,
    decimal NetAmount,
    decimal VatRate,
    decimal VatAmount,
    decimal TotalAmount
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
    [Required][EmailAddress] string ToEmail,
    string? CcEmail,
    string? Subject,
    string? CustomMessage
);