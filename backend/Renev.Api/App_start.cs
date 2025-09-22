// Bu dosya, Program.cs dosyasını temiz ve okunabilir tutmak için
// servis yapılandırmalarını gruplar. App_start.cs
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Renev.Api.Configuration;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Infrastructure.Services;
using Microsoft.Extensions.Options;

namespace Renev.Api.App_Start;

public static class Startup
{
    public static IServiceCollection AddDatabase(this IServiceCollection services, IConfiguration config)
    {
        try
        {
            var connectionString = config.GetConnectionString("Default");
            if (string.IsNullOrEmpty(connectionString))
            {
                throw new InvalidOperationException("ConnectionStrings:Default bulunamadı veya boş.");
            }

            services.AddDbContext<RenevDbContext>(options =>
                options.UseSqlServer(connectionString));

            return services;
        }
        catch (Exception ex)
        {
            // Log the exception details
            Console.WriteLine($"AddDatabase Error: {ex.Message}");
            Console.WriteLine($"Stack: {ex.StackTrace}");
            throw;
        }
    }

    public static IServiceCollection AddAuth(this IServiceCollection services, IConfiguration config)
    {
        try
        {
            var jwtKey = config["Jwt:Key"];
            var jwtIssuer = config["Jwt:Issuer"];
            var jwtAudience = config["Jwt:Audience"];

            if (string.IsNullOrEmpty(jwtKey))
                throw new InvalidOperationException("Jwt:Key configuration missing");
            if (string.IsNullOrEmpty(jwtIssuer))
                throw new InvalidOperationException("Jwt:Issuer configuration missing");
            if (string.IsNullOrEmpty(jwtAudience))
                throw new InvalidOperationException("Jwt:Audience configuration missing");

            services.AddAuthentication(options =>
            {
                options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
                options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
            })
            .AddJwtBearer(options =>
            {
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
                    ValidateIssuer = true,
                    ValidateAudience = true,
                    ValidIssuer = jwtIssuer,
                    ValidAudience = jwtAudience,
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.FromMinutes(2)
                };
            });
            
            services.AddAuthorization();
            return services;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"AddAuth Error: {ex.Message}");
            Console.WriteLine($"Stack: {ex.StackTrace}");
            throw;
        }
    }

    public static IServiceCollection AddCustomServices(this IServiceCollection services)
    {
        try
        {
            // SeedService'i geçici olarak kapat - bu service muhtemelen sorunlu
            // services.AddScoped<SeedService>();
            Console.WriteLine("AddCustomServices: SeedService temporarily disabled");
            return services;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"AddCustomServices Error: {ex.Message}");
            Console.WriteLine($"Stack: {ex.StackTrace}");
            throw;
        }
    }

    public static IServiceCollection AddCorsPolicies(this IServiceCollection services)
    {
        try
        {
            services.AddCors(options =>
            {
                options.AddPolicy("AllowWebApp", policy =>
                {
                    policy.WithOrigins("http://localhost:5173")
                          .AllowAnyHeader()
                          .AllowAnyMethod()
                          .AllowCredentials();
                });
            });
            return services;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"AddCorsPolicies Error: {ex.Message}");
            Console.WriteLine($"Stack: {ex.StackTrace}");
            throw;
        }
    }

    public static async Task SeedDatabase(this WebApplication app)
    {
        // Bu method'u geçici olarak devre dışı bırak
        Console.WriteLine("SeedDatabase: Temporarily disabled");
        return;
        
        /* 
        using var scope = app.Services.CreateScope();
        var services = scope.ServiceProvider;
        try
        {
            var db = services.GetRequiredService<RenevDbContext>();
            await db.Database.MigrateAsync();

            var seeder = services.GetRequiredService<SeedService>();
            await seeder.SeedInitialDataAsync();
        }
        catch (Exception ex)
        {
            var logger = services.GetRequiredService<ILogger<Program>>();
            logger.LogError(ex, "Veritabanı tohumlama sırasında bir hata oluştu.");
        }
        */
    }
}