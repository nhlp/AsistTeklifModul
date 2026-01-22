
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Renev.Api.Domain.Constants;
using Renev.Api.Domain.Enums;
using Renev.Api.Dtos;
using Renev.Api.Services;
using System.Security.Claims;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
// [Authorize]
public class FinanceController : ControllerBase
{
    private readonly IFinanceService _financeService;
    private readonly ILogger<FinanceController> _logger;

    public FinanceController(IFinanceService financeService, ILogger<FinanceController> logger)
    {
        _financeService = financeService;
        _logger = logger;
    }

    private string GetUserId() => User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? "system";

    [HttpGet("status/{currAccCode}")]
    // [Authorize(Policy = Permissions.Customers.View)] // Müşteri görüntüleme yetkisi yeterli mi?
    public async Task<ActionResult<FinancialStatusDto>> GetCustomerFinancialStatus(string currAccCode)
    {
        try
        {
            var status = await _financeService.GetCustomerFinancialStatusAsync(currAccCode);
            return Ok(status);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting financial status for {Code}", currAccCode);
            return StatusCode(500, new { message = "Finansal durum getirilemedi." });
        }
    }

    [HttpPost("payments")]
    [Authorize(Policy = Permissions.Finance.EnterPayment)] // Finans yetkisi
    public async Task<ActionResult<PaymentDocumentDto>> CreateIndependentPayment(
        [FromForm] CreatePaymentFormDto dto,
        [FromForm] List<IFormFile>? files)
    {
        try
        {
            var userId = GetUserId();
            var payment = await _financeService.CreateIndependentPaymentWithFilesAsync(dto, files ?? new List<IFormFile>(), userId);
            
            return Ok(payment);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating independent payment");
            return StatusCode(500, new { message = "Ödeme oluşturulamadı.", detail = ex.Message });
        }
    }

    [HttpGet("payments")]
    [Authorize(Policy = Permissions.Finance.EnterPayment)]
    public async Task<ActionResult<IndependentPaymentSearchResultDto>> SearchPayments([FromQuery] PaymentSearchFilterDto filter)
    {
         // Düzeltme: FromQuery kompleks objeyi her zaman düzgün bind etmeyebilir, ama .NET Core'da genelde çalışır.
         // Sorun olursa ayrı parametreler eklenir. for now okay.
         try
         {
             var result = await _financeService.SearchPaymentsAsync(filter);
             return Ok(result);
         }
         catch (Exception ex)
         {
             _logger.LogError(ex, "Error searching payments");
             return StatusCode(500, new { message = "Ödemeler listelenemedi." });
         }
    }

    [HttpGet("reports/sales")]
    //[Authorize(Policy = Permissions.Reports.View)] // Rapor yetkisi eklenmeli
    public async Task<ActionResult<SalesPerformanceDto>> GetSalesPerformance([FromQuery] DateTime startDate, [FromQuery] DateTime endDate)
    {
        try
        {
            var report = await _financeService.GetSalesPerformanceReportAsync(startDate, endDate);
            return Ok(report);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting sales report");
            return StatusCode(500, new { message = "Satış raporu alınamadı." });
        }
    }

    [HttpGet("reports/operational")]
    public async Task<ActionResult<OperationalPerformanceDto>> GetOperationalPerformance([FromQuery] DateTime startDate, [FromQuery] DateTime endDate)
    {
        try
        {
            var report = await _financeService.GetOperationalPerformanceReportAsync(startDate, endDate);
            return Ok(report);
        }
        catch (Exception ex)
        {
             _logger.LogError(ex, "Error getting operational report");
            return StatusCode(500, new { message = "Operasyonel rapor alınamadı." });
        }
    }
}
