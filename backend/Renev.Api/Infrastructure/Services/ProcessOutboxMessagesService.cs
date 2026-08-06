// Dosya: Renev.Api/Services/ProcessOutboxMessagesService.cs

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Renev.Api.Configuration;
using Renev.Api.Hubs;
using Microsoft.AspNetCore.SignalR;
using Renev.Api.Domain.Entities;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Integration.NebimV3.Models;
using System.Text.Json;

namespace Renev.Api.Services;

public class ProcessOutboxMessagesService : BackgroundService
{
    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<ProcessOutboxMessagesService> _logger;
    private readonly OutboxProcessingSettings _settings;
    private readonly IHubContext<NotificationHub> _hubContext;

    public ProcessOutboxMessagesService(
        IServiceProvider serviceProvider,
        ILogger<ProcessOutboxMessagesService> logger,
        IOptions<OutboxProcessingSettings> settings,
        IHubContext<NotificationHub> hubContext)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
        _settings = settings.Value;
        _hubContext = hubContext;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Outbox Message Processor Service is starting.");
        try 
        {
            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    await ProcessMessages(stoppingToken);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "An unhandled exception occurred in the outbox processing loop.");
                }
                
                await Task.Delay(TimeSpan.FromSeconds(_settings.IntervalSeconds), stoppingToken);
            }
        }
        catch (OperationCanceledException)
        {
            // Graceful shutdown
        }
        
        _logger.LogInformation("Outbox Message Processor Service is stopping.");
    }

    private async Task ProcessMessages(CancellationToken stoppingToken)
    {
        using var scope = _serviceProvider.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<RenevDbContext>();
        var nebimService = scope.ServiceProvider.GetRequiredService<INebimV3Service>();

        var messagesToProcess = await dbContext.OutboxMessages
            .Where(m => m.ProcessedOnUtc == null && m.RetryCount < _settings.MaxRetryCount && (!m.NextRetryAt.HasValue || m.NextRetryAt <= DateTime.UtcNow.AddHours(3)))
            .OrderBy(m => m.OccurredOnUtc)
            .Take(_settings.BatchSize)
            .ToListAsync(stoppingToken);

        if (!messagesToProcess.Any()) return;
        _logger.LogInformation("Processing {MessageCount} outbox messages.", messagesToProcess.Count);

        foreach (var message in messagesToProcess)
        {
            bool success = false;
            try
            {
                success = await ProcessSingleMessage(message, nebimService, dbContext, stoppingToken);
            }
            catch (Exception ex)
            {
                var fullError = $"Unhandled Exception: {ex.Message}";
                message.Error = fullError.Length > 1000 ? fullError.Substring(0, 1000) : fullError;
                success = false;
            }

            if (success)
            {
                message.ProcessedOnUtc = DateTime.UtcNow.AddHours(3);
                message.Error = null;
            }
            else
            {
                message.RetryCount++;
                if (message.RetryCount >= _settings.MaxRetryCount)
                {
                    _logger.LogWarning("Message {MessageId} has reached max retry count and will be marked as failed.", message.Id);
                    if (string.IsNullOrEmpty(message.Error)) message.Error = "Max retry count reached.";
                    message.ProcessedOnUtc = DateTime.UtcNow.AddHours(3); // Max denemeye ulaşan mesajı artık deneme.
                }
                else
                {
                    var delayInSeconds = _settings.EnableRetryBackoff
                        ? Math.Pow(2, message.RetryCount) * _settings.RetryDelaySeconds
                        : _settings.RetryDelaySeconds;
                    message.NextRetryAt = DateTime.UtcNow.AddHours(3).AddSeconds(delayInSeconds);
                    _logger.LogWarning("Message {MessageId} failed. Will retry at {NextRetryTime}.", message.Id, message.NextRetryAt);
                }
            }
            await dbContext.SaveChangesAsync(stoppingToken);
        }
    }

    private async Task<bool> ProcessSingleMessage(OutboxMessage message, INebimV3Service nebimService, RenevDbContext dbContext, CancellationToken stoppingToken)
    {
        switch (message.Type)
        {
            case "CustomerCreated":
                return await ProcessCustomerCreated(message, nebimService, dbContext, stoppingToken);
            case "CustomerUpdated":
                return await ProcessCustomerUpdated(message, nebimService, dbContext, stoppingToken);
            case "CustomerDeactivated":
                return await ProcessCustomerDeactivated(message, nebimService, dbContext, stoppingToken);
            default:
                _logger.LogWarning("Unknown message type: {MessageType}. Message will be marked as failed.", message.Type);
                message.Error = $"Unknown message type '{message.Type}'.";
                return true; // Bilinmeyen mesaj tipini tekrar denemenin anlamı yok, başarılı sayıp geçiyoruz.
        }
    }

    private async Task<bool> ProcessCustomerCreated(OutboxMessage message, INebimV3Service nebimService,   RenevDbContext dbContext,   CancellationToken stoppingToken)
    {
        var content = JsonDocument.Parse(message.Content);
        if (!content.RootElement.TryGetProperty("Id", out var idElement) ||
            !idElement.TryGetGuid(out var customerId))
        {
            message.Error = $"Outbox message {message.Id} content does not contain a valid 'Id'.";
            _logger.LogError(message.Error);
            return true;
        }

        var customer = await dbContext.Customers
            .Include(c => c.Addresses)
            .Include(c => c.Communications)
            .FirstOrDefaultAsync(c => c.Id == customerId, stoppingToken);

        if (customer == null)
        {
            message.Error = $"İlgili müşteri (ID: {customerId}) veritabanında bulunamadı.";
            _logger.LogWarning(message.Error);
            return true;
        }

        // İdempotency: müşteri zaten Nebim'e kaydedildiyse (retry senaryosu) tekrar gönderme
        if (!string.IsNullOrEmpty(customer.CurrAccCode) && customer.IsSyncedWithNebim)
        {
            _logger.LogInformation("Customer {CustomerId} already synced with Nebim (CurrAccCode: {CurrAccCode}). Skipping duplicate create.",
                customerId, customer.CurrAccCode);
            return true;
        }

        // 1. Müşteriyi Nebim'e gönder
        var result = await nebimService.CreateCustomerAsync(customer);

        if (result is { Success: true, Data.CurrAccCode: not null })
        {
            customer.CurrAccCode = result.Data.CurrAccCode;
            customer.IsSyncedWithNebim = true;
            customer.LastNebimSyncAt = DateTime.UtcNow.AddHours(3);
            customer.LastNebimSyncError = null;

            _logger.LogInformation("Customer {CustomerId} created in Nebim with CurrAccCode: {CurrAccCode}",
                customerId, result.Data.CurrAccCode);

            // ✨ 2. YENİ: Response'tan PostalAddress ID'lerini al
            if (result.Data.PostalAddresses != null && result.Data.PostalAddresses.Any())
            {
                var nebimAddresses = result.Data.PostalAddresses;

                _logger.LogInformation("=== ADDRESS MATCHING DEBUG ===");
                _logger.LogInformation("Received {Count} postal addresses from Nebim response", nebimAddresses.Count);
                _logger.LogInformation("Local customer has {Count} addresses", customer.Addresses.Count);

                // 3. Adres eşleştirmesi yap
                foreach (var customerAddress in customer.Addresses)
                {
                    if (string.IsNullOrWhiteSpace(customerAddress.Address))
                    {
                        _logger.LogWarning("Skipping empty address: {AddressId}", customerAddress.Id);
                        continue;
                    }

                    // Adres metnine göre eşleştir
                    var matchingNebimAddress = nebimAddresses.FirstOrDefault(na =>
                        !string.IsNullOrWhiteSpace(na.Address) &&
                        na.Address.Trim().Equals(customerAddress.Address.Trim(), StringComparison.OrdinalIgnoreCase)
                    );

                    if (matchingNebimAddress != null)
                    {
                        customerAddress.NebimPostalAddressId = matchingNebimAddress.PostalAddressID;

                        _logger.LogInformation(
                            "✅ MATCHED: LocalID={LocalId}, NebimID={NebimId}, Type={Type}, Address={Address}",
                            customerAddress.Id,
                            matchingNebimAddress.PostalAddressID,
                            matchingNebimAddress.AddressTypeCode,
                            customerAddress.Address.Substring(0, Math.Min(50, customerAddress.Address.Length))
                        );
                    }
                    else
                    {
                        _logger.LogWarning(
                            "❌ NO MATCH for LocalAddressID: {AddressId}, Address: {Address}",
                            customerAddress.Id,
                            customerAddress.Address.Substring(0, Math.Min(50, customerAddress.Address.Length))
                        );

                        // Debug: Nebim adreslerini göster
                        _logger.LogWarning("Available Nebim addresses:");
                        foreach (var na in nebimAddresses)
                        {
                            _logger.LogWarning("  - {Address}", na.Address.Substring(0, Math.Min(50, na.Address.Length)));
                        }
                    }
                }

                _logger.LogInformation("=== END ADDRESS MATCHING ===");
            }
            else
            {
                _logger.LogWarning("No postal addresses in Nebim response for customer {CurrAccCode}",
                    result.Data.CurrAccCode);
            }

            // 4. Değişiklikleri kaydet
            await dbContext.SaveChangesAsync(stoppingToken);

            // SignalR ile bildir
            await _hubContext.Clients.All.SendAsync("CustomerSynced", customerId, result.Data.CurrAccCode, cancellationToken: stoppingToken);

            return true;
        }
        else
        {
            var errorMessage = result?.Message ?? "Nebim'den yanıt alınamadı veya yanıt boş.";
            message.Error = errorMessage.Length > 1000 ? errorMessage.Substring(0, 1000) : errorMessage;
            customer.LastNebimSyncError = message.Error;
            _logger.LogError("Failed to create customer {CustomerId} in Nebim: {Error}",
                customerId, message.Error);
            
            // SignalR ile hata bildir
            await _hubContext.Clients.All.SendAsync("CustomerSyncFailed", customerId, errorMessage, cancellationToken: stoppingToken);

            return false;
        }
    }
    private async Task<bool> ProcessCustomerUpdated(OutboxMessage message, INebimV3Service nebimService, RenevDbContext dbContext, CancellationToken stoppingToken)
    {
        var content = JsonDocument.Parse(message.Content);
        if (!content.RootElement.TryGetProperty("Id", out var idElement) || !idElement.TryGetGuid(out var customerId))
        {
            message.Error = $"Outbox message {message.Id} content does not contain a valid 'Id'.";
            _logger.LogError(message.Error);
            return true; // Mesaj bozuk, tekrar deneme.
        }
        
        var customer = await dbContext.Customers.Include(c => c.Addresses).Include(c => c.Communications).FirstOrDefaultAsync(c => c.Id == customerId, stoppingToken);
        if (customer == null)
        {
            message.Error = $"İlgili müşteri (ID: {customerId}) veritabanında bulunamadı.";
            _logger.LogWarning(message.Error);
            return true; // Müşteri yok, tekrar deneme.
        }

        var result = await nebimService.UpdateCustomerAsync(customer);

        if (result is { Success: true })
        {
            customer.IsSyncedWithNebim = true;
            customer.LastNebimSyncAt = DateTime.UtcNow.AddHours(3);
            customer.LastNebimSyncError = null;
            _logger.LogInformation("Customer {CustomerId} with CurrAccCode {CurrAccCode} updated successfully in Nebim.", customer.Id, customer.CurrAccCode);
            return true;
        }
        else
        {
            var errorMessage = result?.Message ?? "Nebim'den yanıt alınamadı veya yanıt boş.";
            message.Error = errorMessage.Length > 1000 ? errorMessage.Substring(0, 1000) : errorMessage;
            customer.LastNebimSyncError = message.Error;
            _logger.LogError("Failed to update customer {CustomerId} in Nebim: {Error}", customerId, message.Error);
            return false;
        }
    }

    private async Task<bool> ProcessCustomerDeactivated(OutboxMessage message, INebimV3Service nebimService, RenevDbContext dbContext, CancellationToken stoppingToken)
    {
        var json = JsonDocument.Parse(message.Content);
        if (!json.RootElement.TryGetProperty("Id", out var idElement) || !idElement.TryGetGuid(out var customerId))
        {
            message.Error = $"Outbox message {message.Id} content does not contain a valid 'Id'.";
            _logger.LogError(message.Error);
            return true; // Mesaj bozuk, tekrar deneme.
        }

        var customer = await dbContext.Customers
            .Include(c => c.Addresses)
            .Include(c => c.Communications)
            .FirstOrDefaultAsync(c => c.Id == customerId, stoppingToken);

        if (customer == null)
        {
            _logger.LogWarning("Customer with ID {CustomerId} not found for deactivation. Message will be marked as processed.", customerId);
            return true; // Müşteri zaten yok, tekrar denemenin anlamı yok.
        }

        _logger.LogInformation("Deactivating customer {CustomerId} in Nebim V3.", customerId);
        var result = await nebimService.DeactivateCustomerAsync(customer);

        if (result is { Success: true })
        {
             _logger.LogInformation("Successfully deactivated customer {CustomerId} in Nebim V3.", customerId);
             return true;
        }
        else
        {
            var errorMessage = result?.Message ?? "Nebim'den pasifleştirme yanıtı alınamadı.";
            message.Error = errorMessage.Length > 1000 ? errorMessage.Substring(0, 1000) : errorMessage;
            _logger.LogError("Failed to deactivate customer {CustomerId} in Nebim V3: {ErrorMessage}", customerId, message.Error);
            return false;
        }
    }
}