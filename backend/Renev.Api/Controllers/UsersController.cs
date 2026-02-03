using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Dtos; // UserDto ve CreateUserDto için (aşağıda tanımladım)
using Renev.Api.Infrastructure.Persistence;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize] // İleride: [Authorize(Policy = Permissions.Auth.ManageUsers)]
public class UsersController : ControllerBase
{
    private readonly RenevDbContext _context;

    public UsersController(RenevDbContext context)
    {
        _context = context;
    }

    // 1. Kullanıcı Listesi
    [HttpGet]
    public async Task<IActionResult> GetUsers()
    {
        var users = await _context.Users
            .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
            .Select(u => new
            {
                u.Id,
                u.UserName,
                u.Email,
                u.IsActive,
                Roles = u.UserRoles.Select(ur => ur.Role.Name).ToList()
            })
            .ToListAsync();

        return Ok(users);
    }

    // 2. Yeni Kullanıcı Oluştur (Admin tarafından)
    [HttpPost]
    public async Task<IActionResult> CreateUser([FromBody] CreateUserRequestDto dto)
    {
        if (await _context.Users.AnyAsync(u => u.Email == dto.Email))
            return BadRequest("Bu email zaten kullanımda.");

        var user = new User
        {
            Id = Guid.NewGuid(),
            UserName = dto.UserName,
            Email = dto.Email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password),
            IsActive = true,
            CreatedAt = DateTime.UtcNow.AddHours(3)
        };

        // Rolleri Ata
        if (dto.Roles != null && dto.Roles.Any())
        {
            var rolesToAdd = await _context.Roles
                .Where(r => dto.Roles.Contains(r.Name))
                .ToListAsync();

            foreach (var role in rolesToAdd)
            {
                user.UserRoles.Add(new UserRole { RoleId = role.Id });
            }
        }

        _context.Users.Add(user);
        await _context.SaveChangesAsync();

        return Ok(new { Message = "Kullanıcı oluşturuldu." });
    }

    // 3. Kullanıcı Rollerini Güncelle
    [HttpPost("update/{id}/roles")]
    public async Task<IActionResult> UpdateUserRoles(Guid id, [FromBody] List<string> roleNames)
    {
        var user = await _context.Users
            .Include(u => u.UserRoles)
            .FirstOrDefaultAsync(u => u.Id == id);

        if (user == null) return NotFound();

        // Mevcut rolleri sil
        _context.UserRoles.RemoveRange(user.UserRoles);

        // Yeni rolleri bul ve ekle
        var roles = await _context.Roles.Where(r => roleNames.Contains(r.Name)).ToListAsync();

        foreach (var role in roles)
        {
            user.UserRoles.Add(new UserRole { UserId = user.Id, RoleId = role.Id });
        }

        await _context.SaveChangesAsync();
        return Ok(new { Message = "Roller güncellendi." });
    }
    // 4. Kullanıcı Güncelle (Admin yetkisiyle)
    [HttpPost("update/{id}")]
    public async Task<IActionResult> UpdateUser(Guid id, [FromBody] UpdateUserRequestDto dto)
    {
        var user = await _context.Users
            .Include(u => u.UserRoles)
            .FirstOrDefaultAsync(u => u.Id == id);

        if (user == null) return NotFound("Kullanıcı bulunamadı.");

        // Temel bilgileri güncelle (Email ve Username değişimi hassastır, şimdilik kapatıyoruz veya opsiyonel yapıyoruz)
        // user.UserName = dto.UserName; 
        // user.Email = dto.Email;

        // Aktiflik durumunu güncelle
        user.IsActive = dto.IsActive;

        // Rolleri Güncelle
        // Mevcut rolleri temizle
        _context.UserRoles.RemoveRange(user.UserRoles);

        // Yeni rolleri ekle
        if (dto.Roles != null && dto.Roles.Any())
        {
            var roles = await _context.Roles.Where(r => dto.Roles.Contains(r.Name)).ToListAsync();
            foreach (var role in roles)
            {
                user.UserRoles.Add(new UserRole { UserId = user.Id, RoleId = role.Id });
            }
        }

        await _context.SaveChangesAsync();
        return Ok(new { Message = "Kullanıcı güncellendi." });
    }
}


// DTO - Bunu Dtos klasörüne veya dosya altına ekleyebilirsin
public class CreateUserRequestDto
{
    public string UserName { get; set; }
    public string Email { get; set; }
    public string Password { get; set; }
    public List<string> Roles { get; set; } = new();
}

public class UpdateUserRequestDto
{
    public bool IsActive { get; set; }
    public List<string> Roles { get; set; } = new();
}