using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Infrastructure.Services;
using Serilog; // Serilog için

// YENİ: Başlangıç loglaması için yapılandırmayı buradan okuyoruz.
// Bu, appsettings okunmadan ÖNCE oluşabilecek hataları yakalamak içindir.
Log.Logger = new LoggerConfiguration()
    .WriteTo.Console()
    .CreateBootstrapLogger();

Log.Information("Uygulama başlatılıyor...");

try
{
    var builder = WebApplication.CreateBuilder(args);

    // --- YENİ VE ÖNEMLİ: Serilog yapılandırmasını appsettings.json'dan okuyoruz ---
    builder.Host.UseSerilog((context, services, configuration) => configuration
        .ReadFrom.Configuration(context.Configuration)
        .ReadFrom.Services(services)
        .Enrich.FromLogContext());

    // --- KALDIRILDI: Program.cs içindeki tüm manuel LoggerConfiguration blokları silindi ---

    // Controllers
    builder.Services.AddControllers();

    // DbContext
    var connectionString = builder.Configuration.GetConnectionString("Default")
        ?? throw new InvalidOperationException("ConnectionStrings:Default bulunamadı.");
    builder.Services.AddDbContext<RenevDbContext>(options =>
        options.UseSqlServer(connectionString));

    // Auth (JWT)
    var isDev = builder.Environment.IsDevelopment();
    builder.Services.AddAuthentication(options =>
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
            },
            OnAuthenticationFailed = ctx =>
            {
                // Artık dependency injection ile gelen logger'ı kullanmak daha doğru
                // ama statik Log.Error da hala çalışır.
                Log.Error(ctx.Exception, "JWT doğrulama hatası");
                return Task.CompletedTask;
            }
        };

        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]!)),
            ValidateIssuer = !isDev,
            ValidateAudience = !isDev,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(2)
        };
    });

    builder.Services.AddAuthorization();
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddSwaggerGen();

    // CORS
    builder.Services.AddCors(options =>
    {
        options.AddPolicy("AllowWebApp", policy =>
        {
            policy.WithOrigins("http://localhost:5173")
                  .AllowAnyHeader()
                  .AllowAnyMethod()
                  .AllowCredentials();
        });
    });

    // Seed
    builder.Services.AddScoped<SeedService>();

    var app = builder.Build();

    // --- YENİ: ZENGİNLEŞTİRME ---
    // Bu middleware'lar sırası önemlidir.







    app.UseCors("AllowWebApp");
    app.UseAuthentication();
    app.UseAuthorization();

    // 1. Serilog'un istek loglama middleware'ı
    app.UseSerilogRequestLogging();

    // 4. Kullanıcı bilgileri zenginleştirme middleware'i
    app.Use(async (context, next) =>
    {
        var userId = context.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "Anonymous";
        var userName = context.User.Identity?.Name ?? "Anonymous";

        // Email'i de ekleyelim çünkü UserName bazen boş olabiliyor
        var userEmail = context.User.FindFirstValue(ClaimTypes.Email) ?? "Unknown";

        Serilog.Context.LogContext.PushProperty("UserId", userId);
        Serilog.Context.LogContext.PushProperty("UserName", userName);
        Serilog.Context.LogContext.PushProperty("UserEmail", userEmail);
        Serilog.Context.LogContext.PushProperty("ClientIP", context.Connection.RemoteIpAddress?.ToString());

        await next(context);
    });
    if (app.Environment.IsDevelopment())
    {
        app.UseSwagger();
        app.UseSwaggerUI();
    }
    app.MapControllers();

    // DB migrate + seed
    await SeedDatabase();

    async Task SeedDatabase()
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
            Log.Error(ex, "Veritabanı tohumlama hatası.");
        }
    }

    app.Run();
}
catch (Exception ex)
{
    Log.Fatal(ex, "Uygulama başlatılamadı!");
}
finally
{
    Log.CloseAndFlush();
}
