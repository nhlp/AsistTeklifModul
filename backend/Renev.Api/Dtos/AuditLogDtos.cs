// Dtos/AuditLogDtos.cs
namespace Renev.Api.Dtos;

public record AuditLogDto(
    string? UserId = null,
    string? UserName = null,
    string? UserEmail = null,
    string Action = "",
    string EntityType = "",
    string? EntityId = null,
    string? EntityName = null,
    string? OldValues = null,
    string? NewValues = null,
    string? ChangedFields = null,
    int? ResponseStatusCode = null,
    TimeSpan? ExecutionTime = null,
    string? ErrorMessage = null
);

public record AuditLogFilterDto(
    string? UserName = null,
    string? EntityType = null,
    string? EntityId = null,
    string? Action = null,
    DateTime? StartDate = null,
    DateTime? EndDate = null,
    int Skip = 0,
    int Take = 50
);

public record AuditLogListItemDto(
    Guid Id,
    string UserId,
    string UserName,
    string UserEmail,
    string Action,
    string EntityType,
    string? EntityId,
    string? EntityName,
    string IpAddress,
    string? Endpoint,
    DateTime CreatedAt,
    TimeSpan? ExecutionTime,
    bool HasError
);


public class PagedResultDto<T>
{
    public List<T> Items { get; set; } = new();
    public int TotalCount { get; set; }
}