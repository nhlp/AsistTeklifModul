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
// [Authorize] // TEMPORARY DEBUG: Disabled auth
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

    [HttpGet("test-debug")]
    public async Task<IActionResult> TestDebug()
    {
        try {
            var results = await _nebimService.SearchNebimCustomersAsync("");
            return Ok(new { Count = results.Count, Sample = results.Take(5) });
        } catch (Exception ex) {
            return BadRequest(new { Error = ex.Message, Stack = ex.StackTrace });
        }
    }

    /// <summary>
    /// Hibrit Müşteri Arama (Local DB + Nebim V3)
    /// </summary>
    [HttpGet("hybrid")]
    public async Task<ActionResult<CustomerSearchResultDto>> SearchHybrid(
        [FromQuery] string? search,
        [FromQuery] bool? isProspect = null,
        [FromQuery] CustomerTypeCode? customerType = null,
        [FromQuery] int skip = 0,
        [FromQuery] int take = 50,
        [FromQuery] string sortField = "date",
        [FromQuery] string sortOrder = "desc")
    {
        // 1. Validasyon - Boş arama varsa tüm yerel müşterileri getir (Nebim hariç)
        var term = search?.ToLower().Trim() ?? "";

        var mergedList = new List<CustomerDto>();

        // 2. Local DB Arama (Paginated)
        var localQuery = _context.Customers
            .Where(c => !c.IsDeleted);

        // Eğer arama terimi varsa filtrele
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
        
        if (isProspect.HasValue)
            localQuery = localQuery.Where(c => c.IsProspect == isProspect.Value);
            
        if (customerType.HasValue)
            localQuery = localQuery.Where(c => c.CustomerType == customerType.Value);

        var localTotalCount = await localQuery.CountAsync();

        // SORTING LOGIC
        localQuery = sortField switch
        {
            "name" => sortOrder == "asc" ? localQuery.OrderBy(c => c.CurrAccDescription) : localQuery.OrderByDescending(c => c.CurrAccDescription),
            "type" => sortOrder == "asc" ? localQuery.OrderBy(c => c.CustomerType) : localQuery.OrderByDescending(c => c.CustomerType),
            "status" => sortOrder == "asc" ? localQuery.OrderBy(c => c.CurrAccCode) : localQuery.OrderByDescending(c => c.CurrAccCode),
            _ => sortOrder == "asc" ? localQuery.OrderBy(c => c.CreatedAt) : localQuery.OrderByDescending(c => c.CreatedAt) // Default: Newest first
        };

        try
        {
            var localResults = await localQuery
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
                    c.IsSyncedWithNebim, // YENİ
                    c.LastNebimSyncError, // YENİ
                    c.Communications.Select(comm => new CustomerCommunicationDto(
                        comm.CommAddress ?? "",
                        comm.CommunicationType
                    )).ToList()
                ))
                .ToListAsync();

            mergedList.AddRange(localResults);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Local customer search failed for term: {Term}", term);
        }

        // 3. Nebim Arama (Her sayfada çağırılabilir hale getirildi)
        try
        {
            var nebimResults = await _nebimService.SearchNebimCustomersAsync(term);
            
            // Not: SP şu an TOP 50 dönüyor. Gerçek sayfalama için SP'nin parametre alması gerekir.
            
            if (nebimResults != null && nebimResults.Any())
            {
                var localCodes = mergedList
                    .Where(c => !string.IsNullOrEmpty(c.CurrAccCode))
                    .Select(c => c.CurrAccCode!.ToUpperInvariant()) 
                    .ToHashSet();
                
                var newNebimCustomers = new List<CustomerDto>();

                foreach (var nebimC in nebimResults)
                {
                    // Local listede ZATEN VARSA ekleme
                    if (!string.IsNullOrEmpty(nebimC.CurrAccCode) && 
                        !localCodes.Contains(nebimC.CurrAccCode.ToUpperInvariant()))
                    {
                        // DB'de (daha önce eklenmiş ama bu sayfada görünmeyen) var mı diye kontrol
                         var existsInDb = await _context.Customers
                            .AnyAsync(c => c.CurrAccCode == nebimC.CurrAccCode && !c.IsDeleted);
                        
                         if (!existsInDb)
                         {
                             newNebimCustomers.Add(new CustomerDto(
                                 Guid.Empty,
                                 nebimC.CurrAccCode,
                                 null,
                                 nebimC.CurrAccDescription,
                                 CustomerTypeCode.ToptanMusteri,
                                 null,
                                 null,
                                 nebimC.Email,
                                 false,
                                 DateTime.UtcNow.AddHours(3),
                                 true, // IsSyncedWithNebim (Nebimden geldiği için evet)
                                 null, // LastNebimSyncError
                                 new List<CustomerCommunicationDto> {
                                     new CustomerCommunicationDto(nebimC.Email ?? "", (CommunicationTypeCode)3), // 3 = Email
                                     new CustomerCommunicationDto(nebimC.Phone ?? "", (CommunicationTypeCode)1)  // 1 = Phone (İş/Gsm)
                                 }
                              ));
                         }
                    }
                }
                
                // Nebim sonuçlarını ekle
                mergedList.AddRange(newNebimCustomers);
                // Total count'u Nebimden gelen kadar artır 
                // (Tam doğru olmaz ama kullanıcı "daha fazlası var" gibisinden hissetmesi için)
                localTotalCount += newNebimCustomers.Count;
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Nebim customer search failed for term: {Term}", term);
        }

        
        // Eğer Nebim sonuçları eklendiyse ve Take sınırını aştıysak bile, hepsini dönüyoruz (search context)
        return Ok(new CustomerSearchResultDto(mergedList, localTotalCount));
    }
}
