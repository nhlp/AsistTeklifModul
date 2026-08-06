using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Enums;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class DashboardController : ControllerBase
{
    private readonly RenevDbContext _context;
    private readonly ILogger<DashboardController> _logger;

    // Türkiye saati (UTC+3) — CreatedAt alanları UTC tutulduğu için ay sınırları buna göre hesaplanır
    private static readonly TimeSpan TrOffset = TimeSpan.FromHours(3);

    private static readonly string[] TrMonthNames =
        { "Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara" };

    public DashboardController(RenevDbContext context, ILogger<DashboardController> logger)
    {
        _context = context;
        _logger = logger;
    }

    /// <summary>
    /// Dashboard özet verileri: KPI'lar, aylık trend, teklif durum dağılımı, en çok teklif verilen müşteriler
    /// </summary>
    [HttpGet("summary")]
    public async Task<ActionResult<DashboardSummaryDto>> GetSummary([FromQuery] int months = 6)
    {
        try
        {
            months = Math.Clamp(months, 1, 24);

            var nowTr = DateTime.UtcNow + TrOffset;
            var thisMonthStartTr = new DateTime(nowTr.Year, nowTr.Month, 1);
            var trendStartTr = thisMonthStartTr.AddMonths(-(months - 1));
            var trendStartUtc = trendStartTr - TrOffset;

            // Trend aralığındaki teklifler (küçük projeksiyon, bellekte gruplanır)
            var quotes = await _context.Quotes
                .Where(q => !q.IsDeleted && q.CreatedAt >= trendStartUtc)
                .Select(q => new { q.CreatedAt, q.TotalAmount, q.IsConvertedToContract })
                .ToListAsync();

            var customers = await _context.Customers
                .Where(c => !c.IsDeleted && c.CreatedAt >= trendStartUtc)
                .Select(c => new { c.CreatedAt, c.IsProspect })
                .ToListAsync();

            // Durum dağılımı: silinmemiş tüm teklifler üzerinden (güncel pipeline görünümü)
            var statusCounts = await _context.Quotes
                .Where(q => !q.IsDeleted)
                .GroupBy(q => q.Status)
                .Select(g => new { Status = g.Key, Count = g.Count() })
                .ToListAsync();

            var topCustomers = await _context.Quotes
                .Where(q => !q.IsDeleted && q.CreatedAt >= trendStartUtc)
                .GroupBy(q => new { q.CustomerCode, q.CustomerName })
                .Select(g => new TopCustomerDto
                {
                    CustomerCode = g.Key.CustomerCode,
                    CustomerName = g.Key.CustomerName,
                    QuoteCount = g.Count(),
                    TotalAmount = g.Sum(q => q.TotalAmount)
                })
                .OrderByDescending(t => t.TotalAmount)
                .Take(5)
                .ToListAsync();

            var pendingApprovalCount = await _context.Quotes
                .CountAsync(q => !q.IsDeleted &&
                    (q.Status == QuoteStatus.PendingSalesManager || q.Status == QuoteStatus.PendingOwner));

            // Aylık trend
            var trend = new List<MonthlyTrendItemDto>();
            for (var i = 0; i < months; i++)
            {
                var monthStartTr = trendStartTr.AddMonths(i);
                var monthEndTr = monthStartTr.AddMonths(1);

                var monthQuotes = quotes.Where(q =>
                    q.CreatedAt + TrOffset >= monthStartTr && q.CreatedAt + TrOffset < monthEndTr).ToList();

                trend.Add(new MonthlyTrendItemDto
                {
                    Year = monthStartTr.Year,
                    Month = monthStartTr.Month,
                    Label = $"{TrMonthNames[monthStartTr.Month - 1]} {monthStartTr:yy}",
                    QuoteCount = monthQuotes.Count,
                    QuoteAmount = monthQuotes.Sum(q => q.TotalAmount),
                    NewCustomerCount = customers.Count(c =>
                        !c.IsProspect &&
                        c.CreatedAt + TrOffset >= monthStartTr && c.CreatedAt + TrOffset < monthEndTr)
                });
            }

            var thisMonth = trend[^1];
            var prevMonth = trend.Count >= 2 ? trend[^2] : null;

            var convertedCount = quotes.Count(q => q.IsConvertedToContract);

            var kpis = new DashboardKpisDto
            {
                QuotesThisMonth = thisMonth.QuoteCount,
                QuotesPrevMonth = prevMonth?.QuoteCount ?? 0,
                QuoteAmountThisMonth = thisMonth.QuoteAmount,
                QuoteAmountPrevMonth = prevMonth?.QuoteAmount ?? 0,
                NewCustomersThisMonth = thisMonth.NewCustomerCount,
                NewCustomersPrevMonth = prevMonth?.NewCustomerCount ?? 0,
                NewProspectsThisMonth = customers.Count(c =>
                    c.IsProspect && c.CreatedAt + TrOffset >= thisMonthStartTr),
                PendingApprovalCount = pendingApprovalCount,
                ConversionRatePercent = quotes.Count > 0
                    ? Math.Round(convertedCount * 100m / quotes.Count, 1)
                    : 0
            };

            var statusNames = new Dictionary<QuoteStatus, string>
            {
                [QuoteStatus.Draft] = "Taslak",
                [QuoteStatus.PendingSalesManager] = "Satış Müdürü Onayında",
                [QuoteStatus.PendingOwner] = "İşletme Sahibi Onayında",
                [QuoteStatus.Approved] = "Onaylandı",
                [QuoteStatus.Rejected] = "Reddedildi",
                [QuoteStatus.Cancelled] = "İptal",
                [QuoteStatus.ConvertedToContract] = "Sözleşmeye Dönüştü"
            };

            var statusDistribution = statusNames
                .Select(kv => new QuoteStatusCountDto
                {
                    Status = (int)kv.Key,
                    StatusName = kv.Value,
                    Count = statusCounts.FirstOrDefault(s => s.Status == kv.Key)?.Count ?? 0
                })
                .ToList();

            return Ok(new DashboardSummaryDto
            {
                Kpis = kpis,
                MonthlyTrend = trend,
                StatusDistribution = statusDistribution,
                TopCustomers = topCustomers
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error building dashboard summary");
            return StatusCode(500, new { message = "Dashboard verileri yüklenirken hata oluştu." });
        }
    }
}
