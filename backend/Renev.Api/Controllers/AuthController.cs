using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Renev.Api.Domain.Entities;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly RenevDbContext _context;
    private readonly IConfiguration _configuration;
    private readonly ILogger<AuthController> _logger;

    public AuthController(RenevDbContext context, IConfiguration configuration, ILogger<AuthController> logger)
    {
        _context = context;
        _configuration = configuration;
        _logger = logger;
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<IActionResult> GetCurrentUser()
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);

        if (string.IsNullOrWhiteSpace(userIdStr) || !Guid.TryParse(userIdStr, out var userId))
            return Unauthorized();

        var user = await _context.Users
             .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
                    .ThenInclude(r => r.RolePermissions)
             .FirstOrDefaultAsync(u => u.Id == userId);

        if (user == null) return NotFound();

        var roles = user.UserRoles.Select(ur => ur.Role.Name).ToList();

        var permissions = user.UserRoles
            .SelectMany(ur => ur.Role.RolePermissions)
            .Select(rp => rp.Permission)
            .Distinct()
            .ToList();

        return Ok(new
        {
            id = user.Id,
            userName = user.UserName,
            email = user.Email,
            roles = roles,
            permissions = permissions
        });
    }

    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterDto dto)
    {
        var userExists = await _context.Users.AnyAsync(u => u.Email == dto.Email);
        if (userExists)
        {
            _logger.LogWarning("Registration failed: Email {Email} already exists.", dto.Email);
            return BadRequest("Bu email adresi zaten kullanılıyor.");
        }

        var userNameExists = await _context.Users.AnyAsync(u => u.UserName == dto.UserName);
        if (userNameExists)
        {
            _logger.LogWarning("Registration failed: UserName {UserName} already exists.", dto.UserName);
            return BadRequest("Bu kullanıcı adı zaten kullanılıyor.");
        }

        var passwordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password);
        var newUser = new User { Email = dto.Email, PasswordHash = passwordHash, UserName = dto.UserName, IsActive = true, CreatedAt = DateTime.UtcNow.AddHours(3) };

        await _context.Users.AddAsync(newUser);
        await _context.SaveChangesAsync();

        _logger.LogInformation("New user registered successfully. UserName: {UserName}, UserId: {UserId}", newUser.UserName, newUser.Id);
        return Ok(new { Message = "Kullanıcı başarıyla oluşturuldu." });
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginDto dto)
    {
        try
        {
            _logger.LogInformation("Login attempt for: {Email}", dto.Email);

            var user = await _context.Users
                .Include(u => u.UserRoles)
                    .ThenInclude(ur => ur.Role)
                        .ThenInclude(r => r.RolePermissions)
                .FirstOrDefaultAsync(u => u.Email == dto.Email);

            if (user == null || !BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash))
            {
                return Unauthorized("Invalid credentials");
            }

            if (!user.IsActive)
            {
                return Unauthorized("Hesabınız aktif değil.");
            }

            var tokenString = GenerateJwtToken(user);

            var permissions = user.UserRoles
                .SelectMany(ur => ur.Role.RolePermissions)
                .Select(rp => rp.Permission)
                .Distinct()
                .ToList();

            return Ok(new
            {
                Message = "Login successful",
                Token = tokenString,
                Permissions = permissions
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Login error: {Error}", ex.Message);
            return StatusCode(500, new { error = ex.Message });
        }
    }

    [HttpPost("logout")]
    public IActionResult Logout()
    {
        _logger.LogInformation("User logged out.");
        return Ok(new { Message = "Çıkış başarılı." });
    }

    // YENİ: Şifre Değiştirme
    [HttpPost("change-password")]
    [Authorize]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        if (!Guid.TryParse(userIdStr, out var userId)) return Unauthorized();

        var user = await _context.Users.FindAsync(userId);
        if (user == null) return NotFound("Kullanıcı bulunamadı.");

        // Eski şifre kontrolü
        if (!BCrypt.Net.BCrypt.Verify(dto.CurrentPassword, user.PasswordHash))
        {
            return BadRequest("Mevcut şifreniz hatalı.");
        }

        // Yeni şifreyi hashle ve kaydet
        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);

        try
        {
            // 1. İşlem: Veritabanına kaydet
            await _context.SaveChangesAsync();
        }
        catch (Exception ex)
        {
            // Sadece DB kaydı başarısız olursa hata dön
            _logger.LogError(ex, "Şifre veritabanına kaydedilirken hata oluştu.");
            return StatusCode(500, new { Message = "Şifre değiştirilemedi." });
        }

        // 2. İşlem: Loglama (Burası patlasa bile kullanıcıya OK dönmeliyiz)
        try
        {
            _logger.LogInformation("User {UserId} changed password successfully.", userId);
        }
        catch
        {
            // Loglama hatasını yut (Swallow exception)
            // Çünkü işlem aslında başarılı oldu.
            Console.WriteLine("Loglama sırasında hata oluştu ama işlem başarılı.");
        }

        return Ok(new { Message = "Şifreniz başarıyla güncellendi." });
    }

    private string GenerateJwtToken(User user)
    {
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Name, user.UserName),
            new(JwtRegisteredClaimNames.Email, user.Email),
            new(ClaimTypes.Email, user.Email),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };

        var uniquePermissions = new HashSet<string>();

        foreach (var userRole in user.UserRoles)
        {
            claims.Add(new Claim(ClaimTypes.Role, userRole.Role.Name));

            if (userRole.Role.RolePermissions != null)
            {
                foreach (var rolePermission in userRole.Role.RolePermissions)
                {
                    uniquePermissions.Add(rolePermission.Permission);
                }
            }
        }

        foreach (var permission in uniquePermissions)
        {
            claims.Add(new Claim("permission", permission));
        }

        var jwtKey = _configuration["Jwt:Key"] ?? throw new InvalidOperationException("JWT Key is not configured.");
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var expires = DateTime.UtcNow.AddDays(7);

        var token = new JwtSecurityToken(
            issuer: _configuration["Jwt:Issuer"],
            audience: _configuration["Jwt:Audience"],
            claims: claims,
            expires: expires,
            signingCredentials: creds
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}