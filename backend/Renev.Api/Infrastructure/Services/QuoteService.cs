using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Domain.Enums;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Services;

namespace Renev.Api.Services;

public interface IQuoteService
{
    Task<QuoteDetailDto> CreateQuoteAsync(CreateQuoteDto dto, string userId);
    Task<QuoteDetailDto> GetQuoteByIdAsync(Guid quoteId);
    Task<QuoteSearchResultDto> SearchQuotesAsync(QuoteSearchFilterDto filter);
    Task<QuoteDetailDto> UpdateQuoteAsync(UpdateQuoteDto dto, string userId);
    Task<bool> DeleteQuoteAsync(Guid quoteId, string userId);
    Task<QuoteDetailDto> ChangeQuoteStatusAsync(ChangeQuoteStatusDto dto, string userId);
    Task<QuoteCalculationDto> CalculateQuoteAsync(CreateQuoteDto dto);
    Task<string> GenerateQuoteNumberAsync();
    Task<bool> SendQuoteEmailAsync(SendQuoteEmailDto dto);
}

public class QuoteService : IQuoteService
{
    private readonly RenevDbContext _context;
    private readonly IEmailService _emailService;
    private readonly ILogger<QuoteService> _logger;

    public QuoteService(
        RenevDbContext context,
        IEmailService emailService,
        ILogger<QuoteService> logger)
    {
        _context = context;
        _emailService = emailService;
        _logger = logger;
    }

    public async Task<QuoteDetailDto> CreateQuoteAsync(CreateQuoteDto dto, string userId)
    {
        _logger.LogInformation("Creating quote for customer {CustomerCode}", dto.CustomerCode);

        // Müşteri kontrolü
        var customer = await _context.Customers
            .FirstOrDefaultAsync(c => c.CurrAccCode == dto.CustomerCode && !c.IsDeleted);

        if (customer == null)
        {
            _logger.LogWarning("Customer not found: {CustomerCode}", dto.CustomerCode);
        }

        // Hesaplama
        var calculation = await CalculateQuoteAsync(dto);

        // Teklif numarası oluştur
        var quoteNumber = await GenerateQuoteNumberAsync();

        // Quote entity
        var quote = new Quote
        {
            QuoteNumber = quoteNumber,
            CustomerId = customer?.Id,
            CustomerCode = dto.CustomerCode,
            CustomerName = dto.CustomerName,
            ProductGroupCode = dto.ProductGroupCode,
            ProductGroupDescription = dto.ProductGroupDescription,
            ModelCode = dto.ModelCode,
            ModelDescription = dto.ModelDescription,
            QuoteDate = dto.QuoteDate,
            ValidUntil = dto.ValidUntil,
            CurrencyCode = dto.CurrencyCode,
            TaxTypeCode = dto.TaxTypeCode,
            GrossAmount = calculation.GrossAmount,
            DiscountAmount = calculation.LineDiscountAmount + calculation.BottomDiscountAmount,
            NetAmount = calculation.NetAmount,
            VatAmount = calculation.VatAmount,
            TotalAmount = calculation.TotalAmount,
            DiscountTypeCode = dto.DiscountTypeCode,
            DiscountRate = dto.DiscountRate,
            IsDiscountPercentage = dto.IsDiscountPercentage,
            Description = dto.Description,
            Notes = dto.Notes,
            Status = QuoteStatus.Draft,
            CreatedBy = userId,
            CreatedAt = DateTime.UtcNow
        };

        // Satırları ekle
        int lineNumber = 1;
        foreach (var lineDto in dto.QuoteLines)
        {
            var lineCalculation = calculation.Lines.First(l => l.ItemDescription == lineDto.ItemDescription);

            var quoteLine = new QuoteLine
            {
                QuoteId = quote.Id,
                LineNumber = lineNumber++,
                ItemDescription = lineDto.ItemDescription,
                ProductGroupCode = lineDto.ProductGroupCode,
                ProductGroupDescription = lineDto.ProductGroupDescription,
                ModelCode = lineDto.ModelCode,
                ModelDescription = lineDto.ModelDescription,
                Qty = lineDto.Qty,
                UnitPrice = lineDto.UnitPrice,
                DiscountRate = lineDto.DiscountRate,
                DiscountAmount = lineCalculation.DiscountAmount,
                LineAmount = lineCalculation.LineAmount,
                NetAmount = lineCalculation.NetAmount,
                VatRate = lineDto.VatRate,
                VatAmount = lineCalculation.VatAmount,
                TotalAmount = lineCalculation.TotalAmount,
                LineDescription = lineDto.LineDescription,
                CreatedAt = DateTime.UtcNow
            };

            quote.QuoteLines.Add(quoteLine);
        }

        _context.Quotes.Add(quote);
        await _context.SaveChangesAsync();

        _logger.LogInformation("Quote created: {QuoteId} - {QuoteNumber}", quote.Id, quote.QuoteNumber);

        return await GetQuoteByIdAsync(quote.Id);
    }

    public async Task<QuoteDetailDto> GetQuoteByIdAsync(Guid quoteId)
    {
        var quote = await _context.Quotes
            .Include(q => q.Customer)
            .Include(q => q.QuoteLines)
            .FirstOrDefaultAsync(q => q.Id == quoteId && !q.IsDeleted);

        if (quote == null)
        {
            throw new KeyNotFoundException($"Teklif bulunamadı: {quoteId}");
        }

        // Kullanıcı adlarını çek
        string? createdByName = await GetUserNameAsync(quote.CreatedBy);
        string? updatedByName = await GetUserNameAsync(quote.UpdatedBy);
        string? salesManagerApprovedByName = await GetUserNameAsync(quote.SalesManagerApprovedBy);
        string? ownerApprovedByName = await GetUserNameAsync(quote.OwnerApprovedBy);
        string? rejectedByName = await GetUserNameAsync(quote.RejectedBy);

        return new QuoteDetailDto(
            quote.Id,
            quote.QuoteNumber,
            quote.CustomerId,
            quote.CustomerCode,
            quote.CustomerName,
            quote.ProductGroupCode,
            quote.ProductGroupDescription,
            quote.ModelCode,
            quote.ModelDescription,
            quote.QuoteDate,
            quote.ValidUntil,
            quote.CurrencyCode,
            quote.TaxTypeCode,
            quote.GrossAmount,
            quote.DiscountAmount,
            quote.NetAmount,
            quote.VatAmount,
            quote.TotalAmount,
            quote.DiscountTypeCode,
            quote.DiscountRate,
            quote.IsDiscountPercentage,
            quote.Description,
            quote.Notes,
            quote.Status,
            quote.SalesManagerApprovedAt,
            salesManagerApprovedByName,
            quote.OwnerApprovedAt,
            ownerApprovedByName,
            quote.RejectedAt,
            rejectedByName,
            quote.RejectionReason,
            quote.IsConvertedToContract,
            quote.ContractId,
            quote.IsEmailSent,
            quote.EmailSentAt,
            quote.EmailSentTo,
            quote.CreatedAt,
            createdByName ?? quote.CreatedBy,
            quote.UpdatedAt,
            updatedByName,
            quote.QuoteLines.Select(MapToQuoteLineDto).ToList()
        );
    }

    public async Task<QuoteSearchResultDto> SearchQuotesAsync(QuoteSearchFilterDto filter)
    {
        var query = _context.Quotes
            .Include(q => q.QuoteLines)
            .Where(q => !q.IsDeleted)
            .AsQueryable();

        // Filtreler
        if (!string.IsNullOrWhiteSpace(filter.QuoteNumber))
        {
            query = query.Where(q => q.QuoteNumber != null && q.QuoteNumber.Contains(filter.QuoteNumber));
        }

        if (!string.IsNullOrWhiteSpace(filter.CustomerCode))
        {
            query = query.Where(q => q.CustomerCode.Contains(filter.CustomerCode));
        }

        if (filter.QuoteDateFrom.HasValue)
        {
            query = query.Where(q => q.QuoteDate >= filter.QuoteDateFrom.Value);
        }

        if (filter.QuoteDateTo.HasValue)
        {
            query = query.Where(q => q.QuoteDate <= filter.QuoteDateTo.Value);
        }

        if (filter.Status.HasValue)
        {
            query = query.Where(q => q.Status == filter.Status.Value);
        }

        if (filter.IsConvertedToContract.HasValue)
        {
            query = query.Where(q => q.IsConvertedToContract == filter.IsConvertedToContract.Value);
        }

        if (!string.IsNullOrWhiteSpace(filter.ProductGroupCode))
        {
            query = query.Where(q => q.ProductGroupCode == filter.ProductGroupCode);
        }

        if (!string.IsNullOrWhiteSpace(filter.ModelCode))
        {
            query = query.Where(q => q.ModelCode == filter.ModelCode);
        }

        var totalCount = await query.CountAsync();

        var quotes = await query
            .OrderByDescending(q => q.CreatedAt)
            .Skip(filter.Skip)
            .Take(filter.Take)
            .ToListAsync();

        var quoteDtos = quotes.Select(MapToQuoteListItemDto).ToList();

        return new QuoteSearchResultDto(
            quoteDtos,
            totalCount,
            filter.Skip,
            filter.Take,
            totalCount > filter.Skip + filter.Take
        );
    }

    public async Task<QuoteDetailDto> UpdateQuoteAsync(UpdateQuoteDto dto, string userId)
    {
        var quote = await _context.Quotes
            .Include(q => q.QuoteLines)
            .FirstOrDefaultAsync(q => q.Id == dto.Id && !q.IsDeleted);

        if (quote == null)
        {
            throw new KeyNotFoundException($"Teklif bulunamadı: {dto.Id}");
        }

        if (quote.Status != QuoteStatus.Draft)
        {
            throw new InvalidOperationException($"Sadece taslak teklifler düzenlenebilir. Mevcut durum: {quote.Status}");
        }

        // Tüm satırları sil
        foreach (var line in quote.QuoteLines.ToList())
        {
            _context.QuoteLines.Remove(line);
        }

        // Hesaplama
        var createDto = new CreateQuoteDto(
            dto.CustomerCode,
            dto.CustomerName,
            dto.ProductGroupCode,
            dto.ProductGroupDescription,
            dto.ModelCode,
            dto.ModelDescription,
            dto.QuoteDate,
            dto.ValidUntil,
            dto.CurrencyCode,
            dto.TaxTypeCode,
            dto.DiscountTypeCode,
            dto.DiscountRate,
            dto.IsDiscountPercentage,
            dto.Description,
            dto.Notes,
            dto.QuoteLines
        );

        var calculation = await CalculateQuoteAsync(createDto);

        // Güncelle
        quote.ProductGroupCode = dto.ProductGroupCode;
        quote.ProductGroupDescription = dto.ProductGroupDescription;
        quote.ModelCode = dto.ModelCode;
        quote.ModelDescription = dto.ModelDescription;
        quote.QuoteDate = dto.QuoteDate;
        quote.ValidUntil = dto.ValidUntil;
        quote.TaxTypeCode = dto.TaxTypeCode;
        quote.DiscountTypeCode = dto.DiscountTypeCode;
        quote.DiscountRate = dto.DiscountRate;
        quote.IsDiscountPercentage = dto.IsDiscountPercentage;
        quote.Description = dto.Description;
        quote.Notes = dto.Notes;
        quote.GrossAmount = calculation.GrossAmount;
        quote.DiscountAmount = calculation.LineDiscountAmount + calculation.BottomDiscountAmount;
        quote.NetAmount = calculation.NetAmount;
        quote.VatAmount = calculation.VatAmount;
        quote.TotalAmount = calculation.TotalAmount;
        quote.UpdatedAt = DateTime.UtcNow;
        quote.UpdatedBy = userId;

        // Yeni satırları ekle
        int lineNumber = 1;
        foreach (var lineDto in dto.QuoteLines)
        {
            var lineCalculation = calculation.Lines.First(l => l.ItemDescription == lineDto.ItemDescription);

            var quoteLine = new QuoteLine
            {
                QuoteId = quote.Id,
                LineNumber = lineNumber++,
                ItemDescription = lineDto.ItemDescription,
                // YENİ: Ürün grubu ve model
                ProductGroupCode = lineDto.ProductGroupCode,
                ProductGroupDescription = lineDto.ProductGroupDescription,
                ModelCode = lineDto.ModelCode,
                ModelDescription = lineDto.ModelDescription,

                Qty = lineDto.Qty,
                UnitPrice = lineDto.UnitPrice,
                DiscountRate = lineDto.DiscountRate,
                DiscountAmount = lineCalculation.DiscountAmount,
                LineAmount = lineCalculation.LineAmount,
                NetAmount = lineCalculation.NetAmount,
                VatRate = lineDto.VatRate,
                VatAmount = lineCalculation.VatAmount,
                TotalAmount = lineCalculation.TotalAmount,
                LineDescription = lineDto.LineDescription,
                CreatedAt = DateTime.UtcNow
            };

            _context.QuoteLines.Add(quoteLine);
        }

        await _context.SaveChangesAsync();

        _logger.LogInformation("Quote updated: {QuoteId}", quote.Id);

        return await GetQuoteByIdAsync(quote.Id);
    }

    public async Task<bool> DeleteQuoteAsync(Guid quoteId, string userId)
    {
        var quote = await _context.Quotes
            .FirstOrDefaultAsync(q => q.Id == quoteId && !q.IsDeleted);

        if (quote == null)
        {
            return false;
        }

        if (quote.IsConvertedToContract)
        {
            throw new InvalidOperationException("Sözleşmeye dönüştürülmüş teklifler silinemez.");
        }

        quote.IsDeleted = true;
        quote.DeletedAt = DateTime.UtcNow;
        quote.UpdatedBy = userId;

        await _context.SaveChangesAsync();

        _logger.LogInformation("Quote deleted: {QuoteId}", quoteId);

        return true;
    }

    public async Task<QuoteDetailDto> ChangeQuoteStatusAsync(ChangeQuoteStatusDto dto, string userId)
    {
        var quote = await _context.Quotes
            .Include(q => q.QuoteLines)
            .FirstOrDefaultAsync(q => q.Id == dto.QuoteId && !q.IsDeleted);

        if (quote == null)
        {
            throw new KeyNotFoundException($"Teklif bulunamadı: {dto.QuoteId}");
        }

        var oldStatus = quote.Status;
        quote.Status = dto.NewStatus;
        quote.UpdatedAt = DateTime.UtcNow;
        quote.UpdatedBy = userId;

        // Durum bazlı işlemler
        switch (dto.NewStatus)
        {
            case QuoteStatus.PendingSalesManager:
                // Satış müdürüne gönderildi
                break;

            case QuoteStatus.PendingOwner:
                // Satış müdürü onayladı
                quote.SalesManagerApprovedAt = DateTime.UtcNow;
                quote.SalesManagerApprovedBy = userId;
                break;

            case QuoteStatus.Approved:
                // İşletme sahibi onayladı
                quote.OwnerApprovedAt = DateTime.UtcNow;
                quote.OwnerApprovedBy = userId;
                break;

            case QuoteStatus.Rejected:
                quote.RejectedAt = DateTime.UtcNow;
                quote.RejectedBy = userId;
                quote.RejectionReason = dto.Reason;
                break;

            case QuoteStatus.Cancelled:
                quote.RejectedAt = DateTime.UtcNow;
                quote.RejectedBy = userId;
                quote.RejectionReason = dto.Reason ?? "İptal edildi";
                break;
        }

        await _context.SaveChangesAsync();

        _logger.LogInformation("Quote status changed: {QuoteId} from {OldStatus} to {NewStatus}",
            quote.Id, oldStatus, dto.NewStatus);

        return await GetQuoteByIdAsync(quote.Id);
    }

    public async Task<QuoteCalculationDto> CalculateQuoteAsync(CreateQuoteDto dto)
    {
        decimal grossAmount = 0;
        decimal lineDiscountAmount = 0;
        var lineCalculations = new List<QuoteLineCalculationDto>();

        foreach (var line in dto.QuoteLines)
        {
            var lineAmount = line.Qty * line.UnitPrice;
            var lineDiscount = lineAmount * (line.DiscountRate / 100);
            var lineNetAmount = lineAmount - lineDiscount;
            var lineVatAmount = lineNetAmount * (line.VatRate / 100);
            var lineTotalAmount = lineNetAmount + lineVatAmount;

            grossAmount += lineAmount;
            lineDiscountAmount += lineDiscount;

            lineCalculations.Add(new QuoteLineCalculationDto(
                line.ItemDescription,
                line.Qty,
                line.UnitPrice,
                lineAmount,
                line.DiscountRate,
                lineDiscount,
                lineNetAmount,
                line.VatRate,
                lineVatAmount,
                lineTotalAmount
            ));
        }

        var subTotal = grossAmount - lineDiscountAmount;

        decimal bottomDiscountAmount = 0;
        if (dto.DiscountRate > 0)
        {
            if (dto.IsDiscountPercentage)
            {
                bottomDiscountAmount = subTotal * (dto.DiscountRate / 100);
            }
            else
            {
                bottomDiscountAmount = dto.DiscountRate;
            }
        }

        var netAmount = subTotal - bottomDiscountAmount;
        var vatAmount = lineCalculations.Sum(l => l.VatAmount);

        if (dto.IsDiscountPercentage && dto.DiscountRate > 0)
        {
            vatAmount -= vatAmount * (dto.DiscountRate / 100);
        }

        var totalAmount = netAmount + vatAmount;

        return new QuoteCalculationDto(
            grossAmount,
            lineDiscountAmount,
            subTotal,
            bottomDiscountAmount,
            netAmount,
            vatAmount,
            totalAmount,
            lineCalculations
        );
    }

    public async Task<string> GenerateQuoteNumberAsync()
    {
        var year = DateTime.Now.Year;
        var prefix = $"TEK-{year}-";

        var lastQuote = await _context.Quotes
            .Where(q => q.QuoteNumber != null && q.QuoteNumber.StartsWith(prefix))
            .OrderByDescending(q => q.QuoteNumber)
            .FirstOrDefaultAsync();

        int nextNumber = 1;

        if (lastQuote != null && lastQuote.QuoteNumber != null)
        {
            var numberPart = lastQuote.QuoteNumber.Replace(prefix, "");
            if (int.TryParse(numberPart, out int lastNumber))
            {
                nextNumber = lastNumber + 1;
            }
        }

        return $"{prefix}{nextNumber:D5}";
    }

    public async Task<bool> SendQuoteEmailAsync(SendQuoteEmailDto dto)
    {
        var quote = await _context.Quotes
            .Include(q => q.QuoteLines)
            .Include(q => q.Customer)
            .FirstOrDefaultAsync(q => q.Id == dto.QuoteId && !q.IsDeleted);

        if (quote == null)
        {
            throw new KeyNotFoundException($"Teklif bulunamadı: {dto.QuoteId}");
        }

        // Email gönderimi
        var emailSent = await _emailService.SendQuoteEmailAsync(quote, dto.ToEmail, dto.Subject, dto.CustomMessage);

        if (emailSent)
        {
            quote.IsEmailSent = true;
            quote.EmailSentAt = DateTime.UtcNow;
            quote.EmailSentTo = dto.ToEmail;
            await _context.SaveChangesAsync();

            _logger.LogInformation("Quote email sent: {QuoteId} to {Email}", quote.Id, dto.ToEmail);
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

    private QuoteLineDto MapToQuoteLineDto(QuoteLine line)
    {
        return new QuoteLineDto(
            line.Id,
            line.LineNumber,
            line.ItemDescription,
            line.ProductGroupCode,    
            line.ProductGroupDescription, 
            line.ModelCode,          
            line.ModelDescription,     
            line.Qty,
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

    private QuoteListItemDto MapToQuoteListItemDto(Quote quote)
    {
        return new QuoteListItemDto(
            quote.Id,
            quote.QuoteNumber,
            quote.CustomerCode,
            quote.CustomerName,
            quote.ProductGroupDescription,
            quote.ModelDescription,
            quote.QuoteDate,
            quote.ValidUntil,
            quote.CurrencyCode,
            quote.TotalAmount,
            quote.Status,
            quote.IsConvertedToContract,
            quote.QuoteLines.Count,
            quote.CreatedAt
        );
    }
}