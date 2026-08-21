// Dtos/SalesOpportunityDtos.cs
using System.ComponentModel.DataAnnotations;
using Renev.Api.Domain.Enums;

namespace Renev.Api.Dtos;

public record SalesOpportunityDto(
    Guid Id,
    SalesOpportunityCategory Category,
    Guid? CustomerId,
    string MusteriAdi,
    bool CustomerLinked, // CustomerId gerçekten mevcut bir kayda bağlı mı (import'ta eşleşmemiş olabilir)
    DateTime? TeklifTarihi,
    string? FirsatTipi,
    string? FirsatAciklamasi,
    string? Icerik,
    string? Il,
    DateTime? TeklifRandevuTarihi,
    string? DovizliTeklif,
    decimal? IlkTeklifBedeli,
    decimal? NebimExtraBedeli,
    decimal? SonTeklifBedeli,
    decimal? SonNebimExtraBedeli,
    string? Durum,
    string? Yorum,
    DateTime CreatedAt,
    DateTime? UpdatedAt
);

public record CreateSalesOpportunityDto(
    SalesOpportunityCategory Category,
    [Required] Guid CustomerId, // sistemde kayıtlı müşteri/müşteri adayından seçim zorunlu
    DateTime? TeklifTarihi,
    [MaxLength(100)] string? FirsatTipi,
    [MaxLength(500)] string? FirsatAciklamasi,
    [MaxLength(100)] string? Icerik,
    [MaxLength(100)] string? Il,
    DateTime? TeklifRandevuTarihi,
    [MaxLength(50)] string? DovizliTeklif,
    decimal? IlkTeklifBedeli,
    decimal? NebimExtraBedeli,
    decimal? SonTeklifBedeli,
    decimal? SonNebimExtraBedeli,
    [MaxLength(100)] string? Durum,
    [MaxLength(2000)] string? Yorum
);

public record UpdateSalesOpportunityDto(
    Guid CustomerId,
    DateTime? TeklifTarihi,
    [MaxLength(100)] string? FirsatTipi,
    [MaxLength(500)] string? FirsatAciklamasi,
    [MaxLength(100)] string? Icerik,
    [MaxLength(100)] string? Il,
    DateTime? TeklifRandevuTarihi,
    [MaxLength(50)] string? DovizliTeklif,
    decimal? IlkTeklifBedeli,
    decimal? NebimExtraBedeli,
    decimal? SonTeklifBedeli,
    decimal? SonNebimExtraBedeli,
    [MaxLength(100)] string? Durum,
    [MaxLength(2000)] string? Yorum
);

public record BulkDeleteSalesOpportunitiesDto(
    [Required] List<Guid> Ids
);

public record SalesOpportunityImportRowResult(
    string Sheet,
    int Row,
    string Reason
);

public record SalesOpportunityImportResultDto(
    int Imported,
    int MatchedCustomerCount,
    int UnmatchedCount,
    int SkippedCount,
    List<SalesOpportunityImportRowResult> Unmatched,
    List<SalesOpportunityImportRowResult> Skipped
);
