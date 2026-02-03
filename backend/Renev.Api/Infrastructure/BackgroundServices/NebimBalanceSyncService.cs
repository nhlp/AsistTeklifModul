using Microsoft.EntityFrameworkCore;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Services;

namespace Renev.Api.Infrastructure.BackgroundServices;

public class NebimBalanceSyncService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<NebimBalanceSyncService> _logger;
    private readonly TimeSpan _period = TimeSpan.FromMinutes(30); // 30 dakikada bir

    public NebimBalanceSyncService(IServiceScopeFactory scopeFactory, ILogger<NebimBalanceSyncService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Nebim Balance Sync Service started.");
        
        // İlk çalışmada biraz bekle ki sistem ayağa kalksın
        await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await SyncBalancesAsync(stoppingToken);

                // Bir sonraki periyodu bekle
                await Task.Delay(_period, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                // Normal shutdown, ignore
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred during Customer Balance Sync.");
                 
                // Error durumunda da bekle, ama döngüyü kırma
                try { await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken); } catch { break; }
            }
        }
    }

    private async Task SyncBalancesAsync(CancellationToken stoppingToken)
    {
        using var scope = _scopeFactory.CreateScope();
        var nebimService = scope.ServiceProvider.GetRequiredService<INebimV3Service>();
        var dbContext = scope.ServiceProvider.GetRequiredService<RenevDbContext>();

        _logger.LogInformation("Fetching batch customer balances from Nebim...");
        var balances = await nebimService.GetBatchCustomerBalancesAsync();

        if (!balances.Any())
        {
            _logger.LogWarning("No balances returned from Nebim.");
            return;
        }

        _logger.LogInformation("Received {Count} balance records. Updating customers...", balances.Count);

        var customers = await dbContext.Customers.ToListAsync(stoppingToken);
        int updatedCount = 0;

        foreach (var customer in customers)
        {
            var match = balances.FirstOrDefault(b => b.CurrAccCode == customer.CurrAccCode);
            if (match != null)
            {
                bool changed = false;

                if (customer.CreditLimit != match.CreditLimit)
                {
                    customer.CreditLimit = match.CreditLimit;
                    changed = true;
                }
                
                // Balance alanı eklendiyse
                if (customer.Balance != match.Balance)
                {
                    customer.Balance = match.Balance;
                    changed = true;
                }

                if (changed) updatedCount++;
            }
        }

        if (updatedCount > 0)
        {
            await dbContext.SaveChangesAsync(stoppingToken);
            _logger.LogInformation("Updated balance/limit for {Count} customers.", updatedCount);
        }
        else
        {
            _logger.LogInformation("No customer balance changes detected.");
        }
    }
}
