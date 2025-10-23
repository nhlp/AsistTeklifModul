using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Domain.Enums;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;
using System.Diagnostics.Contracts;
using Renev.Api.Services;

namespace Renev.Api.Services;

public interface IContractService
{
    Task<ContractDetailDto> CreateContractFromQuoteAsync(ConvertQuoteToContractDto dto, string userId);
    Task<ContractDetailDto> GetContractByIdAsync(Guid contractId);
    Task<ContractSearchResultDto> SearchContractsAsync(ContractSearchFilterDto filter);
    Task<ContractDetailDto> UpdateContractAsync(UpdateContractDto dto, string userId);
    Task<bool> DeleteContractAsync(Guid contractId, string userId);
    Task<ContractDetailDto> EnterPaymentDocumentAsync(EnterPaymentDocumentDto dto, string userId);
    Task<string> GenerateContractNumberAsync();
    Task<bool> SendContractEmailAsync(SendContractEmailDto dto);
    Task<ContractDetailDto> GetContractByQuoteIdAsync(Guid quoteId);
    /// <summary>
    /// Ödeme kaydı oluştur (dosyasız)
    /// </summary>
    Task<PaymentDocumentDto> CreatePaymentDocumentAsync(CreatePaymentDocumentDto dto, string userId);

    /// <summary>
    /// Ödeme kaydına dosya yükle
    /// </summary>
    Task<UploadFileResponseDto> UploadPaymentDocumentFileAsync(
        Guid paymentDocumentId,
        IFormFile file,
        string userId,
        string? description = null);

    /// <summary>
    /// Sözleşmenin ödeme geçmişini getir
    /// </summary>
    Task<PaymentHistoryDto> GetPaymentHistoryAsync(Guid contractId);

    /// <summary>
    /// Ödeme dosyasını sil
    /// </summary>
    Task<bool> DeletePaymentDocumentFileAsync(Guid fileId, string userId);

    /// <summary>
    /// Ödeme kaydını sil (soft delete)
    /// </summary>
    Task<bool> DeletePaymentDocumentAsync(Guid paymentDocumentId, string userId);
}

public class ContractService : IContractService
{
    private readonly RenevDbContext _context;
    private readonly IEmailService _emailService;
    private readonly ILogger<ContractService> _logger;
    private readonly IFileStorageService _fileStorageService;

    public ContractService(
        RenevDbContext context,
        IEmailService emailService,
        ILogger<ContractService> logger,
        IFileStorageService fileStorageService)
    {
        _context = context;
        _emailService = emailService;
        _logger = logger;
        _fileStorageService = fileStorageService;
    }

    public async Task<ContractDetailDto> CreateContractFromQuoteAsync(ConvertQuoteToContractDto dto, string userId)
    {
        var quote = await _context.Quotes
            .Include(q => q.QuoteLines)
            .Include(q => q.Customer)
            .FirstOrDefaultAsync(q => q.Id == dto.QuoteId && !q.IsDeleted);

        if (quote == null)
        {
            throw new KeyNotFoundException($"Teklif bulunamadı: {dto.QuoteId}");
        }

        if (quote.Status != QuoteStatus.Approved)
        {
            throw new InvalidOperationException("Sadece onaylanmış teklifler sözleşmeye dönüştürülebilir.");
        }

        if (quote.IsConvertedToContract)
        {
            throw new InvalidOperationException("Bu teklif zaten sözleşmeye dönüştürülmüş.");
        }

        // Sözleşme numarası oluştur
        var contractNumber = await GenerateContractNumberAsync();

        // Contract entity
        var contract = new CustomerContract
        {
            ContractNumber = contractNumber,
            QuoteId = quote.Id,
            QuoteNumber = quote.QuoteNumber,
            CustomerId = quote.CustomerId,
            CustomerCode = quote.CustomerCode,
            CustomerName = quote.CustomerName,

            ContractDate = DateTime.Now,
            StartDate = dto.StartDate,
            EndDate = dto.EndDate,
            CurrencyCode = quote.CurrencyCode,
            TaxTypeCode = quote.TaxTypeCode,
            GrossAmount = quote.GrossAmount,
            DiscountAmount = quote.DiscountAmount,
            NetAmount = quote.NetAmount,
            VatAmount = quote.VatAmount,
            TotalAmount = quote.TotalAmount,
            DiscountTypeCode = quote.DiscountTypeCode,
            DiscountRate = quote.DiscountRate,
            IsDiscountPercentage = quote.IsDiscountPercentage,
            Description = quote.Description,
            Notes = dto.AdditionalNotes ?? quote.Notes,
            Status = ContractStatus.Pending, // Ödeme evrakı bekleniyor
            //RemainingAmount = quote.TotalAmount,
            CreatedBy = userId,
            CreatedAt = DateTime.UtcNow
        };

        // Satırları kopyala
        int lineNumber = 1;
        foreach (var quoteLine in quote.QuoteLines)
        {
            var contractLine = new CustomerContractLine
            {
                ContractId = contract.Id,
                LineNumber = lineNumber++,
                ItemDescription = quoteLine.ItemDescription,
                ProductGroupCode = quoteLine.ProductGroupCode,
                ProductGroupDescription = quoteLine.ProductGroupDescription,
                ModelCode = quoteLine.ModelCode,
                ModelDescription = quoteLine.ModelDescription,
                Qty = quoteLine.Qty,
                RemainingQty = quoteLine.Qty, // Başlangıçta tüm miktar kalan
                UsedQty = 0,
                UnitPrice = quoteLine.UnitPrice,
                DiscountRate = quoteLine.DiscountRate,
                DiscountAmount = quoteLine.DiscountAmount,
                LineAmount = quoteLine.LineAmount,
                NetAmount = quoteLine.NetAmount,
                VatRate = quoteLine.VatRate,
                VatAmount = quoteLine.VatAmount,
                TotalAmount = quoteLine.TotalAmount,
                LineDescription = quoteLine.LineDescription,
                CreatedAt = DateTime.UtcNow
            };

            contract.ContractLines.Add(contractLine);
        }

        // Teklifi güncelle
        quote.IsConvertedToContract = true;
        quote.ContractId = contract.Id;
        quote.Status = QuoteStatus.ConvertedToContract;
        quote.UpdatedAt = DateTime.UtcNow;
        quote.UpdatedBy = userId;

        _context.CustomerContracts.Add(contract);
        await _context.SaveChangesAsync();

        _logger.LogInformation("Contract created from Quote: {QuoteId} -> {ContractId} ({ContractNumber})",
            quote.Id, contract.Id, contract.ContractNumber);

        return await GetContractByIdAsync(contract.Id);
    }

    public async Task<ContractSearchResultDto> SearchContractsAsync(ContractSearchFilterDto filter)
    {
        var query = _context.CustomerContracts
            .Include(c => c.ContractLines)
            .Where(c => !c.IsDeleted)
            .AsQueryable();

        // Filtreler
        if (!string.IsNullOrWhiteSpace(filter.ContractNumber))
        {
            query = query.Where(c => c.ContractNumber != null && c.ContractNumber.Contains(filter.ContractNumber));
        }

        if (!string.IsNullOrWhiteSpace(filter.QuoteNumber))
        {
            query = query.Where(c => c.QuoteNumber != null && c.QuoteNumber.Contains(filter.QuoteNumber));
        }

        if (!string.IsNullOrWhiteSpace(filter.CustomerCode))
        {
            query = query.Where(c => c.CustomerCode.Contains(filter.CustomerCode));
        }

        if (filter.ContractDateFrom.HasValue)
        {
            query = query.Where(c => c.ContractDate >= filter.ContractDateFrom.Value);
        }

        if (filter.ContractDateTo.HasValue)
        {
            query = query.Where(c => c.ContractDate <= filter.ContractDateTo.Value);
        }

        if (filter.Status.HasValue)
        {
            query = query.Where(c => c.Status == filter.Status.Value);
        }

        if (filter.IsPaymentDocumentEntered.HasValue)
        {
            query = query.Where(c => c.IsPaymentDocumentEntered == filter.IsPaymentDocumentEntered.Value);
        }

        if (filter.IsConvertedToOrder.HasValue)
        {
            query = query.Where(c => c.IsConvertedToOrder == filter.IsConvertedToOrder.Value);
        }


        var totalCount = await query.CountAsync();

        var contracts = await query
            .OrderByDescending(c => c.CreatedAt)
            .Skip(filter.Skip)
            .Take(filter.Take)
            .ToListAsync();

        var contractDtos = contracts.Select(MapToContractListItemDto).ToList();

        return new ContractSearchResultDto(
            contractDtos,
            totalCount,
            filter.Skip,
            filter.Take,
            totalCount > filter.Skip + filter.Take
        );
    }

    public async Task<ContractDetailDto> UpdateContractAsync(UpdateContractDto dto, string userId)
    {
        var contract = await _context.CustomerContracts
            .Include(c => c.ContractLines)
            .FirstOrDefaultAsync(c => c.Id == dto.Id && !c.IsDeleted);

        if (contract == null)
        {
            throw new KeyNotFoundException($"Sözleşme bulunamadı: {dto.Id}");
        }

        if (contract.Status != ContractStatus.Pending)
        {
            throw new InvalidOperationException("Sadece beklemedeki sözleşmeler düzenlenebilir.");
        }

        contract.StartDate = dto.StartDate;
        contract.EndDate = dto.EndDate;
        contract.Description = dto.Description;
        contract.Notes = dto.Notes;
        contract.UpdatedAt = DateTime.UtcNow;
        contract.UpdatedBy = userId;

        await _context.SaveChangesAsync();

        _logger.LogInformation("Contract updated: {ContractId}", contract.Id);

        return await GetContractByIdAsync(contract.Id);
    }

    public async Task<bool> DeleteContractAsync(Guid contractId, string userId)
    {
        var contract = await _context.CustomerContracts
            .FirstOrDefaultAsync(c => c.Id == contractId && !c.IsDeleted);

        if (contract == null)
        {
            return false;
        }

        if (contract.IsPaymentDocumentEntered)
        {
            throw new InvalidOperationException("Ödeme evrakı girilmiş sözleşmeler silinemez.");
        }

        if (contract.IsConvertedToOrder)
        {
            throw new InvalidOperationException("Sipariş oluşturulmuş sözleşmeler silinemez.");
        }

        contract.IsDeleted = true;
        contract.DeletedAt = DateTime.UtcNow;
        contract.UpdatedBy = userId;

        // İlgili teklifi de geri al
        var quote = await _context.Quotes.FirstOrDefaultAsync(q => q.Id == contract.QuoteId);
        if (quote != null)
        {
            quote.IsConvertedToContract = false;
            quote.ContractId = null;
            quote.Status = QuoteStatus.Approved; // Geri onaylı duruma çek
        }

        await _context.SaveChangesAsync();

        _logger.LogInformation("Contract deleted: {ContractId}", contractId);

        return true;
    }

    public async Task<ContractDetailDto> EnterPaymentDocumentAsync(EnterPaymentDocumentDto dto, string userId)
    {
        var contract = await _context.CustomerContracts
            .Include(c => c.ContractLines)
            .FirstOrDefaultAsync(c => c.Id == dto.ContractId && !c.IsDeleted);

        if (contract == null)
        {
            throw new KeyNotFoundException($"Sözleşme bulunamadı: {dto.ContractId}");
        }

        // Ödeme evrakı girişi
        //contract.IsPaymentDocumentEntered = true;
        //contract.PaymentDocumentEnteredAt = DateTime.UtcNow;
        //contract.PaymentDocumentEnteredBy = userId;
        //contract.PaymentDocumentNumber = dto.PaymentDocumentNumber;
        //contract.PaidAmount = dto.PaidAmount;
        //contract.RemainingAmount = contract.TotalAmount - dto.PaidAmount;
        contract.Status = ContractStatus.Active; // Artık aktif
        contract.UpdatedAt = DateTime.UtcNow;
        contract.UpdatedBy = userId;

        await _context.SaveChangesAsync();

        _logger.LogInformation("Payment document entered for Contract: {ContractId}, Amount: {Amount}",
            contract.Id, dto.PaidAmount);

        return await GetContractByIdAsync(contract.Id);
    }

    public async Task<string> GenerateContractNumberAsync()
    {
        var year = DateTime.Now.Year;
        var prefix = $"SZL-{year}-";

        var lastContract = await _context.CustomerContracts
            .Where(c => c.ContractNumber != null && c.ContractNumber.StartsWith(prefix))
            .OrderByDescending(c => c.ContractNumber)
            .FirstOrDefaultAsync();

        int nextNumber = 1;

        if (lastContract != null && lastContract.ContractNumber != null)
        {
            var numberPart = lastContract.ContractNumber.Replace(prefix, "");
            if (int.TryParse(numberPart, out int lastNumber))
            {
                nextNumber = lastNumber + 1;
            }
        }

        return $"{prefix}{nextNumber:D5}";
    }

    public async Task<bool> SendContractEmailAsync(SendContractEmailDto dto)
    {
        var contract = await _context.CustomerContracts
            .Include(c => c.ContractLines)
            .Include(c => c.Customer)
            .FirstOrDefaultAsync(c => c.Id == dto.ContractId && !c.IsDeleted);

        if (contract == null)
        {
            throw new KeyNotFoundException($"Sözleşme bulunamadı: {dto.ContractId}");
        }

        // Email gönderimi
        var emailSent = await _emailService.SendContractEmailAsync(contract, dto.ToEmail, dto.Subject, dto.CustomMessage);

        if (emailSent)
        {
            contract.IsEmailSent = true;
            contract.EmailSentAt = DateTime.UtcNow;
            contract.EmailSentTo = dto.ToEmail;
            await _context.SaveChangesAsync();

            _logger.LogInformation("Contract email sent: {ContractId} to {Email}", contract.Id, dto.ToEmail);
        }

        return emailSent;
    }

    // Helper Methods
    private async Task<string?> GetUserNameAsync(string? userId)
    {
        if (string.IsNullOrEmpty(userId)) return null;

        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id.ToString() == userId);
        return user?.UserName ?? userId;
    }

    private ContractLineDto MapToContractLineDto(CustomerContractLine line)
    {
        return new ContractLineDto(
        line.Id,
        line.LineNumber,
        line.ItemDescription,
        line.ProductGroupCode,
        line.ProductGroupDescription,
        line.ModelCode,
        line.ModelDescription,
        line.Qty,
        line.RemainingQty,
        line.UsedQty,
        line.UnitPrice,
        line.DiscountRate,
        line.DiscountAmount,
        line.LineAmount,
        line.NetAmount,
        line.VatRate,
        line.VatAmount,
        line.TotalAmount,
        line.LineDescription
    );
    }

    private ContractListItemDto MapToContractListItemDto(CustomerContract contract)
    {
        // Ödeme geçmişinden toplam ödenen tutarı HESAPLA
        var totalPaid = _context.PaymentDocuments
                              .Where(p => p.ContractId == contract.Id && !p.IsDeleted)
                              .Sum(p => (decimal?)p.PaidAmount) ?? 0m; // Null ise 0 al
        var remainingAmount = contract.TotalAmount - totalPaid;

        // IsPaymentDocumentEntered durumunu da hesapla (artık NotMapped özellik yok)
        bool isPaymentEntered = _context.PaymentDocuments
                                        .Any(p => p.ContractId == contract.Id && !p.IsDeleted);


        return new ContractListItemDto(
            contract.Id,
            contract.ContractNumber,
            contract.QuoteNumber,
            contract.CustomerCode,
            contract.CustomerName,
            contract.ContractDate,
            contract.EndDate,
            contract.CurrencyCode,
            contract.TotalAmount,
            totalPaid,         // Hesaplanan değeri kullan
            remainingAmount,   // Hesaplanan değeri kullan
            contract.Status,
            isPaymentEntered, // Hesaplanan değeri kullan (veya DTO'dan kaldırabilirsin, frontend'de paidAmount > 0 kontrolü yeterli olabilir)
            contract.IsConvertedToOrder,
            contract.ConvertedOrderCount,
            contract.ContractLines.Count, // Hata vermemesi için kontrol et (Lazy Loading kapalıysa Include gerekebilir)
            contract.CreatedAt
        );
    }


    public async Task<ContractDetailDto> GetContractByIdAsync(Guid contractId)
    {
        var contract = await _context.CustomerContracts
            .Include(c => c.Customer)
            .Include(c => c.Quote)
            .Include(c => c.ContractLines)
            .FirstOrDefaultAsync(c => c.Id == contractId && !c.IsDeleted);

        if (contract == null)
        {
            throw new KeyNotFoundException($"Sözleşme bulunamadı: {contractId}");
        }

        // Kullanıcı adlarını çek
        string? createdByName = await GetUserNameAsync(contract.CreatedBy);
        string? updatedByName = await GetUserNameAsync(contract.UpdatedBy);
        // string? paymentEnteredByName = await GetUserNameAsync(contract.PaymentDocumentEnteredBy);
        string? rejectedByName = await GetUserNameAsync(contract.RejectedBy);

        return new ContractDetailDto(
            contract.Id,
            contract.ContractNumber,
            contract.QuoteId,
            contract.QuoteNumber,
            contract.CustomerId,
            contract.CustomerCode,
            contract.CustomerName,
            contract.ContractDate,
            contract.StartDate,
            contract.EndDate,
            contract.CurrencyCode,
            contract.TaxTypeCode,
            contract.GrossAmount,
            contract.DiscountAmount,
            contract.NetAmount,
            contract.VatAmount,
            contract.TotalAmount,
            contract.DiscountTypeCode,
            contract.DiscountRate,
            contract.IsDiscountPercentage,
            contract.Description,
            contract.Notes,
            contract.Status,
            contract.IsPaymentDocumentEntered,
            //contract.PaymentDocumentEnteredAt,
            //paymentEnteredByName,
            //contract.PaymentDocumentNumber,
            contract.PaidAmount,
            contract.RemainingAmount,
            contract.IsConvertedToOrder,
            contract.ConvertedOrderCount,
            contract.RejectedAt,
            rejectedByName,
            contract.RejectionReason,
            contract.IsEmailSent,
            contract.EmailSentAt,
            contract.EmailSentTo,
            contract.CreatedAt,
            createdByName ?? contract.CreatedBy,
            contract.UpdatedAt,
            updatedByName,
            contract.ContractLines.Select(MapToContractLineDto).ToList()
        );
    }

    public async Task<ContractDetailDto> GetContractByQuoteIdAsync(Guid quoteId)
    {
        var contract = await _context.CustomerContracts
            .Include(c => c.Customer)
            .Include(c => c.Quote)
            .Include(c => c.ContractLines)
            .FirstOrDefaultAsync(c => c.QuoteId == quoteId && !c.IsDeleted);

        if (contract == null)
        {
            throw new KeyNotFoundException($"Bu teklife ait sözleşme bulunamadı: {quoteId}");
        }

        return await GetContractByIdAsync(contract.Id);
    }
    // ============= PAYMENT DOCUMENT IMPLEMENTATIONS =============

    public async Task<PaymentDocumentDto> CreatePaymentDocumentAsync(
        CreatePaymentDocumentDto dto,
        string userId)
    {
        _logger.LogInformation(
            "Creating payment document for contract {ContractId}",
            dto.ContractId);

        // Sözleşme var mı kontrol et
        var contract = await _context.CustomerContracts
            .Include(c => c.PaymentDocuments)
            .FirstOrDefaultAsync(c => c.Id == dto.ContractId && !c.IsDeleted);

        if (contract == null)
            throw new KeyNotFoundException($"Sözleşme bulunamadı: {dto.ContractId}");

        // Toplam ödenen tutarı hesapla
        var totalPaid = contract.PaymentDocuments
            .Where(p => !p.IsDeleted)
            .Sum(p => p.PaidAmount);

        var newTotalPaid = totalPaid + dto.PaidAmount;

        // Ödenen tutar toplam tutarı aşıyor mu?
        if (newTotalPaid > contract.TotalAmount)
        {
            throw new InvalidOperationException(
                $"Ödenen tutar ({newTotalPaid:N2} {contract.CurrencyCode}) " +
                $"toplam tutarı ({contract.TotalAmount:N2} {contract.CurrencyCode}) aşamaz. " +
                $"Kalan tutar: {(contract.TotalAmount - totalPaid):N2} {contract.CurrencyCode}");
        }
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id.ToString() == userId);
        var createdByName = user?.UserName ?? user?.Email ?? userId;
        // Ödeme kaydı oluştur
        var paymentDocument = new PaymentDocument
        {
            ContractId = dto.ContractId,
            PaymentDocumentNumber = dto.PaymentDocumentNumber,
            PaidAmount = dto.PaidAmount,
            PaymentDate = dto.PaymentDate ?? DateTime.Now,
            Notes = dto.Notes,
            CreatedBy = userId,
            CreatedAt = DateTime.UtcNow
        };

        _context.PaymentDocuments.Add(paymentDocument);

        // Eğer ödeme tamamlandıysa sözleşme durumunu güncelle
        if (newTotalPaid >= contract.TotalAmount)
        {
            contract.Status = ContractStatus.Completed;
            contract.UpdatedAt = DateTime.UtcNow;
            contract.UpdatedBy = userId;

            _logger.LogInformation(
                "Contract {ContractId} marked as Completed - fully paid",
                contract.Id);
        }

        await _context.SaveChangesAsync();

        _logger.LogInformation(
            "Payment document created: {PaymentId} for contract {ContractId}",
            paymentDocument.Id, dto.ContractId);

        return new PaymentDocumentDto(
            paymentDocument.Id,
            paymentDocument.ContractId,
            paymentDocument.PaymentDocumentNumber,
            paymentDocument.PaidAmount,
            paymentDocument.PaymentDate,
            paymentDocument.Notes,
            paymentDocument.CreatedAt,
            paymentDocument.CreatedBy,
            createdByName,
            new List<PaymentDocumentFileDto>()
        );
    }

    public async Task<UploadFileResponseDto> UploadPaymentDocumentFileAsync(
        Guid paymentDocumentId,
        IFormFile file,
        string userId,
        string? description = null)
    {
        _logger.LogInformation(
            "Uploading file for payment document {PaymentDocumentId}",
            paymentDocumentId);

        // Ödeme kaydı var mı kontrol et
        var paymentDocument = await _context.PaymentDocuments
            .Include(p => p.Files)
            .FirstOrDefaultAsync(p => p.Id == paymentDocumentId && !p.IsDeleted);

        if (paymentDocument == null)
            throw new KeyNotFoundException($"Ödeme kaydı bulunamadı: {paymentDocumentId}");

        // Dosya sayısı kontrolü (maksimum 10 dosya)
        if (paymentDocument.Files.Count(f => !f.IsDeleted) >= 10)
        {
            throw new InvalidOperationException(
                "Bir ödeme kaydına maksimum 10 dosya yüklenebilir.");
        }

        // Dosyayı kaydet
        var (storedFileName, filePath, fileSize) = await _fileStorageService
            .SaveFileAsync(file);

        // Database kaydı oluştur
        var paymentFile = new PaymentDocumentFile
        {
            PaymentDocumentId = paymentDocumentId,
            OriginalFileName = file.FileName,
            StoredFileName = storedFileName,
            FilePath = filePath,
            ContentType = file.ContentType,
            FileSize = fileSize,
            Description = description,
            UploadedBy = userId,
            UploadedAt = DateTime.UtcNow
        };

        _context.PaymentDocumentFiles.Add(paymentFile);
        await _context.SaveChangesAsync();

        _logger.LogInformation(
            "File uploaded successfully: {FileId} for payment {PaymentId}",
            paymentFile.Id, paymentDocumentId);

        return new UploadFileResponseDto(
            paymentFile.Id,
            paymentFile.OriginalFileName,
            paymentFile.ContentType,
            paymentFile.FileSize,
            paymentFile.UploadedAt
        );
    }

    public async Task<PaymentHistoryDto> GetPaymentHistoryAsync(Guid contractId)
    {
        _logger.LogInformation("Getting payment history for contract {ContractId}", contractId);

        var contract = await _context.CustomerContracts
            .Include(c => c.PaymentDocuments.Where(p => !p.IsDeleted))
                .ThenInclude(p => p.Files.Where(f => !f.IsDeleted))
            .FirstOrDefaultAsync(c => c.Id == contractId && !c.IsDeleted);

        if (contract == null)
            throw new KeyNotFoundException($"Sözleşme bulunamadı: {contractId}");
        // 1. Gerekli tüm User ID'lerini topla (hem ödeme hem dosya yükleyenler)
        var userIds = new HashSet<string>();
        foreach (var payment in contract.PaymentDocuments)
        {
            if (!string.IsNullOrEmpty(payment.CreatedBy))
                userIds.Add(payment.CreatedBy);
            foreach (var file in payment.Files)
            {
                if (!string.IsNullOrEmpty(file.UploadedBy))
                    userIds.Add(file.UploadedBy);
            }
        }

        // 2. Toplanan ID'ler için Kullanıcı Adlarını TEK BİR sorgu ile çek
        var userNames = new Dictionary<string, string>();
        if (userIds.Any())
        {
            userNames = await _context.Users
                .Where(u => userIds.Contains(u.Id.ToString())) // GUID'i string'e çevirerek karşılaştır
                .ToDictionaryAsync(u => u.Id.ToString(), u => u.UserName ?? u.Email ?? u.Id.ToString()); // UserName yoksa Email, o da yoksa ID
        }

        // Helper fonksiyon: ID'ye göre ismi getirir, bulunamazsa ID'yi döndürür
        string GetUserName(string userId) => userNames.TryGetValue(userId, out var name) ? name : userId;

        var payments = contract.PaymentDocuments
            .OrderByDescending(p => p.PaymentDate)
            .Select(p => new PaymentDocumentDto(
                p.Id,
                p.ContractId,
                p.PaymentDocumentNumber,
                p.PaidAmount,
                p.PaymentDate,
                p.Notes,
                p.CreatedAt,
                p.CreatedBy,
                GetUserName(p.CreatedBy),
                p.Files.Select(f => new PaymentDocumentFileDto(
                    f.Id,
                    f.PaymentDocumentId,
                    f.OriginalFileName,
                    f.ContentType,
                    f.FileSize,
                    f.Description,
                    f.UploadedAt,
                    f.UploadedBy,
                    GetUserName(f.UploadedBy) 
                )).OrderBy(f => f.UploadedAt).ToList()
            ))
            .ToList();

        var totalPaid = payments.Sum(p => p.PaidAmount);
        var remaining = contract.TotalAmount - totalPaid;

        return new PaymentHistoryDto(
            payments,
            totalPaid,
            remaining,
            payments.Count
        );
    }

    public async Task<bool> DeletePaymentDocumentFileAsync(Guid fileId, string userId)
    {
        _logger.LogInformation("Deleting payment document file {FileId}", fileId);

        var file = await _context.PaymentDocumentFiles
            .FirstOrDefaultAsync(f => f.Id == fileId && !f.IsDeleted);

        if (file == null)
        {
            _logger.LogWarning("File not found: {FileId}", fileId);
            return false;
        }

        // Soft delete
        file.IsDeleted = true;
        file.DeletedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        // Fiziksel dosyayı da sil (opsiyonel - isterseniz bunu yapmazsınız)
        try
        {
            await _fileStorageService.DeleteFileAsync(file.FilePath, file.StoredFileName);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting physical file: {FileId}", fileId);
            // Fiziksel dosya silme hatası database işlemini geri almaz
        }

        _logger.LogInformation("File deleted successfully: {FileId}", fileId);
        return true;
    }

    public async Task<bool> DeletePaymentDocumentAsync(Guid paymentDocumentId, string userId)
    {
        _logger.LogInformation("Deleting payment document {PaymentDocumentId}", paymentDocumentId);

        var payment = await _context.PaymentDocuments
            .Include(p => p.Contract)
            .Include(p => p.Files)
            .FirstOrDefaultAsync(p => p.Id == paymentDocumentId && !p.IsDeleted);

        if (payment == null)
        {
            _logger.LogWarning("Payment document not found: {PaymentDocumentId}", paymentDocumentId);
            return false;
        }

        // Soft delete - ödeme kaydı
        payment.IsDeleted = true;
        payment.DeletedAt = DateTime.UtcNow;

        // Soft delete - dosyalar
        foreach (var file in payment.Files.Where(f => !f.IsDeleted))
        {
            file.IsDeleted = true;
            file.DeletedAt = DateTime.UtcNow;
        }

        // Sözleşme durumunu kontrol et
        var contract = payment.Contract;
        var remainingPayments = await _context.PaymentDocuments
            .Where(p => p.ContractId == contract.Id && !p.IsDeleted && p.Id != paymentDocumentId)
            .SumAsync(p => p.PaidAmount);

        // Eğer ödeme silindikten sonra toplam tutar tamamlanmamışsa, durumu güncelle
        if (contract.Status == ContractStatus.Completed && remainingPayments < contract.TotalAmount)
        {
            contract.Status = ContractStatus.Active;
            contract.UpdatedAt = DateTime.UtcNow;
            contract.UpdatedBy = userId;

            _logger.LogInformation(
                "Contract {ContractId} status changed to Active after payment deletion",
                contract.Id);
        }

        await _context.SaveChangesAsync();

        _logger.LogInformation("Payment document deleted successfully: {PaymentDocumentId}", paymentDocumentId);
        return true;
    }
}