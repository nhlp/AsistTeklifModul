// Infrastructure/Services/LeadExpiryService.cs
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Enums;
using Renev.Api.Infrastructure.Persistence;

namespace Renev.Api.Services;

/// <summary>
/// Müşteri adayı takip sürecini periyodik olarak kontrol eder:
/// süresi dolan adayları "SüresiDoldu" durumuna taşır ve süre dolmadan
/// birkaç gün önce sorumlu kullanıcıya bildirim gönderir.
/// </summary>
public class LeadExpiryService : BackgroundService
{
    private const int OnayGunSayisi = 15;
    private const int FirsatGunSayisi = 120;
    private const int ReminderThresholdDays = 3;
    private static readonly TimeSpan CheckInterval = TimeSpan.FromHours(6);

    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<LeadExpiryService> _logger;

    public LeadExpiryService(IServiceProvider serviceProvider, ILogger<LeadExpiryService> logger)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
    }

    private static DateTime Now => DateTime.UtcNow.AddHours(3);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Lead Expiry Service is starting.");

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await ProcessLeadsAsync(stoppingToken);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "An unhandled exception occurred while processing lead expirations.");
            }

            try
            {
                await Task.Delay(CheckInterval, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                // Graceful shutdown
            }
        }

        _logger.LogInformation("Lead Expiry Service is stopping.");
    }

    private async Task ProcessLeadsAsync(CancellationToken stoppingToken)
    {
        using var scope = _serviceProvider.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<RenevDbContext>();
        var notificationService = scope.ServiceProvider.GetRequiredService<INotificationService>();

        var activeLeads = await dbContext.Customers
            .Where(c => !c.IsDeleted && c.IsProspect &&
                (c.LeadStatus == LeadStatus.Onaylandi || c.LeadStatus == LeadStatus.FirsatGirildi))
            .ToListAsync(stoppingToken);

        if (activeLeads.Count == 0) return;

        var today = Now.Date;
        var changed = false;

        foreach (var lead in activeLeads)
        {
            int? kalanGun = lead.LeadStatus switch
            {
                LeadStatus.Onaylandi when lead.AdayOnayTarihi.HasValue =>
                    OnayGunSayisi - (today - lead.AdayOnayTarihi.Value.Date).Days,
                LeadStatus.FirsatGirildi when lead.FirsatAcilisTarihi.HasValue =>
                    FirsatGunSayisi - (today - lead.FirsatAcilisTarihi.Value.Date).Days,
                _ => null
            };

            if (!kalanGun.HasValue) continue;

            if (kalanGun.Value < 0)
            {
                lead.LeadStatus = LeadStatus.SuresiDoldu;
                changed = true;
                continue;
            }

            if (kalanGun.Value <= ReminderThresholdDays && lead.SorumluKullaniciId.HasValue &&
                (!lead.LeadReminderSentAt.HasValue || lead.LeadReminderSentAt.Value.Date < today))
            {
                await notificationService.CreateNotificationAsync(
                    lead.SorumluKullaniciId.Value.ToString(),
                    "Müşteri Adayı Takip Süresi Doluyor",
                    $"\"{lead.CurrAccDescription}\" için kalan gün: {kalanGun.Value}. Süre dolmadan aksiyon alın.",
                    $"/leads/edit/{lead.Id}");

                lead.LeadReminderSentAt = today;
                changed = true;
            }
        }

        if (changed)
        {
            await dbContext.SaveChangesAsync(stoppingToken);
        }
    }
}
