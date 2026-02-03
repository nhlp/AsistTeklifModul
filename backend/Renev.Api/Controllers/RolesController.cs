using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Constants;
using Renev.Api.Domain.Entities;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
// Sadece "Permissions.Auth.ViewRoles" yetkisi olanlar bu controller'ı görebilir
// Ancak şu anlık bootstrap (ilk kurulum) aşamasında olduğumuz için sadece Authorize diyoruz.
// İleride: [Authorize(Policy = Permissions.Auth.ViewRoles)]
[Authorize]
public class RolesController : ControllerBase
{
    private readonly RenevDbContext _context;

    public RolesController(RenevDbContext context)
    {
        _context = context;
    }

    // 1. Tüm Rolleri Listele
    [HttpGet]
    public async Task<ActionResult<List<RoleDto>>> GetRoles()
    {
        var roles = await _context.Roles
            .Where(r => !r.IsDeleted)
            .Include(r => r.RolePermissions)
            .Select(r => new RoleDto
            {
                Id = r.Id,
                Name = r.Name,
                Permissions = r.RolePermissions.Select(rp => rp.Permission).ToList()
            })
            .ToListAsync();

        return Ok(roles);
    }

    // 2. Sistemdeki TÜM Tanımlı Yetkileri Getir (Checkbox listesi için)
    [HttpGet("permissions")]
    public IActionResult GetAllSystemPermissions()
    {
        // Static sınıfımızdan tüm yetki stringlerini çekiyoruz
        var permissions = Permissions.GetAllPermissions();
        return Ok(permissions);
    }

    // 3. Tekil Rol Getir
    [HttpGet("{id}")]
    public async Task<ActionResult<RoleDto>> GetRole(Guid id)
    {
        var role = await _context.Roles
            .Include(r => r.RolePermissions)
            .FirstOrDefaultAsync(r => r.Id == id && !r.IsDeleted);

        if (role == null) return NotFound();

        return Ok(new RoleDto
        {
            Id = role.Id,
            Name = role.Name,
            Permissions = role.RolePermissions.Select(rp => rp.Permission).ToList()
        });
    }

    // 4. Yeni Rol Oluştur
    [HttpPost]
    public async Task<IActionResult> CreateRole(CreateRoleDto dto)
    {
        if (await _context.Roles.AnyAsync(r => r.Name == dto.Name && !r.IsDeleted))
            return BadRequest("Bu isimde bir rol zaten var.");

        var role = new Role { Name = dto.Name };

        // Yetkileri ekle
        if (dto.Permissions != null)
        {
            foreach (var perm in dto.Permissions)
            {
                role.RolePermissions.Add(new RolePermission { Permission = perm });
            }
        }

        _context.Roles.Add(role);
        await _context.SaveChangesAsync();

        return CreatedAtAction(nameof(GetRole), new { id = role.Id }, null);
    }

    // 5. Rol Güncelle (PUT yerine POST kullanarak IIS WebDAV sorununu aşıyoruz)
    [HttpPost("update/{id}")]
    public async Task<IActionResult> UpdateRole(Guid id, UpdateRoleDto dto)
    {
        var role = await _context.Roles
            .Include(r => r.RolePermissions)
            .FirstOrDefaultAsync(r => r.Id == id && !r.IsDeleted);

        if (role == null) return NotFound();

        if (role.Name == "Admin" && dto.Name != "Admin")
        {
            return BadRequest("Admin rolünün adı değiştirilemez.");
        }

        role.Name = dto.Name;

        // Mevcut izinleri temizle
        _context.RolePermissions.RemoveRange(role.RolePermissions);

        // Yeni izinleri ekle
        if (dto.Permissions != null)
        {
            foreach (var perm in dto.Permissions)
            {
                role.RolePermissions.Add(new RolePermission
                {
                    RoleId = role.Id,
                    Permission = perm
                });
            }
        }

        await _context.SaveChangesAsync();
        return Ok(new { Message = "Rol güncellendi." });
    }

    // 6. Rol Sil (Soft Delete - POST ile)
    [HttpPost("delete/{id}")]
    public async Task<IActionResult> DeleteRole(Guid id)
    {
        var role = await _context.Roles.FirstOrDefaultAsync(r => r.Id == id && !r.IsDeleted);
        if (role == null) return NotFound();

        if (role.Name == "Admin")
            return BadRequest("Admin rolü silinemez.");

        // Soft delete işlemi
        role.IsDeleted = true;
        
        // Rol ile ilişkili kullanıcı bağlantılarını da temizleyebiliriz veya pasife alabiliriz
        // Şimdilik sadece rolü gizliyoruz.

        await _context.SaveChangesAsync();
        return Ok(new { Message = "Rol silindi." });
    }
}