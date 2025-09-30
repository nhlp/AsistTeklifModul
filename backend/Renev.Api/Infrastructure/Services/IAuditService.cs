// Services/IAuditService.cs
using Renev.Api.Domain.Entities;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;
using System.Text.Json;


namespace Renev.Api.Services;

public interface IAuditService
{
    Task LogAsync(AuditLogDto auditLog);
    Task<List<AuditLog>> GetAuditLogsAsync(AuditLogFilterDto filter);
    Task LogChangeAsync<T>(string action, T? oldEntity, T? newEntity, string entityType, string entityId);
}
