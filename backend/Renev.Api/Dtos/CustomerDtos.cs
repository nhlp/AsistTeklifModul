// Dtos/CustomerDtos.cs
using System.ComponentModel.DataAnnotations;
using Renev.Api.Domain.Enums;

namespace Renev.Api.Dtos;

// İletişim Kişisi DTO
public record CustomerContactDto(
    string? Name,
    string? Role,
    string? Phone,
    string? Email
);

// Adres ve İletişim DTOs
public record CustomerAddressDto(
    string Address,
    string? AddressTypeCode,
    string? CityCode,
    string? CountryCode,
    string? StateCode,
    string? DistrictCode
);

public record CustomerCommunicationDto(
    string CommAddress,
    CommunicationTypeCode CommunicationType
);

// Müşteri Detay DTO - Prospect bilgisi eklendi
public record CustomerDetailDto(
    Guid Id,
    string? CurrAccCode,
    string? ProspectCode, // YENİ
    string CurrAccDescription,
    CustomerTypeCode CustomerType,
    string? FirstName,
    string? LastName,
    string? Email,
    string? IdentityNum,
    string? TaxOffice,
    string? TaxNumber,
    string? MersisNum,
    decimal CreditLimit,
    bool IsProspect, // YENİ
    DateTime CreatedAt, // YENİ
    DateTime? UpdatedAt, // YENİ
    bool IsSyncedWithNebim, // YENİ - SignalR için
    string? LastNebimSyncError, // YENİ - Hata gösterimi için
    List<CustomerCommunicationDto> Communications,
    List<CustomerAddressDto> Addresses,
    List<CustomerContactDto> Contacts,
    string? Surum = null // YENİ
);

// Müşteri Listesi DTO - Prospect bilgisi eklendi
public record CustomerDto(
    Guid Id,
    string? CurrAccCode,
    string? ProspectCode, // YENİ
    string CurrAccDescription,
    CustomerTypeCode CustomerType,
    string? FirstName,
    string? LastName,
    string? Email,
    bool IsProspect, // YENİ
    DateTime CreatedAt, // YENİ
    bool IsSyncedWithNebim, // YENİ - SignalR için
    string? LastNebimSyncError, // YENİ - Hata gösterimi için
    List<CustomerCommunicationDto> Communications,
    string? Surum = null, // YENİ
    LeadStatus? LeadStatus = null // YENİ - aday takip sürecinden dönüşen kayıtları ayırt etmek için
);

// Müşteri/Müşteri Adayı Oluşturma DTO
public record CreateCustomerDto(
    [MaxLength(100)] string CurrAccDescription,
    CustomerTypeCode CustomerType,
    string? FirstName,
    string? LastName,
    string? IdentityNum,
    string? TaxOffice,
    string? TaxNumber,
    string? MersisNum,
    decimal CreditLimit,
    bool IsProspect, // YENİ - Frontend'den gelecek
    List<CustomerAddressDto> Addresses,
    List<CustomerCommunicationDto> Communications,
    List<CustomerContactDto>? Contacts,
    string? Surum = null // YENİ
);

// Müşteri/Müşteri Adayı Güncelleme DTO
public record UpdateCustomerDto(
    Guid Id,
    [MaxLength(100)] string? CurrAccDescription,
    CustomerTypeCode CustomerType,
    string? FirstName,
    string? LastName,
    string? IdentityNum,
    string? TaxOffice,
    string? TaxNumber,
    string? MersisNum,
    decimal CreditLimit,
    bool IsProspect, // YENİ
    List<CustomerAddressDto> Addresses,
    List<CustomerCommunicationDto> Communications,
    bool IsActive,
    List<CustomerContactDto>? Contacts,
    string? Surum = null // YENİ
);

// YENİ: Müşteri Adayını Müşteriye Dönüştürme DTO
public record ConvertProspectToCustomerDto(
    Guid Id,
    string TaxOffice,
    string TaxNumber,
    string? MersisNum,
    decimal CreditLimit,
    string? WholeSalePriceGroupCode,
    CustomerAddressDto? Address
);

// Nebim'den dönen PostalAddress bilgileri
public record NebimPostalAddressDto(
    Guid PostalAddressID,
    string Address,
    string AddressTypeCode,
    string? CityCode,
    string? DistrictCode
);

public record CustomerSearchFilterDto(
    string? SearchTerm,
    CustomerTypeCode? CustomerType,
    bool? IsProspect,
    int Skip = 0,
    int Take = 50
);

public record CustomerSearchResultDto(
    List<CustomerDto> Customers,
    int TotalCount
);