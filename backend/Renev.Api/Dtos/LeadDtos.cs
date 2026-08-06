// Dtos/LeadDtos.cs
using System.ComponentModel.DataAnnotations;
using Renev.Api.Domain.Enums;

namespace Renev.Api.Dtos;

public record LeadAddressDto(
    string Address,
    string? CityCode,
    string? DistrictCode
);

public record LeadContactDto(
    string? Name,
    string? Phone
);

// Müşteri Adayı Listesi DTO
public record LeadDto(
    Guid Id,
    string CurrAccDescription,
    string? ProspectCode,
    LeadStatus LeadStatus,
    DateTime CreatedAt, // Aday açılış tarihi
    DateTime? AdayOnayTarihi,
    DateTime? FirsatAcilisTarihi,
    int? KalanGun,
    string? Not,
    Guid? SorumluKullaniciId,
    string? SorumluKullaniciAdi,
    List<LeadAddressDto> Addresses,
    List<LeadContactDto> Contacts,
    List<CustomerCommunicationDto> Communications,
    string? Email,
    string? Phone,
    string? Kaynak,
    string? OnayDurumu,
    string? SonDurum,
    DateTime? ExcelKalanSureTarihi,
    int? ExcelKalanGun,
    DateTime? ExcelFirsatGecerlilikTarihi
);

public record LeadDetailDto(
    Guid Id,
    string CurrAccDescription,
    string? ProspectCode,
    LeadStatus LeadStatus,
    DateTime CreatedAt,
    DateTime? AdayOnayTarihi,
    DateTime? FirsatAcilisTarihi,
    int? KalanGun,
    string? Not,
    Guid? SorumluKullaniciId,
    string? SorumluKullaniciAdi,
    List<LeadAddressDto> Addresses,
    List<LeadContactDto> Contacts,
    List<CustomerCommunicationDto> Communications,
    string? Email,
    string? Kaynak,
    string? OnayDurumu,
    string? SonDurum,
    DateTime? ExcelKalanSureTarihi,
    int? ExcelKalanGun,
    DateTime? ExcelFirsatGecerlilikTarihi
);

public record CreateLeadDto(
    [Required][MaxLength(100)] string CurrAccDescription, // Firma Adı
    List<LeadAddressDto> Addresses,
    List<LeadContactDto> Contacts,
    List<CustomerCommunicationDto>? Communications,
    string? Not,
    Guid? SorumluKullaniciId,
    string? Kaynak,
    string? OnayDurumu,
    string? SonDurum
);

public record UpdateLeadDto(
    [Required][MaxLength(100)] string CurrAccDescription,
    List<LeadAddressDto> Addresses,
    List<LeadContactDto> Contacts,
    List<CustomerCommunicationDto>? Communications,
    string? Not,
    Guid? SorumluKullaniciId,
    string? Kaynak,
    string? OnayDurumu,
    string? SonDurum,
    // Boş bırakılırsa mevcut durum korunur. "Kazanıldı" bu uçtan ayarlanamaz —
    // gerçek müşteriye dönüşüm müşteri tipi seçimi gerektirdiği için /kazanildi kullanılmalı.
    LeadStatus? LeadStatus,
    DateTime? AdayOnayTarihi
);

public record SetOpportunityDto(
    DateTime? FirsatAcilisTarihi // boş bırakılırsa bugün baz alınır
);

// NOT: Şu an kalıcı (hard) silme yapılır — ileride soft delete'e çevrilecek.
public record BulkDeleteLeadsDto(
    [Required] List<Guid> Ids
);

// Aday kazanıldığında gerçek müşteri tipinin seçilmesi için
public record KazanildiDto(
    CustomerTypeCode CustomerType
);
