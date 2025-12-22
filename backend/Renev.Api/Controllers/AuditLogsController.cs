// Controllers/AuditLogsController.cs
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Renev.Api.Domain.Constants;
using Renev.Api.Dtos;
using Renev.Api.Services;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = Permissions.Auth.ViewRoles)]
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


        var pagedResult = await _auditService.GetAuditLogsAsync(filter);

        // Veriyi DTO'ya map'le
        var mappedItems = pagedResult.Items.Select(log => new AuditLogListItemDto(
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
        )).ToList();

        // Hem veriyi hem toplam sayıyı dön
        return Ok(new { items = mappedItems, totalCount = pagedResult.TotalCount });
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetAuditLogDetail(Guid id)
    {
        var log = await _auditService.GetAuditLogByIdAsync(id);
        if (log == null) return NotFound();
        return Ok(log);
    }
}