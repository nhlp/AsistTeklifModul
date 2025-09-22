// Dtos/CustomerDtos.cs
using System.ComponentModel.DataAnnotations;
using Renev.Api.Domain.Enums; // Enum'ları kullanmak için ekliyoruz

namespace Renev.Api.Dtos;

// Adres ve İletişim için alt DTO'lar
// Bunlarda bir değişiklik yapmamıza gerek yok, yapıları doğru.
public record CustomerAddressDto(
    string Address,
    string? AddressTypeCode,
    string? CityCode,
    string? CountryCode,
    string? StateCode,
    string? DistrictCode
);
public record CustomerDetailDto(
    Guid Id,
    string? CurrAccCode,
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
    List<CustomerCommunicationDto> Communications,
    List<CustomerAddressDto> Addresses
);
public record CustomerCommunicationDto(
    string CommAddress,
    CommunicationTypeCode CommunicationType // DEĞİŞTİ: Tipi enum oldu
);

// Müşteri oluşturmak için kullanılacak ana DTO
public record CreateCustomerDto(
    [MaxLength(100)] string CurrAccDescription, // DEĞİŞTİ: CompanyName -> CurrAccDescription
   CustomerTypeCode CustomerType, // YENİ: Müşteri tipi zorunlu alan
    string? FirstName, // YENİ: Perakende için
    string? LastName, // YENİ: Perakende için
    string? IdentityNum, // YENİ
    string? TaxOffice,
    string? TaxNumber,
    string? MersisNum, // YENİ
    decimal CreditLimit,
    List<CustomerAddressDto> Addresses,
    List<CustomerCommunicationDto> Communications
);

// Müşteri güncellemek için kullanılacak ana DTO (henüz kullanılmıyor ama hazır olsun)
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
    List<CustomerAddressDto> Addresses,
    List<CustomerCommunicationDto> Communications,
    bool IsActive
);

// Müşteri listelerken veya detayını çekerken kullanılacak DTO
public record CustomerDto(
    Guid Id,
    string? CurrAccCode,
    string CurrAccDescription,
    CustomerTypeCode CustomerType,
    string? FirstName,
    string? LastName,
    string? Email,
    List<CustomerCommunicationDto> Communications
);