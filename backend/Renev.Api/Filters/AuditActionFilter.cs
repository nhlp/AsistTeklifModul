// Filters/AuditActionFilter.cs
using Microsoft.AspNetCore.Mvc.Filters;
using Renev.Api.Services;
using System.Diagnostics;

namespace Renev.Api.Filters;

public class AuditActionFilter : IAsyncActionFilter
{
    private readonly IAuditService _auditService;

    public AuditActionFilter(IAuditService auditService)
    {
        _auditService = auditService;
    }

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var stopwatch = Stopwatch.StartNew();
        var actionName = context.ActionDescriptor.DisplayName;
        var controllerName = context.Controller.GetType().Name.Replace("Controller", "");

        // Execute action
        var executedContext = await next();

        stopwatch.Stop();

        // Audit log için bilgileri topla
        var entityType = controllerName;
        var action = context.HttpContext.Request.Method switch
        {
            "GET" => "VIEW",
            "POST" => "CREATE",
            "PUT" => "UPDATE",
            "DELETE" => "DELETE",
            _ => "UNKNOWN"
        };

        // Route'dan ID'yi al
        string? entityId = null;
        if (context.RouteData.Values.TryGetValue("id", out var id))
        {
            entityId = id?.ToString();
        }

        // Response status code
        var statusCode = executedContext.HttpContext.Response.StatusCode;

        // Hata varsa
        string? errorMessage = null;
        if (executedContext.Exception != null)
        {
            errorMessage = executedContext.Exception.Message;
        }

        // Log kaydet
        await _auditService.LogAsync(new Dtos.AuditLogDto(
            Action: action,
            EntityType: entityType,
            EntityId: entityId,
            ResponseStatusCode: statusCode,
            ExecutionTime: stopwatch.Elapsed,
            ErrorMessage: errorMessage
        ));
    }
}