// Program.cs (Final Version)
using Serilog;
using System.Security.Claims;
using Renev.Api.App_Start;
using Renev.Api.Services; // YENİ: Bu using eklendi.

// Bu log, uygulamanın en başında, henüz host bile kurulmadan çalışır.
// appsettings.json'dan OKUNMAZ. Sadece başlangıç hatalarını yakalamak içindir.
Log.Logger = new LoggerConfiguration()
    .Enrich.FromLogContext()
    .WriteTo.Console()
    .CreateBootstrapLogger(); // <- Önemli: Bu bir "geçici" logger.

Log.Information("Uygulama başlatılıyor...");

try
{
    var builder = WebApplication.CreateBuilder(args);

    // --- SERILOG YAPILANDIRMASI (TEK DOĞRU YER) ---
    // Bu satır, Serilog'a tüm ayarlarını appsettings.json dosyasından okumasını söyler.
    builder.Host.UseSerilog((context, configuration) =>
        configuration.ReadFrom.Configuration(context.Configuration));
    // Nebim V3 için HttpClient'ı yapılandır
    builder.Services.AddHttpClient("NebimV3Client", client =>
    {
        var baseUrl = builder.Configuration["NebimV3:BaseUrl"];
        client.BaseAddress = new Uri(baseUrl!);
    });

    // Nebim Servisini kaydet
    builder.Services.AddScoped<INebimV3Service, NebimV3Service>();

    // Arka plan servisini kaydet (Outbox Pattern için)
    builder.Services.AddHostedService<ProcessOutboxMessagesService>();
    // --- Servislerin Eklenmesi ---
    builder.Services.AddControllers();
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddSwaggerGen();
    builder.Services.AddHttpContextAccessor(); // UserId/UserName'i her yerden alabilmek için eklendi.

    // Proje servislerini ve ayarlarını ayrı bir dosyadan çağırıyoruz. (Kod temizliği için)
    builder.Services.AddDatabase(builder.Configuration);
    builder.Services.AddAuth(builder.Configuration);
    builder.Services.AddCustomServices();
    builder.Services.AddCorsPolicies();

    var app = builder.Build();

    // --- Middleware Pipeline ---
    // Geliştirme ortamı ayarları
    // if (app.Environment.IsDevelopment())
    // {
    //     app.UseSwagger();
    //     app.UseSwaggerUI();
    // }

    // Production ortamında da Swagger'ı her zaman aktif et
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        // Swagger UI'ın hangi JSON dosyasını kullanacağını belirtiyoruz.
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "Renev API V1");
        // Swagger sayfasını ana dizinde açmak için
        c.RoutePrefix = string.Empty;
    });


    // Bu, her HTTP isteğini otomatik olarak zenginleştirilmiş bilgilerle loglar.
    app.UseSerilogRequestLogging();

    app.UseCors("AllowWebApp");

    app.UseAuthentication();
    app.UseAuthorization();

    // Her isteğe UserId ve UserName gibi bilgileri ekleyen özel middleware.
    app.Use(async (context, next) =>
    {
        var userId = context.User.FindFirstValue("sub");
        var userName = context.User.FindFirstValue(ClaimTypes.Name);
        var clientIp = context.Connection.RemoteIpAddress?.ToString();

        using (Serilog.Context.LogContext.PushProperty("UserId", userId ?? "Anonymous"))
        using (Serilog.Context.LogContext.PushProperty("UserName", userName ?? "Anonymous"))
        using (Serilog.Context.LogContext.PushProperty("ClientIP", clientIp))
        {
            await next(context);
        }
    });

    app.MapControllers();

    // Uygulama başlangıcında veritabanını migrate et ve seed'le.
    await app.SeedDatabase();

    app.Run();
}
catch (Exception ex)
{
    Log.Fatal(ex, "Uygulama başlatılamadı.");
}
finally
{
    Log.CloseAndFlush();
}
