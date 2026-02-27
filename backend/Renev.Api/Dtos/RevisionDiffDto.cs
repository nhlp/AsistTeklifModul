namespace Renev.Api.Dtos;

/// <summary>
/// Tek bir teklif satırının nasıl değiştiğini açıklar
/// ChangeType: "Added" | "Removed" | "Changed" | "Unchanged"
/// </summary>
public record RevisionLineDiffDto(
    string ModelCode,
    string ModelDescription,
    string ProductGroupDescription,
    string ChangeType,
    decimal? OldQty,
    decimal? NewQty,
    decimal? OldUnitPrice,
    decimal? NewUnitPrice,
    decimal? OldNetPrice,
    decimal? NewNetPrice,
    string? OldCurrencyCode,
    string? NewCurrencyCode
);

/// <summary>
/// Revize özeti: orijinal sözleşme satırları vs güncel teklif satırları
/// </summary>
public record RevisionDiffDto(
    Guid QuoteId,
    string RevisionNote,
    string RequestedByName,
    DateTime RequestedAt,
    List<RevisionLineDiffDto> Lines,
    bool HasChanges,
    DateTime? OldValidUntil = null,
    DateTime? NewValidUntil = null
);
