// Domain/Entities/Role.cs
namespace Renev.Api.Domain.Entities;

public class Role
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required string Name { get; set; } // Örn: "Admin", "Sales", "Finance"
    public ICollection<UserRole> UserRoles { get; set; } = new List<UserRole>();
}