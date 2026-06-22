using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Domain.Enums;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;


namespace Renev.Api.Services;

public interface IQuoteService
{
    Task<QuoteDetailDto> CreateQuoteAsync(CreateQuoteDto dto, string userId);
    Task<QuoteDetailDto> GetQuoteByIdAsync(Guid quoteId);
    Task<QuoteSearchResultDto> SearchQuotesAsync(QuoteSearchFilterDto filter);
    Task<QuoteDetailDto> UpdateQuoteAsync(UpdateQuoteDto dto, string userId);
    Task<bool> DeleteQuoteAsync(Guid quoteId, string userId);
    Task<QuoteDetailDto> ChangeQuoteStatusAsync(ChangeQuoteStatusDto dto, string userId);

    // ✅ GÜNCELLENDİ: Hesaplama metodunun imzası, hem Create hem de Update DTO'ları 
    // ile çalışabilecek bir arayüz kullanacak şekilde değiştirilebilir
    // veya basitlik adına CreateQuoteDto'da kalabilir. Biz DTO'yu kullanmaya devam edelim.
    Task<QuoteCalculationDto> CalculateQuoteAsync(CreateQuoteDto dto);
    Task<string> GenerateQuoteNumberAsync();
    Task<bool> SendQuoteEmailAsync(SendQuoteEmailDto dto);
}

public class QuoteService : IQuoteService
{
    private readonly RenevDbContext _context;
    private readonly IEmailService _emailService; // Bu servisin güncellendiği varsayıldı
    private readonly IContractService _contractService; // ✅ YENİ: Sözleşme işlemleri için servisi enjekte ediyoruz
    private readonly INotificationService _notificationService;
    private readonly ILogger<QuoteService> _logger;
    private const decimal VAT_RATE_PERCENT = 20m;

    private static decimal GetMaintenanceRate(string? versionCode) => versionCode?.ToLowerInvariant() switch
    {
        "baslangic" => 0.50m,
        "standart"  => 0.35m,
        "ileri"     => 0.24m,
        "kurumsal"  => 0.24m,
        _           => 0m
    };

    public QuoteService(
      RenevDbContext context,
      IEmailService emailService,
      IContractService contractService,
      INotificationService notificationService,
      ILogger<QuoteService> logger)
    {
        _context = context;
        _emailService = emailService;
        _contractService = contractService;
        _notificationService = notificationService;
        _logger = logger;
    }
    // ✅ YENİ: Otomatik plan oluşturmayı kaldırıp sadece kaydetme metodunu kullanacağız
    private async Task SavePaymentPlanFromDtoAsync(Quote quote, List<CreatePaymentPlanItemDto> planItems)
    {
        // Eski mantıkta otomatik hesaplama vardı. Yeni mantıkta veriler front-end'den geliyor.
        foreach (var itemDto in planItems.OrderBy(p => p.InstallmentNumber))
        {
            var paymentItem = new PaymentPlanItem
            {
                QuoteId = quote.Id,
                InstallmentNumber = itemDto.InstallmentNumber,
                DueDate = itemDto.DueDate,
                Amount = itemDto.Amount,
                PaymentMethod = itemDto.PaymentMethod,
                Notes = itemDto.Notes,
                // FRONTEND'DEN GELEN TAM VERİYİ KAYDET
                CurrencyCode = itemDto.CurrencyCode,
                ExchangeRate = itemDto.ExchangeRate ?? 1m, // Null ise 1 al
                AmountInTRY = itemDto.AmountInTRY, // Frontend'in hesapladığı TL tutarı
                CreatedAt = DateTime.UtcNow.AddHours(3)
            };

            _context.PaymentPlanItems.Add(paymentItem);
        }
    }
    // ✅ TAMAMEN YENİLENDİ: CreateQuoteAsync
    public async Task<QuoteDetailDto> CreateQuoteAsync(CreateQuoteDto dto, string userId)
    {
        _logger.LogInformation("Creating quote for customer {CustomerCode}", dto.CustomerCode);

        var customer = await _context.Customers
          .FirstOrDefaultAsync(c => c.CurrAccCode == dto.CustomerCode && !c.IsDeleted);

        if (customer == null)
        {
            _logger.LogWarning("Customer not found: {CustomerCode}", dto.CustomerCode);
        }

        // 1. Hesaplama yap (Yeni CalculateQuoteAsync)
        // Dip iskonto DTO'dan geliyor (frontend'de 0)
        var calculation = await CalculateQuoteAsync(dto);
        var quoteNumber = await GenerateQuoteNumberAsync();

        // 2. Quote entity oluştur (Header toplamları artık hep TRY)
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
            // CurrencyCode ve TaxTypeCode kaldırıldı
            GrossAmount = calculation.GrossAmount, // TRY
            DiscountAmount = calculation.LineDiscountAmount + calculation.BottomDiscountAmount, // TRY
            NetAmount = calculation.NetAmount, // TRY
            VatAmount = calculation.VatAmount, // TRY
            TotalAmount = calculation.TotalAmount, // TRY
            DiscountTypeCode = dto.DiscountTypeCode,
            DiscountRate = dto.DiscountRate, // Dip iskonto
            IsDiscountPercentage = dto.IsDiscountPercentage,
            Description = dto.Description,
            Notes = dto.Notes,
            SoftwareVersionCode = dto.SoftwareVersionCode,
            CampaignDiscountAmount = dto.CampaignDiscountAmount,
            MonthlyMaintenanceFee = calculation.MonthlyMaintenanceFee,
            Status = QuoteStatus.Draft,
            CreatedBy = userId,
            CreatedAt = DateTime.UtcNow.AddHours(3)
        };

        // 3. Satırları ekle (Index kullanarak)
        for (int i = 0; i < dto.QuoteLines.Count; i++)
        {
            var lineDto = dto.QuoteLines[i];
            // itemDescription kaldırıldığı için index ile eşleştiriyoruz
            var lineCalculation = calculation.Lines[i];

            var quoteLine = new QuoteLine
            {
                QuoteId = quote.Id,
                LineNumber = i + 1,
                // ItemDescription ve LineDescription kaldırıldı
                ProductGroupCode = lineDto.ProductGroupCode,
                ProductGroupDescription = lineDto.ProductGroupDescription,
                ModelCode = lineDto.ModelCode,
                ModelDescription = lineDto.ModelDescription,
                Qty = lineDto.Qty,
                UnitPrice = lineDto.UnitPrice,
                NetPrice = lineDto.NetPrice, 
                DiscountRate = lineCalculation.DiscountRate, // Hesaplandı
                DiscountAmount = lineCalculation.DiscountAmount, // Hesaplandı
                LineAmount = lineCalculation.LineAmount, // Brüt (Satır P.B.)
                NetAmount = lineCalculation.NetAmount, // Net (Satır P.B.)
                VatRate = lineDto.VatRate,
                VatAmount = lineCalculation.VatAmount, // (Satır P.B.)
                TotalAmount = lineCalculation.TotalAmount, // (Satır P.B.)
                CurrencyCode = lineDto.CurrencyCode,
                ExchangeRate = lineDto.ExchangeRate, 
                TotalAmountInTRY = lineCalculation.TotalAmountInTRY, 
                CreatedAt = DateTime.UtcNow.AddHours(3)
      
      
            };
            quote.QuoteLines.Add(quoteLine);
        }

        // 4. Ödeme Planı Oluştur
        if (dto.PaymentPlanItems != null && dto.PaymentPlanItems.Any())
        {
            // Artık SavePaymentPlanFromDtoAsync'i çağırıyoruz
            await SavePaymentPlanFromDtoAsync(quote, dto.PaymentPlanItems);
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
                .Include(q => q.PaymentPlanItems) // YENİ: Ödeme planını dahil et
                .FirstOrDefaultAsync(q => q.Id == quoteId && !q.IsDeleted);

        if (quote == null)
        {
            throw new KeyNotFoundException($"Teklif bulunamadı: {quoteId}");
        }

        // Kullanıcı adlarını çek (Bu kısım aynı kalabilir)
        string? createdByName = await GetUserNameAsync(quote.CreatedBy);
        string? updatedByName = await GetUserNameAsync(quote.UpdatedBy);
        string? salesManagerApprovedByName = await GetUserNameAsync(quote.SalesManagerApprovedBy);
        string? ownerApprovedByName = await GetUserNameAsync(quote.OwnerApprovedBy);
        string? rejectedByName = await GetUserNameAsync(quote.RejectedBy);

        // ✅ YENİ: DTO constructor'ı yeni Dtos.cs tanımına göre güncellendi
        return new QuoteDetailDto(
      quote.Id,
      quote.QuoteNumber,
      quote.CustomerId,
      quote.CustomerCode,
      quote.CustomerName,
      quote.Customer?.Email, // ✅ YENİ: Müşteri Email'i
      quote.ProductGroupCode,
      quote.ProductGroupDescription,
      quote.ModelCode,
      quote.ModelDescription,
      quote.QuoteDate,
      quote.ValidUntil,
// CurrencyCode ve TaxTypeCode kaldırıldı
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
      quote.QuoteLines.Select(MapToQuoteLineDto).ToList(),
  //  Ödeme planı DTO'ya maplendi
  quote.PaymentPlanItems.OrderBy(p => p.InstallmentNumber).Select(p => new PaymentPlanItemDto(
                p.Id,
                p.InstallmentNumber,
                p.DueDate,
                p.Amount,
                p.PaymentMethod,
                p.Notes,
                p.CurrencyCode,
                p.ExchangeRate,
                p.AmountInTRY
            )).ToList(),
      quote.RevisionNote,
      quote.SoftwareVersionCode,
      quote.CampaignDiscountAmount,
      quote.MonthlyMaintenanceFee
    );
    }

    // SearchQuotesAsync (Bu metod DTO'lar değiştiği için güncellenmeli)
    public async Task<QuoteSearchResultDto> SearchQuotesAsync(QuoteSearchFilterDto filter)
    {
        // ... (query ve filtreleme mantığı aynı kalabilir) ...
        var query = _context.Quotes
      .Where(q => !q.IsDeleted)
      .AsQueryable();

        if (!string.IsNullOrWhiteSpace(filter.SearchTerm))
        {
            var term = filter.SearchTerm.ToLower();
            query = query.Where(q => 
                (q.QuoteNumber != null && q.QuoteNumber.Contains(term)) ||
                (q.CustomerCode != null && q.CustomerCode.ToLower().Contains(term)) ||
                (q.CustomerName != null && q.CustomerName.ToLower().Contains(term))
            );
        }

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
          .Select(q => new QuoteListItemDto(
              q.Id,
              q.QuoteNumber,
              q.CustomerCode,
              q.CustomerName,
              q.ProductGroupDescription,
              q.ModelDescription,
              q.QuoteDate,
              q.ValidUntil,
              q.TotalAmount,
              q.Status,
              q.IsConvertedToContract,
              q.ContractId,
              q.QuoteLines.Count,
              q.CreatedAt
          ))
          .ToListAsync();

        var quoteDtos = quotes;

        return new QuoteSearchResultDto(
          quoteDtos,
          totalCount,
          filter.Skip,
          filter.Take,
          totalCount > filter.Skip + filter.Take
        );
    }

    // ✅ TAMAMEN YENİLENDİ: UpdateQuoteAsync
    public async Task<QuoteDetailDto> UpdateQuoteAsync(UpdateQuoteDto dto, string userId)
    {
        var quote = await _context.Quotes

                .FirstOrDefaultAsync(q => q.Id == dto.Id && !q.IsDeleted);

        if (quote == null)
        {
            throw new KeyNotFoundException($"Teklif bulunamadı: {dto.Id}");
        }

        // Revize akışı: ConvertedToContract statüsündeki teklif, 
        // bağlı sözleşmeden revize isteği geldiğinde düzenlenebilir olmalı
        bool isRevisionEdit = quote.Status == QuoteStatus.ConvertedToContract 
                              && !string.IsNullOrEmpty(quote.RevisionNote);
        
        if (quote.Status != QuoteStatus.Draft && !isRevisionEdit)
        {
            throw new InvalidOperationException($"Sadece taslak teklifler düzenlenebilir. Mevcut durum: {quote.Status}");
        }

        // Revize akışında düzenleme yapılıyorsa, statüyü Draft'a çek
        if (isRevisionEdit)
        {
            quote.Status = QuoteStatus.Draft;
        }

        await _context.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM [PaymentPlanItems] WHERE [QuoteId] = {dto.Id}");
        await _context.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM [QuoteLines] WHERE [QuoteId] = {dto.Id}");

        // 2. Hesaplamayı yeniden yap
        // UpdateQuoteDto'yu CreateQuoteDto'ya çevir (imzalar aynı)
        var createDto = new CreateQuoteDto(
            dto.CustomerCode,
            dto.CustomerName,
            dto.ProductGroupCode,
            dto.ProductGroupDescription,
            dto.ModelCode,
            dto.ModelDescription,
            dto.QuoteDate,
            dto.ValidUntil,
            dto.DiscountTypeCode,
            dto.DiscountRate,
            dto.IsDiscountPercentage,
            dto.Description,
            dto.Notes,
            dto.QuoteLines,
            dto.PaymentPlanItems,
            dto.SoftwareVersionCode,
            dto.CampaignDiscountAmount
        );
        var calculation = await CalculateQuoteAsync(createDto);

        // 3. Header'ı güncelle (Müşteri bilgileri güncellenmez)
        quote.ProductGroupCode = dto.ProductGroupCode;
        quote.ProductGroupDescription = dto.ProductGroupDescription;
        quote.ModelCode = dto.ModelCode;
        quote.ModelDescription = dto.ModelDescription;
        quote.QuoteDate = dto.QuoteDate;
        quote.ValidUntil = dto.ValidUntil;
        // TaxTypeCode ve CurrencyCode kaldırıldı
        quote.DiscountTypeCode = dto.DiscountTypeCode;
        quote.DiscountRate = dto.DiscountRate;
        quote.IsDiscountPercentage = dto.IsDiscountPercentage;
        quote.Description = dto.Description;
        quote.Notes = dto.Notes;
        quote.SoftwareVersionCode = dto.SoftwareVersionCode;
        quote.CampaignDiscountAmount = dto.CampaignDiscountAmount;
        // Hesaplanan TRY Toplamları
        quote.GrossAmount = calculation.GrossAmount;
        quote.DiscountAmount = calculation.LineDiscountAmount + calculation.BottomDiscountAmount;
        quote.NetAmount = calculation.NetAmount;
        quote.VatAmount = calculation.VatAmount;
        quote.TotalAmount = calculation.TotalAmount;
        quote.MonthlyMaintenanceFee = calculation.MonthlyMaintenanceFee;
        quote.UpdatedAt = DateTime.UtcNow.AddHours(3);
        quote.UpdatedBy = userId;

        // 4. Yeni satırları ekle (Create ile aynı mantık)
        for (int i = 0; i < dto.QuoteLines.Count; i++)
        {
            var lineDto = dto.QuoteLines[i];
            var lineCalculation = calculation.Lines[i];

            var quoteLine = new QuoteLine
            {
                QuoteId = quote.Id,
                LineNumber = i + 1,
                ProductGroupCode = lineDto.ProductGroupCode,
                ProductGroupDescription = lineDto.ProductGroupDescription,
                ModelCode = lineDto.ModelCode,
                ModelDescription = lineDto.ModelDescription,
                Qty = lineDto.Qty,
                UnitPrice = lineDto.UnitPrice,
                NetPrice = lineDto.NetPrice,
                DiscountRate = lineCalculation.DiscountRate,
                DiscountAmount = lineCalculation.DiscountAmount,
                LineAmount = lineCalculation.LineAmount,
                NetAmount = lineCalculation.NetAmount,
                VatRate = lineDto.VatRate,
                VatAmount = lineCalculation.VatAmount,
                TotalAmount = lineCalculation.TotalAmount,
                CurrencyCode = lineDto.CurrencyCode,
                ExchangeRate = lineDto.ExchangeRate,
                TotalAmountInTRY = lineCalculation.TotalAmountInTRY,
                CreatedAt = DateTime.UtcNow.AddHours(3)
            };
            _context.QuoteLines.Add(quoteLine);
        }

        if (dto.PaymentPlanItems != null && dto.PaymentPlanItems.Any())
        {
            // UpdateQuoteDto'nun PaymentPlanItems alanı CreateQuoteDto ile aynı olmalı.
            await SavePaymentPlanFromDtoAsync(quote, dto.PaymentPlanItems);
        }

        await _context.SaveChangesAsync();
        _logger.LogInformation("Quote updated: {QuoteId}", quote.Id);
        return await GetQuoteByIdAsync(quote.Id);
    }

    // DeleteQuoteAsync (Değişiklik yok, aynı kalabilir)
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
        quote.DeletedAt = DateTime.UtcNow.AddHours(3);
        quote.UpdatedBy = userId;

        await _context.SaveChangesAsync();
        _logger.LogInformation("Quote deleted: {QuoteId}", quoteId);
        return true;
    }

    // ChangeQuoteStatusAsync (Değişiklik yok, aynı kalabilir)
    public async Task<QuoteDetailDto> ChangeQuoteStatusAsync(ChangeQuoteStatusDto dto, string userId)
    {
        // ... (Mevcut kodunuz bu kısım için yeterli) ...
        var quote = await _context.Quotes
      .Include(q => q.QuoteLines)
      .FirstOrDefaultAsync(q => q.Id == dto.QuoteId && !q.IsDeleted);

        if (quote == null)
        {
            throw new KeyNotFoundException($"Teklif bulunamadı: {dto.QuoteId}");
        }

        var oldStatus = quote.Status;
        quote.Status = dto.NewStatus;
        quote.UpdatedAt = DateTime.UtcNow.AddHours(3);
        quote.UpdatedBy = userId;

        // Durum bazlı işlemler
        switch (dto.NewStatus)
        {
            case QuoteStatus.PendingSalesManager:
                // Satış müdürüne gönderildi
                break;

            case QuoteStatus.PendingOwner:
                // Satış müdürü onayladı
                quote.SalesManagerApprovedAt = DateTime.UtcNow.AddHours(3);
                quote.SalesManagerApprovedBy = userId;
                break;

            case QuoteStatus.Approved:
                // İşletme sahibi onayladı
                quote.OwnerApprovedAt = DateTime.UtcNow.AddHours(3);
                quote.OwnerApprovedBy = userId;
                // RevisionNote korunuyor - geçmiş revizelerin görünmesi için temizlenmeyecek

                if (quote.IsConvertedToContract && quote.ContractId.HasValue)
                {
                    // ===== SYNC & LOCK: Mevcut Sözleşmeyi Güncelle =====
                    // Bu teklif daha önce sözleşmeye çevrilmişti ve revizyon istenmiş
                    // Yeni onaylı satırları/toplamları mevcut sözleşmeye senkronize et
                    var existingContract = await _context.CustomerContracts
                        .Include(c => c.ContractLines)
                        .FirstOrDefaultAsync(c => c.Id == quote.ContractId && !c.IsDeleted);

                    if (existingContract != null && existingContract.Status == ContractStatus.RevisionRequested)
                    {
                        // Sözleşme header toplamlarını güncelle
                        existingContract.GrossAmount = quote.GrossAmount;
                        existingContract.DiscountAmount = quote.DiscountAmount;
                        existingContract.NetAmount = quote.NetAmount;
                        existingContract.VatAmount = quote.VatAmount;
                        existingContract.TotalAmount = quote.TotalAmount;
                        existingContract.DiscountRate = quote.DiscountRate;
                        existingContract.DiscountTypeCode = quote.DiscountTypeCode;
                        existingContract.IsDiscountPercentage = quote.IsDiscountPercentage;
                        existingContract.Description = quote.Description;
                        existingContract.RevisionNote = null;
                        existingContract.UpdatedAt = DateTime.UtcNow.AddHours(3);
                        existingContract.UpdatedBy = userId;

                        // UNIQUE CONSTRAINT veya DbUpdateConcurrencyException hatasını önlemek için doğrudan veritabanından siliyoruz.
                        await _context.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM [CustomerContractLines] WHERE [ContractId] = {existingContract.Id}");
                        // Change Tracker'dan temizle (Detach) ki EF, zaten silinmiş satırları `SaveChanges` sırasında silmeye çalışıp hata vermesin.
                        foreach(var cl in existingContract.ContractLines.ToList())
                        {
                            _context.Entry(cl).State = EntityState.Detached;
                        }
                        existingContract.ContractLines.Clear();

                        int lineNum = 1;
                        foreach (var ql in quote.QuoteLines)
                        {
                            var newContractLine = new CustomerContractLine
                            {
                                ContractId = existingContract.Id,
                                LineNumber = lineNum++,
                                ItemDescription = $"{ql.ProductGroupDescription} - {ql.ModelDescription}",
                                ProductGroupCode = ql.ProductGroupCode,
                                ProductGroupDescription = ql.ProductGroupDescription,
                                ModelCode = ql.ModelCode,
                                ModelDescription = ql.ModelDescription,
                                Qty = ql.Qty,
                                RemainingQty = ql.Qty,
                                UsedQty = 0,
                                UnitPrice = ql.UnitPrice,
                                DiscountRate = ql.DiscountRate,
                                DiscountAmount = ql.DiscountAmount,
                                LineAmount = ql.LineAmount,
                                NetAmount = ql.NetAmount,
                                VatRate = ql.VatRate,
                                VatAmount = ql.VatAmount,
                                TotalAmount = ql.TotalAmount,
                                CreatedAt = DateTime.UtcNow.AddHours(3)
                            };
                            _context.CustomerContractLines.Add(newContractLine);
                        }

                        existingContract.Status = ContractStatus.Pending;

                        // ✅ Teklif alanlarını doğru set et
                        quote.Status = QuoteStatus.ConvertedToContract;
                        quote.IsConvertedToContract = true;
                        quote.ContractId = existingContract.Id;

                        _context.RevisionHistories.Add(new RevisionHistory
                        {
                            EntityId = existingContract.Id,
                            EntityType = "ContractSynced",
                            RevisionNote = $"Teklif yeniden onaylandı, sözleşme senkronize edildi.",
                            RequestedBy = userId,
                            CreatedAt = DateTime.UtcNow.AddHours(3)
                        });

                        _logger.LogInformation(
                            "Contract {ContractId} synced from re-approved Quote {QuoteId}. Status -> Pending.",
                            existingContract.Id, quote.Id);

                        try
                        {
                            if (!string.IsNullOrEmpty(existingContract.CreatedBy))
                            {
                                var deepLink = $"/contracts/{existingContract.Id}";
                                await _notificationService.CreateNotificationAsync(
                                    existingContract.CreatedBy,
                                    "Sözleşme Güncellendi",
                                    $"'{existingContract.ContractNumber}' ({existingContract.CustomerName}) sözleşmesi, teklif revizyonu sonrası otomatik güncellendi. Ödeme evrakı girebilirsiniz.",
                                    deepLink
                                );
                            }
                        }
                        catch (Exception notifEx)
                        {
                            _logger.LogWarning(notifEx, "Contract sync notification failed for {ContractId}", existingContract.Id);
                        }
                    }
                    else if (existingContract != null)
                    {
                        // Sözleşme RevisionRequested dışında bir durumda — yine de teklif durumunu düzelt
                        quote.Status = QuoteStatus.ConvertedToContract;
                        quote.IsConvertedToContract = true;
                        quote.ContractId = existingContract.Id;
                        _logger.LogWarning(
                            "Contract {ContractId} was not in RevisionRequested state (was {Status}). Quote status corrected to ConvertedToContract.",
                            existingContract.Id, existingContract.Status);
                    }
                }
                else if (!quote.IsConvertedToContract)
                {
                    // ===== YENİ SÖZLEŞME OLUŞTURma (İlk onay) =====
                    // Önce quote değişikliklerini kaydet, sonra sözleşme oluştur
                    await _context.SaveChangesAsync();

                    var contractDto = new ConvertQuoteToContractDto(
                        quote.Id,
                        null, // StartDate varsayılan
                        null, // EndDate varsayılan
                        null  // Notes
                    );
                    await _contractService.CreateContractFromQuoteAsync(contractDto, userId);
                    // Bu path için erken çıkıyoruz, alttaki SaveChanges gereksiz
                    return await GetQuoteByIdAsync(dto.QuoteId);
                }
                break;


            case QuoteStatus.Draft:
                // ✅ YENİ: Revize işlemi
                // Eğer sözleşmeye çevrilmişse ve revize (Draft) isteniyorsa,
                // Sözleşmenin ödemesi yoksa sözleşmeyi sil.
                if (quote.IsConvertedToContract && quote.ContractId.HasValue)
                {
                    // Sözleşmeyi silmeyi dene (ContractService içinde ödeme kontrolü var)
                    // DeleteContractAsync metodu quote.Status'u Approved'e çekiyor,
                    // ama biz burada tekrar Draft yapacağız.
                    await _contractService.DeleteContractAsync(quote.ContractId.Value, userId);

                    // DeleteContractAsync quote'u güncelledi, tekrar Draft'a çekiyoruz
                    quote.Status = QuoteStatus.Draft;
                    quote.IsConvertedToContract = false;
                    quote.ContractId = null;
                }
                break;

            case QuoteStatus.Rejected:
                quote.RejectedAt = DateTime.UtcNow.AddHours(3);
                quote.RejectedBy = userId;
                quote.RejectionReason = dto.Reason;
                // Red durumunda da sözleşme varsa iptal edilmeli mi? İş kuralına göre değişir.
                // Şimdilik sadece revize (Draft) durumunda silme yapıyoruz.
                break;

            case QuoteStatus.Cancelled:
                quote.RejectedAt = DateTime.UtcNow.AddHours(3);
                quote.RejectedBy = userId;
                quote.RejectionReason = dto.Reason ?? "İptal edildi";
                
                // İptal durumunda da sözleşme varsa silinmeli
                if (quote.IsConvertedToContract && quote.ContractId.HasValue)
                {
                     await _contractService.DeleteContractAsync(quote.ContractId.Value, userId);
                     quote.Status = QuoteStatus.Cancelled;
                     quote.IsConvertedToContract = false;
                     quote.ContractId = null;
                }
                break;
        }

        await _context.SaveChangesAsync();

        _logger.LogInformation("Quote status changed: {QuoteId} from {OldStatus} to {NewStatus}",
          quote.Id, oldStatus, dto.NewStatus);

        return await GetQuoteByIdAsync(quote.Id);
    }

    // ✅ TAMAMEN YENİLENDİ: CalculateQuoteAsync
    public async Task<QuoteCalculationDto> CalculateQuoteAsync(CreateQuoteDto dto)
    {
        // Tüm toplamlar TL üzerinden hesaplanacak
        decimal totalGrossAmountTRY = 0;
        decimal totalLineDiscountAmountTRY = 0;
        decimal totalNetAmountTRY = 0;
        decimal totalVatAmountTRY = 0;
        decimal totalAmountTRY = 0;

        var lineCalculations = new List<QuoteLineCalculationDto>();

        foreach (var line in dto.QuoteLines)
        {
            // 1. Satırın kendi para birimindeki değerleri
            var lineAmount = line.Qty * line.UnitPrice; // Brüt
            var lineNetAmount = line.Qty * line.NetPrice; // Net (İskontolu)

            // İskonto oranını ve tutarını hesapla
            var lineDiscountAmount = lineAmount - lineNetAmount;
            var lineDiscountRate = (line.UnitPrice > 0 && line.NetPrice < line.UnitPrice)
                ? ((line.UnitPrice - line.NetPrice) / line.UnitPrice) * 100
                : 0;

            var lineVatAmount = lineNetAmount * (line.VatRate / 100);
            var lineTotalAmount = lineNetAmount + lineVatAmount;

            // 2. TL Karşılıklarını Hesapla
            var exchangeRate = (line.CurrencyCode == "TRY" || !line.ExchangeRate.HasValue || line.ExchangeRate.Value <= 0)
                ? 1m
                : line.ExchangeRate.Value;

            var lineGrossAmountTRY = lineAmount * exchangeRate;
            var lineDiscountAmountTRY = lineDiscountAmount * exchangeRate;
            var lineNetAmountTRY = lineNetAmount * exchangeRate;
            var lineVatAmountTRY = lineVatAmount * exchangeRate;
            var lineTotalAmountTRY = lineTotalAmount * exchangeRate;

            // 3. Header toplamlarına (TRY) ekle
            totalGrossAmountTRY += lineGrossAmountTRY;
            totalLineDiscountAmountTRY += lineDiscountAmountTRY;
            totalNetAmountTRY += lineNetAmountTRY;
            totalVatAmountTRY += lineVatAmountTRY;
            totalAmountTRY += lineTotalAmountTRY;

            lineCalculations.Add(new QuoteLineCalculationDto(
              line.Qty,
              line.UnitPrice,
                      line.NetPrice, // ✅ YENİ
                      lineAmount,
              lineDiscountRate, // Hesaplandı
                      lineDiscountAmount, // Hesaplandı
                      lineNetAmount,
              line.VatRate,
              lineVatAmount,
              lineTotalAmount,
                      line.CurrencyCode, // ✅ YENİ
                      line.ExchangeRate, // ✅ YENİ
                      lineTotalAmountTRY // ✅ YENİ
                  ));
        }

        // 4. Dip İskonto (Bottom Discount)
        // Dip iskonto KDV'den ÖNCE uygulanır (Ara Toplam üzerinden)
        decimal bottomDiscountAmountTRY = 0;
        var subTotalTRY = totalNetAmountTRY; // Dip iskonto öncesi Net Tutar

        if (dto.DiscountRate > 0)
        {
            if (dto.IsDiscountPercentage)
            {
                bottomDiscountAmountTRY = subTotalTRY * (dto.DiscountRate / 100);
            }
            else
            {
                bottomDiscountAmountTRY = dto.DiscountRate; // Tutar bazlı indirim (TRY olmalı)
            }
        }

        // 5. Dip İskonto sonrası KDV'yi ve Toplamları Yeniden Hesapla
        // KDV Dahil sisteminde, KDV'yi net tutardan ayırmak gerekir.
        // Frontend'de KDV'nin lineNetAmount üzerinden hesaplandığı varsayıldı (%20 Dahil)
        // Bu yüzden KDV'yi yeniden hesaplamaya GEREK YOK. 
        // Frontend (ve bu kod) KDV'yi zaten NetPrice (iskontolu fiyat) üzerinden hesaplıyor.

        // Frontend'deki mantık: Dip iskonto (şimdilik 0) satırlara yansıtılmıyor.
        // Bu nedenle, KDV hesaplaması dip iskontodan etkilenmiyor.
        // totalVatAmountTRY zaten doğru.

        var finalNetAmountTRY = totalNetAmountTRY - bottomDiscountAmountTRY;
        var finalTotalAmountTRY = finalNetAmountTRY + totalVatAmountTRY;

        // 6. Aylık bakım ücreti
        var maintenanceRate = GetMaintenanceRate(dto.SoftwareVersionCode);
        var baseForMaintenance = Math.Max(0m, totalGrossAmountTRY - dto.CampaignDiscountAmount);
        var monthlyMaintenanceFee = baseForMaintenance * maintenanceRate / 12m;

        return new QuoteCalculationDto(
          totalGrossAmountTRY,
          totalLineDiscountAmountTRY,
          subTotalTRY,
          bottomDiscountAmountTRY,
          finalNetAmountTRY,
          totalVatAmountTRY,
          finalTotalAmountTRY,
          monthlyMaintenanceFee,
          lineCalculations
        );
    }


    // GenerateQuoteNumberAsync (Değişiklik yok, aynı kalabilir)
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

    // ✅ GÜNCELLENDİ: SendQuoteEmailAsync
    public async Task<bool> SendQuoteEmailAsync(SendQuoteEmailDto dto)
    {
        var quote = await _context.Quotes
          .Include(q => q.QuoteLines)
          .Include(q => q.Customer)
                .Include(q => q.PaymentPlanItems) // ✅ YENİ
                .FirstOrDefaultAsync(q => q.Id == dto.QuoteId && !q.IsDeleted);

        if (quote == null)
        {
            throw new KeyNotFoundException($"Teklif bulunamadı: {dto.QuoteId}");
        }

        // Email gönderimi
        // ✅ YENİ: includePaymentPlan parametresi eklendi
        var emailSent = await _emailService.SendQuoteEmailAsync(
            quote,
            dto.ToEmail,
            dto.Subject,
            dto.CustomMessage,
            dto.IncludePaymentPlan
        );

        if (emailSent)
        {
            quote.IsEmailSent = true;
            quote.EmailSentAt = DateTime.UtcNow.AddHours(3);
            quote.EmailSentTo = dto.ToEmail;
            await _context.SaveChangesAsync();

            _logger.LogInformation("Quote email sent: {QuoteId} to {Email}", quote.Id, dto.ToEmail);
        }

        return emailSent;
    }

    // ==================== HELPER METHODS ====================

    // GetUserNameAsync (Değişiklik yok)
    private async Task<string?> GetUserNameAsync(string? userId)
    {
        if (string.IsNullOrEmpty(userId)) return null;

        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id.ToString() == userId);
        return user?.UserName ?? userId;
    }

    // ✅ GÜNCELLENDİ: MapToQuoteLineDto
    private QuoteLineDto MapToQuoteLineDto(QuoteLine line)
    {
        return new QuoteLineDto(
          line.Id,
          line.LineNumber,
    // ItemDescription kaldırıldı
                line.ProductGroupCode,
          line.ProductGroupDescription,
          line.ModelCode,
          line.ModelDescription,
          line.Qty,
          line.UnitPrice,
                line.NetPrice, // ✅ YENİ
                line.DiscountRate,
          line.DiscountAmount,
          line.LineAmount,
          line.NetAmount,
          line.VatRate,
          line.VatAmount,
          line.TotalAmount,
                line.CurrencyCode, // ✅ YENİ
                line.ExchangeRate, // ✅ YENİ
                line.TotalAmountInTRY // ✅ YENİ
                                      // LineDescription kaldırıldı
            );
    }

    // ✅ GÜNCELLENDİ: MapToQuoteListItemDto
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
    // CurrencyCode kaldırıldı
                quote.TotalAmount, // Bu zaten TRY
                quote.Status,
          quote.IsConvertedToContract,
          quote.ContractId,
          quote.QuoteLines.Count,
          quote.CreatedAt
        );
    }

  
 
}