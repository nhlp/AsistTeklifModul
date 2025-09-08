// Bu dosya, Program.cs dosyasını temiz ve okunabilir tutmak için
// servis yapılandırmalarını gruplar.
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
        var connectionString = config.GetConnectionString("Default")
            ?? throw new InvalidOperationException("ConnectionStrings:Default bulunamadı.");
        services.AddDbContext<RenevDbContext>(options =>
            options.UseSqlServer(connectionString));

        // NebimV3 settings validation
        services.Configure<NebimV3Settings>(config.GetSection(NebimV3Settings.SectionName));
        services.AddOptions<NebimV3Settings>()
                .Bind(config.GetSection(NebimV3Settings.SectionName))
                .ValidateDataAnnotations()
                .ValidateOnStart();

        // Outbox processing settings validation
        services.Configure<OutboxProcessingSettings>(config.GetSection(OutboxProcessingSettings.SectionName));
        services.AddOptions<OutboxProcessingSettings>()
                .Bind(config.GetSection(OutboxProcessingSettings.SectionName))
                .ValidateDataAnnotations()
                .ValidateOnStart();


        return services;


    }

    public static IServiceCollection AddAuth(this IServiceCollection services, IConfiguration config)
    {
        services.AddAuthentication(options =>
        {
            options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
            options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
        })
        .AddJwtBearer(options =>
        {
            options.Events = new JwtBearerEvents
            {
                OnMessageReceived = ctx =>
                {
                    if (ctx.Request.Cookies.TryGetValue("access_token", out var token))
                        ctx.Token = token;
                    return Task.CompletedTask;
                }
            };
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(config["Jwt:Key"]!)),
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidIssuer = config["Jwt:Issuer"],
                ValidAudience = config["Jwt:Audience"],
                ValidateLifetime = true,
                ClockSkew = TimeSpan.FromMinutes(2)
            };
        });
        services.AddAuthorization();
        services.AddSingleton<IValidateOptions<NebimV3Settings>, NebimSettingsValidator>();
        return services;
    }

    public static IServiceCollection AddCustomServices(this IServiceCollection services)
    {
        services.AddScoped<SeedService>();
        return services;
    }

    public static IServiceCollection AddCorsPolicies(this IServiceCollection services)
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

    public static async Task SeedDatabase(this WebApplication app)
    {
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
    }
}
