using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Services;
using Renev.Api.Domain.Enums;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class CustomerSearchController : ControllerBase
{
    private readonly RenevDbContext _context;
    private readonly INebimV3Service _nebimService;
    private readonly ILogger<CustomerSearchController> _logger;

    public CustomerSearchController(
        RenevDbContext context,
        INebimV3Service nebimService,
        ILogger<CustomerSearchController> logger)
    {
        _context = context;
        _nebimService = nebimService;
        _logger = logger;
    }

    /// <summary>
    /// Local DB'den müşteri listesi (varsayılan sayfa yüklemesi)
    /// </summary>
    [HttpGet("hybrid")]
    public async Task<ActionResult<CustomerSearchResultDto>> SearchHybrid(
        [FromQuery] string? search,
        [FromQuery] CustomerTypeCode? customerType = null,
        [FromQuery] int skip = 0,
        [FromQuery] int take = 50,
        [FromQuery] string sortField = "date",
        [FromQuery] string sortOrder = "desc")
    {
        var term = search?.ToLower().Trim() ?? "";

        // Bu uç nokta yalnızca gerçek müşteriler içindir — müşteri adayları (Leads) hiçbir zaman
        // burada dönmemeli. Aday listesi/yönetimi için /api/leads kullanılır.
        var localQuery = _context.Customers.Where(c => !c.IsDeleted && !c.IsProspect);

        if (!string.IsNullOrEmpty(term))
        {
            localQuery = localQuery.Where(c =>
                (c.CurrAccCode != null && c.CurrAccCode.ToLower().Contains(term)) ||
                (c.CurrAccDescription != null && c.CurrAccDescription.ToLower().Contains(term)) ||
                (c.FirstName != null && c.FirstName.ToLower().Contains(term)) ||
                (c.LastName != null && c.LastName.ToLower().Contains(term)) ||
                (c.Email != null && c.Email.ToLower().Contains(term)) ||
                (c.IdentityNum != null && c.IdentityNum.Contains(term)) ||
                c.Communications.Any(cm => cm.CommAddress != null && cm.CommAddress.ToLower().Contains(term))
            );
        }

        if (customerType.HasValue)
            localQuery = localQuery.Where(c => c.CustomerType == customerType.Value);

        var totalCount = await localQuery.CountAsync();

        localQuery = sortField switch
        {
            "name" => sortOrder == "asc" ? localQuery.OrderBy(c => c.CurrAccDescription) : localQuery.OrderByDescending(c => c.CurrAccDescription),
            "type" => sortOrder == "asc" ? localQuery.OrderBy(c => c.CustomerType) : localQuery.OrderByDescending(c => c.CustomerType),
            "status" => sortOrder == "asc" ? localQuery.OrderBy(c => c.CurrAccCode) : localQuery.OrderByDescending(c => c.CurrAccCode),
            _ => sortOrder == "asc" ? localQuery.OrderBy(c => c.CreatedAt) : localQuery.OrderByDescending(c => c.CreatedAt)
        };

        var results = await localQuery
            .Skip(skip)
            .Take(take)
            .Select(c => new CustomerDto(
                c.Id,
                c.CurrAccCode,
                c.ProspectCode,
                c.CurrAccDescription ?? string.Empty,
                c.CustomerType,
                c.FirstName,
                c.LastName,
                c.Email,
                c.IsProspect,
                c.CreatedAt,
                c.IsSyncedWithNebim,
                c.LastNebimSyncError,
                c.Communications.Select(comm => new CustomerCommunicationDto(
                    comm.CommAddress ?? "",
                    comm.CommunicationType
                )).ToList(),
                c.Surum, // YENİ
                c.LeadStatus // YENİ
            ))
            .ToListAsync();

        return Ok(new CustomerSearchResultDto(results, totalCount));
    }

    /// <summary>
    /// Nebim'de müşteri arama (sadece butona basıldığında)
    /// </summary>
    [HttpGet("nebim")]
    public async Task<ActionResult<IEnumerable<CustomerDto>>> SearchNebim([FromQuery] string search)
    {
        if (string.IsNullOrWhiteSpace(search) || search.Length < 2)
            return Ok(Enumerable.Empty<CustomerDto>());

        try
        {
            var nebimResults = await _nebimService.SearchNebimCustomersAsync(search.Trim());

            if (nebimResults == null || !nebimResults.Any())
                return Ok(Enumerable.Empty<CustomerDto>());

            var nebimCodes = nebimResults
                .Where(n => !string.IsNullOrEmpty(n.CurrAccCode))
                .Select(n => n.CurrAccCode!)
                .ToList();

            var existingCodesList = await _context.Customers
                .Where(c => nebimCodes.Contains(c.CurrAccCode!) && !c.IsDeleted)
                .Select(c => c.CurrAccCode!)
                .ToListAsync();
            var existingCodes = existingCodesList.ToHashSet();

            var dtos = nebimResults
                .Where(n => !string.IsNullOrEmpty(n.CurrAccCode) && !existingCodes.Contains(n.CurrAccCode!))
                .Select(n => new CustomerDto(
                    Guid.Empty,
                    n.CurrAccCode,
                    null,
                    n.CurrAccDescription ?? string.Empty,
                    CustomerTypeCode.ToptanMusteri,
                    null,
                    null,
                    n.Email,
                    false,
                    DateTime.UtcNow,
                    true,
                    null,
                    new List<CustomerCommunicationDto>
                    {
                        new CustomerCommunicationDto(n.Email ?? "", (CommunicationTypeCode)3),
                        new CustomerCommunicationDto(n.Phone ?? "", (CommunicationTypeCode)1)
                    }
                ))
                .ToList();

            return Ok(dtos);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Nebim customer search failed for term: {Term}", search);
            return StatusCode(500, "Nebim'de arama sırasında hata oluştu.");
        }
    }
}
