using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Services;
using System.Security.Claims;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ContractsController : ControllerBase
{
    private readonly IContractService _contractService;
    private readonly IFileStorageService _fileStorageService;
    private readonly ILogger<ContractsController> _logger;
    private readonly RenevDbContext _context; // Dosya indirme için

    public ContractsController(
          IContractService contractService,
          IFileStorageService fileStorageService,
          ILogger<ContractsController> logger,
          RenevDbContext context)
    {
        _contractService = contractService;
        _fileStorageService = fileStorageService;
        _logger = logger;
        _context = context;
    }

    private string GetUserId() => User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? "system";

    /// <summary>
    /// Tekliften sözleşme oluştur
    /// </summary>
    [HttpPost("from-quote")]
    public async Task<ActionResult<ContractDetailDto>> CreateContractFromQuote([FromBody] ConvertQuoteToContractDto dto)
    {
        try
        {
            var userId = GetUserId();
            var contract = await _contractService.CreateContractFromQuoteAsync(dto, userId);

            _logger.LogInformation("Contract created from Quote: {QuoteId} -> {ContractId}",
                dto.QuoteId, contract.Id);

            return CreatedAtAction(nameof(GetContractById), new { id = contract.Id }, contract);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating contract from quote");
            return StatusCode(500, new { message = "Sözleşme oluşturulurken hata oluştu.", detail = ex.Message });
        }
    }

    /// <summary>
    /// Sözleşme detayını getir
    /// </summary>
    [HttpGet("{id}")]
    public async Task<ActionResult<ContractDetailDto>> GetContractById(Guid id)
    {
        try
        {
            var contract = await _contractService.GetContractByIdAsync(id);
            return Ok(contract);
        }
        catch (KeyNotFoundException)
        {
            return NotFound(new { message = $"Sözleşme bulunamadı: {id}" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting contract {ContractId}", id);
            return StatusCode(500, new { message = "Sözleşme getirilirken hata oluştu." });
        }
    }

    /// <summary>
    /// Teklif ID'sine göre sözleşme getir
    /// </summary>
    [HttpGet("by-quote/{quoteId}")]
    public async Task<ActionResult<ContractDetailDto>> GetContractByQuoteId(Guid quoteId)
    {
        try
        {
            var contract = await _contractService.GetContractByQuoteIdAsync(quoteId);
            return Ok(contract);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting contract by quote {QuoteId}", quoteId);
            return StatusCode(500, new { message = "Sözleşme getirilirken hata oluştu." });
        }
    }

    /// <summary>
    /// Sözleşme ara/filtrele
    /// </summary>
    [HttpGet("search")]
    public async Task<ActionResult<ContractSearchResultDto>> SearchContracts([FromQuery] ContractSearchFilterDto filter)
    {
        try
        {
            var result = await _contractService.SearchContractsAsync(filter);
            return Ok(result);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error searching contracts");
            return StatusCode(500, new { message = "Sözleşme arama sırasında hata oluştu." });
        }
    }

    /// <summary>
    /// Sözleşme güncelle
    /// </summary>
    [HttpPut("{id}")]
    public async Task<ActionResult<ContractDetailDto>> UpdateContract(Guid id, [FromBody] UpdateContractDto dto)
    {
        try
        {
            if (id != dto.Id)
            {
                return BadRequest(new { message = "ID uyumsuzluğu." });
            }

            var userId = GetUserId();
            var contract = await _contractService.UpdateContractAsync(dto, userId);

            return Ok(contract);
        }
        catch (KeyNotFoundException)
        {
            return NotFound(new { message = $"Sözleşme bulunamadı: {id}" });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating contract {ContractId}", id);
            return StatusCode(500, new { message = "Sözleşme güncellenirken hata oluştu." });
        }
    }

    /// <summary>
    /// Sözleşme sil
    /// </summary>
    [HttpDelete("{id}")]
    public async Task<ActionResult> DeleteContract(Guid id)
    {
        try
        {
            var userId = GetUserId();
            var success = await _contractService.DeleteContractAsync(id, userId);

            if (!success)
            {
                return NotFound(new { message = $"Sözleşme bulunamadı: {id}" });
            }

            return NoContent();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting contract {ContractId}", id);
            return StatusCode(500, new { message = "Sözleşme silinirken hata oluştu." });
        }
    }

    /// <summary>
    /// Ödeme evrakı girişi (Finans Birimi)
    /// </summary>
    [HttpPost("{id}/enter-payment")]
    public async Task<ActionResult<ContractDetailDto>> EnterPaymentDocument(Guid id, [FromBody] EnterPaymentDocumentDto dto)
    {
        try
        {
            if (id != dto.ContractId)
            {
                return BadRequest(new { message = "ID uyumsuzluğu." });
            }

            var userId = GetUserId();
            var contract = await _contractService.EnterPaymentDocumentAsync(dto, userId);

            return Ok(contract);
        }
        catch (KeyNotFoundException)
        {
            return NotFound(new { message = $"Sözleşme bulunamadı: {id}" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error entering payment document");
            return StatusCode(500, new { message = "Ödeme evrakı girişi sırasında hata oluştu." });
        }
    }

    /// <summary>
    /// Sözleşmeyi email ile gönder
    /// </summary>
    [HttpPost("{id}/send-email")]
    public async Task<ActionResult> SendContractEmail(Guid id, [FromBody] SendContractEmailDto dto)
    {
        try
        {
            if (id != dto.ContractId)
            {
                return BadRequest(new { message = "ID uyumsuzluğu." });
            }

            var success = await _contractService.SendContractEmailAsync(dto);

            if (!success)
            {
                return StatusCode(500, new { message = "Email gönderilemedi." });
            }

            return Ok(new { message = "Email başarıyla gönderildi." });
        }
        catch (KeyNotFoundException)
        {
            return NotFound(new { message = $"Sözleşme bulunamadı: {id}" });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error sending contract email");
            return StatusCode(500, new { message = "Email gönderilirken hata oluştu." });
        }
    }
 // ============= PAYMENT DOCUMENT ENDPOINTS =============

    /// <summary>
    /// Ödeme kaydı oluştur (dosyasız)
    /// </summary>
    [HttpPost("{contractId}/payments")]
    public async Task<ActionResult<PaymentDocumentDto>> CreatePaymentDocument(
        Guid contractId,
        [FromBody] CreatePaymentDocumentDto dto)
    {
        try
        {
            if (contractId != dto.ContractId)
            {
                return BadRequest(new { message = "Contract ID uyumsuzluğu" });
            }

            var userId = GetUserId();
            var payment = await _contractService.CreatePaymentDocumentAsync(dto, userId);

            _logger.LogInformation(
                "Payment document created: {PaymentId} for contract {ContractId}",
                payment.Id, contractId);

            return CreatedAtAction(
                nameof(GetPaymentHistory),
                new { contractId },
                payment);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating payment document for contract {ContractId}", contractId);
            return StatusCode(500, new { message = "Ödeme kaydı oluşturulurken hata oluştu.", detail = ex.Message });
        }
    }

    /// <summary>
    /// Ödeme kaydına dosya yükle
    /// </summary>
    [HttpPost("payments/{paymentDocumentId}/upload")]
    [RequestSizeLimit(10 * 1024 * 1024)] // 10MB
    public async Task<ActionResult<UploadFileResponseDto>> UploadPaymentDocumentFile(
        Guid paymentDocumentId,
       IFormFile file,
         string? description)
    {
        try
        {
            if (file == null || file.Length == 0)
            {
                return BadRequest(new { message = "Dosya seçilmedi" });
            }

            var userId = GetUserId();
            var uploadResult = await _contractService.UploadPaymentDocumentFileAsync(
                paymentDocumentId,
                file,
                userId,
                description);

            _logger.LogInformation(
                "File uploaded: {FileId} for payment {PaymentDocumentId}",
                uploadResult.FileId, paymentDocumentId);

            return Ok(uploadResult);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error uploading file for payment {PaymentDocumentId}", paymentDocumentId);
            return StatusCode(500, new { message = "Dosya yüklenirken hata oluştu.", detail = ex.Message });
        }
    }

    /// <summary>
    /// Sözleşmenin ödeme geçmişini getir
    /// </summary>
    [HttpGet("{contractId}/payments")]
    public async Task<ActionResult<PaymentHistoryDto>> GetPaymentHistory(Guid contractId)
    {
        try
        {
            var history = await _contractService.GetPaymentHistoryAsync(contractId);
            return Ok(history);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting payment history for contract {ContractId}", contractId);
            return StatusCode(500, new { message = "Ödeme geçmişi getirilirken hata oluştu." });
        }
    }

    /// <summary>
    /// Ödeme dosyasını indir
    /// </summary>
    [HttpGet("payment-files/{fileId}/download")]
    public async Task<IActionResult> DownloadPaymentFile(Guid fileId)
    {
        try
        {
            var file = await _context.PaymentDocumentFiles
                .FirstOrDefaultAsync(f => f.Id == fileId && !f.IsDeleted);

            if (file == null)
            {
                return NotFound(new { message = "Dosya bulunamadı" });
            }

            var physicalPath = _fileStorageService.GetFilePath(file.FilePath, file.StoredFileName);

            if (!System.IO.File.Exists(physicalPath))
            {
                _logger.LogError("Physical file not found: {Path}", physicalPath);
                return NotFound(new { message = "Dosya fiziksel olarak bulunamadı" });
            }

            var memory = new MemoryStream();
            using (var stream = new FileStream(physicalPath, FileMode.Open, FileAccess.Read))
            {
                await stream.CopyToAsync(memory);
            }
            memory.Position = 0;

            _logger.LogInformation("File downloaded: {FileId} - {FileName}", fileId, file.OriginalFileName);

            return File(memory, file.ContentType, file.OriginalFileName);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error downloading file {FileId}", fileId);
            return StatusCode(500, new { message = "Dosya indirilirken hata oluştu." });
        }
    }

    /// <summary>
    /// Ödeme dosyasını sil
    /// </summary>
    [HttpDelete("payment-files/{fileId}")]
    public async Task<IActionResult> DeletePaymentFile(Guid fileId)
    {
        try
        {
            var userId = GetUserId();
            var success = await _contractService.DeletePaymentDocumentFileAsync(fileId, userId);

            if (!success)
            {
                return NotFound(new { message = "Dosya bulunamadı" });
            }

            _logger.LogInformation("File deleted: {FileId} by user {UserId}", fileId, userId);

            return NoContent();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting file {FileId}", fileId);
            return StatusCode(500, new { message = "Dosya silinirken hata oluştu." });
        }
    }

    /// <summary>
    /// Ödeme kaydını sil
    /// </summary>
    [HttpDelete("payments/{paymentDocumentId}")]
    public async Task<IActionResult> DeletePaymentDocument(Guid paymentDocumentId)
    {
        try
        {
            var userId = GetUserId();
            var success = await _contractService.DeletePaymentDocumentAsync(paymentDocumentId, userId);

            if (!success)
            {
                return NotFound(new { message = "Ödeme kaydı bulunamadı" });
            }

            _logger.LogInformation(
                "Payment document deleted: {PaymentDocumentId} by user {UserId}",
                paymentDocumentId, userId);

            return NoContent();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting payment document {PaymentDocumentId}", paymentDocumentId);
            return StatusCode(500, new { message = "Ödeme kaydı silinirken hata oluştu." });
        }
    }

    /// <summary>
    /// Ödeme kaydı oluştur VE dosya yükle (tek işlemde)
    /// </summary>
    [HttpPost("{contractId}/payments/with-files")]
    [RequestSizeLimit(10 * 1024 * 1024)] // 10MB
    public async Task<ActionResult<PaymentDocumentDto>> CreatePaymentDocumentWithFiles(
        Guid contractId,
        [FromForm] string paymentDocumentNumber,
        [FromForm] decimal paidAmount,
        [FromForm] DateTime? paymentDate,
        [FromForm] string? notes,
        [FromForm] List<IFormFile>? files)
    {
        try
        {
            var userId = GetUserId();

            // 1. Ödeme kaydı oluştur
            var createDto = new CreatePaymentDocumentDto(
                contractId,
                paymentDocumentNumber,
                paidAmount,
                paymentDate,
                notes
            );

            var payment = await _contractService.CreatePaymentDocumentAsync(createDto, userId);

            // 2. Dosyaları yükle (varsa)
            if (files != null && files.Any())
            {
                var uploadedFiles = new List<UploadFileResponseDto>();

                foreach (var file in files)
                {
                    if (file.Length > 0)
                    {
                        var uploadResult = await _contractService.UploadPaymentDocumentFileAsync(
                            payment.Id,
                            file,
                            userId);

                        uploadedFiles.Add(uploadResult);
                    }
                }

                _logger.LogInformation(
                    "Payment created with {FileCount} files for contract {ContractId}",
                    uploadedFiles.Count, contractId);
            }

            // 3. Güncel ödeme bilgisini getir
            var history = await _contractService.GetPaymentHistoryAsync(contractId);
            var createdPayment = history.Payments.FirstOrDefault(p => p.Id == payment.Id);

            return CreatedAtAction(
                nameof(GetPaymentHistory),
                new { contractId },
                createdPayment ?? payment);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating payment with files for contract {ContractId}", contractId);
            return StatusCode(500, new { message = "Ödeme kaydı oluşturulurken hata oluştu.", detail = ex.Message });
        }
    }
}