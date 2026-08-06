using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Domain.Entities;

public class CustomerContact
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid CustomerId { get; set; }
    public Customer Customer { get; set; } = null!;

    [MaxLength(100)]
    public string? Name { get; set; }

    [MaxLength(100)]
    public string? Role { get; set; }

    [MaxLength(30)]
    public string? Phone { get; set; }

    [MaxLength(100)]
    public string? Email { get; set; }
}
