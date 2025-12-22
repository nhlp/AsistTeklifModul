// Services/IAuditService.cs
using Renev.Api.Domain.Entities;
using Renev.Api.Dtos;

namespace Renev.Api.Services;

public interface IAuditService
{
    Task LogAsync(AuditLogDto auditLog);
    // Dönüş tipi : List yerine PagedResultDto
    Task<PagedResultDto<AuditLog>> GetAuditLogsAsync(AuditLogFilterDto filter);
    Task<AuditLog?> GetAuditLogByIdAsync(Guid id); //  Tekil getirme
    Task LogChangeAsync<T>(string action, T? oldEntity, T? newEntity, string entityType, string entityId);
}