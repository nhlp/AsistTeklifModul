// Dosya: Renev.Api/Services/ProcessOutboxMessagesService.cs

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Renev.Api.Configuration;
using Renev.Api.Domain.Entities;
using Renev.Api.Infrastructure.Persistence;
using System.Text.Json;

namespace Renev.Api.Services;

public class ProcessOutboxMessagesService : BackgroundService
{
    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<ProcessOutboxMessagesService> _logger;
    private readonly OutboxProcessingSettings _settings;

    public ProcessOutboxMessagesService(
        IServiceProvider serviceProvider,
        ILogger<ProcessOutboxMessagesService> logger,
        IOptions<OutboxProcessingSettings> settings)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
        _settings = settings.Value;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Outbox Message Processor Service is starting.");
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
        _logger.LogInformation("Outbox Message Processor Service is stopping.");
    }

    private async Task ProcessMessages(CancellationToken stoppingToken)
    {
        using var scope = _serviceProvider.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<RenevDbContext>();
        var nebimService = scope.ServiceProvider.GetRequiredService<INebimV3Service>();

        var messagesToProcess = await dbContext.OutboxMessages
            .Where(m => m.ProcessedOnUtc == null && m.RetryCount < m.MaxRetryCount && (!m.NextRetryAt.HasValue || m.NextRetryAt <= DateTime.UtcNow))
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
                _logger.LogError(ex, "Error processing outbox message {MessageId} of type {MessageType}", message.Id, message.Type);
                message.Error = $"Unhandled Exception: {ex.Message}";
                success = false;
            }

            if (success)
            {
                message.ProcessedOnUtc = DateTime.UtcNow;
                message.Error = null;
                message.RetryCount = 0;
            }
            else
            {
                message.RetryCount++;
                if (message.RetryCount >= message.MaxRetryCount)
                {
                    _logger.LogWarning("Message {MessageId} has reached max retry count and will be marked as failed.", message.Id);
                    if (string.IsNullOrEmpty(message.Error)) message.Error = "Max retry count reached.";
                }
                else
                {
                    var delayInSeconds = Math.Pow(2, message.RetryCount) * _settings.RetryDelaySeconds;
                    message.NextRetryAt = DateTime.UtcNow.AddSeconds(delayInSeconds);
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
            default:
                _logger.LogWarning("Unknown message type: {MessageType}. Message will be marked as failed.", message.Type);
                message.Error = $"Unknown message type '{message.Type}'.";
                return false;
        }
    }

    private async Task<bool> ProcessCustomerCreated(OutboxMessage message, INebimV3Service nebimService, RenevDbContext dbContext, CancellationToken stoppingToken)
    {
        var content = JsonSerializer.Deserialize<JsonElement>(message.Content);
        var customerId = Guid.Parse(content.GetProperty("Id").GetString()!);

        var customer = await dbContext.Customers.Include(c => c.Addresses).Include(c => c.Communications).FirstOrDefaultAsync(c => c.Id == customerId, stoppingToken);
        if (customer == null)
        {
            message.Error = $"İlgili müşteri (ID: {customerId}) veritabanında bulunamadı.";
            _logger.LogWarning(message.Error);
            return false;
        }

        // GÜNCELLENDİ: Yeni NebimApiResponse<T> tipini doğru şekilde işliyoruz.
        var result = await nebimService.CreateCustomerAsync(customer);

        if (result != null && result.Success && !string.IsNullOrEmpty(result.Data?.CurrAccCode))
        {
            var nebimCurrAccCode = result.Data.CurrAccCode;
            _logger.LogInformation("Customer {CustomerId} created in Nebim. New CurrAccCode: {NebimCode}", customerId, nebimCurrAccCode);
            customer.CurrAccCode = nebimCurrAccCode;
            customer.IsSyncedWithNebim = true;
            customer.LastNebimSyncAt = DateTime.UtcNow;
            customer.LastNebimSyncError = null;
            return true;
        }
        else
        {
            var errorMessage = result?.Message ?? "Nebim'den yanıt alınamadı veya yanıt boş.";
            message.Error = errorMessage;
            customer.LastNebimSyncError = errorMessage;
            _logger.LogError("Failed to create customer {CustomerId} in Nebim: {Error}", customerId, errorMessage);
            return false;
        }
    }

    private async Task<bool> ProcessCustomerUpdated(OutboxMessage message, INebimV3Service nebimService, RenevDbContext dbContext, CancellationToken stoppingToken)
    {
        var content = JsonSerializer.Deserialize<JsonElement>(message.Content);
        var customerId = Guid.Parse(content.GetProperty("Id").GetString()!);
        var customer = await dbContext.Customers.Include(c => c.Addresses).Include(c => c.Communications).FirstOrDefaultAsync(c => c.Id == customerId, stoppingToken);

        if (customer == null)
        {
            message.Error = $"İlgili müşteri (ID: {customerId}) veritabanında bulunamadı.";
            _logger.LogWarning(message.Error);
            return false;
        }

        var result = await nebimService.UpdateCustomerAsync(customer);

        if (result != null && result.Success)
        {
            _logger.LogInformation("Customer {CustomerId} with CurrAccCode {CurrAccCode} updated successfully in Nebim.", customer.Id, customer.CurrAccCode);
            customer.IsSyncedWithNebim = true;
            customer.LastNebimSyncAt = DateTime.UtcNow;
            customer.LastNebimSyncError = null;
            return true;
        }
        else
        {
            var errorMessage = result?.Message ?? "Nebim'den yanıt alınamadı veya yanıt boş.";
            message.Error = errorMessage;
            customer.LastNebimSyncError = errorMessage;
            _logger.LogError("Failed to update customer {CustomerId} in Nebim: {Error}", customerId, errorMessage);
            return false;
        }
    }
}