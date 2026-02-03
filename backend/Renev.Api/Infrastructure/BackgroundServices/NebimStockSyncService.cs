using Microsoft.EntityFrameworkCore;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Services;

namespace Renev.Api.Infrastructure.BackgroundServices;

public class NebimStockSyncService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<NebimStockSyncService> _logger;
    private readonly TimeSpan _period = TimeSpan.FromMinutes(15); // 15 dakikada bir

    public NebimStockSyncService(IServiceScopeFactory scopeFactory, ILogger<NebimStockSyncService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Nebim Stock Sync Service started.");

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await SyncStocksAsync(stoppingToken);

                 // Bir sonraki periyodu bekle
                await Task.Delay(_period, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                 // Normal shutdown
                 break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred during Stock Sync.");
                 // Hata durumunda kısa bekle
                try { await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken); } catch { break; }
            }
        }
    }

    private async Task SyncStocksAsync(CancellationToken stoppingToken)
    {
        using var scope = _scopeFactory.CreateScope();
        var nebimService = scope.ServiceProvider.GetRequiredService<INebimV3Service>();
        var dbContext = scope.ServiceProvider.GetRequiredService<RenevDbContext>();

        // Varsayılan Depo (Settings'den veya hardcoded)
        // TODO: SettingsService eklenebilir. Şimdilik "1-1-1" veya config'den
        var warehouseCode = "1-1-1"; 

        _logger.LogInformation("Fetching batch stocks from Nebim for warehouse {W}...", warehouseCode);
        var stocks = await nebimService.GetBatchStockAsync(warehouseCode);

        if (!stocks.Any())
        {
            _logger.LogWarning("No stocks returned from Nebim.");
            return;
        }

        _logger.LogInformation("Received {Count} stock items. Updating database...", stocks.Count);

        // Veritabanındaki ürünler
        var products = await dbContext.Products.ToListAsync(stoppingToken);

        int updatedCount = 0;
        foreach (var product in products)
        {
            var match = stocks.FirstOrDefault(s => s.ItemCode == product.ProductCode);
            if (match != null)
            {
                // Değişiklik varsa güncelle
                if (product.StockQty != match.AvailableStock) // ReservedStock mantığı değişebilir
                {
                    product.StockQty = match.AvailableStock;
                    updatedCount++;
                }
            }
        }

        if (updatedCount > 0)
        {
            await dbContext.SaveChangesAsync(stoppingToken);
            _logger.LogInformation("Successfully updated {Count} products with new stock information.", updatedCount);
        }
        else
        {
            _logger.LogInformation("No stock changes detected.");
        }
    }
}
