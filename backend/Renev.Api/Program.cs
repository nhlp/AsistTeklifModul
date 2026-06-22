// Program.cs - CORS Düzeltmesi
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
// Proje ad alanları
using Renev.Api.Configuration;
using Renev.Api.Filters;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Services;
using Renev.Api.Services.Abstract;
using Serilog;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using Renev.Api.Infrastructure.Services;
using Renev.Api.Infrastructure.BackgroundServices;

var builder = WebApplication.CreateBuilder(args);

// ================= Serilog Yapılandırması =================
Log.Logger = new LoggerConfiguration()
    .ReadFrom.Configuration(builder.Configuration)
    .Enrich.FromLogContext()
    .WriteTo.Console()
    .WriteTo.File(
        Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "logs", "renev-api-.txt"),
        rollingInterval: RollingInterval.Day,
        outputTemplate: "{Timestamp:yyyy-MM-dd HH:mm:ss.fff zzz} [{Level:u3}] {Message:lj}{NewLine}{Exception}")
    .CreateBootstrapLogger();

builder.Host.UseSerilog();

try
{
    Log.Information("Starting Renev API application...");
    Log.Information("Environment: {Environment}", builder.Environment.EnvironmentName);
    Log.Information("Base Directory: {BaseDir}", AppDomain.CurrentDomain.BaseDirectory);

    // ================== Services ==================

    // CORS - ÖNEMLİ: AddControllers'dan ÖNCE olmalı
    builder.Services.AddCors(options =>
    {
        options.AddPolicy("AllowReactApp", policy =>
        {
            policy.WithOrigins(
                    "http://78.135.64.145:3000",
                    "https://78.135.64.145:3000",
                    "http://78.135.64.138:3000",
                    "https://78.135.64.138:3000",
                    "http://78.135.64.138",
                    "http://localhost:3000",
                    "https://localhost:3000",
                    "http://localhost:3001",  
                    "http://localhost:5173",
                    "https://localhost:5173", 
                    "http://localhost:4173",
                    "http://10.101.70.12:3000",
                    "http://localhost:5183",  
                    "https://localhost:7299"  
                    )
                    .SetIsOriginAllowed(origin => true) // Geliştirme süresince tüm originlere izin ver
                    .WithMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
                    .WithHeaders("Authorization", "Content-Type", "Accept", "Origin", "X-Requested-With")
                    .AllowCredentials();
        });
    });

    builder.Services.AddControllers(options =>
    {
        options.Filters.Add<AuditActionFilter>();
    });
    builder.Services.AddEndpointsApiExplorer();
    
    // SignalR ekleniyor
    builder.Services.AddSignalR();
    // Custom UserIdProvider: JWT 'sub'/'nameidentifier' claim mapping sorununu çözer
    builder.Services.AddSingleton<Microsoft.AspNetCore.SignalR.IUserIdProvider, Renev.Api.Hubs.JwtUserIdProvider>();

    builder.Services.AddScoped<IEmailService, EmailService>();
    builder.Services.AddScoped<IAuditService, AuditService>();
    builder.Services.AddScoped<AuditActionFilter>();
    builder.Services.AddHttpContextAccessor();
    // PDF
    builder.Services.AddScoped<IPdfService, PdfService>();
    builder.Services.AddScoped<IEmailService, EmailService>();

    // Swagger + Bearer güvenliği
    builder.Services.AddSwaggerGen(options =>
    {
        options.SwaggerDoc("v1", new OpenApiInfo { Title = "Renev API", Version = "v1" });

        options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
        {
            In = ParameterLocation.Header,
            Description = "Bearer {token} formatında erişim anahtarını girin.",
            Name = "Authorization",
            Type = SecuritySchemeType.ApiKey,
            Scheme = "Bearer"
        });

        options.AddSecurityRequirement(new OpenApiSecurityRequirement
        {
            {
                new OpenApiSecurityScheme
                {
                    Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" },
                    In = ParameterLocation.Header,
                    Name = "Authorization"
                },
                new List<string>()
            }
        });
    });

    // Veritabanı yapılandırması
    var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
    if (string.IsNullOrWhiteSpace(connectionString))
        throw new InvalidOperationException("ConnectionStrings:DefaultConnection ayarlanmalı.");

    Log.Information("Configuring EF Core with SQL Server");

    builder.Services.AddDbContext<RenevDbContext>(options =>
    {
        options.UseSqlServer(connectionString);
        options.EnableSensitiveDataLogging();
        options.EnableDetailedErrors();
        options.LogTo(message => Log.Debug(message), Microsoft.Extensions.Logging.LogLevel.Information);
    });

    // JWT yapılandırması
    var jwtKey = builder.Configuration["Jwt:Key"];
    var jwtIssuer = builder.Configuration["Jwt:Issuer"];
    var jwtAudience = builder.Configuration["Jwt:Audience"];

    Log.Information("JWT Configuration - Issuer: {Issuer}, Audience: {Audience}, Key Length: {KeyLength}",
        jwtIssuer, jwtAudience, jwtKey?.Length ?? 0);

    if (string.IsNullOrWhiteSpace(jwtKey))
        throw new InvalidOperationException("JWT:Key appsettings'te tanımlı olmalı.");

    builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
        .AddJwtBearer(options =>
        {
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                ValidIssuer = jwtIssuer,
                ValidAudience = jwtAudience,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
                ClockSkew = TimeSpan.FromMinutes(5)
            };

            options.Events = new JwtBearerEvents
            {
                // SignalR WebSocket bağlantıları token'ı query string ile gönderir
                OnMessageReceived = context =>
                {
                    var accessToken = context.Request.Query["access_token"];
                    var path = context.HttpContext.Request.Path;
                    if (!string.IsNullOrEmpty(accessToken) &&
                        path.StartsWithSegments("/hubs"))
                    {
                        context.Token = accessToken;
                    }
                    return Task.CompletedTask;
                },
                OnAuthenticationFailed = context =>
                {
                    Log.Error("Authentication failed: {Error}", context.Exception?.Message);
                    return Task.CompletedTask;
                },
                OnTokenValidated = context =>
                {
                    Log.Information("Token validated for user: {User}", context.Principal?.Identity?.Name);
                    return Task.CompletedTask;
                }
            };
        });

    // YENİ: Dinamik Policy Kaydı
    builder.Services.AddAuthorization(options =>
    {
        // Permissions sınıfındaki tüm yetkileri çek
        var permissions = Renev.Api.Domain.Constants.Permissions.GetAllPermissions();

        foreach (var permission in permissions)
        {
            // Her permission string'i için aynı isimde bir Policy oluşturuyoruz.
            // Bu policy, kullanıcının token'ında "permission" claim'i olarak o değere sahip olmasını şart koşar.
            options.AddPolicy(permission, policy =>
                policy.RequireClaim("permission", permission));
        }
    });
    builder.Services.AddMemoryCache();
    // Uygulama ayarları + Outbox
    builder.Services.Configure<NebimV3Settings>(builder.Configuration.GetSection(NebimV3Settings.SectionName));
    builder.Services.Configure<OutboxProcessingSettings>(builder.Configuration.GetSection(OutboxProcessingSettings.SectionName));
    builder.Services.AddSingleton<IValidateOptions<NebimV3Settings>, NebimSettingsValidator>();
    builder.Services.AddHostedService<ProcessOutboxMessagesService>();
    // builder.Services.AddHostedService<NebimStockSyncService>();
    // builder.Services.AddHostedService<NebimBalanceSyncService>();

    // HttpClient & Nebim servis
    builder.Services.AddHttpClient("NebimV3Client", client =>
    {
        var nebimSettings = builder.Configuration.GetSection("NebimV3").Get<NebimV3Settings>();
        if (nebimSettings is null || string.IsNullOrWhiteSpace(nebimSettings.BaseUrl))
            throw new InvalidOperationException("NebimV3:BaseUrl appsettings'te tanımlı olmalı.");

        client.BaseAddress = new Uri(nebimSettings.BaseUrl);
        client.DefaultRequestHeaders.Add("Accept", "application/json");
        client.Timeout = TimeSpan.FromSeconds(180);
    })
    .ConfigurePrimaryHttpMessageHandler(() =>
    {
        return new HttpClientHandler
        {
            ServerCertificateCustomValidationCallback = (message, cert, chain, errors) => { return true; }
        };
    });
    
    builder.Services.AddScoped<INebimV3Service, NebimV3Service>();
    builder.Services.AddScoped<IOrderService, OrderService>();

    builder.Services.AddScoped<IQuoteService, QuoteService>();
    builder.Services.AddScoped<IContractService, ContractService>();
    builder.Services.AddScoped<IFinanceService, FinanceService>();
    builder.Services.AddScoped<IItemAttributeService, ItemAttributeService>();
    builder.Services.AddScoped<IProductGroupPriceService, ProductGroupPriceService>();
    builder.Services.AddScoped<INotificationService, NotificationService>();

    builder.Services.AddScoped<IFileStorageService, LocalFileStorageService>();
    builder.Services.AddScoped<IDeliveryService, DeliveryService>();

    var app = builder.Build();

    // ================== Global exception handler ==================
    app.Use(async (context, next) =>
    {
        try
        {
            await next();
        }
        catch (Exception ex)
        {
            Log.Error(ex, "Unhandled exception. Path: {Path}, Method: {Method}",
                context.Request.Path, context.Request.Method);

            context.Response.StatusCode = 500;
            context.Response.ContentType = "application/json";

            var response = new
            {
                error = "Internal Server Error",
                message = app.Environment.IsDevelopment() ? ex.Message : "An error occurred",
                detail = app.Environment.IsDevelopment() ? ex.StackTrace : null,
                path = context.Request.Path.Value,
                timestamp = DateTime.UtcNow
            };

            await context.Response.WriteAsync(System.Text.Json.JsonSerializer.Serialize(response));
        }
    });

    // ================== Request logging middleware ==================
    app.Use(async (context, next) =>
    {
        Log.Information("Request {Method} {Path} from {IP}",
            context.Request.Method,
            context.Request.Path,
            context.Connection.RemoteIpAddress);

        await next();

        Log.Information("Response {StatusCode} for {Method} {Path}",
            context.Response.StatusCode,
            context.Request.Method,
            context.Request.Path);
    });

    // ================== Pipeline  ==================
    
    // Swagger (Development'ta)
  
        app.UseSwagger();
        app.UseSwaggerUI();
 

    // 1. CORS - Authentication'dan ÖNCE
    app.UseCors("AllowReactApp");
    
    // 2. Authentication
    app.UseAuthentication();
    
    // 3. Authorization  
    app.UseAuthorization();
    
    // 4. Controllers
    app.MapControllers();
    
    // 5. Hubs (YENİ)
    app.MapHub<Renev.Api.Hubs.NotificationHub>("/hubs/notifications");

    // Health check endpoints
    app.MapGet("/", () => new
    {
        message = "Renev API v1.0 - RUNNING",
        timestamp = DateTime.UtcNow,
        environment = app.Environment.EnvironmentName,
        swagger = app.Environment.IsDevelopment() ? "/swagger/index.html" : null,
        status = "operational"
    });

    app.MapGet("/api/health/db", async (RenevDbContext context) =>
    {
        try
        {
            var canConnect = await context.Database.CanConnectAsync();
            var userCount = await context.Users.CountAsync();

            return Results.Ok(new
            {
                database = canConnect ? "connected" : "disconnected",
                canConnect,
                userCount,
                timestamp = DateTime.UtcNow
            });
        }
        catch (Exception ex)
        {
            Log.Error(ex, "Database connection test failed");
            return Results.Problem(
                detail: ex.Message,
                statusCode: 500,
                title: "Database Connection Failed"
            );
        }
    });

    // ================== Database initialization ==================
    using (var scope = app.Services.CreateScope())
    {
        try
        {
            var db = scope.ServiceProvider.GetRequiredService<RenevDbContext>();
            Log.Information("Testing database connection...");

            if (await db.Database.CanConnectAsync())
            {
                Log.Information("Database connection successful");

                var pending = await db.Database.GetPendingMigrationsAsync();
                if (pending.Any())
                {
                    Log.Information("Applying {Count} pending migrations...", pending.Count());
                    await db.Database.MigrateAsync();
                    Log.Information("Migrations applied successfully");
                }

                await SeedDatabase(db);
            }
            else
            {
                Log.Error("Cannot connect to database!");
            }
        }
        catch (Exception ex)
        {
            Log.Error(ex, "Database initialization failed");
        }
    }

    Log.Information("Renev API started successfully on ports: {Urls}", builder.Configuration["Urls"] ?? "Default ports");
    app.Run();
}
catch (Exception ex)
{
    Log.Fatal(ex, "Application terminated unexpectedly");
}
finally
{
    Log.CloseAndFlush();
}

// ================== Seed method ==================
// Program.cs dosyasının en altındaki SeedDatabase metodu
static async Task SeedDatabase(RenevDbContext context)
{
    try
    {
        // 1. Admin Rolü
        var adminRole = await context.Roles
            .Include(r => r.RolePermissions)
            .FirstOrDefaultAsync(r => r.Name == "Admin");

        if (adminRole == null)
        {
            adminRole = new Renev.Api.Domain.Entities.Role { Name = "Admin" };
            await context.Roles.AddAsync(adminRole);
            await context.SaveChangesAsync();
        }

        // 2. Yetkileri Güncelle
        var allPermissions = Renev.Api.Domain.Constants.Permissions.GetAllPermissions();
        var existingPermissions = adminRole.RolePermissions.Select(p => p.Permission).ToList();
        var newPermissions = allPermissions.Except(existingPermissions).ToList();

        if (newPermissions.Any())
        {
            foreach (var perm in newPermissions)
            {
                context.RolePermissions.Add(new Renev.Api.Domain.Entities.RolePermission
                {
                    RoleId = adminRole.Id,
                    Permission = perm
                });
            }
            await context.SaveChangesAsync();
        }

        // 3. Admin Kullanıcısı (GÜNCELLENMİŞ KISIM)
        var adminUser = await context.Users.FirstOrDefaultAsync(u => u.Email == "admin@renev.local");

        if (adminUser == null)
        {
            // Yoksa oluştur
            adminUser = new Renev.Api.Domain.Entities.User
            {
                Id = Guid.NewGuid(),
                UserName = "admin",
                Email = "admin@renev.local",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword("Admin123!"), // Şifre: Admin123!
                IsActive = true,
                CreatedAt = DateTime.UtcNow
            };
            await context.Users.AddAsync(adminUser);
            await context.SaveChangesAsync();

            await context.UserRoles.AddAsync(new Renev.Api.Domain.Entities.UserRole
            {
                UserId = adminUser.Id,
                RoleId = adminRole.Id
            });
            await context.SaveChangesAsync();
            Log.Information("Admin user created.");
        }
        else
        {
            // === KURTARMA KODU BAŞLANGICI ===
            // Kullanıcı varsa bile şifresini zorla sıfırla.
            // Sisteme girdikten sonra bu bloğu silebilirsin.
            adminUser.PasswordHash = BCrypt.Net.BCrypt.HashPassword("Admin123!");
            adminUser.IsActive = true;
            await context.SaveChangesAsync();
            Log.Information("Admin password RESET to 'Admin123!'.");
            // === KURTARMA KODU SONU ===
        }
    }
    catch (Exception ex)
    {
        Log.Error(ex, "Error seeding database");
    }
}
