using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Renev.Api.Domain.Constants;
using Renev.Api.Dtos;
using Renev.Api.Services;
using System.Security.Claims;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class QuotesController : ControllerBase
{
    private readonly IQuoteService _quoteService;
    private readonly ILogger<QuotesController> _logger;

    public QuotesController(
        IQuoteService quoteService,
        ILogger<QuotesController> logger)
    {
        _quoteService = quoteService;
        _logger = logger;
    }

    private string GetUserId() => User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? "system";

    /// <summary>
    /// Yeni teklif oluştur
    /// </summary>
    [HttpPost]
    [Authorize(Policy = Permissions.Quotes.Create)]
    public async Task<ActionResult<QuoteDetailDto>> CreateQuote([FromBody] CreateQuoteDto dto)
    {
        try
        {
            if (!dto.IsValid())
            {
                return BadRequest(new { message = "Teklif en az 1 satır içermelidir." });
            }

            var userId = GetUserId();
            var quote = await _quoteService.CreateQuoteAsync(dto, userId);

            _logger.LogInformation("Quote created: {QuoteId} by user {UserId}", quote.Id, userId);

            return CreatedAtAction(nameof(GetQuoteById), new { id = quote.Id }, quote);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating quote");
            return StatusCode(500, new { message = "Teklif oluşturulurken hata oluştu.", detail = ex.Message });
        }
    }

    /// <summary>
    /// Teklif detayını getir
    /// </summary>
    [HttpGet("{id}")]
    [Authorize(Policy = Permissions.Quotes.View)]
    public async Task<ActionResult<QuoteDetailDto>> GetQuoteById(Guid id)
    {
        try
        {
            var quote = await _quoteService.GetQuoteByIdAsync(id);
            return Ok(quote);
        }
        catch (KeyNotFoundException)
        {
            return NotFound(new { message = $"Teklif bulunamadı: {id}" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting quote {QuoteId}", id);
            return StatusCode(500, new { message = "Teklif getirilirken hata oluştu." });
        }
    }

    /// <summary>
    /// Teklif ara/filtrele
    /// </summary>
    [HttpGet("search")]
    [Authorize(Policy = Permissions.Quotes.View)]
    public async Task<ActionResult<QuoteSearchResultDto>> SearchQuotes([FromQuery] QuoteSearchFilterDto filter)
    {
        try
        {
            var result = await _quoteService.SearchQuotesAsync(filter);
            return Ok(result);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error searching quotes");
            return StatusCode(500, new { message = "Teklif arama sırasında hata oluştu." });
        }
    }

    /// <summary>
    /// Teklif güncelle
    /// </summary>
    [HttpPost("update/{id}")]
    [Authorize(Policy = Permissions.Quotes.Edit)]
    public async Task<ActionResult<QuoteDetailDto>> UpdateQuote(Guid id, [FromBody] UpdateQuoteDto dto)
    {
        try
        {
            if (id != dto.Id)
            {
                return BadRequest(new { message = "ID uyumsuzluğu." });
            }

            var userId = GetUserId();
            var quote = await _quoteService.UpdateQuoteAsync(dto, userId);

            return Ok(quote);
        }
        catch (KeyNotFoundException)
        {
            return NotFound(new { message = $"Teklif bulunamadı: {id}" });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating quote {QuoteId}", id);
            return StatusCode(500, new { message = "Teklif güncellenirken hata oluştu." });
        }
    }

    /// <summary>
    /// Teklif sil
    /// </summary>
    [HttpPost("delete/{id}")]
    [Authorize(Policy = Permissions.Quotes.Cancel)]
    public async Task<ActionResult> DeleteQuote(Guid id)
    {
        try
        {
            var userId = GetUserId();
            var success = await _quoteService.DeleteQuoteAsync(id, userId);

            if (!success)
            {
                return NotFound(new { message = $"Teklif bulunamadı: {id}" });
            }

            return NoContent();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting quote {QuoteId}", id);
            return StatusCode(500, new { message = "Teklif silinirken hata oluştu." });
        }
    }

    // Statü Değiştirme (Onaylama vs.)
    // Eğer sadece müdür onaylasın istiyorsak:
    [HttpPost("change-status")]
    [Authorize(Policy = Permissions.Quotes.ApproveManager)] //MÜDÜR ONAYI
    // VEYA daha basit bir yapı için Edit yetkisi de yeterli olabilir:
    // [Authorize(Policy = Permissions.Quotes.Edit)]
    public async Task<ActionResult<QuoteDetailDto>> ChangeStatus([FromBody] ChangeQuoteStatusDto dto)
    {
      
        try
        {
            var userId = GetUserId();
            var quote = await _quoteService.ChangeQuoteStatusAsync(dto, userId);

            return Ok(quote);
        }
        catch (KeyNotFoundException)
        {
            return NotFound(new { message = $"Teklif bulunamadı: {dto.QuoteId}" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error changing quote status");
            return StatusCode(500, new { message = "Teklif durumu değiştirilirken hata oluştu." });
        }
    }

    /// <summary>
    /// Teklif hesaplama (kaydetmeden önce test için)
    /// </summary>
    [HttpPost("calculate")]
    [Authorize(Policy = Permissions.Quotes.View)]
    public async Task<ActionResult<QuoteCalculationDto>> CalculateQuote([FromBody] CreateQuoteDto dto)
    {
        try
        {
            var calculation = await _quoteService.CalculateQuoteAsync(dto);
            return Ok(calculation);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error calculating quote");
            return StatusCode(500, new { message = "Teklif hesaplaması sırasında hata oluştu." });
        }
    }

    /// <summary>
    /// Teklifi email ile gönder
    /// </summary>
    [HttpPost("{id}/send-email")]
    public async Task<ActionResult> SendQuoteEmail(Guid id, [FromBody] SendQuoteEmailDto dto)
    {
        try
        {
            if (id != dto.QuoteId)
            {
                return BadRequest(new { message = "ID uyumsuzluğu." });
            }

            var success = await _quoteService.SendQuoteEmailAsync(dto);

            if (!success)
            {
                return StatusCode(500, new { message = "Email gönderilemedi." });
            }

            return Ok(new { message = "Email başarıyla gönderildi." });
        }
        catch (KeyNotFoundException)
        {
            return NotFound(new { message = $"Teklif bulunamadı: {id}" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error sending quote email");
            return StatusCode(500, new { message = "Email gönderilirken hata oluştu." });
        }
    }
}