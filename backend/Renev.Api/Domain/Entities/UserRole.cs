// Domain/Entities/UserRole.cs
using Renev.Api.Domain.Entities;

namespace Renev.Api.Domain.Entities;

public class UserRole
{
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public Guid RoleId { get; set; }
    public Role Role { get; set; } = null!;
}