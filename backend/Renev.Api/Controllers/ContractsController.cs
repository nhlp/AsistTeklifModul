using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Enums;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Services;
using System.Security.Claims;
using Renev.Api.Domain.Constants;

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
    [HttpPost("update/{id}")]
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
    [HttpPost("delete/{id}")]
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
    // Ödeme evrağı girişi (Modal submit olduğunda buraya gelir)
    [HttpPost("{id}/enter-payment")]
    [Authorize(Policy = Permissions.Finance.EnterPayment)] // SADECE FİNANS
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
    /// Ödeme kaydı oluştur VE dosya yükle (tek işlemde)
    /// </summary>

    [HttpPost("{contractId}/payments/with-files")]
    [RequestSizeLimit(20 * 1024 * 1024)]
    [Authorize(Policy = Permissions.Finance.EnterPayment)]
    public async Task<ActionResult<PaymentDocumentDto>> CreatePaymentDocumentWithFiles(
        Guid contractId,
        [FromForm] CreatePaymentFormDto dto, // YENİ: Tek DTO
        [FromForm] List<IFormFile>? files) // 'files' ismi frontend'deki FormData key'i ile eşleşmeli
    {
        _logger.LogInformation(
     "Payment creation started. Method: {Method}, BankCode: {BankCode}, BranchCode: {BranchCode}, CurrAccCode: {CurrAccCode}",
     dto.PaymentMethod,
     dto.BankCode,
     dto.BankBranchCode,
     dto.CurrAccCode
 );
        try
        {
            var userId = GetUserId();

            // PaymentMethodType enum'a çevir
            if (!Enum.IsDefined(typeof(PaymentMethodType), dto.PaymentMethod))
            {
                return BadRequest(new { message = "Geçersiz ödeme tipi" });
            }

            // Dosyaları service'e gönder
            var filesList = files ?? new List<IFormFile>();

            // YENİ SERVİS METODU
            var payment = await _contractService.CreatePaymentWithFilesAsync(
                contractId,
                dto,
                filesList,
                userId);

            _logger.LogInformation(
                "Payment document {PaymentId} created with {FileCount} files for contract {ContractId}",
                payment.Id, filesList.Count, contractId);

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
            _logger.LogError(ex, "Error creating payment with files for contract {ContractId}", contractId);
            return StatusCode(500, new { message = "Ödeme kaydı oluşturulurken hata oluştu.", detail = ex.Message });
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
    [HttpPost("payment-files/delete/{fileId}")]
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
    [HttpPost("payments/delete/{paymentDocumentId}")]
    [Authorize(Policy = Permissions.Finance.ReviseAfterPayment)] //  KRİTİK REVİZE YETKİSİ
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
    // ============= BANKA / ŞUBE ENDPOINTS =============

    /// <summary>
    /// Tüm Banka listesini getirir
    /// </summary>
    [HttpGet("banks")]
    public async Task<ActionResult<List<BankListItemDto>>> GetBanks()
    {
        try
        {
            var banks = await _contractService.GetBankListAsync();
            return Ok(banks);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting bank list");
            return StatusCode(500, new { message = "Banka listesi getirilirken hata oluştu." });
        }
    }

    /// <summary>
    /// Belirli bir Banka'ya ait şube listesini getirir
    /// </summary>
    [HttpGet("banks/{bankCode}/branches")]
    public async Task<ActionResult<List<BankBranchListItemDto>>> GetBankBranches(string bankCode)
    {
        try
        {
            var branches = await _contractService.GetBankBranchesAsync(bankCode);
            return Ok(branches);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting bank branches for code {BankCode}", bankCode);
            return StatusCode(500, new { message = $"Banka şubeleri getirilirken hata oluştu: {bankCode}" });
        }
    }

    // ============= CONTRACT STATUS CHANGE ENDPOINTS =============

    /// <summary>
    /// Sözleşme iptal et (Ödeme sonrası - Finans Müdürü yetkisi)
    /// </summary>
    [HttpPost("{id}/cancel")]
    [Authorize(Policy = Permissions.Finance.ReviseAfterPayment)]
    public async Task<ActionResult<ContractDetailDto>> CancelContract(Guid id, [FromBody] CancelContractDto dto)
    {
        try
        {
            if (id != dto.ContractId)
            {
                return BadRequest(new { message = "ID uyumsuzluğu." });
            }

            var userId = GetUserId();
            var contract = await _contractService.CancelContractAsync(dto, userId);

            _logger.LogInformation("Contract {ContractId} cancelled by user {UserId}", id, userId);

            return Ok(contract);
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
            _logger.LogError(ex, "Error cancelling contract {ContractId}", id);
            return StatusCode(500, new { message = "Sözleşme iptal edilirken hata oluştu.", detail = ex.Message });
        }
    }

    /// <summary>
    /// Sözleşme revize et - Teklifi düzenleme moduna döndürür
    /// </summary>
    [HttpPost("{id}/revise")]
    [Authorize]
    public async Task<ActionResult<ContractDetailDto>> ReviseContract(Guid id, [FromBody] ReviseContractDto dto)
    {
        var hasFinancePerm = User.HasClaim("permission", Permissions.Finance.ReviseAfterPayment);
        var hasContractsEditPerm = User.HasClaim("permission", Permissions.Contracts.Edit);

        if (!hasFinancePerm && !hasContractsEditPerm)
        {
            return Forbid();
        }
        try
        {
            if (id != dto.ContractId)
            {
                return BadRequest(new { message = "ID uyumsuzluğu." });
            }

            var userId = GetUserId();
            var contract = await _contractService.ReviseContractAsync(dto, userId);

            _logger.LogInformation("Contract {ContractId} revised by user {UserId}", id, userId);

            return Ok(contract);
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
            _logger.LogError(ex, "Error revising contract {ContractId}", id);
            return StatusCode(500, new { message = "Sözleşme revize edilirken hata oluştu.", detail = ex.Message });
        }
    }



    /// <summary>
    /// Sözleşme onay sürecinde revize iste
    /// </summary>
    [HttpPost("{id}/request-revision")]
    [Authorize(Policy = Permissions.Contracts.RequestRevision)]
    public async Task<ActionResult<ContractDetailDto>> RequestRevision(Guid id, [FromBody] RequestRevisionDto dto)
    {
        try
        {
            if (id != dto.ContractId)
            {
                return BadRequest(new { message = "ID uyumsuzluğu." });
            }

            var userId = GetUserId();
            var contract = await _contractService.RequestRevisionAsync(dto, userId);

            return Ok(contract);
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
            _logger.LogError(ex, "Error requesting revision for contract {ContractId}", id);
            return StatusCode(500, new { message = "Revize isteği sırasında hata oluştu.", detail = ex.Message });
        }
    }

    /// <summary>
    /// Revize edilen teklif için orijinal sözleşme satırları vs güncel teklif satırları karşılaştırması
    /// </summary>
    [HttpGet("revision-diff/{quoteId}")]
    public async Task<ActionResult<RevisionDiffDto>> GetRevisionDiff(Guid quoteId)
    {
        try
        {
            var diff = await _contractService.GetRevisionDiffAsync(quoteId);
            if (diff == null)
                return NotFound(new { message = "Bu teklif için revizyon geçmişi bulunamadı." });

            return Ok(diff);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting revision diff for quote {QuoteId}", quoteId);
            return StatusCode(500, new { message = "Revizyon karşılaştırması alınırken hata oluştu." });
        }
    }

    [HttpGet("{id}/revisions")]
    public async Task<ActionResult<List<RevisionHistoryListItemDto>>> GetRevisionHistory(Guid id)
    {
        try
        {
            var history = await _contractService.GetRevisionHistoryAsync(id);
            return Ok(history);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting revision history for {Id}", id);
            return StatusCode(500, new { message = "Revizyon geçmişi alınırken hata oluştu." });
        }
    }
}
