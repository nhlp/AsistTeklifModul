using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Domain.Enums;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;
using System.Diagnostics.Contracts;
using Renev.Api.Services;
using Renev.Api.Integration.NebimV3.Models;
using Microsoft.Extensions.Configuration;
using System.Globalization;
using System.Text.Json;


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
    Task<List<BankListItemDto>> GetBankListAsync();
    Task<List<BankBranchListItemDto>> GetBankBranchesAsync(string bankCode);
    Task<List<ContractStoreListItemDto>> GetActiveContractsByCustomerAsync(string customerCode);

    /// <summary>
    /// Ödeme kaydı ve dosyalarını tek seferde oluşturan yeni metod
    /// </summary>
    Task<PaymentDocumentDto> CreatePaymentWithFilesAsync(
        Guid contractId,
        CreatePaymentFormDto dto,
        List<IFormFile> files,
        string userId);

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

    /// <summary>
    /// Sözleşme iptal et (Ödeme sonrası - Finans Müdürü yetkisi)
    /// </summary>
    Task<ContractDetailDto> CancelContractAsync(CancelContractDto dto, string userId);

    /// <summary>
    /// Sözleşme revize et - Teklif düzenleme moduna döner
    /// </summary>
    Task<ContractDetailDto> ReviseContractAsync(ReviseContractDto dto, string userId);

    /// <summary>
    /// Sözleşme onay sürecinde revize iste (Sözleşme silinmez, durum değişir)
    /// </summary>
    Task<ContractDetailDto> RequestRevisionAsync(RequestRevisionDto dto, string userId);

    /// <summary>
    /// Revize edilen teklif için fark özeti — orijinal sözleşme satırları vs güncel teklif satırları
    /// </summary>
    Task<RevisionDiffDto?> GetRevisionDiffAsync(Guid quoteId);

    /// <summary>
    /// Bir kayda ait tüm revizyon geçmişini (timeline) getir
    /// </summary>
    Task<List<RevisionHistoryListItemDto>> GetRevisionHistoryAsync(Guid entityId);
}

public class ContractService : IContractService
{
    private readonly RenevDbContext _context;
    private readonly IEmailService _emailService;
    private readonly ILogger<ContractService> _logger;
    private readonly IFileStorageService _fileStorageService;
    private readonly INebimV3Service _nebimService;
    private readonly IConfiguration _configuration;
    private readonly INotificationService _notificationService;

    public ContractService(
        RenevDbContext context,
        IEmailService emailService,
        ILogger<ContractService> logger,
        IFileStorageService fileStorageService,
        INebimV3Service nebimService,
        IConfiguration configuration,
        INotificationService notificationService)
    {
        _context = context;
        _emailService = emailService;
        _logger = logger;
        _fileStorageService = fileStorageService;
        _nebimService = nebimService;
        _configuration = configuration;
        _notificationService = notificationService;
    }
    // ============= BANKA / ŞUBE METOTLARI EKLENİYOR =============

    // ContractService.cs

    public async Task<List<BankListItemDto>> GetBankListAsync()
    {
        var banks = await _context.Bank
            // Önce sıralama yapılır (Entity alanları kullanılır)
            .OrderBy(b => b.BankDescription)
            // Sonra DTO'ya dönüştürülür
            .Select(b => new BankListItemDto(
                b.BankCode,
                b.BankDescription
            ))
            .ToListAsync();

        return banks;
    }

    public async Task<List<BankBranchListItemDto>> GetBankBranchesAsync(string bankCode)
    {
        // BankBranch Entity'nizdeki IsBlocked bool olduğu için filtreyi düzelttim.
        // Eğer veritabanında 0/1 (int) ise, 'b.IsBlocked == false' yerine 'b.IsBlocked == 0' kullanın.
        var branches = await _context.BankBranch
            .Where(b => b.BankCode == bankCode && b.IsBlocked == 0) // << IsBlocked: bool olarak varsayıldı
            .OrderBy(b => b.Description)
            .Select(b => new BankBranchListItemDto(
                b.BankBranchCode,
                b.Description
            ))
            .ToListAsync();

        return branches;
    }
    // ============= STANDARD CONTRACT METHODS =============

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
            CreatedBy = userId,
            CreatedAt = DateTime.UtcNow.AddHours(3)
        };

        // Satırları kopyala
        int lineNumber = 1;
        foreach (var quoteLine in quote.QuoteLines)
        {
            var contractLine = new CustomerContractLine
            {
                ContractId = contract.Id,
                LineNumber = lineNumber++,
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
                CreatedAt = DateTime.UtcNow.AddHours(3)
            };

            contract.ContractLines.Add(contractLine);
        }

        // Teklifi güncelle
        quote.IsConvertedToContract = true;
        quote.ContractId = contract.Id;
        quote.Status = QuoteStatus.ConvertedToContract;
        quote.UpdatedAt = DateTime.UtcNow.AddHours(3);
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

            .Where(c => !c.IsDeleted)
            .AsQueryable();
        
        if (!string.IsNullOrWhiteSpace(filter.SearchTerm))
        {
            var term = filter.SearchTerm.ToLower();
            query = query.Where(c => 
                (c.ContractNumber != null && c.ContractNumber.Contains(term)) ||
                (c.QuoteNumber != null && c.QuoteNumber.ToLower().Contains(term)) ||
                (c.CustomerCode != null && c.CustomerCode.ToLower().Contains(term)) ||
                (c.CustomerName != null && c.CustomerName.ToLower().Contains(term))
            );
        }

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
            // Bu alanı dinamik olarak sorguluyoruz
            if (filter.IsPaymentDocumentEntered.Value)
                query = query.Where(c => c.PaymentDocuments.Any(p => !p.IsDeleted));
            else
                query = query.Where(c => !c.PaymentDocuments.Any(p => !p.IsDeleted));
        }
        if (filter.IsConvertedToOrder.HasValue)
        {
            query = query.Where(c => c.IsConvertedToOrder == filter.IsConvertedToOrder.Value);
        }

        var totalCount = await query.CountAsync();

        var contractDtos = await query
               .OrderByDescending(c => c.CreatedAt)
               .Skip(filter.Skip)
               .Take(filter.Take)
               .Select(c => new ContractListItemDto(
                    c.Id,
                    c.ContractNumber,
                    c.QuoteNumber,
                    c.CustomerCode,
                    c.CustomerName,
                    c.ContractDate,
                    c.EndDate,
                    c.CurrencyCode,
                    c.TotalAmount,
                    c.PaymentDocuments.Where(p => !p.IsDeleted).Sum(p => p.PaidAmount),
                    c.TotalAmount - c.PaymentDocuments.Where(p => !p.IsDeleted).Sum(p => p.PaidAmount),
                    c.Status,
                    c.PaymentDocuments.Any(p => !p.IsDeleted),
                    c.IsConvertedToOrder,
                    c.ConvertedOrderCount,
                    c.ContractLines.Count,
                    c.CreatedAt
               ))
               .ToListAsync();

        return new ContractSearchResultDto(
                contractDtos, // DTO listesini buraya ver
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
        contract.UpdatedAt = DateTime.UtcNow.AddHours(3);
        contract.UpdatedBy = userId;

        await _context.SaveChangesAsync();

        _logger.LogInformation("Contract updated: {ContractId}", contract.Id);

        return await GetContractByIdAsync(contract.Id);
    }

    public async Task<bool> DeleteContractAsync(Guid contractId, string userId)
    {
        var contract = await _context.CustomerContracts
            .Include(c => c.PaymentDocuments) // IsPaymentDocumentEntered için eklendi
            .FirstOrDefaultAsync(c => c.Id == contractId && !c.IsDeleted);

        if (contract == null)
        {
            return false;
        }

        // IsPaymentDocumentEntered'ı dinamik olarak kontrol et
        if (contract.PaymentDocuments.Any(p => !p.IsDeleted))
        {
            throw new InvalidOperationException("Ödeme evrakı girilmiş sözleşmeler silinemez.");
        }

        if (contract.IsConvertedToOrder)
        {
            throw new InvalidOperationException("Sipariş oluşturulmuş sözleşmeler silinemez.");
        }

        contract.IsDeleted = true;
        contract.DeletedAt = DateTime.UtcNow.AddHours(3);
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

        // BU METOD ARTIK KULLANILMIYOR OLMALI, YİNE DE ÇALIŞMASI İÇİN GÜNCELLENDİ
        // Yeni sistemde bu metod yerine "CreatePaymentWithFilesAsync" kullanılmalı.
        // Bu metod sadece sözleşmeyi "Aktif" hale getirir.

        _logger.LogWarning("Eski 'EnterPaymentDocumentAsync' metodu çağrıldı. ContractId: {ContractId}. Bu metodun yerini 'CreatePaymentWithFilesAsync' almalıdır.", dto.ContractId);

        // Eski ödeme mantığı (Artık PaymentDocument'a taşındı)
        // contract.PaidAmount = dto.PaidAmount;
        // contract.RemainingAmount = contract.TotalAmount - dto.PaidAmount;

        contract.Status = ContractStatus.Active; // Artık aktif
        contract.UpdatedAt = DateTime.UtcNow.AddHours(3);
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
            contract.EmailSentAt = DateTime.UtcNow.AddHours(3);
            contract.EmailSentTo = dto.ToEmail;
            await _context.SaveChangesAsync();

            _logger.LogInformation("Contract email sent: {ContractId} to {Email}", contract.Id, dto.ToEmail);
        }

        return emailSent;
    }

    public async Task<ContractDetailDto> GetContractByIdAsync(Guid contractId)
    {
        var contract = await _context.CustomerContracts
            .Include(c => c.Customer)
            .Include(c => c.Quote)
            .Include(c => c.ContractLines)
            .Include(c => c.PaymentDocuments) // Ödeme bilgilerini çekmek için eklendi
            .FirstOrDefaultAsync(c => c.Id == contractId && !c.IsDeleted);

        if (contract == null)
        {
            throw new KeyNotFoundException($"Sözleşme bulunamadı: {contractId}");
        }

        // Ödeme bilgilerini hesapla
        var totalPaid = contract.PaymentDocuments.Where(p => !p.IsDeleted).Sum(p => p.PaidAmount);
        var remainingAmount = contract.TotalAmount - totalPaid;
        bool isPaymentEntered = totalPaid > 0;

        // Kullanıcı adlarını çek
        string? createdByName = await GetUserNameAsync(contract.CreatedBy);
        string? updatedByName = await GetUserNameAsync(contract.UpdatedBy);
        string? rejectedByName = await GetUserNameAsync(contract.RejectedBy);

        // --- Calculate Used/Remaining Qty from Orders (DYNAMICALLY) ---
        // Sadece NebimOrderId dolu olan siparişleri al (Nebim'e başarıyla gönderilmiş olanlar)
        var linkedOrders = await _context.Orders
            .Include(o => o.OrderLines)
            .Where(o => !o.IsDeleted && 
                        !string.IsNullOrEmpty(o.NebimOrderId) &&
                        (o.ContractId == contractId || (contract.ContractNumber != null && o.ContractNumber == contract.ContractNumber)))
            .ToListAsync();

        // Tüm sipariş satırlarındaki toplam miktarı hesapla (ItemCode eşleştirmesi yapmadan)
        decimal totalUsedQty = linkedOrders
            .SelectMany(o => o.OrderLines)
            .Sum(ol => ol.Qty);

        var contractLineDtos = new List<ContractLineDto>();

        foreach (var line in contract.ContractLines)
        {
             // Her contract line için kullanılan ve kalan miktarı hesapla
             // Not: Şimdilik tüm siparişlerdeki toplam miktarı her satır için kullanıyoruz
             // Eğer her satır için ayrı takip gerekirse bu mantık güncellenebilir
             decimal calculatedUsedQty = totalUsedQty;
             decimal calculatedRemainingQty = line.Qty - calculatedUsedQty;
             if(calculatedRemainingQty < 0) calculatedRemainingQty = 0;

             // Use CALCULATED values instead of stored DB values
             contractLineDtos.Add(MapToContractLineDto(line, calculatedUsedQty, calculatedRemainingQty));
        }
        // ----------------------------------------------------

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
            isPaymentEntered, // Hesaplanan değer
            totalPaid, // Hesaplanan değer
            remainingAmount, // Hesaplanan değer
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
            contractLineDtos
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

  
    private void ValidatePaymentMethodFields(CreatePaymentFormDto dto, PaymentMethodType paymentMethod)
    {
        switch (paymentMethod)
        {
            case PaymentMethodType.Cash: // 99
                if (string.IsNullOrWhiteSpace(dto.CashAccountCode))
                    throw new InvalidOperationException("Nakit ödeme için Kasa Hesap Kodu zorunludur.");
                if (string.IsNullOrWhiteSpace(dto.CurrAccCode))
                    throw new InvalidOperationException("Nakit ödeme için Cari Hesap Kodu zorunludur.");
                break;

            case PaymentMethodType.BankTransfer: // 160
                if (string.IsNullOrWhiteSpace(dto.BankCurrAccCode))
                    throw new InvalidOperationException("Banka havalesi için Banka Hesap Kodu (BankCurrAccCode) zorunludur.");
                if (string.IsNullOrWhiteSpace(dto.Iban))
                    throw new InvalidOperationException("Banka havalesi için IBAN zorunludur.");
                if (dto.Iban.Length != 26 || !dto.Iban.StartsWith("TR"))
                    throw new InvalidOperationException("Geçerli bir IBAN numarası giriniz (TR ile başlamalı, 26 karakter).");
                if (string.IsNullOrWhiteSpace(dto.ReceiverBankCode))
                    throw new InvalidOperationException("Banka havalesi için Alıcı Banka Kodu zorunludur.");
                if (string.IsNullOrWhiteSpace(dto.CurrAccCode))
                    throw new InvalidOperationException("Banka havalesi için Cari Hesap Kodu zorunludur.");
                break;

            case PaymentMethodType.CreditCard: // 91
                if (string.IsNullOrWhiteSpace(dto.CreditCardTypeCode))
                    throw new InvalidOperationException("Kredi kartı ödemesi için Kart Tipi zorunludur.");
                if (string.IsNullOrWhiteSpace(dto.AcquirerBankCode))
                    throw new InvalidOperationException("Kredi kartı ödemesi için Anlaşmalı Banka (POS) Kodu zorunludur.");
                if (string.IsNullOrWhiteSpace(dto.IssuerBankCode))
                    throw new InvalidOperationException("Kredi kartı ödemesi için Kart Sahibi Bankası Kodu zorunludur.");
                if (string.IsNullOrWhiteSpace(dto.CurrAccCode))
                    throw new InvalidOperationException("Kredi kartı ödemesi için Cari Hesap Kodu zorunludur.");
                break;

            case PaymentMethodType.Check: // 130
                if (string.IsNullOrWhiteSpace(dto.BankCode))
                    throw new InvalidOperationException("Çek için Banka Kodu zorunludur.");
                if (!dto.DueDate.HasValue)
                    throw new InvalidOperationException("Çek için Vade Tarihi zorunludur.");
                if (string.IsNullOrWhiteSpace(dto.CurrAccCode))
                    throw new InvalidOperationException("Çek için Cari Hesap Kodu zorunludur.");
                break;

            case PaymentMethodType.PromissoryNote: // 145
                if (!dto.DueDate.HasValue)
                    throw new InvalidOperationException("Senet için Vade Tarihi zorunludur.");
                if (string.IsNullOrWhiteSpace(dto.CurrAccCode))
                    throw new InvalidOperationException("Senet için Cari Hesap Kodu zorunludur.");
                break;
        }
    }


    public async Task<PaymentDocumentDto> CreatePaymentWithFilesAsync(
        Guid contractId,
        CreatePaymentFormDto dto,
        List<IFormFile> files,
        string userId)
    {
        var paymentMethod = (PaymentMethodType)dto.PaymentMethod;

        _logger.LogInformation(
            "Creating payment (with files) for contract {ContractId} with method {PaymentMethod}",
            contractId, paymentMethod);

        // 1. VALİDASYONLAR

        // EKLENDİ: Validasyon metodu burada çağrılıyor
        ValidatePaymentMethodFields(dto, paymentMethod);

        var contract = await _context.CustomerContracts
            .Include(c => c.PaymentDocuments)
            .FirstOrDefaultAsync(c => c.Id == contractId && !c.IsDeleted);

        if (contract == null)
            throw new KeyNotFoundException($"Sözleşme bulunamadı: {contractId}");

        var totalPaid = contract.PaymentDocuments.Where(p => !p.IsDeleted).Sum(p => p.PaidAmount);
        var newTotalPaid = totalPaid + dto.PaidAmount;

        if (newTotalPaid > contract.TotalAmount + 0.01m) // Kuruş farkları için küçük bir tolerans
        {
            throw new InvalidOperationException(
                $"Ödenen tutar ({newTotalPaid:N2} {contract.CurrencyCode}) " +
                $"toplam tutarı ({contract.TotalAmount:N2} {contract.CurrencyCode}) aşamaz.");
        }

        // 2. PAYMENT DOCUMENT OLUŞTUR (ENTITY)
        var paymentDocument = new PaymentDocument
        {
            ContractId = contractId,
            PaymentDocumentNumber = dto.PaymentDocumentNumber,
            PaidAmount = dto.PaidAmount,
            PaymentDate = dto.PaymentDate ?? DateTime.Now,
            PaymentMethod = paymentMethod,
            Notes = dto.Notes,
            CreatedBy = userId,
            CreatedAt = DateTime.UtcNow.AddHours(3),

            // Tüm detay alanları DTO'dan Entity'e maplenir
            OfficeCode = dto.OfficeCode,
            CurrAccCode = dto.CurrAccCode,
            CurrAccTypeCode = dto.CurrAccTypeCode,
            DocCurrencyCode = dto.DocCurrencyCode,
            CashAccountCode = dto.CashAccountCode,
            CashTransTypeCode = dto.CashTransTypeCode,
            LocalCurrencyCode = dto.LocalCurrencyCode ?? dto.DocCurrencyCode ?? contract.CurrencyCode,
            CreditCardTypeCode = dto.CreditCardTypeCode,
            InstallmentCount = dto.InstallmentCount,
            AcquirerBankCode = dto.AcquirerBankCode,
            IssuerBankCode = dto.IssuerBankCode,
            CreditCardPaymentTypeCode = dto.CreditCardPaymentTypeCode,
            BankCurrAccCode = dto.BankCurrAccCode,
            Iban = dto.Iban,
            ReceiverBankCode = dto.ReceiverBankCode,
            ReceiverBankBranchCode = dto.ReceiverBankBranchCode,
            TransferDueDate = dto.TransferDueDate,
            BankCode = dto.BankCode,
            BankBranchCode = dto.BankBranchCode,
            DueDate = dto.DueDate,
            CurrencyCode = dto.CurrencyCode ?? contract.CurrencyCode,
            // Çek/Senet no için Belge No kullanılıyor
            ChequeCode = (paymentMethod == PaymentMethodType.Check || paymentMethod == PaymentMethodType.PromissoryNote)
                ? dto.PaymentDocumentNumber
                : null
        };

        _context.PaymentDocuments.Add(paymentDocument);
        await _context.SaveChangesAsync(); // ID'yi almak için ilk kaydı yapıyoruz

        // 3. DOSYALARI YÜKLE
        if (files.Any())
        {
            _logger.LogInformation("Uploading {FileCount} files for PaymentId {PaymentId}", files.Count, paymentDocument.Id);
            foreach (var file in files.Where(f => f.Length > 0))
            {
                try
                {
                    var (storedFileName, filePath, fileSize) = await _fileStorageService.SaveFileAsync(file);
                    var paymentFile = new PaymentDocumentFile
                    {
                        PaymentDocumentId = paymentDocument.Id,
                        OriginalFileName = file.FileName,
                        StoredFileName = storedFileName,
                        FilePath = filePath,
                        ContentType = file.ContentType,
                        FileSize = fileSize,
                        UploadedBy = userId,
                        UploadedAt = DateTime.UtcNow.AddHours(3)
                    };
                    _context.PaymentDocumentFiles.Add(paymentFile);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Failed to upload file {FileName} for PaymentId {PaymentId}", file.FileName, paymentDocument.Id);
                }
            }
        }

        // 4. NEBİM İŞLEMLERİ (YENİ İŞ KURALINA GÖRE)
        try
        {
            string nebimDate = $"/Date({new DateTimeOffset(paymentDocument.PaymentDate).ToUnixTimeMilliseconds()})/";

            switch (paymentDocument.PaymentMethod)
            {
                case PaymentMethodType.Cash:
                    var cashRequest = BuildNebimCashRequest(paymentDocument, contract);
                    var cashResponse = await _nebimService.CreateCashPaymentAsync(cashRequest);
                    paymentDocument.NebimDocumentNumber = cashResponse.Data?.HeaderID;
                    break;

                case PaymentMethodType.CreditCard:
                    var ccRequest = BuildNebimCreditCardRequest(paymentDocument, contract, nebimDate);
                    var ccResponse = await _nebimService.CreateCreditCardPaymentAsync(ccRequest);
                    paymentDocument.NebimDocumentNumber = ccResponse.Data?.DocumentNumber ?? ccResponse.Data?.HeaderID;
                    break;

                case PaymentMethodType.BankTransfer:
                    var bankRequest = BuildNebimBankRequest(paymentDocument, contract, nebimDate);
                    var bankResponse = await _nebimService.CreateBankTransferAsync(bankRequest);
                    paymentDocument.NebimDocumentNumber = bankResponse.Data?.DocumentNumber ?? bankResponse.Data?.HeaderID;
                    break;

                case PaymentMethodType.Check:
                    await CreateNebimCheque(paymentDocument, contract.CustomerCode);
                    break;

                case PaymentMethodType.PromissoryNote:
                    await CreateNebimPromissoryNote(paymentDocument, contract.CustomerCode);
                    break;
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Nebim integration failed for payment {PaymentId}", paymentDocument.Id);
            paymentDocument.NebimDocumentNumber = $"HATA: {ex.Message.Substring(0, Math.Min(ex.Message.Length, 90))}";
        }

        // 5. DURUM GÜNCELLEMESİ VE SON KAYIT
        if (newTotalPaid >= contract.TotalAmount)
        {
            contract.Status = ContractStatus.Completed;
            contract.UpdatedAt = DateTime.UtcNow.AddHours(3);
            contract.UpdatedBy = userId;
        }
        // Eğer ödeme yoksa ve yeni ödeme eklendiyse durumu 'Aktif' yap
        else if (totalPaid == 0 && newTotalPaid > 0 && contract.Status == ContractStatus.Pending)
        {
            contract.Status = ContractStatus.Active;
            contract.UpdatedAt = DateTime.UtcNow.AddHours(3);
            contract.UpdatedBy = userId;
        }

        await _context.SaveChangesAsync(); // Dosyaları ve Nebim ref'i kaydet

        // 6. DTO DÖNDÜR
        var history = await GetPaymentHistoryAsync(contractId);
        var createdPayment = history.Payments.FirstOrDefault(p => p.Id == paymentDocument.Id);

        return createdPayment!;
    }

    // --- NEBIM REQUEST HAZIRLAMA METODLARI ---

    private NebimCashPaymentRequest BuildNebimCashRequest(PaymentDocument p, CustomerContract c)
    {
        return new NebimCashPaymentRequest
        {
            ModelType = (int)PaymentMethodType.Cash,
            DocumentNumber = p.PaymentDocumentNumber,
            OfficeCode = p.OfficeCode ?? "M",
            CashAccountCode = p.CashAccountCode!,
            CashTransTypeCode = p.CashTransTypeCode ?? 1,
            DocCurrencyCode = p.DocCurrencyCode ?? c.CurrencyCode,
            LocalCurrencyCode = p.LocalCurrencyCode ?? c.CurrencyCode,
            Description = p.Notes ?? $"Sözleşme {c.ContractNumber} Nakit Ödeme",
            Lines = new List<NebimPaymentLine>
            {
                new NebimPaymentLine
                {
                    CurrAccCode = p.CurrAccCode ?? c.CustomerCode,
                    CurrAccTypeCode = p.CurrAccTypeCode ?? 3,
                    Amount = p.PaidAmount,
                    DocCurrencyCode = p.DocCurrencyCode ?? c.CurrencyCode,
                    CurrAccCurrencyCode = p.DocCurrencyCode ?? c.CurrencyCode
                }
            }
        };
    }
    private NebimCreditCardPaymentRequest BuildNebimCreditCardRequest(PaymentDocument p, CustomerContract c, string nebimDate)
    {
        return new NebimCreditCardPaymentRequest
        {
            ModelType = (int)PaymentMethodType.CreditCard,
            OfficeCode = p.OfficeCode ?? "M",
            DocumentNumber = p.PaymentDocumentNumber,
            CreditCardTypeCode = p.CreditCardTypeCode!,
            CreditCardPaymentTypeCode = 3,
            Params = "",
            DocCurrencyCode = p.DocCurrencyCode ?? c.CurrencyCode,
            LocalCurrencyCode = p.LocalCurrencyCode ?? c.CurrencyCode,
            Description = p.Notes ?? $"Sözleşme {c.ContractNumber} KK Ödeme",
            
            Lines = new List<NebimPaymentLine>
            {
                new NebimPaymentLine
                {
                    CurrAccCode = p.CurrAccCode ?? c.CustomerCode,
                    CurrAccTypeCode = p.CurrAccTypeCode ?? 3,
                    Amount = p.PaidAmount,
                    DocCurrencyCode = p.DocCurrencyCode ?? c.CurrencyCode,
                    CurrAccCurrencyCode = p.DocCurrencyCode ?? c.CurrencyCode
                }
            }
        };
    }

    private NebimBankTransferRequest BuildNebimBankRequest(PaymentDocument p, CustomerContract c, string nebimDate)
    {
        return new NebimBankTransferRequest
        {
            ModelType = (int)PaymentMethodType.BankTransfer,
            DocumentNumber = p.PaymentDocumentNumber,
            OfficeCode = p.OfficeCode ?? "M",
            BankCurrAccCode = p.BankCurrAccCode!,
            Description = p.Notes ?? $"Sözleşme {c.ContractNumber} Banka Ödeme",
            DocCurrencyCode = p.DocCurrencyCode ?? c.CurrencyCode,
            LocalCurrencyCode = p.LocalCurrencyCode ?? c.CurrencyCode,
            
            Lines = new List<NebimPaymentLine>
            {
                new NebimPaymentLine
                {
                    CurrAccCode = p.CurrAccCode ?? c.CustomerCode,
                    CurrAccTypeCode = p.CurrAccTypeCode ?? 3,
                    Amount = p.PaidAmount,
                    DocCurrencyCode = p.DocCurrencyCode ?? c.CurrencyCode,
                    CurrAccCurrencyCode = p.DocCurrencyCode ?? c.CurrencyCode
                }
            }
        };
    }

  
    private async Task CreateNebimCheque(PaymentDocument payment, string customerCode)
    {
        // --- ADIM 1: Model 130 ile Çek/Senet Kaydını Oluştur ---
        var chequeRequest = new NebimChequeRequest
        {
            ModelType = (int)PaymentMethodType.Check, // 130
            DocumentNumber = payment.PaymentDocumentNumber,
            OfficeCode = payment.OfficeCode ?? "M",
            Lines = new List<NebimChequeLine>
            {
                new NebimChequeLine
                {
                    CurrAccTypeCode = payment.CurrAccTypeCode ?? 3,
                    CurrAccCode = payment.CurrAccCode ?? customerCode,
                    BankCode = payment.BankCode!,
                    // BankBranchCode -> Line'da yoksa eklenmeli veya defaul
                    Amount = payment.PaidAmount,
                    DueDate = $"/Date({new DateTimeOffset(payment.DueDate!.Value).ToUnixTimeMilliseconds()})/",
                    DocCurrencyCode = payment.CurrencyCode!,
                    ChequeNumber = payment.PaymentDocumentNumber,
                    ChequeCount = 1
                }
            }
        };

        var response130 = await _nebimService.CreateChequeAsync(chequeRequest);

        if (!response130.Success || response130.Data == null)
        {
            throw new Exception($"Nebim çek oluşturulamadı (Model 130): {response130.Message}");
        }

        // Geri dönen ChequeID/ChequeCode değerini alıyoruz (Bu, Line'daki ChequeCode olacak)
        // İlk API'dan dönen, Nebim'deki yeni çekin referans numarasıdır.
        string nebimChequeReference = response130.Data.ChequeCode
            ?? response130.Data.ChequeID
            ?? response130.Data.HeaderID
            ?? throw new InvalidOperationException("Nebim Model 130'dan çek referansı (ChequeCode/ID/HeaderID) dönmedi.");
        _logger.LogInformation(
    "Cheque created - ChequeCode: {ChequeCode}, ChequeID: {ChequeID}, HeaderID: {HeaderID}",
    response130.Data.ChequeCode,
    response130.Data.ChequeID,
    response130.Data.HeaderID
);

        payment.NebimChequeId = nebimChequeReference; // Veritabanına kaydet

        _logger.LogInformation("Nebim cheque (Model 130) created. ChequeCode: {ChequeCode}", nebimChequeReference);

        await Task.Delay(10000);


        // --- ADIM 2: Model 131 ile Cari Hesap Hareketini Kaydet ---
        var transactionRequest = new NebimChequeTransactionRequest
        {
            ModelType = 131,
            ChequeTransTypeCode = 1, // 1: Alınan Çek (Tahsilat)
            CurrAccTypeCode = payment.CurrAccTypeCode ?? 3,
            CurrAccCode = payment.CurrAccCode ?? customerCode,
  
            Lines = new List<NebimChequeTransactionLine>
        {
            new NebimChequeTransactionLine
            {
                BankCode = payment.BankCode!,
                BankBranchCode = payment.BankBranchCode ?? "00001",
                ChequeTypeCode = 1, // 1: Çek 
                ChequeCode = nebimChequeReference // Model 130'dan dönen değeri kullan

            }
        }
        };
        // RETRY MEKANİZMASI
        int maxRetries = 5;
        int delay = 10000; 
        NebimApiResponse<NebimPaymentResponse> response131 = null;

        for (int i = 0; i < maxRetries; i++)
        {

            response131 = await _nebimService.CreateChequeTransactionAsync(transactionRequest);

            if (response131.Success)
            {
                break; // Başarılıysa döngüden çık
            }

            _logger.LogWarning(
         "Nebim çek işlemi başarısız (Deneme {Try}/{Max}). Hata: {Error}. ChequeCode: {ChequeCode}",
         i + 1,
         maxRetries,
         response131.Message,
         nebimChequeReference
     );

            // Son denemede bile başarısız olursa döngü sonunda exception fırlatılacak
            if (i < maxRetries - 1)
            {
                delay += 5000; // Her seferinde 5sn artır (5, 10, 15, 20sn)
            }
        }

        if (response131 == null || !response131.Success)
        {
            var errorMsg = response131?.Message ?? "Bilinmeyen hata";
            _logger.LogError(
                "Nebim çek işlemi {MaxRetries} denemeden sonra başarısız. ChequeCode: {ChequeCode}, Hata: {Error}",
                maxRetries,
                nebimChequeReference,
                errorMsg
            );
            throw new Exception($"Çek oluşturuldu (ID: {nebimChequeReference}) ancak işlem fişi {maxRetries} denemeden sonra atılamadı: {errorMsg}");
        }

        payment.NebimDocumentNumber = response131.Data?.HeaderID;
        _logger.LogInformation("Nebim Cheque Transaction başarılı. DocNum: {DocNum}", payment.NebimDocumentNumber);
    }


    private async Task CreateNebimPromissoryNote(PaymentDocument payment, string customerCode)
    {
        // --- ADIM 1: Model 145 ile Senet Kaydını Oluştur ---
        var noteRequest = new NebimPromissoryNoteRequest
        {
            ModelType = (int)PaymentMethodType.PromissoryNote, // 145
            DocumentNumber = payment.PaymentDocumentNumber,
            OfficeCode = payment.OfficeCode ?? "M",
            Lines = new List<NebimPromissoryNoteLine>
            {
                new NebimPromissoryNoteLine
                {
                    CurrAccTypeCode = payment.CurrAccTypeCode ?? 3,
                    CurrAccCode = payment.CurrAccCode ?? customerCode,
                    Amount = payment.PaidAmount,
                    DueDate = $"/Date({new DateTimeOffset(payment.DueDate!.Value).ToUnixTimeMilliseconds()})/",
                    DocCurrencyCode = payment.CurrencyCode!,
                    PromissoryNoteNumber = payment.PaymentDocumentNumber
                }
            }
        };

        var response145 = await _nebimService.CreatePromissoryNoteAsync(noteRequest);

        if (!response145.Success || response145.Data == null)
        {
            throw new Exception($"Nebim senet oluşturulamadı (Model 145): {response145.Message}");
        }

        // Geri dönen ChequeID/ChequeCode değerini alıyoruz (Bu, Line'daki ChequeCode olacak)
        string nebimNoteReference = response145.Data.ChequeCode
            ?? response145.Data.ChequeID
            ?? response145.Data.HeaderID
            ?? throw new InvalidOperationException("Nebim Model 145'ten senet referansı (ChequeCode/ID/HeaderID) dönmedi.");

        payment.NebimChequeId = nebimNoteReference; // Veritabanına kaydet

        _logger.LogInformation("Nebim promissory note (Model 145) created. ChequeCode: {NoteCode}", nebimNoteReference);
        await Task.Delay(5000);

        // --- ADIM 2: Model 131 ile Cari Hesap Hareketini Kaydet ---
        var transactionRequest = new NebimChequeTransactionRequest
        {
            ModelType = 131,
            ChequeTransTypeCode = 1, // 2: Alınan Senet (Tahsilat).
            CurrAccTypeCode = payment.CurrAccTypeCode ?? 3,
            CurrAccCode = payment.CurrAccCode ?? customerCode,
            Lines = new List<NebimChequeTransactionLine>
        {
            new NebimChequeTransactionLine
            {
                ChequeTypeCode = 2, // 2: Senet 
                ChequeCode = nebimNoteReference, // Model 145'ten dönen değeri kullan
            }
        }
        };

        var response131 = await _nebimService.CreateChequeTransactionAsync(transactionRequest);

        if (response131.Success)
        {
            payment.NebimDocumentNumber =response131.Data?.HeaderID;
            _logger.LogInformation("Nebim Promissory Note Transaction (Model 131) created. DocNum: {DocNum}", payment.NebimDocumentNumber);
        }
        else
        {
            _logger.LogError("Nebim senet oluşturuldu (Model 145), ancak cari işlem (Model 131) başarısız oldu: {Message}", response131.Message);
            payment.NebimDocumentNumber += $"; HATA: {response131.Message.Substring(0, Math.Min(response131.Message.Length, 50))}";
        }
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

        var userNames = new Dictionary<string, string>();
        if (userIds.Any())
        {
            userNames = await _context.Users
                .Where(u => userIds.Contains(u.Id.ToString()))
                .ToDictionaryAsync(u => u.Id.ToString(), u => u.UserName ?? u.Email ?? u.Id.ToString());
        }

        string GetUserName(string userId) => userNames.TryGetValue(userId, out var name) ? name : userId;

        var payments = contract.PaymentDocuments
                .OrderByDescending(p => p.PaymentDate)
                .Select(p => new PaymentDocumentDto(
                    p.Id,
                    p.ContractId,
                    p.PaymentDocumentNumber,
                    p.PaidAmount,
                    p.PaymentDate,
                    p.PaymentMethod,
                    p.Notes,
                    p.CreatedAt,
                    p.CreatedBy,
                    GetUserName(p.CreatedBy),
                    p.OfficeCode,
                    p.CurrAccCode,
                    p.DocCurrencyCode,
                    p.CashAccountCode,
                    p.CreditCardTypeCode,
                    p.AcquirerBankCode,
                    p.IssuerBankCode,
                    p.BankCurrAccCode,
                    p.Iban,
                    p.BankCode,
                    p.BankBranchCode,
                    p.DueDate,
                    p.NebimDocumentNumber,
                    p.NebimChequeId,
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

        file.IsDeleted = true;
        file.DeletedAt = DateTime.UtcNow.AddHours(3);

        await _context.SaveChangesAsync();

        try
        {
            await _fileStorageService.DeleteFileAsync(file.FilePath, file.StoredFileName);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting physical file: {FileId}", fileId);
        }

        _logger.LogInformation("File deleted successfully: {FileId}", fileId);
        return true;
    }

    // ContractService.cs dosyasındaki DeletePaymentDocumentAsync metodunu bu blokla değiştirin.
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

        // 1. Soft Delete işlemini yap
        payment.IsDeleted = true;
        payment.DeletedAt = DateTime.UtcNow.AddHours(3);

        foreach (var file in payment.Files.Where(f => !f.IsDeleted))
        {
            file.IsDeleted = true;
            file.DeletedAt = DateTime.UtcNow.AddHours(3);
        }

        var contract = payment.Contract;

        // 2. Kalan tüm geçerli ödemelerin toplamını hesapla (silinmekte olan hariç)
        var remainingTotalPaid = await _context.PaymentDocuments
            .Where(p => p.ContractId == contract.Id && !p.IsDeleted) // p.Id != paymentDocumentId kontrolü artık gerekmiyor çünkü zaten yukarıda 'IsDeleted' olarak işaretlendi.
            .SumAsync(p => p.PaidAmount);

        // 3. Sözleşme Durumunu Yeniden Hesapla ve Güncelle
        var newStatus = ContractStatus.Pending; // Varsayılan: Hiç ödeme yoksa

        if (remainingTotalPaid > 0)
        {
            if (remainingTotalPaid >= contract.TotalAmount)
            {
                newStatus = ContractStatus.Completed;
            }
            else
            {
                newStatus = ContractStatus.Active;
            }
        }

        // Yalnızca durum değiştiyse güncelle
        if (contract.Status != newStatus)
        {
            contract.Status = newStatus;
            contract.UpdatedAt = DateTime.UtcNow.AddHours(3);
            contract.UpdatedBy = userId;

            _logger.LogInformation(
                "Contract {ContractId} status changed from {OldStatus} to {NewStatus} after payment deletion. Remaining Paid: {RemainingPaid}",
                contract.Id, contract.Status, newStatus, remainingTotalPaid);
        }

        await _context.SaveChangesAsync();

        _logger.LogInformation("Payment document deleted successfully: {PaymentDocumentId}", paymentDocumentId);
        return true;
    }

    // ============= HELPER METHODS =============

    private async Task<string?> GetUserNameAsync(string? userId)
    {
        if (string.IsNullOrEmpty(userId)) return null;

        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id.ToString() == userId);
        return user?.UserName ?? userId;
    }

    private ContractLineDto MapToContractLineDto(CustomerContractLine line)
    {
        return MapToContractLineDto(line, line.UsedQty, line.RemainingQty);
    }

    private ContractLineDto MapToContractLineDto(CustomerContractLine line, decimal usedQty, decimal remainingQty)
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
            remainingQty,
            usedQty,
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

    private ContractStoreListItemDto MapToContractListItemDto(CustomerContract contract)
    {

        var totalPaid = contract.PaymentDocuments
                              .Where(p => !p.IsDeleted)
                              .Sum(p => p.PaidAmount);
        var remainingAmount = contract.TotalAmount - totalPaid;
        bool isPaymentEntered = totalPaid > 0;

        return new ContractStoreListItemDto(
            contract.Id,
            contract.ContractNumber,
            contract.QuoteNumber,
            contract.CustomerCode,
            contract.CustomerName,
            contract.ContractDate,
            contract.EndDate,
            contract.CurrencyCode,
            contract.TotalAmount,
            totalPaid,        
            remainingAmount,  
            contract.Status,
            isPaymentEntered,
            contract.IsConvertedToOrder,
            contract.ConvertedOrderCount,
            contract.ContractLines.Count,
            contract.CreatedAt,
            contract.ContractLines.Select(MapToContractLineDto).ToList()
        );
    }


    public async Task<List<ContractStoreListItemDto>> GetActiveContractsByCustomerAsync(string customerCode)
    {
        var contracts = await _context.CustomerContracts
            .Include(c => c.ContractLines)
            .Include(c => c.PaymentDocuments) // Performance fix: Don't include all docs if not needed, but here we need to check existence
            .Where(c => c.CustomerCode == customerCode
                        && !c.IsDeleted
                        && (
                            // 1. Bekleyen ve İptal olanlar LİSTELENİR (Seçilince uyarı verilecek)
                            c.Status == ContractStatus.Pending || 
                            c.Status == ContractStatus.Cancelled ||
                            
                            // 2. Aktif ve Tamamlanmış olanlar SADECE ÖDEME VARSA listelenir
                            ((c.Status == ContractStatus.Active || c.Status == ContractStatus.Completed) 
                             && c.PaymentDocuments.Any(p => !p.IsDeleted))
                        )
                  )
            .OrderByDescending(c => c.CreatedAt)
            .Select(c => new ContractStoreListItemDto(
                c.Id,
                c.ContractNumber,
                c.QuoteNumber,
                c.CustomerCode,
                c.CustomerName,
                c.ContractDate,
                c.EndDate,
                c.CurrencyCode,
                c.TotalAmount,
                c.PaidAmount,
                c.RemainingAmount,
                c.Status,
                c.IsPaymentDocumentEntered,
                c.IsConvertedToOrder,
                c.ConvertedOrderCount,
                c.ContractLines.Count,
                c.CreatedAt,
                c.ContractLines.Select(cl => new ContractLineDto(
                    cl.Id,
                    cl.LineNumber,
                    cl.ItemDescription,
                    cl.ProductGroupCode,
                    cl.ProductGroupDescription,
                    cl.ModelCode,
                    cl.ModelDescription,
                    cl.Qty,
                    cl.RemainingQty,
                    cl.UsedQty,
                    cl.UnitPrice,
                    cl.DiscountRate,
                    cl.DiscountAmount,
                    cl.LineAmount,
                    cl.NetAmount,
                    cl.VatRate,
                    cl.VatAmount,
                    cl.TotalAmount,
                    cl.LineDescription
                )).ToList()
            ))
            .ToListAsync();

        return contracts;
    }

    /// <summary>
    /// Sözleşme iptal et - Ödeme sonrası Finans Müdürü tarafından yapılabilir
    /// </summary>
    public async Task<ContractDetailDto> CancelContractAsync(CancelContractDto dto, string userId)
    {
        _logger.LogInformation("Cancelling contract {ContractId} by user {UserId}", dto.ContractId, userId);

        var contract = await _context.CustomerContracts
            .Include(c => c.PaymentDocuments)
            .Include(c => c.ContractLines)
            .FirstOrDefaultAsync(c => c.Id == dto.ContractId && !c.IsDeleted);

        if (contract == null)
            throw new KeyNotFoundException($"Sözleşme bulunamadı: {dto.ContractId}");

        // Zaten iptal edilmiş mi kontrol et
        if (contract.Status == ContractStatus.Cancelled)
            throw new InvalidOperationException("Bu sözleşme zaten iptal edilmiş.");

        // Siparişe çevrilmişse iptal edilemez
        if (contract.IsConvertedToOrder)
            throw new InvalidOperationException("Sipariş oluşturulmuş sözleşmeler iptal edilemez.");

        // Sözleşmeyi iptal et
        contract.Status = ContractStatus.Cancelled;
        contract.RejectedAt = DateTime.UtcNow.AddHours(3);
        contract.RejectedBy = userId;
        contract.RejectionReason = dto.CancellationReason;
        contract.UpdatedAt = DateTime.UtcNow.AddHours(3);
        contract.UpdatedBy = userId;

        // İlgili teklifi de iptal durumuna çek
        if (contract.QuoteId != Guid.Empty)
        {
            var quote = await _context.Quotes.FirstOrDefaultAsync(q => q.Id == contract.QuoteId);
            if (quote != null)
            {
                quote.Status = QuoteStatus.Cancelled;
                quote.RejectedAt = DateTime.UtcNow.AddHours(3);
                quote.RejectedBy = userId;
                quote.RejectionReason = $"Sözleşme iptal edildi: {dto.CancellationReason}";
                quote.UpdatedAt = DateTime.UtcNow.AddHours(3);
                quote.UpdatedBy = userId;
            }
        }

        await _context.SaveChangesAsync();

        _logger.LogInformation("Contract {ContractId} cancelled. Reason: {Reason}", 
            contract.Id, dto.CancellationReason);

        return await GetContractByIdAsync(contract.Id);
    }

    /// <summary>
    /// Sözleşme revize et - Sözleşmeyi siler ve teklifi düzenleme moduna döndürür
    /// </summary>
    public async Task<ContractDetailDto> ReviseContractAsync(ReviseContractDto dto, string userId)
    {
        _logger.LogInformation("Revising contract {ContractId} by user {UserId}", dto.ContractId, userId);

        var contract = await _context.CustomerContracts
            .Include(c => c.PaymentDocuments.Where(p => !p.IsDeleted))
            .Include(c => c.ContractLines)
            .FirstOrDefaultAsync(c => c.Id == dto.ContractId && !c.IsDeleted);

        if (contract == null)
            throw new KeyNotFoundException($"Sözleşme bulunamadı: {dto.ContractId}");

        // Zaten iptal edilmiş veya tamamlanmış mı kontrol et
        if (contract.Status == ContractStatus.Cancelled)
            throw new InvalidOperationException("İptal edilmiş sözleşme revize edilemez.");

        if (contract.Status == ContractStatus.Completed)
            throw new InvalidOperationException("Tamamlanmış sözleşme revize edilemez.");

        // Siparişe çevrilmişse revize edilemez
        if (contract.IsConvertedToOrder)
            throw new InvalidOperationException("Sipariş oluşturulmuş sözleşmeler revize edilemez.");

        // Ödeme kayıtları varsa uyarı ver (ödeme kayıtları da silinecek)
        var hasPayments = contract.PaymentDocuments.Any();

        // Sözleşmeyi soft delete et
        contract.IsDeleted = true;
        contract.DeletedAt = DateTime.UtcNow.AddHours(3);
        contract.UpdatedBy = userId;
        contract.Notes = (contract.Notes ?? "") + $"\n[REVİZE] {DateTime.Now:dd.MM.yyyy HH:mm} - {dto.RevisionReason}";

        // İlgili teklifi Taslak durumuna döndür
        if (contract.QuoteId != Guid.Empty)
        {
            var quote = await _context.Quotes.FirstOrDefaultAsync(q => q.Id == contract.QuoteId);
            if (quote != null)
            {
                quote.Status = QuoteStatus.Draft;
                quote.IsConvertedToContract = false;
                quote.ContractId = null;
                quote.UpdatedAt = DateTime.UtcNow.AddHours(3);
                quote.UpdatedBy = userId;
                quote.Notes = (quote.Notes ?? "") + $"\n[REVİZE] {DateTime.Now:dd.MM.yyyy HH:mm} - Sözleşme revize edildi: {dto.RevisionReason}";
            }
        }

        await _context.SaveChangesAsync();

        _logger.LogInformation("Contract {ContractId} revised and converted back to draft quote. Reason: {Reason}", 
            contract.Id, dto.RevisionReason);

        // Revize sonrası sözleşme silindiği için (IsDeleted = true),
        // GetContractByIdAsync çağrılamaz. Minimal DTO döndürüyoruz.
        string? createdByName = await GetUserNameAsync(contract.CreatedBy);
        string? updatedByName = await GetUserNameAsync(contract.UpdatedBy);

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
            ContractStatus.Cancelled, // Artık silinmiş durum
            false, // isPaymentDocumentEntered
            0,     // paidAmount
            contract.TotalAmount, // remainingAmount
            false, // isConvertedToOrder
            0,     // convertedOrderCount
            null,  // rejectedAt
            null,  // rejectedBy
            null,  // rejectionReason
            false, // isEmailSent
            null,  // emailSentAt
            null,  // emailSentTo
            contract.CreatedAt,
            createdByName ?? contract.CreatedBy,
            contract.UpdatedAt,
            updatedByName,
            contract.ContractLines.Select(MapToContractLineDto).ToList()
        );
    }

    public async Task<ContractDetailDto> RequestRevisionAsync(RequestRevisionDto dto, string userId)
    {
        // ============= SYNC & LOCK: Sözleşmeyi kilitlenmiş tut, Teklifi Draft'a çek =============
        var contract = await _context.CustomerContracts
            .FirstOrDefaultAsync(c => c.Id == dto.ContractId && !c.IsDeleted);

        if (contract == null)
            throw new KeyNotFoundException($"Sözleşme bulunamadı: {dto.ContractId}");

        if (contract.Status == ContractStatus.Cancelled || contract.Status == ContractStatus.Completed)
            throw new InvalidOperationException($"Bu durumdaki sözleşme ({contract.Status}) için revize istenemez.");

        if (contract.IsConvertedToOrder)
            throw new InvalidOperationException("Sipariş oluşturulmuş sözleşmeler için revize istenemez.");

        // 1. Sözleşmeyi RevisionRequested durumuna getir (doğrudan düzenleme YOK)
        contract.Status = ContractStatus.RevisionRequested;
        contract.RevisionNote = dto.RevisionNote;
        contract.UpdatedAt = DateTime.UtcNow.AddHours(3);
        contract.UpdatedBy = userId;

        // 2. (Sync & Lock) Bağlı Teklifi Draft'a çek ve RevisionNote'u aktar
        Quote? linkedQuote = null;
        if (contract.QuoteId != Guid.Empty)
        {
            linkedQuote = await _context.Quotes
                .FirstOrDefaultAsync(q => q.Id == contract.QuoteId && !q.IsDeleted);

            if (linkedQuote != null)
            {
                linkedQuote.Status = QuoteStatus.Draft;
                linkedQuote.RevisionNote = dto.RevisionNote;
                linkedQuote.UpdatedAt = DateTime.UtcNow.AddHours(3);
                linkedQuote.UpdatedBy = userId;
                _logger.LogInformation(
                    "Quote {QuoteId} reverted to Draft due to contract revision request on {ContractId}",
                    linkedQuote.Id, contract.Id);
            }
        }

        // 3. RevisionHistory audit kaydı ekle
        var requestingUser = await _context.Users.FindAsync(Guid.Parse(userId));
        var revisionHistory = new RevisionHistory
        {
            EntityId = contract.Id,
            EntityType = "Contract",
            RevisionNote = dto.RevisionNote,
            RequestedBy = userId,
            RequestedByName = requestingUser?.UserName ?? requestingUser?.Email ?? userId,
            CreatedAt = DateTime.UtcNow.AddHours(3),
            // Sözleşme satırlarının anlık kopyasını kaydet
            OriginalLinesSnapshot = JsonSerializer.Serialize(
                contract.ContractLines.Select(l => new
                {
                    l.ModelCode,
                    l.ModelDescription,
                    l.ProductGroupCode,
                    l.ProductGroupDescription,
                    l.Qty,
                    l.UnitPrice,
                    l.NetAmount,
                    l.LineNumber
                })),
            MetadataSnapshot = JsonSerializer.Serialize(new
            {
                contract.EndDate,
                contract.Description,
                contract.Notes,
                // Quote meta verilerini de kaydedelim (eğer varsa)
                ValidUntil = linkedQuote?.ValidUntil
            })
        };
        _context.RevisionHistories.Add(revisionHistory);

        await _context.SaveChangesAsync();

        _logger.LogInformation(
            "Contract {ContractId} -> RevisionRequested. Linked Quote {QuoteId} -> Draft. RevisionHistory added.",
            contract.Id, linkedQuote?.Id);

        // 4. Teklif oluşturucusuna Deep Link bildirimi gönder
        try
        {
            var contractCreatorId = linkedQuote?.CreatedBy ?? contract.CreatedBy;
            if (!string.IsNullOrEmpty(contractCreatorId))
            {
                var creatorUser = await _context.Users.FindAsync(Guid.Parse(contractCreatorId));
                if (creatorUser != null)
                {
                    // Deep link: /quotes/edit/{quoteId} sayfasına yönlendir (App.tsx route'u)
                    var deepLinkQuoteId = linkedQuote?.Id ?? contract.QuoteId;
                    var deepLink = $"/quotes/edit/{deepLinkQuoteId}";


                    var notificationMessage =
                        $"'{contract.ContractNumber}' ({contract.CustomerName}) numaralı sözleşme için düzeltme istendi. " +
                        $"Not: {dto.RevisionNote} | Teklifi düzenlemek için tıklayın.";

                    await _notificationService.CreateNotificationAsync(
                        creatorUser.Id.ToString(),
                        "Sözleşme Düzeltme İsteği",
                        notificationMessage,
                        deepLink
                    );

                    // E-posta da gönder
                    if (!string.IsNullOrEmpty(creatorUser.Email))
                    {
                        var subject = $"Sözleşme Düzeltme İsteği: {contract.ContractNumber}";
                        var body = $@"
                            <h3>Sözleşmeniz İçin Düzeltme İstendi</h3>
                            <p><strong>Sözleşme No:</strong> {contract.ContractNumber}</p>
                            <p><strong>Müşteri:</strong> {contract.CustomerName}</p>
                            <p><strong>Düzeltme Notu:</strong><br/><i>{dto.RevisionNote}</i></p>
                            <br/>
                            <p>İlgili teklifi güncelleyip tekrar onaya sunabilirsiniz.</p>
                        ";
                        await _emailService.SendCustomEmailAsync(creatorUser.Email, subject, body);
                    }
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex,
                "Revision notification/email could not be sent for contract {ContractId}", contract.Id);
        }

        return await GetContractByIdAsync(contract.Id);
    }

    public async Task<RevisionDiffDto?> GetRevisionDiffAsync(Guid quoteId)
    {
        // 1. Teklif bilgilerini al
        var quote = await _context.Quotes
            .Include(q => q.QuoteLines)
            .FirstOrDefaultAsync(q => q.Id == quoteId && !q.IsDeleted);

        if (quote == null) return null;

        // 2. Bu teklifin bağlı sözleşmesi için en son RevisionHistory'i bul
        var contract = await _context.CustomerContracts
            .Where(c => c.QuoteId == quoteId && !c.IsDeleted)
            .OrderByDescending(c => c.CreatedAt)
            .FirstOrDefaultAsync();

        if (contract == null) return null;

        var revisionHistory = await _context.RevisionHistories
            .Where(r => r.EntityId == contract.Id && r.EntityType == "Contract")
            .OrderByDescending(r => r.CreatedAt)
            .FirstOrDefaultAsync();

        if (revisionHistory == null) return null;

        // 3. Snapshot'ı deserialize et
        var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
        List<SnapshotLine> originalLines;
        try
        {
            originalLines = string.IsNullOrEmpty(revisionHistory.OriginalLinesSnapshot)
                ? new List<SnapshotLine>()
                : JsonSerializer.Deserialize<List<SnapshotLine>>(revisionHistory.OriginalLinesSnapshot, options)
                  ?? new List<SnapshotLine>();
        }
        catch
        {
            originalLines = new List<SnapshotLine>();
        }

        // 3.1 Metadata snapshot'ı deserialize et
        DateTime? oldValidUntil = null;
        try
        {
            if (!string.IsNullOrEmpty(revisionHistory.MetadataSnapshot))
            {
                using var doc = JsonDocument.Parse(revisionHistory.MetadataSnapshot);
                if (doc.RootElement.TryGetProperty("ValidUntil", out var vuProp) && vuProp.ValueKind != JsonValueKind.Null)
                {
                    oldValidUntil = vuProp.GetDateTime();
                }
                else if (doc.RootElement.TryGetProperty("EndDate", out var edProp) && edProp.ValueKind != JsonValueKind.Null)
                {
                    oldValidUntil = edProp.GetDateTime();
                }
            }
        }
        catch { }

        // 4. Güncel teklif satırları
        var currentLines = quote.QuoteLines.ToList();

        var diffLines = new List<RevisionLineDiffDto>();

        // Orijinal satırların model → satır haritası
        var originalByModel = originalLines.ToDictionary(l => l.ModelCode, l => l);
        var currentByModel  = currentLines .ToDictionary(l => l.ModelCode, l => l);

        // Eklenen satırlar (güncel'de var, orijinal'de yok)
        foreach (var cur in currentLines)
        {
            if (!originalByModel.ContainsKey(cur.ModelCode))
            {
                diffLines.Add(new RevisionLineDiffDto(
                    cur.ModelCode, cur.ModelDescription, cur.ProductGroupDescription,
                    "Added",
                    null, cur.Qty,
                    null, cur.UnitPrice,
                    null, cur.NetPrice,
                    null, cur.CurrencyCode));
            }
        }

        // Silinen satırlar (orijinal'de var, güncel'de yok)
        foreach (var orig in originalLines)
        {
            if (!currentByModel.ContainsKey(orig.ModelCode))
            {
                diffLines.Add(new RevisionLineDiffDto(
                    orig.ModelCode, orig.ModelDescription, orig.ProductGroupDescription,
                    "Removed",
                    orig.Qty, null,
                    orig.UnitPrice, null,
                    orig.NetAmount, null,
                    null, null));
            }
        }

        // Değişen veya değişmeyen satırlar
        foreach (var orig in originalLines)
        {
            if (!currentByModel.TryGetValue(orig.ModelCode, out var cur)) continue;

            bool qtyChanged   = orig.Qty       != cur.Qty;
            bool priceChanged = orig.UnitPrice  != cur.UnitPrice;
            bool netChanged   = Math.Abs((orig.NetAmount / Math.Max(orig.Qty,1)) - cur.NetPrice) > 0.01m;

            var changeType = (qtyChanged || priceChanged || netChanged) ? "Changed" : "Unchanged";

            diffLines.Add(new RevisionLineDiffDto(
                orig.ModelCode, orig.ModelDescription, orig.ProductGroupDescription,
                changeType,
                orig.Qty,      cur.Qty,
                orig.UnitPrice, cur.UnitPrice,
                orig.NetAmount / Math.Max(orig.Qty, 1), cur.NetPrice,
                null, cur.CurrencyCode));
        }

        bool hasChanges = diffLines.Any(l => l.ChangeType != "Unchanged");

        return new RevisionDiffDto(
            quoteId,
            revisionHistory.RevisionNote ?? string.Empty,
            revisionHistory.RequestedByName ?? revisionHistory.RequestedBy,
            revisionHistory.CreatedAt,
            diffLines.OrderBy(l => l.ChangeType == "Removed" ? 0 : l.ChangeType == "Added" ? 1 : l.ChangeType == "Changed" ? 2 : 3)
                     .ThenBy(l => l.ModelCode)
                     .ToList(),
            hasChanges,
            OldValidUntil: oldValidUntil,
            NewValidUntil: quote.ValidUntil);
    }

    public async Task<List<RevisionHistoryListItemDto>> GetRevisionHistoryAsync(Guid entityId)
    {
        // QuoteId veya ContractId ile kayıtlı olabilir
        // Eğer paramız QuoteId ise önce sözleşmesini de düşünebiliriz ama genelde EntityId ile sorgulanır.
        
        // Bu entityId hem Quote hem Contract tarafında geçebilir. 
        // Genellikle sözleşme üzerinden revize istendiği için ContractId saklanır.
        // Ama biz her ikisini de kontrol eden bir OR yapısı kurabiliriz.
        
        var history = await _context.RevisionHistories
            .Where(r => r.EntityId == entityId)
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => new RevisionHistoryListItemDto(
                r.Id,
                r.RevisionNote ?? string.Empty,
                r.RequestedBy,
                r.RequestedByName ?? "Bilinmiyor",
                r.CreatedAt
            ))
            .ToListAsync();

        return history;
    }

    // JSON snapshot için yardımcı sınıf
    private class SnapshotLine
    {
        public string ModelCode { get; set; } = string.Empty;
        public string ModelDescription { get; set; } = string.Empty;
        public string ProductGroupCode { get; set; } = string.Empty;
        public string ProductGroupDescription { get; set; } = string.Empty;
        public decimal Qty { get; set; }
        public decimal UnitPrice { get; set; }
        public decimal NetAmount { get; set; }
        public int LineNumber { get; set; }
    }
}
