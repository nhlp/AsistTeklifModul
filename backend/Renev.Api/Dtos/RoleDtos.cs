using System;
using System.Collections.Generic;

namespace Renev.Api.Dtos;

public class RoleDto
{
    public Guid Id { get; set; }
    public string Name { get; set; }
    // O role ait yetkilerin listesi
    public List<string> Permissions { get; set; } = new();
}

public class CreateRoleDto
{
    public string Name { get; set; }
    public List<string> Permissions { get; set; } = new();
}

public class UpdateRoleDto
{
    public string Name { get; set; }
    public List<string> Permissions { get; set; } = new();
}