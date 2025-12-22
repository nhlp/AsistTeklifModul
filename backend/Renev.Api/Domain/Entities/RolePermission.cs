using System;

namespace Renev.Api.Domain.Entities;

public class RolePermission
{
    public Guid RoleId { get; set; }
    public Role Role { get; set; } = null!;

    // Permission string'i (Örn: "Permissions.Orders.Create")
    public string Permission { get; set; } = null!;
}