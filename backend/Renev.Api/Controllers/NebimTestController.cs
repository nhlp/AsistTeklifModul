// Controllers/NebimTestController.cs
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Services;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class NebimTestController : ControllerBase
{
    private readonly INebimV3Service _nebimService;
    private readonly IHostEnvironment _environment;
    private readonly RenevDbContext _context;
    private readonly ILogger<NebimTestController> _logger;

    public NebimTestController(
        INebimV3Service nebimService,
        IHostEnvironment environment,
        RenevDbContext context,
        ILogger<NebimTestController> logger)
    {
        _nebimService = nebimService;
        _environment = environment;
        _context = context;
        _logger = logger;
    }
    /// <summary>
    /// [TEST] Nebim V3'e doğrudan ham JSON gönder
    /// Request Body'ye istediğiniz JSON'ı yapıştırın.
    /// </summary>
    [HttpPost("send-raw")]
    public async Task<IActionResult> SendRawNebimRequest(
        [FromBody] Dictionary<string, object> payload)
    {
        // GÜVENLİK: Bu endpoint'in production'da çalışmadığından emin ol
        if (!_environment.IsDevelopment())
        {
            _logger.LogWarning(
                "NebimTestController production ortamında çağrılmaya çalışıldı. Engellendi.");
            return Forbid("Bu endpoint sadece geliştirme ortamında kullanılabilir.");
        }

        if (payload == null || payload.Count == 0)
        {
            return BadRequest(new { message = "JSON payload boş olamaz." });
        }

        try
        {
            _logger.LogInformation("[RAW TEST] Test endpoint'i çağrıldı.");

            // Nebim'den gelen ham string yanıtı al
            var nebimResponseString = await _nebimService.SendRawJsonToNebimAsync(payload);

            // Yanıtı, JSON olarak parse ETMEDEN, olduğu gibi (ham string) geri döndür.
            // Bu sayede Nebim'in hata JSON'ları bile düzgünce görüntülenir.
            return Content(nebimResponseString, "application/json");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[RAW TEST] Controller seviyesinde hata.");
            return StatusCode(500, new
            {
                message = "Test endpoint'inde hata oluştu.",
                detail = ex.Message,
                stackTrace = ex.StackTrace,
                innerException = ex.InnerException?.Message
            });
        }
    }
    /// <summary>
    /// Müşterinin local adreslerini ve Nebim PostalAddressID'lerini göster
    /// </summary>
    /// <summary>
    /// Müşterinin adreslerini getirir (Local + Nebim Hibrit)
    /// </summary>
    [HttpGet("customer/{id}/addresses")]
    public async Task<ActionResult> GetCustomerAddresses(string id)
    {
        try
        {
            string? targetCurrAccCode = null;

            // 1. Önce ID'nin bir GUID olup olmadığına bak (Local ID mi?)
            if (Guid.TryParse(id, out var customerId))
            {
                var localCustomer = await _context.Customers
                    .Include(c => c.Addresses)
                    .FirstOrDefaultAsync(c => c.Id == customerId);

                if (localCustomer != null)
                {
                    // Local müşteri bulundu.
                    // Eğer Nebim bağlantısı (CurrAccCode) varsa, adresleri oradan çekmek daha günceldir.
                    if (!string.IsNullOrEmpty(localCustomer.CurrAccCode))
                    {
                        targetCurrAccCode = localCustomer.CurrAccCode;
                    }
                    else
                    {
                        // Sadece local müşteri, Nebim bağlantısı yok. Local adresleri dön.
                        return Ok(new
                        {
                            success = true,
                            source = "Local",
                            addresses = localCustomer.Addresses.Select(a => new
                            {
                                localId = a.Id,
                                nebimPostalAddressId = a.NebimPostalAddressId,
                                hasNebimId = a.NebimPostalAddressId.HasValue && a.NebimPostalAddressId != Guid.Empty,
                                address = a.Address,
                                addressTypeCode = a.AddressTypeCode,
                                cityCode = a.CityCode
                            }).ToList()
                        });
                    }
                }
            }

            // 2. Eğer GUID değilse veya Local Müşteri'nin CurrAccCode'u varsa
            if (targetCurrAccCode == null)
            {
                // ID bir Guid değil, demek ki direkt CurrAccCode olarak gelmiş olabilir.
                targetCurrAccCode = id;
            }

            // 3. Nebim'den adresleri çek
            var nebimAddresses = await _nebimService.GetCustomerPostalAddressesAsync(targetCurrAccCode);

            return Ok(new
            {
                success = true,
                source = "Nebim",
                currAccCode = targetCurrAccCode,
                addresses = nebimAddresses.Select(na => new
                {
                    localId = (Guid?)null, // Local ID yok
                    nebimPostalAddressId = na.PostalAddressID,
                    hasNebimId = true,
                    address = na.Address,
                    addressTypeCode = na.AddressTypeCode,
                    cityCode = na.CityCode,
                    districtCode = na.DistrictCode
                }).ToList()
            });

        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting customer addresses for ID: {Id}", id);
            return StatusCode(500, new { success = false, error = ex.Message });
        }
    }

    /// <summary>
    /// CurrAccCode ile müşteri bul
    /// </summary>
    [HttpGet("by-curracccode/{currAccCode}")]
    public async Task<ActionResult> GetCustomerByCurrAccCode(string currAccCode)
    {
        try
        {
            var customer = await _context.Customers
                .Include(c => c.Addresses)
                .FirstOrDefaultAsync(c => c.CurrAccCode == currAccCode);

            if (customer == null)
                return NotFound($"Customer with CurrAccCode {currAccCode} not found");

            return Ok(new
            {
                success = true,
                customerId = customer.Id,
                currAccCode = customer.CurrAccCode,
                customerName = customer.CurrAccDescription,
                addressCount = customer.Addresses.Count,
                addressesWithNebimId = customer.Addresses.Count(a => a.NebimPostalAddressId.HasValue)
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting customer by CurrAccCode");
            return StatusCode(500, new { success = false, error = ex.Message });
        }
    }
}