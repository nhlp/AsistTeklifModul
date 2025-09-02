// Dtos/AuthDtos.cs
using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Dtos;

public record RegisterDto(
    [Required] string UserName,
    [Required][EmailAddress] string Email,
    [Required][MinLength(6)] string Password
);

public record LoginDto(
    [Required][EmailAddress] string Email,
    [Required] string Password
);

public record LoginResponseDto(string Token);