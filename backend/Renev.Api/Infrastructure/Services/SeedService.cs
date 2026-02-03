using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Infrastructure.Persistence;

namespace Renev.Api.Infrastructure.Services;

public class SeedService
{
    private readonly RenevDbContext _context;

    public SeedService(RenevDbContext context)
    {
        _context = context;
    }

    public async Task SeedInitialDataAsync()
    {
        // 1. Veritabanının oluştuğundan emin ol
        await _context.Database.MigrateAsync();

        // 2. Rolleri tohumla
        await SeedRolesAsync();

        // 3. Admin kullanıcısını tohumla
        await SeedAdminUserAsync();
    }

    private async Task SeedRolesAsync()
    {
        if (!await _context.Roles.AnyAsync())
        {
            var roles = new List<Role>
            {
                new() { Name = "Admin" },
                new() { Name = "Sales" },
                new() { Name = "Finance" },
                new() { Name = "Warehouse" }
            };
            await _context.Roles.AddRangeAsync(roles);
            await _context.SaveChangesAsync();
        }

        // ✅ YENİ: Admin rolüne tüm yetkileri ata
        var adminRole = await _context.Roles.FirstOrDefaultAsync(r => r.Name == "Admin");
        if (adminRole != null)
        {
            var allPermissions = Domain.Constants.Permissions.GetAllPermissions();
            var existingPermissions = await _context.RolePermissions
                .Where(rp => rp.RoleId == adminRole.Id)
                .Select(rp => rp.Permission)
                .ToListAsync();

            var newPermissions = allPermissions.Except(existingPermissions).ToList();

            if (newPermissions.Any())
            {
                foreach (var permission in newPermissions)
                {
                    _context.RolePermissions.Add(new RolePermission
                    {
                        RoleId = adminRole.Id,
                        Permission = permission
                    });
                }
                await _context.SaveChangesAsync();
            }
        }
    }

    private async Task SeedAdminUserAsync()
    {
        if (!await _context.Users.AnyAsync(u => u.Email == "admin@renev.local"))
        {
            var adminUser = new User
            {
                Email = "admin@renev.local",
                UserName = "admin_user",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword("Admin123!"), // Test için basit bir şifre
                IsActive = true
            };
            await _context.Users.AddAsync(adminUser);
            await _context.SaveChangesAsync(); // Önce kullanıcıyı kaydetmeliyiz ki Id'si oluşsun

            var adminRole = await _context.Roles.FirstOrDefaultAsync(r => r.Name == "Admin");
            if (adminRole != null)
            {
                var userRole = new UserRole { UserId = adminUser.Id, RoleId = adminRole.Id };
                await _context.UserRoles.AddAsync(userRole);
                await _context.SaveChangesAsync();
            }
        }
    }
}
