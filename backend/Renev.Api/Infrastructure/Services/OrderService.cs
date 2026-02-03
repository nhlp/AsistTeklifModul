using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Domain.Enums;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Integration.NebimV3.Models;
using System.Globalization;
using System.Text.Json;

namespace Renev.Api.Services;

public class OrderService : IOrderService
{
    private readonly RenevDbContext _context;
    private readonly INebimV3Service _nebimService;
    private readonly ILogger<OrderService> _logger;

    public OrderService(
        RenevDbContext context,
        INebimV3Service nebimService,
        ILogger<OrderService> logger)
    {
        _context = context;
        _nebimService = nebimService;
        _logger = logger;
    }

    public async Task<OrderDetailDto> CreateOrderAsync(CreateOrderDto dto, string userId)
    {
        _logger.LogInformation("Creating order for customer {CustomerCode}", dto.CustomerCode);

        // 1. Validation - Müşteri kontrolü
        Customer? customer = null;
        if (!string.IsNullOrEmpty(dto.CustomerCode))
        {
            customer = await _context.Customers
                .FirstOrDefaultAsync(c => c.CurrAccCode == dto.CustomerCode && !c.IsDeleted);

        if (customer == null)
        {
            _logger.LogWarning("Customer not found in local DB: {CustomerCode}. Creating local copy...", dto.CustomerCode);
            
            customer = new Customer
            {
                Id = Guid.NewGuid(),
                CurrAccCode = dto.CustomerCode,
                CurrAccDescription = !string.IsNullOrEmpty(dto.CustomerName) ? dto.CustomerName : dto.CustomerCode,
                CustomerType = CustomerTypeCode.ToptanMusteri, // Varsayılan
                CreatedAt = DateTime.UtcNow.AddHours(3),
                IsActive = true,
                IsSyncedWithNebim = true // Zaten Nebim'den geldiği varsayılıyor
            };
            
            _context.Customers.Add(customer);
            await _context.SaveChangesAsync();
        }
        }


        // 1.1 SÖZLEŞME Validasyonu ve Miktar Kontrolü
        if (dto.ContractId.HasValue)
        {
            var contract = await _context.CustomerContracts
                .Include(c => c.ContractLines)
                .Include(c => c.PaymentDocuments)
                .FirstOrDefaultAsync(c => c.Id == dto.ContractId.Value && !c.IsDeleted);

            if (contract == null)
                throw new InvalidOperationException($"Seçilen sözleşme bulunamadı: {dto.ContractId}");

            if (contract.Status != ContractStatus.Active && contract.Status != ContractStatus.Completed) 
            {
                 if (contract.Status == ContractStatus.Pending)
                    throw new InvalidOperationException($"Sözleşme henüz aktif değil (Ödeme veya onay bekleniyor). Sözleşme No: {contract.ContractNumber}");
            }

            bool hasPayment = contract.PaymentDocuments.Any(p => !p.IsDeleted);
            if (!hasPayment) 
            {
                throw new InvalidOperationException($"Sözleşmeye ait ödeme evrakı bulunamadığı için sipariş oluşturulamaz. Sözleşme No: {contract.ContractNumber}");
            }
            
            // Satır Validasyonları
            foreach (var orderLine in dto.OrderLines)
            {
                // A. SÖZLEŞME KONTROLÜ
                var contractLine = contract.ContractLines
                    .FirstOrDefault(cl => cl.ModelCode == orderLine.ItemCode || cl.ProductGroupCode == orderLine.ItemCode); 
                
                if (contractLine != null)
                {
                    // YENİ: Aşım Kontrolü ve Aksiyon Yönetimi
                    if (contractLine.RemainingQty < orderLine.Qty)
                    {
                        var excessQty = orderLine.Qty - contractLine.RemainingQty;

                        if (dto.OverLimitAction == OrderOverLimitAction.None)
                        {
                             throw new InvalidOperationException(
                                $"Sipariş miktarı sözleşme limitini aşıyor! Ürün: {orderLine.ItemCode}, " +
                                $"Talep: {orderLine.Qty}, Kalan: {contractLine.RemainingQty}. " +
                                $"Aksiyon seçiniz: Münferit Satış veya Konsinye Beklet.");
                        }
                        else if (dto.OverLimitAction == OrderOverLimitAction.SeparateSale)
                        {
                            // MÜNFERİT SATIŞ:
                            // Kalanı tüket, üstüne dokunma (veya hepsini ayrı sat - burada kalanı tüketiyoruz)
                            _logger.LogWarning("Order Over Limit (SeparateSale): Item {ItemCode} exceeded by {Excess}. Using remaining {Remaining}.", 
                                orderLine.ItemCode, excessQty, contractLine.RemainingQty);

                            // Sözleşmeden düşülecek miktar = Kalan (Tamamını bitiriyoruz)
                            contractLine.UsedQty += contractLine.RemainingQty;
                            contractLine.RemainingQty = 0; 
                            // OrderLine'a özel bir işaret koymuyoruz, çünkü Header bazlı çalışıyoruz. 
                            // Raporlamada "Sözleşme Dışı" ayrımı istenirse buraya OrderLine.IsOutOfContract gibi bir alan eklenebilir.
                        }
                        else if (dto.OverLimitAction == OrderOverLimitAction.WaitConsignment)
                        {
                            // KONSİNYE BEKLET:
                            // Sözleşmeden HİÇBİR ŞEY düşme. Sipariş "PendingContract" olacak.
                            _logger.LogWarning("Order Over Limit (WaitConsignment): Item {ItemCode}. Marking order as PendingContract.", orderLine.ItemCode);
                            // Stok/Sözleşme güncellemesi yapma (break veya continue ile diğer kontrollere geç)
                            // Aşağıdaki "contractLine.UsedQty" güncellemesini atlamalıyız.
                            continue; 
                        }
                    }
                    else
                    {
                        // Normal akış: Limiti aşmıyor
                        contractLine.UsedQty += orderLine.Qty;
                        contractLine.RemainingQty -= orderLine.Qty;
                    }
                    
                    contractLine.UpdatedAt = DateTime.UtcNow.AddHours(3);
                }
                else
                {
                   // Sözleşmede hiç yoksa -> Münferit Satış gibi davran
                   // Veya WaitConsignment ise yine PendingContract
                   if (dto.OverLimitAction == OrderOverLimitAction.WaitConsignment)
                   {
                        _logger.LogWarning("Item {ItemCode} not in contract. Marking order as PendingContract.", orderLine.ItemCode);
                        continue;
                   }
                   
                   _logger.LogWarning("Sipariş edilen ürün sözleşmede bulunamadı: {ItemCode}. Münferit işlem görülecek.", orderLine.ItemCode);
                }

                // B. NEBİM STOK KONTROLÜ (Anlık)
                // "Veri Kaynağı: Sipariş girişi sırasında güncel stok ... doğrudan Nebim V3 ERP üzerinden çekilir."
                try 
                {
                    // FIX: Seri numarası (LotCode) kontrolü eklendi
                    var stockResult = await _nebimService.GetProductStockAsync(orderLine.ItemCode, orderLine.ColorCode, orderLine.ItemDim1Code, dto.WarehouseCode, orderLine.LotCode);
                    // Hata kontrolü
                    if (stockResult.Success && stockResult.AvailableStock < (double)orderLine.Qty)
                    {
                         // "Hata Yönetimi: Eğer bir aşım veya hata tespit edilirse sistem uyarı verir."
                         throw new InvalidOperationException(
                            $"Yetersiz Stok (Nebim)! Ürün: {orderLine.ItemCode}, Talep: {orderLine.Qty}, " +
                            $"Mevcut: {stockResult.AvailableStock}, Rezerve: {stockResult.ReservedStock}");
                    }
                }
                catch (Exception ex)
                {
                    // Stok servisi hatası siparişi engellemeli mi?
                    // "Görünürlük: Sipariş ekranında sadece ödeme evrakı girilmiş ... (Stok kontrolü)"
                    // Evet, anlık kontrol denmiş. Logger'a yazıp devam edebilir veya engelleyebiliriz.
                    // Şimdilik kritik hata olarak ele alıyoruz.
                    _logger.LogError(ex, "Nebim Stock Check Failed for {ItemCode}", orderLine.ItemCode);
                    if (ex is InvalidOperationException) throw; // Kendi fırlattığımız stok hatası
                }
            }
        }
        else
        {
              throw new InvalidOperationException("Sipariş oluşturmak için bir sözleşme seçilmelidir.");
        }

        // 2. Hesaplama yap
        var calculation = await CalculateOrderAsync(dto);

        // 3. Order entity oluştur
        var order = new Order
        {
            // FIX: Benzersiz bir geçici numara veriyoruz (Unique Index hatasını önlemek için)
            OrderNumber = $"TMP-{Guid.NewGuid().ToString("N").Substring(0, 8).ToUpper()}",
            CustomerId = customer?.Id,
            CustomerCode = dto.CustomerCode,
            CustomerName = dto.CustomerName,
            OrderDate = dto.OrderDate,
            DeliveryDate = dto.DeliveryDate,
            OfficeCode = dto.OfficeCode,
            WarehouseCode = dto.WarehouseCode,
            DeliveryCompanyCode = dto.DeliveryCompanyCode,
            ShipmentMethod = dto.ShipmentMethod,
            RoundsmanCode = dto.RoundsmanCode,
            TaxTypeCode = dto.TaxTypeCode,
            CurrencyCode = dto.CurrencyCode,

            // Hesaplanan tutarlar
            GrossAmount = calculation.GrossAmount,
            DiscountAmount = calculation.LineDiscountAmount + calculation.BottomDiscountAmount,
            NetAmount = calculation.NetAmount,
            VatAmount = calculation.VatAmount,
            TotalAmount = calculation.TotalAmount,

            // Dip iskonto
            DiscountTypeCode = dto.DiscountTypeCode,
            DiscountRate = dto.DiscountRate,
            IsDiscountPercentage = dto.IsDiscountPercentage,

            Description = dto.Description,
            Status = dto.OverLimitAction == OrderOverLimitAction.WaitConsignment ? OrderStatus.PendingContract : OrderStatus.Pending,
            IsCompleted = false,

            //  Sözleşme referansları
            ContractId = dto.ContractId,
            ContractNumber = dto.ContractNumber,


            CreatedBy = userId,
            CreatedAt = DateTime.UtcNow.AddHours(3),

            NebimModelType = dto.NebimModelType, // 5 veya 11
            CustomerWarehouseCode = dto.CustomerWarehouseCode, // Model 11 için
            IsCreditSale = dto.IsCreditSale
        };

        // 4. Satırları ekle
        int lineNumber = 1;
        foreach (var lineDto in dto.OrderLines)
        {
            var lineCalculation = calculation.Lines.First(l => l.ItemCode == lineDto.ItemCode);

            var orderLine = new OrderLine
            {
                OrderId = order.Id,
                LineNumber = lineNumber++,

                // Ürün bilgileri
                ItemCode = lineDto.ItemCode,
                ItemDescription = lineDto.ItemDescription,
                ColorCode = lineDto.ColorCode,
                ColorDescription = lineDto.ColorDescription,
                ItemDim1Code = lineDto.ItemDim1Code,
                ItemDim2Code = lineDto.ItemDim2Code,
                Barcode = lineDto.Barcode,

                // LOT bilgileri - ÇOK ÖNEMLİ!
                LotCode = lineDto.LotCode,
                LotQty = lineDto.LotQty,

                // Miktar ve fiyat
                Qty = lineDto.Qty,
                UnitPrice = lineDto.UnitPrice,

                // İskonto
                DiscountRate = lineDto.DiscountRate,
                DiscountAmount = lineCalculation.DiscountAmount,

                // Tutarlar
                LineAmount = lineCalculation.LineAmount,
                NetAmount = lineCalculation.NetAmount,
                VatRate = lineDto.VatRate,
                VatAmount = lineCalculation.VatAmount,
                TotalAmount = lineCalculation.TotalAmount,

                // Stok bilgileri (varsa - ürün sorgusundan gelecek)
                AvailableStock = 0, // TODO: Nebim'den çekilecek
                ReservedStock = 0,

                MinPrice = lineDto.MinPrice,
                LineDescription = lineDto.LineDescription,

                CreatedAt = DateTime.UtcNow.AddHours(3)
            };

            order.OrderLines.Add(orderLine);
        }

        // 5. Veritabanına kaydet
        _context.Orders.Add(order);
        await _context.SaveChangesAsync();

        _logger.LogInformation("Order created successfully: {OrderId}", order.Id);

        // 6. DTO'ya dönüştür ve döndür
        return await GetOrderByIdAsync(order.Id);
    }

    // OrderService.cs - GetOrderByIdAsync metodunu güncelle

    public async Task<OrderDetailDto> GetOrderByIdAsync(Guid orderId)
    {
        var order = await _context.Orders
            .Include(o => o.Customer)
            .Include(o => o.OrderLines)
            .FirstOrDefaultAsync(o => o.Id == orderId && !o.IsDeleted);

        if (order == null)
        {
            throw new KeyNotFoundException($"Sipariş bulunamadı: {orderId}");
        }

        //  TÜM KULLANICI BİLGİLERİNİ ÇEK
        string? createdByName = null;
        string? updatedByName = null;
        string? approvedByName = null;
        string? rejectedByName = null;

        //  Oluşturan Kullanıcı
        if (!string.IsNullOrEmpty(order.CreatedBy))
        {
            var creator = await _context.Users
                .FirstOrDefaultAsync(u => u.Id.ToString() == order.CreatedBy);
            createdByName = creator?.UserName ?? order.CreatedBy;
        }

        // Güncelleyen Kullanıcı
        if (!string.IsNullOrEmpty(order.UpdatedBy))
        {
            var updater = await _context.Users
                .FirstOrDefaultAsync(u => u.Id.ToString() == order.UpdatedBy);
            updatedByName = updater?.UserName ?? order.UpdatedBy;
        }

        //  Onaylayan Kullanıcı
        if (!string.IsNullOrEmpty(order.ApprovedBy))
        {
            var approver = await _context.Users
                .FirstOrDefaultAsync(u => u.Id.ToString() == order.ApprovedBy);
            approvedByName = approver?.UserName ?? order.ApprovedBy;
        }

        //  Reddeden Kullanıcı
        if (!string.IsNullOrEmpty(order.RejectedBy))
        {
            var rejecter = await _context.Users
                .FirstOrDefaultAsync(u => u.Id.ToString() == order.RejectedBy);
            rejectedByName = rejecter?.UserName ?? order.RejectedBy;
        }

        // Fetch shipped quantities from local WaybillLines
        var orderLineIds = order.OrderLines.Select(l => l.Id).ToList();
        
        var shippedQuantities = await _context.WaybillLines
            .Where(wl => orderLineIds.Contains(wl.OrderLineId))
            .GroupBy(wl => wl.OrderLineId)
            .Select(g => new { OrderLineId = g.Key, ShippedQty = g.Sum(x => x.Quantity) })
            .ToDictionaryAsync(x => x.OrderLineId, x => x.ShippedQty);

        var orderLineDtos = new List<OrderLineDto>();
        
        foreach (var line in order.OrderLines)
        {
            decimal shippedQty = 0;
            if (shippedQuantities.TryGetValue(line.Id, out var qty))
            {
                shippedQty = qty;
            }
            
            decimal remainingQty = line.Qty - shippedQty;
            if (remainingQty < 0) remainingQty = 0; // Should not happen but safe guard

            orderLineDtos.Add(MapToOrderLineDto(line, shippedQty, remainingQty));
        }

        // DTO'ya dönüştür
        return new OrderDetailDto(
            order.Id,
            order.OrderNumber,
            order.CustomerId,
            order.CustomerCode,
            order.CustomerName,
            order.OrderDate,
            order.DeliveryDate,
            order.OfficeCode,
            order.WarehouseCode,
            order.DeliveryCompanyCode,
            order.ShipmentMethod,
            order.RoundsmanCode,
            order.TaxTypeCode,
            order.CurrencyCode,
            order.GrossAmount,
            order.DiscountAmount,
            order.NetAmount,
            order.VatAmount,
            order.TotalAmount,
            order.DiscountTypeCode,
            order.DiscountRate,
            order.IsDiscountPercentage,
            order.Description,
            order.Status,
            order.IsCompleted,
            order.IsSyncedWithNebim,
            order.LastNebimSyncAt,
            order.LastNebimSyncError,
            order.NebimOrderId,

        
            order.ApprovedAt,
            approvedByName,      //  Onaylayan KULLANICI ADI
            order.RejectedAt,
            rejectedByName,      //  Reddeden KULLANICI ADI
            order.RejectionReason,

            order.CreatedAt,
            createdByName,       //  Oluşturan KULLANICI ADI
            order.UpdatedAt,
            updatedByName,       //  Güncelleyen KULLANICI ADI

            orderLineDtos
        );
    }
    public async Task<OrderSearchResultDto> SearchOrdersAsync(OrderSearchFilterDto filter)
    {
        var query = _context.Orders

            .Where(o => !o.IsDeleted)
            .AsQueryable();

        // Filtreler
        if (!string.IsNullOrWhiteSpace(filter.SearchTerm))
        {
            var term = filter.SearchTerm.ToLower();
            query = query.Where(o => 
                (o.OrderNumber != null && o.OrderNumber.Contains(term)) ||
                (o.CustomerCode != null && o.CustomerCode.ToLower().Contains(term)) ||
                (o.CustomerName != null && o.CustomerName.ToLower().Contains(term))
            );
        }

        if (!string.IsNullOrWhiteSpace(filter.OrderNumber))
        {
            query = query.Where(o => o.OrderNumber != null && o.OrderNumber.Contains(filter.OrderNumber));
        }

        if (!string.IsNullOrWhiteSpace(filter.CustomerCode))
        {
            query = query.Where(o => o.CustomerCode.Contains(filter.CustomerCode));
        }

        if (filter.OrderDateFrom.HasValue)
        {
            query = query.Where(o => o.OrderDate >= filter.OrderDateFrom.Value);
        }

        if (filter.OrderDateTo.HasValue)
        {
            query = query.Where(o => o.OrderDate <= filter.OrderDateTo.Value);
        }

        if (filter.Status.HasValue)
        {
            query = query.Where(o => o.Status == filter.Status.Value);
        }

        if (filter.IsSyncedWithNebim.HasValue)
        {
            query = query.Where(o => o.IsSyncedWithNebim == filter.IsSyncedWithNebim.Value);
        }

        if (!string.IsNullOrWhiteSpace(filter.CurrencyCode))
        {
            query = query.Where(o => o.CurrencyCode == filter.CurrencyCode);
        }

        // Toplam sayı
        var totalCount = await query.CountAsync();

        // Sayfalama
        var orders = await query
            .OrderByDescending(o => o.CreatedAt)
            .Skip(filter.Skip)
            .Take(filter.Take)
            .Select(o => new OrderListItemDto(
                o.Id,
                o.OrderNumber,
                o.CustomerCode,
                o.CustomerName,
                o.OrderDate,
                o.DeliveryDate,
                o.CurrencyCode,
                o.TotalAmount,
                o.Status,
                o.IsSyncedWithNebim,
                o.NebimOrderId, // Map NebimOrderId
                o.OrderLines.Count,
                o.CreatedAt
            ))
            .ToListAsync();

        var orderDtos = orders;

        return new OrderSearchResultDto(
            orderDtos,
            totalCount,
            filter.Skip,
            filter.Take,
            totalCount > filter.Skip + filter.Take
        );
    }
    public async Task<OrderDetailDto> UpdateOrderAsync(UpdateOrderDto dto, string userId)
    {
        var order = await _context.Orders
            .Include(o => o.OrderLines)
            .FirstOrDefaultAsync(o => o.Id == dto.Id && !o.IsDeleted);

        if (order == null)
        {
            throw new KeyNotFoundException($"Sipariş bulunamadı: {dto.Id}");
        }

        if (order.Status != OrderStatus.Draft && order.Status != OrderStatus.Pending)
        {
            throw new InvalidOperationException($"Sipariş durumu güncellemeye uygun değil: {order.Status}");
        }

        // Header bilgilerini güncelle
        order.TaxTypeCode = dto.TaxTypeCode;
        order.OrderDate = dto.OrderDate;
        order.DeliveryDate = dto.DeliveryDate;
        order.DeliveryCompanyCode = dto.DeliveryCompanyCode;
        order.ShipmentMethod = dto.ShipmentMethod;
        order.RoundsmanCode = dto.RoundsmanCode;
        order.Description = dto.Description;
        order.DiscountTypeCode = dto.DiscountTypeCode;
        order.DiscountRate = dto.DiscountRate;
        order.IsDiscountPercentage = dto.IsDiscountPercentage;
        order.ContractId = dto.ContractId;
        order.ContractNumber = dto.ContractNumber;

        // ✅ ÇÖZÜM: Tüm satırları tek seferde kaldır
        foreach (var existingLine in order.OrderLines.ToList())
        {
            _context.OrderLines.Remove(existingLine);
        }

        // Hesaplama
        var createDto = new CreateOrderDto(
            order.CustomerCode,
            order.CustomerName,
            order.OrderDate,
            dto.DeliveryDate,
            order.OfficeCode,
            order.WarehouseCode,
            dto.DeliveryCompanyCode,
            dto.ShipmentMethod,
            dto.RoundsmanCode,
            order.TaxTypeCode,
            order.CurrencyCode,
            dto.DiscountTypeCode,
            dto.DiscountRate,
            dto.IsDiscountPercentage,
            dto.Description,
            dto.ContractId,
            dto.ContractNumber,
            dto.OrderLines
        );

        var calculation = await CalculateOrderAsync(createDto);

        // Tutarları güncelle
        order.GrossAmount = calculation.GrossAmount;
        order.DiscountAmount = calculation.LineDiscountAmount + calculation.BottomDiscountAmount;
        order.NetAmount = calculation.NetAmount;
        order.VatAmount = calculation.VatAmount;
        order.TotalAmount = calculation.TotalAmount;

        // ✅ Yeni satırları ekle - TEMİZ liste ile
        int lineNumber = 1;
        foreach (var lineDto in dto.OrderLines)
        {
            var lineCalculation = calculation.Lines.First(l => l.ItemCode == lineDto.ItemCode);

            var orderLine = new OrderLine
            {
                // ID ÖNEMLİ DEĞİL - yeni entity
                OrderId = order.Id,
                LineNumber = lineNumber++,
                ItemCode = lineDto.ItemCode,
                ItemDescription = lineDto.ItemDescription,
                ColorCode = lineDto.ColorCode,
                ColorDescription = lineDto.ColorDescription,
                ItemDim1Code = lineDto.ItemDim1Code,
                ItemDim2Code = lineDto.ItemDim2Code,
                Barcode = lineDto.Barcode,
                LotCode = lineDto.LotCode,
                LotQty = lineDto.LotQty,
                Qty = lineDto.Qty,
                UnitPrice = lineDto.UnitPrice,
                DiscountRate = lineDto.DiscountRate,
                DiscountAmount = lineCalculation.DiscountAmount,
                LineAmount = lineCalculation.LineAmount,
                NetAmount = lineCalculation.NetAmount,
                VatRate = lineDto.VatRate,
                VatAmount = lineCalculation.VatAmount,
                TotalAmount = lineCalculation.TotalAmount,
                MinPrice = lineDto.MinPrice,
                LineDescription = lineDto.LineDescription,
                CreatedAt = DateTime.UtcNow.AddHours(3)
            };

            _context.OrderLines.Add(orderLine); // ✅ Context'e ekle
        }

        order.UpdatedAt = DateTime.UtcNow.AddHours(3);
        order.UpdatedBy = userId;

        // ✅ TEK SaveChanges - hem silme hem ekleme birlikte
        await _context.SaveChangesAsync();

        _logger.LogInformation("Order updated: {OrderId} by {UserId}", order.Id, userId);

        return await GetOrderByIdAsync(order.Id);
    }
    public async Task<bool> DeleteOrderAsync(Guid orderId, string userId)
    {
        var order = await _context.Orders
            .FirstOrDefaultAsync(o => o.Id == orderId && !o.IsDeleted);

        if (order == null)
        {
            return false;
        }

        // Nebim'e senkronize edilmiş siparişler silinemez
        if (order.IsSyncedWithNebim)
        {
            throw new InvalidOperationException(
                $"Nebim'e gönderilmiş siparişler silinemez. Sipariş No: {order.OrderNumber}");
        }



        // Soft delete
        order.IsDeleted = true;
        order.DeletedAt = DateTime.UtcNow.AddHours(3);
        order.UpdatedBy = userId;

        await _context.SaveChangesAsync();

        _logger.LogInformation("Order soft-deleted: {OrderId} (Status: {Status}, Synced: {IsSynced}) by {UserId}",
            orderId, order.Status, order.IsSyncedWithNebim, userId);

        return true;
    }

    public async Task<OrderDetailDto> ChangeOrderStatusAsync(ChangeOrderStatusDto dto, string userId)
    {
        var order = await _context.Orders
            .Include(o => o.OrderLines)
            .FirstOrDefaultAsync(o => o.Id == dto.OrderId && !o.IsDeleted);

        if (order == null)
        {
            throw new KeyNotFoundException($"Sipariş bulunamadı: {dto.OrderId}");
        }

        // Durum geçiş kontrolü (isteğe bağlı - business rule)
        if (!IsValidStatusTransition(order.Status, dto.NewStatus))
        {
            throw new InvalidOperationException(
                $"Geçersiz durum geçişi: {order.Status} → {dto.NewStatus}");
        }
        var oldStatus = order.Status;

        order.Status = dto.NewStatus;
        order.UpdatedAt = DateTime.UtcNow.AddHours(3);
        order.UpdatedBy = userId;
        //  Eğer Approved'a geçiş yapılıyorsa, onay bilgilerini kaydet
        if (dto.NewStatus == OrderStatus.Approved && oldStatus != OrderStatus.Approved)
        {
            order.ApprovedAt = DateTime.UtcNow.AddHours(3);
            order.ApprovedBy = userId;

            _logger.LogInformation("Order {OrderId} approved by {UserId}", order.Id, userId);
        }
        // Eğer Cancelled'a geçiş yapılıyorsa, red bilgilerini kaydet
        if (dto.NewStatus == OrderStatus.Cancelled && oldStatus != OrderStatus.Cancelled)
        {
            order.RejectedAt = DateTime.UtcNow.AddHours(3);
            order.RejectedBy = userId;
            order.RejectionReason = dto.Reason;

            _logger.LogInformation("Order {OrderId} cancelled by {UserId}. Reason: {Reason}",
                order.Id, userId, dto.Reason ?? "No reason provided");
        }
        await _context.SaveChangesAsync();

        _logger.LogInformation("Order status changed: {OrderId} from {OldStatus} to {NewStatus} by {UserId}",
            order.Id, order.Status, dto.NewStatus, userId);

        // OTOMATİK NEBİM SENKRONİZASYONU (Sadece Approved'a geçişte)
        if (dto.NewStatus == OrderStatus.Approved)
        {
            try
            {
                await SyncOrderToNebimAsync(order.Id);
            }
            catch (Exception exSync)
            {
                _logger.LogError(exSync, "Auto-sync to Nebim failed for Order {OrderId}", order.Id);
                // Hata olsa bile işlem başarılı döner, kullanıcı "Nebim Bekliyor" görür.
            }
        }

        return await GetOrderByIdAsync(order.Id);
    }

    public async Task<NebimOrderResponseDto> SyncOrderToNebimAsync(Guid orderId)
    {
        var order = await _context.Orders
            .Include(o => o.Customer!)
                .ThenInclude(c => c.Addresses)
            .Include(o => o.OrderLines)
            .FirstOrDefaultAsync(o => o.Id == orderId && !o.IsDeleted);

        if (order == null)
            throw new KeyNotFoundException($"Sipariş bulunamadı: {orderId}");

        if (order.Customer == null)
            throw new InvalidOperationException($"Siparişin müşterisi bulunamadı: {orderId}");

        // FIX: Eğer sipariş 'Processing' (İşlemde) durumundaysa ve henüz Nebim'e gitmediyse de izin ver.
        // (Örn: Hazırlık yapılmış, seri no eklenmiş ama gönderilmemiş siparişler için)
        if (order.Status != OrderStatus.Approved && !(order.Status == OrderStatus.Processing && !order.IsSyncedWithNebim))
        {
            return new NebimOrderResponseDto(
                false,
                $"Sipariş durumu Nebim'e göndermeye uygun değil: {order.Status}",
                null, null,
                new List<string> { "Sadece 'Onaylandı' veya gönderilmemiş 'İşlemde' durumundaki siparişler gönderilebilir." }
            );
        }
        // Eğer bu bir Mağaza Siparişi (Model 11) ise özel metoda git
        if (order.NebimModelType == 11)
        {
            return await SyncStoreOrderToNebimAsync(order); 
        }
        try
        {
            const int modelType = 5;

            // ✨ Müşterinin default adresini al (İlk adres veya İş adresi)
            var defaultAddress = order.Customer.Addresses
                .Where(a => a.NebimPostalAddressId.HasValue && a.NebimPostalAddressId != Guid.Empty)
                .OrderBy(a => a.AddressTypeCode == "2" ? 0 : 1) // İş adresi öncelikli
                .FirstOrDefault();

            if (defaultAddress?.NebimPostalAddressId == null)
            {
                _logger.LogError(
                    "Customer {CustomerCode} has no Nebim PostalAddressID. Cannot create order.",
                    order.CustomerCode
                );
                return new NebimOrderResponseDto(
                    false,
                    "Müşterinin Nebim adres bilgisi eksik. Lütfen müşteriyi güncelleyip tekrar deneyin.",
                    null, null,
                    new List<string> { "NebimPostalAddressId bulunamadı" }
                );
            }

            _logger.LogInformation(
                "Using PostalAddressID: {AddressId} for Order {OrderId}, Customer: {CustomerCode}",
                defaultAddress.NebimPostalAddressId.Value,
                orderId,
                order.CustomerCode
            );
            var orderDateFormatted = order.OrderDate.ToString("dd.MM.yyyy");
            var nebimRequest = new NebimOrderRequestDto(
                ModelType: modelType,
                CustomerCode: order.CustomerCode,
                OfficeCode: order.OfficeCode,
                WarehouseCode: order.WarehouseCode,
                StoreCode: null,
                DeliveryCompanyCode: string.IsNullOrWhiteSpace(order.DeliveryCompanyCode)
                    ? null
                    : order.DeliveryCompanyCode,
                ShipmentMethodCode: (int)order.ShipmentMethod,
                OrderDate: orderDateFormatted,
                IsCompleted: true,
                IsSalesViaInternet: false,
                DocumentNumber: order.Id.ToString(),
                Description: string.IsNullOrWhiteSpace(order.Description)
                    ? null
                    : order.Description,

                ShippingPostalAddressID: defaultAddress.NebimPostalAddressId.Value,
                BillingPostalAddressID: defaultAddress.NebimPostalAddressId.Value,

          Lines: order.OrderLines.Select(line => {
              // KDV DAHİL fiyat hesapla
              decimal priceWithVat = line.UnitPrice * (1 + line.VatRate / 100);

              return new NebimOrderLineDto(
                  ItemCode: string.IsNullOrEmpty(line.Barcode) ? line.ItemCode : "",
                  ColorCode: string.IsNullOrEmpty(line.Barcode) ? (line.ColorCode ?? "") : "",
                  ItemDim1Code: string.IsNullOrEmpty(line.Barcode) ? (line.ItemDim1Code ?? "") : "",
                  UsedBarcode: line.Barcode ?? "",
                  Qty1: line.Qty,
                  LDisRate1: line.DiscountRate,
                  //PriceVI: priceWithVat.ToString("F2", CultureInfo.InvariantCulture), // ✅ STRING!
                  PriceVI: Math.Round(priceWithVat, 2).ToString("F2", CultureInfo.InvariantCulture),
                  LineDescription: line.LineDescription ?? ""
              );
          }).ToList(),

                // ✅ DÜZELTME 1: Discounts array'ini KALDIR
                // Çünkü line level discount zaten çalışıyor
                // Header level discount için Nebim yetkilisine danışılmalı
                Discounts: null,

                Payments: null
            );

            // DEBUG: Payload'ı logla
            _logger.LogWarning("=== FINAL PAYLOAD DEBUG ===");
            _logger.LogWarning("OrderDate formatted: {OrderDate}", orderDateFormatted);
            _logger.LogWarning("DeliveryCompanyCode: {DeliveryCompanyCode}",
                nebimRequest.DeliveryCompanyCode ?? "NULL");
            _logger.LogWarning("ShippingPostalAddressID: {ShippingId}",
                nebimRequest.ShippingPostalAddressID);
            _logger.LogWarning("BillingPostalAddressID: {BillingId}",
                nebimRequest.BillingPostalAddressID);


            var result = await _nebimService.CreateOrderInNebimAsync(nebimRequest);

            if (result.Success)
            {
                order.IsSyncedWithNebim = true;
                order.LastNebimSyncAt = DateTime.UtcNow.AddHours(3);
                // FIX: Eğer Nebim'den sipariş numarası boş gelirse, yereldeki TMP numarasını koru
                if (!string.IsNullOrWhiteSpace(result.OrderNumber))
                {
                    order.OrderNumber = result.OrderNumber;
                }
                else
                {
                    _logger.LogWarning("Nebim sync successful but OrderNumber is empty! Keeping local number: {LocalNum}", order.OrderNumber);
                }

                order.NebimOrderId = result.NebimOrderId;
                order.Status = OrderStatus.Processing;
                order.LastNebimSyncError = null;

                _logger.LogInformation("Order {OrderId} synced successfully. OrderNumber: {OrderNumber}",
                    orderId, order.OrderNumber);

                // --- FETCH BACK LINE IDs ---
                if (!string.IsNullOrWhiteSpace(order.OrderNumber))
                {
                    try
                    {
                        var nebimDetails = await _nebimService.GetOrderDetailsFromNebimAsync(order.OrderNumber);
                        if (nebimDetails != null && nebimDetails.Lines.Any())
                        {
                            foreach (var localLine in order.OrderLines)
                            {
                                // Basit Eşleştirme: ItemCode ve Miktar
                                var match = nebimDetails.Lines.FirstOrDefault(nl => 
                                    nl.ItemCode == localLine.ItemCode && 
                                    nl.Qty == localLine.Qty);

                                if (match != null)
                                {
                                    localLine.NebimLineId = match.LineId;
                                    nebimDetails.Lines.Remove(match); // Eşleşeni listeden çıkar (duplicate ürünler için)
                                }
                            }
                            _logger.LogInformation("Nebim Line IDs updated for order {OrderNumber}", order.OrderNumber);
                        }
                    }
                    catch (Exception exFetch)
                    {
                        _logger.LogError(exFetch, "Failed to fetch/update Nebim Line IDs for order {OrderNumber}", order.OrderNumber);
                        // Sync başarılı sayılır, sadece ID'leri alamadık.
                    }
                }
            }
            else
            {
                order.LastNebimSyncError = result.Message;
                order.LastNebimSyncAt = DateTime.UtcNow.AddHours(3);
                _logger.LogError("Order sync failed: {Error}", result.Message);
            }

            await _context.SaveChangesAsync();
            return result;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception during order sync for OrderId: {OrderId}", orderId);
            order.LastNebimSyncError = ex.Message;
            order.LastNebimSyncAt = DateTime.UtcNow.AddHours(3);
            await _context.SaveChangesAsync();

            return new NebimOrderResponseDto(false, ex.Message, null, null, new List<string> { ex.Message });
        }
    }



    public async Task<List<OrderListItemDto>> GetUnsyncedOrdersAsync()
    {
        var orders = await _context.Orders
            .Include(o => o.OrderLines)
            .Where(o => !o.IsDeleted && !o.IsSyncedWithNebim && o.Status == OrderStatus.Approved)
            .OrderBy(o => o.CreatedAt)
            .Take(100)
            .ToListAsync();

        return orders.Select(MapToOrderListItemDto).ToList();
    }

    public async Task<(int Checked, int Updated)> CheckNebimStatusAsync()
    {
        // 1. Nebim'e gönderilmemiş ama Onaylı olan siparişleri çek (Bunlar "Nebim Bekliyor" görünenler)
        var ordersToCheck = await _context.Orders
            .Where(o => !o.IsDeleted && !o.IsSyncedWithNebim && o.Status == OrderStatus.Approved && !string.IsNullOrEmpty(o.OrderNumber))
            .ToListAsync();

        int updatedCount = 0;

        foreach (var order in ordersToCheck)
        {
            try
            {
                // 2. Nebim'de bu numarayı sorgula
                // NOT: "TMP-" ile başlayanları sorgulama, çünkü onlar kesin yok veya numara değişmeli.
                if (order.OrderNumber.StartsWith("TMP-")) continue;

                var nebimOrder = await _nebimService.GetOrderDetailsFromNebimAsync(order.OrderNumber);

                if (nebimOrder != null)
                {
                    // 3. Bulunduysa güncelle
                    order.IsSyncedWithNebim = true;
                    order.NebimOrderId = nebimOrder.HeaderId;
                    order.LastNebimSyncAt = DateTime.UtcNow.AddHours(3);
                    updatedCount++;
                    
                     _logger.LogInformation("Legacy Order Fixed: {OrderNumber} marked as Synced.", order.OrderNumber);
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error checking legacy status for order {OrderNumber}", order.OrderNumber);
            }
        }

        if (updatedCount > 0)
        {
            await _context.SaveChangesAsync();
        }

        return (ordersToCheck.Count, updatedCount);
    }

    public async Task<OrderCalculationDto> CalculateOrderAsync(CreateOrderDto dto)
    {
        await Task.CompletedTask;
        decimal grossAmount = 0;
        decimal lineDiscountAmount = 0;
        var lineCalculations = new List<OrderLineCalculationDto>();

        // Satır hesaplamaları
        foreach (var line in dto.OrderLines)
        {
            var lineAmount = line.Qty * line.UnitPrice;
            var lineDiscount = lineAmount * (line.DiscountRate / 100);
            var lineNetAmount = lineAmount - lineDiscount;
            var lineVatAmount = lineNetAmount * (line.VatRate / 100);
            var lineTotalAmount = lineNetAmount + lineVatAmount;

            grossAmount += lineAmount;
            lineDiscountAmount += lineDiscount;

            lineCalculations.Add(new OrderLineCalculationDto(
                line.ItemCode,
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

        // Ara toplam (satır iskontoları sonrası)
        var subTotal = grossAmount - lineDiscountAmount;

        // Dip iskonto hesapla
        decimal bottomDiscountAmount = 0;
        if (dto.DiscountRate > 0)
        {
            if (dto.IsDiscountPercentage)
            {
                // Yüzdeli iskonto
                bottomDiscountAmount = subTotal * (dto.DiscountRate / 100);
            }
            else
            {
                // Tutar olarak iskonto
                bottomDiscountAmount = dto.DiscountRate;
            }
        }

        // Net tutar (tüm iskontolar sonrası)
        var netAmount = subTotal - bottomDiscountAmount;

        // KDV toplamı (satır KDV'leri toplanır, dip iskonto oranı düşülür)
        var vatAmount = lineCalculations.Sum(l => l.VatAmount);
        if (dto.IsDiscountPercentage && dto.DiscountRate > 0)
        {
            vatAmount -= vatAmount * (dto.DiscountRate / 100);
        }

        // Genel toplam
        var totalAmount = netAmount + vatAmount;

        return new OrderCalculationDto(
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

    public async Task<List<OrderListItemDto>> GetCustomerOrdersAsync(Guid customerId, int skip = 0, int take = 50)
    {
        var orders = await _context.Orders
            .Include(o => o.OrderLines)
            .Where(o => o.CustomerId == customerId && !o.IsDeleted)
            .OrderByDescending(o => o.CreatedAt)
            .Skip(skip)
            .Take(take)
            .ToListAsync();

        return orders.Select(MapToOrderListItemDto).ToList();
    }
    // Model 11 (Mağaza Sipariş) Gönderim Mantığı
    private async Task<NebimOrderResponseDto> SyncStoreOrderToNebimAsync(Order order)
    {
        try
        {
            // FIX: Müşterinin Nebim adresini al - ShippingPostalAddressID için ZORUNLU!
            var defaultAddress = order.Customer?.Addresses
                .Where(a => a.NebimPostalAddressId.HasValue && a.NebimPostalAddressId != Guid.Empty)
                .OrderBy(a => a.AddressTypeCode == "2" ? 0 : 1) // İş adresi öncelikli
                .FirstOrDefault();

            if (defaultAddress?.NebimPostalAddressId == null)
            {
                _logger.LogError(
                    "Customer {CustomerCode} has no Nebim PostalAddressID. Cannot create store order (Model 11).",
                    order.CustomerCode
                );
                return new NebimOrderResponseDto(
                    false,
                    "Müşterinin Nebim adres bilgisi eksik. Lütfen müşteriyi güncelleyip tekrar deneyin.",
                    null, null,
                    new List<string> { "NebimPostalAddressId bulunamadı - ShippingPostalAddressID zorunludur!" }
                );
            }

            _logger.LogInformation(
                "Using PostalAddressID: {AddressId} for Store Order {OrderId}, Customer: {CustomerCode}",
                defaultAddress.NebimPostalAddressId.Value,
                order.Id,
                order.CustomerCode
            );

            // 1. Nebim Request Modelini Hazırla
            // Local DB'deki verileri Nebim'in istediği formata çeviriyoruz
            var request = new NebimStoreOrderRequest
            {
                ModelType = 11,
                CompanyCode = 1, // SABİT 1 olarak eklendi
                CustomerCode = order.CustomerCode,
                CustomerWarehouseCode = !string.IsNullOrWhiteSpace(order.CustomerWarehouseCode) ? order.CustomerWarehouseCode : "IO_001", // Eğer boşsa default IO_001
                OrderDate = order.OrderDate.ToString("dd.MM.yyyy"), // Nebim formatı
                IsCompleted = true,
                IsCreditSale = order.IsCreditSale,
                OfficeCode = order.OfficeCode,
                WarehouseCode = order.WarehouseCode,
                
                // FIX: Nebim Model 11 için de ShippingPostalAddressID ZORUNLU!
                ShippingPostalAddressID = defaultAddress.NebimPostalAddressId.Value,
                BillingPostalAddressID = defaultAddress.NebimPostalAddressId.Value,

                // Sadece Nebim'in ihtiyacı olan Barkod ve Miktarı alıyoruz
                Lines = order.OrderLines.Select(line => new NebimStoreOrderLine
                {
                    // FIX: Barkod boşsa ItemCode'u kullan (Nebim genelde ItemCode'u da kabul eder veya ItemCode=Barkod'dur)
                    UsedBarcode = !string.IsNullOrEmpty(line.Barcode) ? line.Barcode : line.ItemCode, 
              
                    Qty1 = (double)line.Qty
                }).ToList()
            };

            // 2. Servisi Çağır
            var result = await _nebimService.CreateStoreOrderAsync(request);

            // 3. Sonucu İşle ve Local DB'yi Güncelle
            if (result.Success)
            {
                order.IsSyncedWithNebim = true;
                order.LastNebimSyncAt = DateTime.UtcNow.AddHours(3);
                order.LastNebimSyncError = null;

                // Dönen Fiş Numarasını ve ID'yi kaydet
                // FIX: Eğer Nebim'den Numara gelmezse yerel numarayı (TMP) koru
                if (!string.IsNullOrWhiteSpace(result.Data?.DocumentNumber))
                {
                    order.OrderNumber = result.Data.DocumentNumber;
                }
                else
                {
                    _logger.LogWarning("Store Order synced but DocumentNumber is empty! Keeping local: {LocalNum}", order.OrderNumber);
                }
                
                order.NebimOrderId = result.Data?.HeaderID;

                order.Status = OrderStatus.Processing; // Veya Completed, iş akışına göre

                _logger.LogInformation("Store Order {OrderId} synced successfully. DocNum: {DocNum}",
                    order.Id, order.OrderNumber);

                // --- FETCH BACK LINE IDs (Model 11 Store Order) ---
                if (!string.IsNullOrWhiteSpace(order.OrderNumber))
                {
                    try
                    {
                        var nebimDetails = await _nebimService.GetOrderDetailsFromNebimAsync(order.OrderNumber);
                        if (nebimDetails != null && nebimDetails.Lines.Any())
                        {
                            foreach (var localLine in order.OrderLines)
                            {
                                // Basit Eşleştirme: ItemCode ve Miktar
                                var match = nebimDetails.Lines.FirstOrDefault(nl => 
                                    nl.ItemCode == localLine.ItemCode && 
                                    nl.Qty == localLine.Qty);

                                if (match != null)
                                {
                                    localLine.NebimLineId = match.LineId;
                                    nebimDetails.Lines.Remove(match); 
                                }
                            }
                            _logger.LogInformation("Nebim Line IDs updated for store order {OrderNumber}", order.OrderNumber);
                        }
                    }
                    catch (Exception exFetch)
                    {
                        _logger.LogError(exFetch, "Failed to fetch/update Nebim Line IDs for store order {OrderNumber}", order.OrderNumber);
                    }
                }
            }
            else
            {
                order.LastNebimSyncError = result.Message;
                order.LastNebimSyncAt = DateTime.UtcNow.AddHours(3);
                _logger.LogError("Store Order sync failed: {Error}", result.Message);
            }

            await _context.SaveChangesAsync();

            // 4. Cevabı Dön
            return new NebimOrderResponseDto(
                result.Success,
                result.Message,
                result.Data?.DocumentNumber,
                result.Data?.HeaderID,
                result.Success ? null : new List<string> { result.Message ?? "Hata" }
            );
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception during store order sync for OrderId: {OrderId}", order.Id);

            order.LastNebimSyncError = ex.Message;
            order.LastNebimSyncAt = DateTime.UtcNow.AddHours(3);
            await _context.SaveChangesAsync();

            return new NebimOrderResponseDto(false, ex.Message, null, null, new List<string> { ex.Message });
        }
    }
    // Helper Methods
    private bool IsValidStatusTransition(OrderStatus currentStatus, OrderStatus newStatus)
    {
        // Durum geçiş kuralları (iş kuralına göre özelleştirilebilir)
        return currentStatus switch
        {
            OrderStatus.Draft => newStatus == OrderStatus.Pending || newStatus == OrderStatus.Cancelled,
            OrderStatus.Pending => newStatus == OrderStatus.Approved || newStatus == OrderStatus.Cancelled,
            OrderStatus.Approved => newStatus == OrderStatus.Processing || newStatus == OrderStatus.Cancelled,
            OrderStatus.Processing => newStatus == OrderStatus.Shipped || newStatus == OrderStatus.Cancelled,
            OrderStatus.Shipped => newStatus == OrderStatus.Delivered || newStatus == OrderStatus.Returned,
            _ => false
        };
    }

    private OrderDetailDto MapToOrderDetailDto(Order order)
    {
        return new OrderDetailDto(
            order.Id,
            order.OrderNumber,
            order.CustomerId,
            order.CustomerCode,
            order.CustomerName,
            order.OrderDate,
            order.DeliveryDate,
            order.OfficeCode,
            order.WarehouseCode,
            order.DeliveryCompanyCode,
            order.ShipmentMethod,
            order.RoundsmanCode,
            order.TaxTypeCode,
            order.CurrencyCode,
            order.GrossAmount,
            order.DiscountAmount,
            order.NetAmount,
            order.VatAmount,
            order.TotalAmount,
            order.DiscountTypeCode,
            order.DiscountRate,
            order.IsDiscountPercentage,
            order.Description,
            order.Status,
            order.IsCompleted,
            order.IsSyncedWithNebim,
            order.LastNebimSyncAt,
            order.LastNebimSyncError,
            order.NebimOrderId,

            // YENİ ALANLAR
            order.ApprovedAt,
            order.ApprovedBy,
            order.RejectedAt,
            order.RejectedBy,
            order.RejectionReason,

            order.CreatedAt,
            order.CreatedBy,
            order.UpdatedAt,
            order.UpdatedBy,
            order.OrderLines.Select(MapToOrderLineDto).ToList()
        );
    }
    private OrderLineDto MapToOrderLineDto(OrderLine line)
    {
        return MapToOrderLineDto(line, 0, line.Qty);
    }

    private OrderLineDto MapToOrderLineDto(OrderLine line, decimal shippedQty, decimal remainingQty)
    {
        return new OrderLineDto(
            line.Id,
            line.LineNumber,
            line.ItemCode,
            line.ItemDescription,
            line.ColorCode,
            line.ColorDescription,
            line.ItemDim1Code,
            line.ItemDim2Code,
            line.Barcode,
            line.LotCode,
            line.LotQty,
            line.Qty,
            shippedQty,
            remainingQty,
            line.UnitPrice,
            line.DiscountRate,
            line.DiscountAmount,
            line.LineAmount,
            line.NetAmount,
            line.VatRate,
            line.VatAmount,
            line.TotalAmount,
            line.AvailableStock,
            line.ReservedStock,
            line.MinPrice,
            line.LineDescription,
            line.NebimLineId
        );
    }

    private OrderListItemDto MapToOrderListItemDto(Order order)
    {
        return new OrderListItemDto(
            order.Id,
            order.OrderNumber,
            order.CustomerCode,
            order.CustomerName,
            order.OrderDate,
            order.DeliveryDate,
            order.CurrencyCode,
            order.TotalAmount,
            order.Status,
            order.IsSyncedWithNebim,
            order.NebimOrderId,
            order.OrderLines.Count,
            order.CreatedAt
        );
    }

    // ============= DEPO VE SERİ NO YÖNETİMİ =============

    public async Task AddSerialAsync(Guid orderId, Guid orderLineId, string serialNumber, string userId)
    {
        var order = await _context.Orders
            .FirstOrDefaultAsync(o => o.Id == orderId);

        if (order == null) throw new KeyNotFoundException("Sipariş bulunamadı.");
        
        // Sipariş durumu kontrolü: Sadece 'Approved' veya 'Processing' durumunda seri eklenebilir.
        if (order.Status != OrderStatus.Approved && order.Status != OrderStatus.Processing)
             throw new InvalidOperationException($"Seri numarası girişi için sipariş durumu uygun değil. (Mevcut: {order.Status})");

        // Durumu Processing'e çekelim (Otomatik)
        if (order.Status == OrderStatus.Approved)
        {
            order.Status = OrderStatus.Processing;
            await _context.SaveChangesAsync();
        }

        var line = await _context.OrderLines
            .Include(l => l.Serials)
            .FirstOrDefaultAsync(l => l.Id == orderLineId && l.OrderId == orderId);

        if (line == null) throw new KeyNotFoundException("Sipariş satırı bulunamadı.");

        // Validasyon: Seri no daha önce eklenmiş mi?
        if (line.Serials.Any(s => s.SerialNumber == serialNumber))
            throw new InvalidOperationException("Bu seri numarası zaten okutulmuş.");

        // Validasyon: Miktar aşımı
        // "Miktar Kontrolü:  ... seri numarası eşleşmesi..."
        if (line.Serials.Count >= line.Qty)
            throw new InvalidOperationException("Bu satır için yeterli sayıda seri numarası girildi.");
        
        // TODO: Nebim Seri No Kontrolü (İsteğe bağlı - Anlık validasyon)
        // Şimdilik sadece kaydediyoruz.

        var serial = new OrderLineSerial
        {
            Id = Guid.NewGuid(),
            OrderLineId = orderLineId,
            SerialNumber = serialNumber,
            ScannedBy = userId,
            ScannedAt = DateTime.UtcNow.AddHours(3),
            IsScanned = true
        };

        _context.OrderLineSerials.Add(serial);
        await _context.SaveChangesAsync();
    }

    public async Task RemoveSerialAsync(Guid orderId, Guid orderLineId, string serialNumber)
    {
         var serial = await _context.OrderLineSerials
            .FirstOrDefaultAsync(s => s.OrderLineId == orderLineId && s.SerialNumber == serialNumber);

        if (serial != null)
        {
            _context.OrderLineSerials.Remove(serial);
            await _context.SaveChangesAsync();
        }
    }


    public async Task CompletePreparationAsync(Guid orderId, string userId)
    {
        var order = await _context.Orders
            .Include(o => o.OrderLines)
            .ThenInclude(ol => ol.Serials)
            .Include(o => o.Customer)
            .ThenInclude(c => c.Addresses)
            .FirstOrDefaultAsync(o => o.Id == orderId);

        if (order == null) throw new KeyNotFoundException("Sipariş bulunamadı.");

        // Tüm satırların miktarı kadar seri no girilmiş mi?
        foreach (var line in order.OrderLines)
        {
            if (line.Serials.Count != (int)line.Qty) // Qty decimal ama tam sayı olmalı
            {
                 throw new InvalidOperationException(
                     $"Hazırlık tamamlanamadı! {line.ItemCode} ürünü için {line.Qty} adet bekleniyor, {line.Serials.Count} adet okutuldu.");
            }
        }
        
        // 1. İrsaliye Gönder (Nebim) - Seri Numaralı
        string? trackingNumber = null;
        try 
        {
            trackingNumber = await SyncWaybillToNebimAsync(order);
        }
        catch (Exception ex)
        {
            // Nebim gönderimi başarısız olsa bile yerelde işlemi tamamlayıp loglayabiliriz 
            // VEYA işlemi tamamen iptal edebiliriz.
            // Kritik süreç olduğu için işlemi durduruyoruz.
             throw new InvalidOperationException($"Nebim İrsaliye gönderimi başarısız: {ex.Message}", ex);
        }

        // 2. Hazırlık Tamamlandı -> Kargo Modülüne Aktar
        var shipment = new Shipment
        {
            OrderId = order.Id,
            Status = "Pending", // Kurye bekliyor
            TrackingNumber = trackingNumber, // Nebim'den dönen İrsaliye No
            CreatedBy = userId,
            CreatedAt = DateTime.UtcNow.AddHours(3)
        };
        _context.Shipments.Add(shipment);

        // 3. Durumu Güncelle
        order.Status = OrderStatus.Shipped; 
        
        await _context.SaveChangesAsync();
    }

    private async Task<string> SyncWaybillToNebimAsync(Order order)
    {
         // Adres ID bul
        var defaultAddress = order.Customer.Addresses
                .Where(a => a.NebimPostalAddressId.HasValue && a.NebimPostalAddressId != Guid.Empty)
                .OrderBy(a => a.AddressTypeCode == "2" ? 0 : 1)
                .FirstOrDefault();
        
        if (defaultAddress?.NebimPostalAddressId == null)
            throw new InvalidOperationException("Müşterinin Nebim adresi bulunamadı.");

        var shippingDate = DateTime.Now.ToString("yyyyMMdd");
        
        var request = new NebimWaybillRequest
        {
            CustomerCode = order.CustomerCode,
            ShippingPostalAddressID = defaultAddress.NebimPostalAddressId.ToString(),
            BillingPostalAddressID = defaultAddress.NebimPostalAddressId.ToString(), // Şimdilik aynı
            WarehouseCode = order.WarehouseCode ?? "M",
            OperationDate = shippingDate,
            ShippingDate = shippingDate,
            Description = $"Order No: {order.OrderNumber} - Hazırlık Tamamlandı",
            Lines = new List<NebimWaybillLine>()
        };

        // Satırları Dönüştür (Split Logic)
        foreach (var line in order.OrderLines)
        {
            // Eğer seri numaraları varsa her birini 1 adet olarak ekle
            if (line.Serials != null && line.Serials.Any())
            {
                foreach (var serial in line.Serials)
                {
                    request.Lines.Add(new NebimWaybillLine
                    {
                        OrderLineID = line.NebimLineId ?? "", // Sipariş bağlantısı için önemli!
                        Qty1 = 1, // Her seri no 1 adettir
                        UsedBarcode = serial.SerialNumber
                    });
                }
            }
            else
            {
                // Seri numarasız ürün (Eğer varsa)
                request.Lines.Add(new NebimWaybillLine
                {
                    OrderLineID = line.NebimLineId ?? "",
                    Qty1 = (double)line.Qty,
                    UsedBarcode = line.Barcode ?? "" // Genel barkod
                });
            }
        }

        var result = await _nebimService.CreateWaybillAsync(request);

        if (!result.Success)
            throw new Exception($"Nebim hatası: {result.Message}");

        return result.Data?.ShippingNumber ?? "";
    }

    public async Task<List<OrderListItemDto>> GetOrdersForWaybillAsync(string customerCode)
    {
        if (string.IsNullOrWhiteSpace(customerCode))
        {
            return new List<OrderListItemDto>();
        }

        // 1. Fetch Approved Orders from local DB
        var orders = await _context.Orders
            .Include(o => o.OrderLines)
             .Where(o => !o.IsDeleted && o.CustomerCode == customerCode)
            .OrderByDescending(o => o.OrderDate)
            .ToListAsync();

        if (!orders.Any())
        {
            return new List<OrderListItemDto>();
        }

        // 2. Collect NebimLineIds
        var nebimLineIds = orders.SelectMany(o => o.OrderLines)
                                 .Where(l => !string.IsNullOrEmpty(l.NebimLineId))
                                 .Select(l => l.NebimLineId!)
                                 .ToList();

        if (!nebimLineIds.Any())
        {
            // If no lines have Nebim ID, then none exist in stOrder.
            return new List<OrderListItemDto>();
        }

        // 3. Check in Nebim
        var existingIds = await _nebimService.CheckOrderLinesExistInNebimAsync(nebimLineIds);
        
        // FIX: Case-insensitive hashset for robust checking
        var existingIdsSet = new HashSet<string>(existingIds, StringComparer.OrdinalIgnoreCase);

        // 4. Filter Orders
        var result = orders
            .Where(o => o.OrderLines.Any(l => !string.IsNullOrEmpty(l.NebimLineId) && existingIdsSet.Contains(l.NebimLineId!)))
            .Select(o => new OrderListItemDto(
                o.Id,
                o.OrderNumber,
                o.CustomerCode,
                o.CustomerName,
                o.OrderDate,
                o.DeliveryDate,
                o.CurrencyCode,
                o.TotalAmount,
                o.Status,
                o.IsSyncedWithNebim,
                o.NebimOrderId,
                o.OrderLines.Count,
                o.CreatedAt
            ))
            .ToList();

        return result;
    }
}
