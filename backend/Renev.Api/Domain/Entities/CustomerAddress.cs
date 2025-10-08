// Domain/Entities/CustomerAddress.cs
using System.ComponentModel.DataAnnotations;
namespace Renev.Api.Domain.Entities;

public class CustomerAddress
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid? NebimPostalAddressId { get; set; }
    public string AddressTypeCode { get; set; } = "2"; // 1: Ev, 2: İş, 3: Merkez Ofis
    [MaxLength(10)]
    public string CountryCode { get; set; } = "TR";
    [MaxLength(10)]
    public string? StateCode { get; set; }
    [MaxLength(10)]
    public string? CityCode { get; set; }
    [MaxLength(30)]
    public string? DistrictCode { get; set; }
    [MaxLength(200)]
    public required string Address { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    // Foreign Key
    public Guid CustomerId { get; set; }
    public Customer Customer { get; set; } = null!;
}