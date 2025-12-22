
// Services/AuditService.cs
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;

namespace Renev.Api.Services;

public class AuditService : IAuditService
{
    private readonly RenevDbContext _context;
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly ILogger<AuditService> _logger;

    public AuditService(
        RenevDbContext context,
        IHttpContextAccessor httpContextAccessor,
        ILogger<AuditService> logger)
    {
        _context = context;
        _httpContextAccessor = httpContextAccessor;
        _logger = logger;
    }

    public async Task LogAsync(AuditLogDto dto)
    {
        try
        {
            var httpContext = _httpContextAccessor.HttpContext;

            var auditLog = new AuditLog
            {
                UserId = dto.UserId ?? httpContext?.User?.FindFirst("sub")?.Value ?? "system",
                UserName = dto.UserName ?? httpContext?.User?.Identity?.Name ?? "system",
                UserEmail = dto.UserEmail ?? httpContext?.User?.FindFirst("email")?.Value ?? "",
                Action = dto.Action,
                EntityType = dto.EntityType,
                EntityId = dto.EntityId,
                EntityName = dto.EntityName,
                OldValues = dto.OldValues,
                NewValues = dto.NewValues,
                ChangedFields = dto.ChangedFields,
                IpAddress = GetClientIpAddress(),
                UserAgent = httpContext?.Request.Headers["User-Agent"].ToString(),
                Endpoint = $"{httpContext?.Request.Method} {httpContext?.Request.Path}",
                ResponseStatusCode = dto.ResponseStatusCode,
                ExecutionTime = dto.ExecutionTime,
                ErrorMessage = dto.ErrorMessage
            };

            await _context.AuditLogs.AddAsync(auditLog);
            await _context.SaveChangesAsync();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Audit log kaydedilemedi");
        }
    }

    public async Task LogChangeAsync<T>(string action, T? oldEntity, T? newEntity, string entityType, string entityId)
    {
        var changedFields = new List<string>();
        string? oldValues = null;
        string? newValues = null;

        if (oldEntity != null && newEntity != null)
        {
            // Değişen alanları bul
            var properties = typeof(T).GetProperties();
            foreach (var prop in properties)
            {
                var oldValue = prop.GetValue(oldEntity);
                var newValue = prop.GetValue(newEntity);

                if (!Equals(oldValue, newValue))
                {
                    changedFields.Add(prop.Name);
                }
            }

            oldValues = JsonSerializer.Serialize(oldEntity);
            newValues = JsonSerializer.Serialize(newEntity);
        }
        else if (newEntity != null)
        {
            newValues = JsonSerializer.Serialize(newEntity);
        }
        else if (oldEntity != null)
        {
            oldValues = JsonSerializer.Serialize(oldEntity);
        }

        await LogAsync(new AuditLogDto
        {
            Action = action,
            EntityType = entityType,
            EntityId = entityId,
            OldValues = oldValues,
            NewValues = newValues,
            ChangedFields = changedFields.Any() ? JsonSerializer.Serialize(changedFields) : null
        });
    }

    public async Task<PagedResultDto<AuditLog>> GetAuditLogsAsync(AuditLogFilterDto filter)
    {
        var query = _context.AuditLogs.AsQueryable();

        if (!string.IsNullOrEmpty(filter.UserName))
        {
            query = query.Where(x => x.UserName.Contains(filter.UserName));
        }

        if (!string.IsNullOrEmpty(filter.EntityType))
            query = query.Where(a => a.EntityType == filter.EntityType);

        if (!string.IsNullOrEmpty(filter.EntityId))
            query = query.Where(a => a.EntityId == filter.EntityId);

        if (!string.IsNullOrEmpty(filter.Action))
            query = query.Where(a => a.Action == filter.Action);

        if (filter.StartDate.HasValue)
            query = query.Where(a => a.CreatedAt >= filter.StartDate.Value);

        if (filter.EndDate.HasValue)
            query = query.Where(a => a.CreatedAt <= filter.EndDate.Value);


   
        // --- Önce Toplam Sayıyı Al (Sayfalama için şart) ---
        var totalCount = await query.CountAsync();

        // --- Sonra Veriyi Çek ---
        var items = await query
            .OrderByDescending(a => a.CreatedAt)
            .Skip(filter.Skip)
            .Take(filter.Take)
            .AsNoTracking() // Read-only işlemler için performans artırır
            .ToListAsync();

        return new PagedResultDto<AuditLog>
        {
            Items = items,
            TotalCount = totalCount
        };
    }

    // Hatalı olan ID ile getirme metodunu düzelttik
    public async Task<AuditLog?> GetAuditLogByIdAsync(Guid id)
    {
        return await _context.AuditLogs
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == id);
    }

    private string GetClientIpAddress()
    {
        var httpContext = _httpContextAccessor.HttpContext;
        if (httpContext == null) return "unknown";

        // Proxy arkasındaysa
        var forwarded = httpContext.Request.Headers["X-Forwarded-For"].FirstOrDefault();
        if (!string.IsNullOrEmpty(forwarded))
            return forwarded.Split(',').First().Trim();

        // Direkt bağlantı
        return httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    }
}