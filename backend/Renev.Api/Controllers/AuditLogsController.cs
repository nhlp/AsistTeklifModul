// Controllers/AuditLogsController.cs
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Renev.Api.Dtos;
using Renev.Api.Services;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[AllowAnonymous]
//[Authorize(Roles = "Admin,Manager")] // Sadece admin ve manager görebilir
public class AuditLogsController : ControllerBase
{
    private readonly IAuditService _auditService;

    public AuditLogsController(IAuditService auditService)
    {
        _auditService = auditService;
    }

    [HttpGet]
    public async Task<IActionResult> GetAuditLogs([FromQuery] AuditLogFilterDto filter)
    {
        var logs = await _auditService.GetAuditLogsAsync(filter);

        var result = logs.Select(log => new AuditLogListItemDto(
            log.Id,
            log.UserId,
            log.UserName,
            log.UserEmail,
            log.Action,
            log.EntityType,
            log.EntityId,
            log.EntityName,
            log.IpAddress,
            log.Endpoint,
            log.CreatedAt,
            log.ExecutionTime,
            !string.IsNullOrEmpty(log.ErrorMessage)
        ));

        return Ok(result);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetAuditLogDetail(Guid id)
    {
        var filter = new AuditLogFilterDto { Skip = 0, Take = 1 };
        var logs = await _auditService.GetAuditLogsAsync(filter);
        var log = logs.FirstOrDefault(l => l.Id == id);

        if (log == null)
            return NotFound();

        return Ok(log);
    }
}