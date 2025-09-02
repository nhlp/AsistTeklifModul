using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Dtos;

public record CustomerDto(
    Guid Id,
    string CompanyName,
    string? ContactPerson,
    string? Email,
    string? PhoneNumber,
    string? Address
);

public record CreateCustomerDto(
    [Required][MaxLength(200)] string CompanyName,
    string? ContactPerson,
    [EmailAddress] string? Email,
    string? PhoneNumber,
    string? Address,
    string? TaxOffice,
    string? TaxNumber
);
public record UpdateCustomerDto(
    Guid Id,
    [Required][MaxLength(200)] string CompanyName,
    string? ContactPerson,
    [EmailAddress] string? Email,
    string? PhoneNumber,
    string? Address,
    string? TaxOffice,
    string? TaxNumber,
    bool IsActive
);