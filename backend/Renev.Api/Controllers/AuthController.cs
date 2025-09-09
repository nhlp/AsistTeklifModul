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
    private readonly ILogger<AuthController> _logger; // YENİ: Logger eklendi

    // YENİ: Constructor'a ILogger<AuthController> logger parametresi eklendi.
    public AuthController(RenevDbContext context, IConfiguration configuration, ILogger<AuthController> logger)
    {
        _context = context;
        _configuration = configuration;
        _logger = logger; // YENİ: Logger enjekte edildi.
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
             .FirstOrDefaultAsync(u => u.Id == userId);

        if (user == null) return NotFound();

        var roles = user.UserRoles.Select(ur => ur.Role.Name).ToList();
        return Ok(new { id = user.Id, userName = user.UserName, email = user.Email, roles });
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
        var newUser = new User { Email = dto.Email, PasswordHash = passwordHash, UserName = dto.UserName, IsActive = true, CreatedAt = DateTime.UtcNow };

        await _context.Users.AddAsync(newUser);
        await _context.SaveChangesAsync();

        _logger.LogInformation("New user registered successfully. UserName: {UserName}, UserId: {UserId}", newUser.UserName, newUser.Id);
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
            _logger.LogWarning("Login attempt failed for email {Email}", dto.Email);
            return Unauthorized("Geçersiz email veya şifre.");
        }

        _logger.LogInformation(
          "User {UserName} ({Email}) logged in successfully. UserId: {UserId}",
          user.UserName,
          user.Email,
          user.Id);

        var token = GenerateJwtToken(user);
        var isDev = Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT") == "Development";

        // Response.Cookies.Append("access_token", token, new CookieOptions
        // {
        //     HttpOnly = true,
        //     Secure = !isDev,
        //     SameSite = isDev ? SameSiteMode.Lax : SameSiteMode.Strict,
        //     Expires = DateTime.UtcNow.AddDays(7)
        // });

        return Ok(new
        {
            Message = "Giriş başarılı.",
            Token = token // Token'ı doğrudan cevapta dönüyoruz.
        });
    }

    [HttpPost("logout")]
    public IActionResult Logout()
    {
        // Not: UserId ve UserName gibi bilgiler, Program.cs'e eklediğimiz middleware tarafından
        // bu log'a otomatik olarak eklenecektir.
        _logger.LogInformation("User logged out.");
        Response.Cookies.Delete("access_token");
        return Ok(new { Message = "Çıkış başarılı." });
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

