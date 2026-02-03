
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Domain.Enums;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Integration.NebimV3.Models;

namespace Renev.Api.Services;

public class FinanceService : IFinanceService
{
    private readonly RenevDbContext _context;
    private readonly IFileStorageService _fileStorageService;
    private readonly INebimV3Service _nebimService;
    private readonly ILogger<FinanceService> _logger;

    public FinanceService(
        RenevDbContext context,
        IFileStorageService fileStorageService,
        INebimV3Service nebimService,
        ILogger<FinanceService> logger)
    {
        _context = context;
        _fileStorageService = fileStorageService;
        _nebimService = nebimService;
        _logger = logger;
    }

    public async Task<PaymentDocumentDto> CreateIndependentPaymentWithFilesAsync(CreatePaymentFormDto dto, List<IFormFile> files, string userId)
    {
        var paymentMethod = (PaymentMethodType)dto.PaymentMethod;

        // Validasyon
        ValidatePaymentMethodFields(dto, paymentMethod);

        // Entity Oluştur
        var paymentDocument = new PaymentDocument
        {
            ContractId = null, // Bağımsız ödeme
            PaymentDocumentNumber = dto.PaymentDocumentNumber,
            PaidAmount = dto.PaidAmount,
            PaymentDate = dto.PaymentDate ?? DateTime.Now,
            PaymentMethod = paymentMethod,
            Notes = dto.Notes,
            CreatedBy = userId,
            CreatedAt = DateTime.UtcNow.AddHours(3),

            // Detaylar
            OfficeCode = dto.OfficeCode,
            CurrAccCode = dto.CurrAccCode,
            CurrAccTypeCode = dto.CurrAccTypeCode,
            DocCurrencyCode = dto.DocCurrencyCode,
            CashAccountCode = dto.CashAccountCode,
            CashTransTypeCode = dto.CashTransTypeCode,
            LocalCurrencyCode = dto.LocalCurrencyCode ?? dto.DocCurrencyCode ?? "TRY",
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
            CurrencyCode = dto.CurrencyCode ?? "TRY",
            ChequeCode = (paymentMethod == PaymentMethodType.Check || paymentMethod == PaymentMethodType.PromissoryNote)
                ? dto.PaymentDocumentNumber
                : null
        };

        _context.PaymentDocuments.Add(paymentDocument);
        await _context.SaveChangesAsync();

        // Dosya Yükleme
        if (files.Any())
        {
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
                    _logger.LogError(ex, "Failed to upload file {FileName}", file.FileName);
                }
            }
        }

        // Nebim Entegrasyonu
        try
        {
            // Nebim Date: JSON formatında /Date(milliseconds)/
            string nebimDate = $"/Date({new DateTimeOffset(paymentDocument.PaymentDate).ToUnixTimeMilliseconds()})/";

            // Helper metodlar aşağıda (ContractService'den uyarlandı)
            switch (paymentDocument.PaymentMethod)
            {
                case PaymentMethodType.Cash:
                    var cashRequest = BuildNebimCashRequest(paymentDocument);
                    var cashResponse = await _nebimService.CreateCashPaymentAsync(cashRequest);
                    paymentDocument.NebimDocumentNumber = cashResponse.Data?.HeaderID;
                    break;
                case PaymentMethodType.CreditCard:
                    var ccRequest = BuildNebimCreditCardRequest(paymentDocument, nebimDate);
                    var ccResponse = await _nebimService.CreateCreditCardPaymentAsync(ccRequest);
                    paymentDocument.NebimDocumentNumber = ccResponse.Data?.HeaderID;
                    break;
                case PaymentMethodType.BankTransfer: // Havale
                    var bankRequest = BuildNebimBankRequest(paymentDocument, nebimDate);
                    var bankResponse = await _nebimService.CreateBankTransferAsync(bankRequest);
                    paymentDocument.NebimDocumentNumber = bankResponse.Data?.HeaderID;
                    break;
                 case PaymentMethodType.Check:
                    // Çek için model 130
                    var chequeRequest = BuildNebimChequeRequest(paymentDocument, nebimDate);
                    var chequeResponse = await _nebimService.CreateChequeAsync(chequeRequest);
                    paymentDocument.NebimDocumentNumber = chequeResponse.Data?.HeaderID;
                     break;
                 case PaymentMethodType.PromissoryNote:
                    // Senet için model 145
                    var noteRequest = BuildNebimPromissoryNoteRequest(paymentDocument, nebimDate);
                    var noteResponse = await _nebimService.CreatePromissoryNoteAsync(noteRequest);
                    paymentDocument.NebimDocumentNumber = noteResponse.Data?.HeaderID;
                     break;
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Nebim integration failed for independent payment {PaymentId}", paymentDocument.Id);
            paymentDocument.NebimDocumentNumber = "HATA: " + ex.Message;
        }

        await _context.SaveChangesAsync();

        return MapToDto(paymentDocument);
    }

    public async Task<FinancialStatusDto> GetCustomerFinancialStatusAsync(string currAccCode)
    {
        return await _nebimService.GetCustomerFinancialStatusAsync(currAccCode);
    }

    public async Task<SalesPerformanceDto> GetSalesPerformanceReportAsync(DateTime startDate, DateTime endDate)
    {
        // Basit bir rapor: Ödeme tablosundan gelen toplamlar ve Nebim siparişlerinden (Local Orders) satışlar
        var totalSales = await _context.Orders
            .Where(o => o.CreatedAt >= startDate && o.CreatedAt <= endDate && !o.IsDeleted)
            .SumAsync(o => o.TotalAmount);
        
        var totalOrders = await _context.Orders
             .CountAsync(o => o.CreatedAt >= startDate && o.CreatedAt <= endDate && !o.IsDeleted);

        var totalContracts = await _context.CustomerContracts
             .CountAsync(c => c.CreatedAt >= startDate && c.CreatedAt <= endDate && !c.IsDeleted);

        // Satış personeli bazlı (Order.CreatedBy kullanıcısı)
        var salesByPerson = await _context.Orders
            .Where(o => o.CreatedAt >= startDate && o.CreatedAt <= endDate && !o.IsDeleted)
            .GroupBy(o => o.CreatedBy)
            .Select(g => new SalesByPersonDto(
                g.Key, // User ID döner, isim joinlemek lazım ama şimdilik ID
                g.Sum(o => o.TotalAmount),
                g.Count()
            ))
            .ToListAsync();
            
        // Kullanıcı isimlerini çöz (Opsiyonel, şimdilik ID kalabilir veya basit bir lookup yapılabilir)
        // Performans için burada tek tek sorgu yerine bellekte eşleştirme yapılabilir
        var userIds = salesByPerson.Select(x => x.SalesPersonName).Distinct().ToList();
        var userGuids = userIds.Select(id => Guid.TryParse(id, out var g) ? g : Guid.Empty).ToList();
        var users = await _context.Users.Where(u => userGuids.Contains(u.Id)).ToDictionaryAsync(u => u.Id.ToString(), u => u.UserName);
        
        var mappedSalesByPerson = salesByPerson.Select(x => new SalesByPersonDto(
             users.ContainsKey(x.SalesPersonName) ? users[x.SalesPersonName] : x.SalesPersonName,
             x.TotalAmount,
             x.OrderCount
        )).ToList();

        return new SalesPerformanceDto(
            startDate,
            endDate,
            totalSales,
            totalOrders,
            totalContracts,
            totalOrders > 0 ? totalSales / totalOrders : 0,
            mappedSalesByPerson
        );
    }

    public async Task<OperationalPerformanceDto> GetOperationalPerformanceReportAsync(DateTime startDate, DateTime endDate)
    {
        // Depo hazırlık süresi: Order.CreatedAt -> Order.PreparationCompletedAt (yok ama eklenebilir, şimdilik Status update time'a bakamayız)
        // Basitçe: Onaylanan sipariş sayısı vs.
        
        // Bu veriler henüz tam tutulmuyor, mock veri veya basit sayaçlar dönelim
        var shippedOrders = await _context.Orders
            .CountAsync(o => o.Status == OrderStatus.Shipped && o.UpdatedAt >= startDate && o.UpdatedAt <= endDate);

        return new OperationalPerformanceDto(
            startDate,
            endDate,
            4.5, // Mock: 4.5 saat ortalama hazırlık
            2.1, // Mock: 2.1 saat ortalama onay
            shippedOrders,
            0
        );
    }
    
    public async Task<IndependentPaymentSearchResultDto> SearchPaymentsAsync(PaymentSearchFilterDto filter)
    {
         var query = _context.PaymentDocuments
            .Include(p => p.Files)
            .Where(p => !p.IsDeleted) // Sözleşme ID null olanlar bağımsızdır, ama hepsi listelenebilir
            .AsQueryable();
            
         if (filter.PaymentMethod.HasValue)
            query = query.Where(p => p.PaymentMethod == filter.PaymentMethod.Value);
            
         if (!string.IsNullOrWhiteSpace(filter.CustomerCode))
            query = query.Where(p => p.CurrAccCode == filter.CustomerCode);
            
         if (!string.IsNullOrWhiteSpace(filter.SearchTerm))
            query = query.Where(p => p.PaymentDocumentNumber.Contains(filter.SearchTerm) || (p.Notes != null && p.Notes.Contains(filter.SearchTerm)));

         if (filter.StartDate.HasValue)
            query = query.Where(p => p.PaymentDate >= filter.StartDate);
            
         if (filter.EndDate.HasValue)
            query = query.Where(p => p.PaymentDate <= filter.EndDate);

         var totalCount = await query.CountAsync();
         var totalAmount = await query.SumAsync(p => p.PaidAmount);
         
         var list = await query
            .OrderByDescending(p => p.PaymentDate)
            .Skip(filter.Skip)
            .Take(filter.Take)
            .ToListAsync();
            
         return new IndependentPaymentSearchResultDto(
             list.Select(MapToDto).ToList(),
             totalCount,
             totalAmount
         );
    }

    // --- Helpers ---

    private PaymentDocumentDto MapToDto(PaymentDocument p)
    {
        return new PaymentDocumentDto(
            p.Id,
            p.ContractId,
            p.PaymentDocumentNumber,
            p.PaidAmount,
            p.PaymentDate,
            p.PaymentMethod,
            p.Notes,
            p.CreatedAt,
            p.CreatedBy,
            "System", // User name lookup skipped for brevity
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
                f.Id, f.PaymentDocumentId, f.OriginalFileName, f.ContentType, f.FileSize, "", f.UploadedAt, f.UploadedBy, "System"
            )).ToList()
        );
    }

    private void ValidatePaymentMethodFields(CreatePaymentFormDto dto, PaymentMethodType paymentMethod)
    {
        // ContractService ile aynı mantık, ancak Contract ID/Code kontrolleri yok
        if (string.IsNullOrWhiteSpace(dto.CurrAccCode))
             throw new InvalidOperationException("Cari Hesap Kodu (CurrAccCode) zorunludur.");
             
        switch (paymentMethod)
        {
            case PaymentMethodType.Cash:
                if (string.IsNullOrWhiteSpace(dto.CashAccountCode)) throw new InvalidOperationException("Kasa Kodu zorunludur.");
                break;
            case PaymentMethodType.BankTransfer:
                if (string.IsNullOrWhiteSpace(dto.BankCurrAccCode)) throw new InvalidOperationException("Banka Hesap Kodu zorunludur.");
                break;
            case PaymentMethodType.CreditCard:
                if (string.IsNullOrWhiteSpace(dto.CreditCardTypeCode)) throw new InvalidOperationException("Kredi Kartı Tipi zorunludur.");
                break;
             case PaymentMethodType.Check:
             case PaymentMethodType.PromissoryNote:
                if (!dto.DueDate.HasValue) throw new InvalidOperationException("Vade tarihi zorunludur.");
                break;
        }
    }
    
    // --- Nebim Request Builders (Simplified) ---
     private NebimCashPaymentRequest BuildNebimCashRequest(PaymentDocument p)
    {
        return new NebimCashPaymentRequest
        {
            ModelType = (int)PaymentMethodType.Cash,
            DocumentNumber = p.PaymentDocumentNumber,
            OfficeCode = p.OfficeCode ?? "M", // Default M
            CashAccountCode = p.CashAccountCode!,
            CashTransTypeCode = p.CashTransTypeCode ?? 1,
            DocCurrencyCode = p.DocCurrencyCode ?? "TRY",
            LocalCurrencyCode = p.LocalCurrencyCode ?? "TRY",
            Description = p.Notes ?? "Bagimsiz Tahsilat",
            Lines = new List<NebimPaymentLine>
            {
                new NebimPaymentLine
                {
                    CurrAccCode = p.CurrAccCode!,
                    CurrAccTypeCode = p.CurrAccTypeCode ?? 3,
                    Amount = p.PaidAmount,
                    DocCurrencyCode = p.DocCurrencyCode ?? "TRY",
                    CurrAccCurrencyCode = p.DocCurrencyCode ?? "TRY"
                }
            }
        };
    }

    private NebimCreditCardPaymentRequest BuildNebimCreditCardRequest(PaymentDocument p, string nebimDate)
    {
        return new NebimCreditCardPaymentRequest
        {
            ModelType = (int)PaymentMethodType.CreditCard,
            DocumentNumber = p.PaymentDocumentNumber,
            OfficeCode = p.OfficeCode ?? "M",
            CreditCardTypeCode = p.CreditCardTypeCode!,
            CreditCardPaymentTypeCode = p.CreditCardPaymentTypeCode ?? 1,
            Params = "", // Boş olabilir
            DocCurrencyCode = p.DocCurrencyCode ?? "TRY",
            LocalCurrencyCode = p.LocalCurrencyCode ?? "TRY",
            Description = p.Notes ?? "KK Tahsilat",
            Lines = new List<NebimPaymentLine>
            {
                new NebimPaymentLine
                {
                    CurrAccCode = p.CurrAccCode!,
                    CurrAccTypeCode = p.CurrAccTypeCode ?? 3,
                    Amount = p.PaidAmount,
                    DocCurrencyCode = p.DocCurrencyCode ?? "TRY",
                    CurrAccCurrencyCode = p.DocCurrencyCode ?? "TRY"
                }
            }
        };
    }

    private NebimBankTransferRequest BuildNebimBankRequest(PaymentDocument p, string nebimDate)
    {
        // Model 160
        return new NebimBankTransferRequest
        {
            ModelType = (int)PaymentMethodType.BankTransfer,
             DocumentNumber = p.PaymentDocumentNumber,
             OfficeCode = p.OfficeCode ?? "M",
             BankCurrAccCode = p.BankCurrAccCode!,
             DocCurrencyCode = p.DocCurrencyCode ?? "TRY",
             LocalCurrencyCode = p.LocalCurrencyCode ?? "TRY",
             Lines = new List<NebimPaymentLine>
             {
                 new NebimPaymentLine
                 {
                     CurrAccCode = p.CurrAccCode!,
                     CurrAccTypeCode = p.CurrAccTypeCode ?? 3, 
                     Amount = p.PaidAmount,
                     DocCurrencyCode = p.DocCurrencyCode ?? "TRY",
                     CurrAccCurrencyCode = p.DocCurrencyCode ?? "TRY"
                 }
             }
        };
    }
    
    private NebimChequeRequest BuildNebimChequeRequest(PaymentDocument p, string nebimDate)
    {
        // Model 130
        return new NebimChequeRequest
        {
            ModelType = (int)PaymentMethodType.Check,
            DocumentNumber = p.PaymentDocumentNumber,
             OfficeCode = p.OfficeCode ?? "M",
             Lines = new List<NebimChequeLine>
             {
                 new NebimChequeLine
                 {
                     CurrAccCode = p.CurrAccCode!,
                     CurrAccTypeCode = p.CurrAccTypeCode ?? 3,
                     Amount = p.PaidAmount,
                     DueDate = $"/Date({new DateTimeOffset(p.DueDate ?? DateTime.Now).ToUnixTimeMilliseconds()})/",
                     BankCode = p.BankCode,
                     ChequeCount = 1,
                     DocCurrencyCode = p.CurrencyCode ?? "TRY",
                     ChequeNumber = p.PaymentDocumentNumber
                 }
             }
        };
    }

      private NebimPromissoryNoteRequest BuildNebimPromissoryNoteRequest(PaymentDocument p, string nebimDate)
    {
        // Model 145
        return new NebimPromissoryNoteRequest
        {
            ModelType = (int)PaymentMethodType.PromissoryNote,
            DocumentNumber = p.PaymentDocumentNumber,
             OfficeCode = p.OfficeCode ?? "M",
             Lines = new List<NebimPromissoryNoteLine>
             {
                 new NebimPromissoryNoteLine
                 {
                     CurrAccCode = p.CurrAccCode!,
                     CurrAccTypeCode = p.CurrAccTypeCode ?? 3,
                     Amount = p.PaidAmount,
                     DueDate = $"/Date({new DateTimeOffset(p.DueDate ?? DateTime.Now).ToUnixTimeMilliseconds()})/",
                     DocCurrencyCode = p.CurrencyCode ?? "TRY",
                     PromissoryNoteNumber = p.PaymentDocumentNumber
                 }
             }
        };
    }

}
