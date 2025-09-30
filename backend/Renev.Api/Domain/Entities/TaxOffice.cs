// Domain/Entities/TaxOffice.cs 
using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Domain.Entities;

public class TaxOffice
{
    [Key] 
    [MaxLength(10)] // Nebim'deki TaxOfficeCode'un max uzunluğuna uygun bir değer
    public required string TaxOfficeCode { get; set; }

    [MaxLength(100)] // Nebim'deki TaxOfficeDescription'a uygun bir değer
    public required string TaxOfficeDescription { get; set; }

    // İleride gerekirse diye ekleyebiliriz
    // public string? CityCode { get; set; }
}