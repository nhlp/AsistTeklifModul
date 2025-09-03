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

    public AuthController(RenevDbContext context, IConfiguration configuration)
    {
        _context = context;
        _configuration = configuration;
    }

    // Oturum kontrolü için endpoint
    [HttpGet("me")]
    [Authorize] // Bu endpoint'e sadece geçerli bir cookie ile erişilebilir
    public async Task<IActionResult> GetCurrentUser()
    {
        var userIdStr =
            User.FindFirstValue(ClaimTypes.NameIdentifier) ??
            User.FindFirstValue(JwtRegisteredClaimNames.Sub);

        if (string.IsNullOrWhiteSpace(userIdStr) || !Guid.TryParse(userIdStr, out var userId))
            return Unauthorized();

        var user = await _context.Users
             .Include(u => u.UserRoles)
             .ThenInclude(ur => ur.Role)
             .FirstOrDefaultAsync(u => u.Id == userId);


        if (user == null) return NotFound();

        var roles = user.UserRoles.Select(ur => ur.Role.Name).ToList();
        return Ok(new
        {
            id = user.Id,
            userName = user.UserName,
            email = user.Email,
            roles = roles
        });
    }

    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterDto dto)
    {
        var userExists = await _context.Users.AnyAsync(u => u.Email == dto.Email);
        if (userExists) return BadRequest("Bu email adresi zaten kullanılıyor.");

        // Yeni: UserName'in daha önce alınıp alınmadığını kontrol et
        var userNameExists = await _context.Users.AnyAsync(u => u.UserName == dto.UserName);
        if (userNameExists) return BadRequest("Bu kullanıcı adı zaten kullanılıyor.");

        var passwordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password);
        var newUser = new User { Email = dto.Email, PasswordHash = passwordHash, UserName = dto.UserName };

        await _context.Users.AddAsync(newUser);
        await _context.SaveChangesAsync();

        return Ok(new { Message = "Kullanıcı başarıyla oluşturuldu." });
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginDto dto)
    {
        var user = await _context.Users
            .Include(u => u.UserRoles).ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Email == dto.Email);

        if (user == null || !BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash))
        {
            return Unauthorized("Geçersiz email veya şifre.");
        }

        var token = GenerateJwtToken(user);

        var isDev = Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT") == "Development";

        Response.Cookies.Append("access_token", token, new CookieOptions
        {
            HttpOnly = true,
            Secure = !isDev,                     // Dev: http -> false, Prod: true
            SameSite = isDev ? SameSiteMode.Lax  // Dev’de 5173↔8080 aynı "site"
                             : SameSiteMode.Strict,
            Expires = DateTime.UtcNow.AddDays(7)
        });


        return Ok(new { Message = "Giriş başarılı." });
    }

    // Logout için endpoint
    [HttpPost("logout")]
    public IActionResult Logout()
    {
        Response.Cookies.Delete("access_token");
        return Ok(new { Message = "Çıkış başarılı." });
    }

    private string GenerateJwtToken(User user)
    {
        var claims = new List<Claim>
        {
        new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
        new(ClaimTypes.NameIdentifier, user.Id.ToString()),
        new(ClaimTypes.Name, user.UserName), // Bu satırı ekleyin
        new(JwtRegisteredClaimNames.Email, user.Email),
        new(ClaimTypes.Email, user.Email), // Bu da yararlı olabilir
        new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };

        foreach (var userRole in user.UserRoles)
        {
            claims.Add(new Claim(ClaimTypes.Role, userRole.Role.Name));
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
