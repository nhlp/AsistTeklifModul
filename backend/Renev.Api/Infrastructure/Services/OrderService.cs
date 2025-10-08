using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Domain.Enums;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;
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

            // Uyarı: Müşteri sistemde yoksa da devam ediyoruz (Nebim'de olabilir)
            if (customer == null)
            {
                _logger.LogWarning("Customer not found in local DB: {CustomerCode}", dto.CustomerCode);
            }
        }


        // 2. Hesaplama yap
        var calculation = await CalculateOrderAsync(dto);

        // 3. Order entity oluştur
        var order = new Order
        {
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
            Status = OrderStatus.Pending,
            IsCompleted = false,

            CreatedBy = userId,
            CreatedAt = DateTime.UtcNow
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

                CreatedAt = DateTime.UtcNow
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

        // ✅ Onaylayan/Reddeden kullanıcı bilgilerini al
        string? approvedByName = null;
        string? rejectedByName = null;

        if (!string.IsNullOrEmpty(order.ApprovedBy))
        {
            var approver = await _context.Users
                .FirstOrDefaultAsync(u => u.Id.ToString() == order.ApprovedBy);
            approvedByName = approver?.UserName ?? order.ApprovedBy;
        }

        if (!string.IsNullOrEmpty(order.RejectedBy))
        {
            var rejecter = await _context.Users
                .FirstOrDefaultAsync(u => u.Id.ToString() == order.RejectedBy);
            rejectedByName = rejecter?.UserName ?? order.RejectedBy;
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

            // ✅ Kullanıcı ADLARI
            order.ApprovedAt,
            approvedByName,  // Bu satır değişti
            order.RejectedAt,
            rejectedByName,  // Bu satır değişti
            order.RejectionReason,

            order.CreatedAt,
            order.CreatedBy,
            order.UpdatedAt,
            order.UpdatedBy,
            order.OrderLines.Select(MapToOrderLineDto).ToList()
        );
    }
    public async Task<OrderSearchResultDto> SearchOrdersAsync(OrderSearchFilterDto filter)
    {
        var query = _context.Orders
            .Include(o => o.OrderLines)
            .Where(o => !o.IsDeleted)
            .AsQueryable();

        // Filtreler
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
            .ToListAsync();

        var orderDtos = orders.Select(MapToOrderListItemDto).ToList();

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
                CreatedAt = DateTime.UtcNow
            };

            _context.OrderLines.Add(orderLine); // ✅ Context'e ekle
        }

        order.UpdatedAt = DateTime.UtcNow;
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
        order.DeletedAt = DateTime.UtcNow;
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
        order.UpdatedAt = DateTime.UtcNow;
        order.UpdatedBy = userId;
        //  Eğer Approved'a geçiş yapılıyorsa, onay bilgilerini kaydet
        if (dto.NewStatus == OrderStatus.Approved && oldStatus != OrderStatus.Approved)
        {
            order.ApprovedAt = DateTime.UtcNow;
            order.ApprovedBy = userId;

            _logger.LogInformation("Order {OrderId} approved by {UserId}", order.Id, userId);
        }
        // Eğer Cancelled'a geçiş yapılıyorsa, red bilgilerini kaydet
        if (dto.NewStatus == OrderStatus.Cancelled && oldStatus != OrderStatus.Cancelled)
        {
            order.RejectedAt = DateTime.UtcNow;
            order.RejectedBy = userId;
            order.RejectionReason = dto.Reason;

            _logger.LogInformation("Order {OrderId} cancelled by {UserId}. Reason: {Reason}",
                order.Id, userId, dto.Reason ?? "No reason provided");
        }
        await _context.SaveChangesAsync();

        _logger.LogInformation("Order status changed: {OrderId} from {OldStatus} to {NewStatus} by {UserId}",
            order.Id, order.Status, dto.NewStatus, userId);

        return await GetOrderByIdAsync(order.Id);
    }

    // Services/OrderService.cs

    //public async Task<NebimOrderResponseDto> SyncOrderToNebimAsync(Guid orderId)
    //{
    //    var order = await _context.Orders
    //      .Include(o => o.Customer) // Müşteri bilgisini de al
    //          .Include(o => o.OrderLines)
    //      .FirstOrDefaultAsync(o => o.Id == orderId && !o.IsDeleted);

    //    if (order == null)
    //    {
    //        throw new KeyNotFoundException($"Sipariş bulunamadı: {orderId}");
    //    }

    //    if (order.Customer == null)
    //    {
    //        throw new InvalidOperationException($"Siparişin müşterisi bulunamadı: {orderId}");
    //    }

    //    // Sadece "Onaylandı" durumundaki siparişler gönderilebilir
    //    if (order.Status != OrderStatus.Approved)
    //    {
    //        return new NebimOrderResponseDto(
    //          false,
    //          $"Sipariş durumu Nebim'e göndermeye uygun değil: {order.Status}",
    //          null, null, new List<string> { "Sadece 'Onaylandı' durumundaki siparişler gönderilebilir." }
    //        );
    //    }

    //    try
    //    {
    //        const int modelType = 5; // Toptan Satış Siparişi

    //        // Nebim payload'ını oluştur (GÜNCELLENMİŞ HALİ)
    //        var nebimRequest = new NebimOrderRequestDto(
    //            ModelType: modelType,
    //            CustomerCode: order.CustomerCode,
    //            OfficeCode: order.OfficeCode,
    //            WarehouseCode: order.WarehouseCode,
    //            StoreCode: null, // Toptan için her zaman null
    //            DeliveryCompanyCode: order.DeliveryCompanyCode ?? "", // DÜZELTME: null ise boş string gönder
    //            ShipmentMethodCode: (int)order.ShipmentMethod,
    //            OrderDate: order.OrderDate.ToString("o"),
    //            IsCompleted: true, // Sipariş tamamlandı olarak gönderiliyor
    //            IsSalesViaInternet: false,
    //            DocumentNumber: order.Id.ToString(),
    //            Description: order.Description ?? "", // DÜZELTME: null ise boş string gönder

    //            // Satırlar - EN ÖNEMLİ DÜZELTME BURADA
    //            Lines: order.OrderLines.Select(line =>
    //            {
    //                if (!string.IsNullOrEmpty(line.Barcode))
    //                {
    //                    // Barkod varsa, diğer kodları boş string gönder
    //                    return new NebimOrderLineDto(
    //                        ItemCode: "",
    //                        ColorCode: "",
    //                        ItemDim1Code: "",
    //                        UsedBarcode: line.Barcode,
    //                        Qty1: line.Qty,
    //                        LDisRate1: line.DiscountRate,
    //                        PriceVI: line.UnitPrice, // Teyit: Bu fiyatın KDV DAHİL olduğundan emin ol!
    //                        LineDescription: line.LineDescription ?? ""
    //                    );
    //                }
    //                else
    //                {
    //                    // Barkod yoksa, barkodu boş string gönder
    //                    return new NebimOrderLineDto(
    //                        ItemCode: line.ItemCode, // Bu alan zorunlu, dolu gelmeli
    //                        ColorCode: line.ColorCode ?? "",
    //                        ItemDim1Code: line.ItemDim1Code ?? "",
    //                        UsedBarcode: "",
    //                        Qty1: line.Qty,
    //                        LDisRate1: line.DiscountRate,
    //                        PriceVI: line.UnitPrice, // Teyit: Bu fiyatın KDV DAHİL olduğundan emin ol!
    //                        LineDescription: line.LineDescription ?? ""
    //                    );
    //                }
    //            }).ToList(),

    //            Discounts: null,
    //            Payments: null
    //        );

    //        // Nebim'e gönder
    //        var result = await _nebimService.CreateOrderInNebimAsync(nebimRequest);

    //        // Sonucu veritabanına işle
    //        if (result.Success)
    //        {
    //            order.IsSyncedWithNebim = true;
    //            order.LastNebimSyncAt = DateTime.UtcNow;
    //            order.OrderNumber = result.OrderNumber; // Nebim'den dönen sipariş numarasını kaydet
    //            order.NebimOrderId = result.NebimOrderId;
    //            order.Status = OrderStatus.Processing; // Durumu "İşleniyor" olarak güncelle
    //            order.LastNebimSyncError = null;
    //        }
    //        else
    //        {
    //            order.LastNebimSyncError = result.Message;
    //            order.LastNebimSyncAt = DateTime.UtcNow;
    //        }

    //        await _context.SaveChangesAsync();

    //        return result;
    //    }
    //    catch (Exception ex)
    //    {
    //        _logger.LogError(ex, "Exception during order sync to Nebim for OrderId: {OrderId}", orderId);
    //        // Hata durumunda DB'ye logla
    //        order.LastNebimSyncError = ex.Message;
    //        order.LastNebimSyncAt = DateTime.UtcNow;
    //        await _context.SaveChangesAsync();

    //        return new NebimOrderResponseDto(false, ex.Message, null, null, new List<string> { ex.Message });
    //    }
    //}
    // Services/OrderService.cs -> SyncOrderToNebimAsync metodunu GEÇİCİ OLARAK değiştir

    // Services/OrderService.cs
    // Services/OrderService.cs
    // SyncOrderToNebimAsync metodunu GÜNCELLEYİN

    public async Task<NebimOrderResponseDto> SyncOrderToNebimAsync(Guid orderId)
    {
        var order = await _context.Orders
            .Include(o => o.Customer)
                .ThenInclude(c => c.Addresses)
            .Include(o => o.OrderLines)
            .FirstOrDefaultAsync(o => o.Id == orderId && !o.IsDeleted);

        if (order == null)
            throw new KeyNotFoundException($"Sipariş bulunamadı: {orderId}");

        if (order.Customer == null)
            throw new InvalidOperationException($"Siparişin müşterisi bulunamadı: {orderId}");

        if (order.Status != OrderStatus.Approved)
        {
            return new NebimOrderResponseDto(
                false,
                $"Sipariş durumu Nebim'e göndermeye uygun değil: {order.Status}",
                null, null,
                new List<string> { "Sadece 'Onaylandı' durumundaki siparişler gönderilebilir." }
            );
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

                Lines: order.OrderLines.Select(line => new NebimOrderLineDto(
                    ItemCode: string.IsNullOrEmpty(line.Barcode) ? line.ItemCode : "",
                    ColorCode: string.IsNullOrEmpty(line.Barcode) ? (line.ColorCode ?? "") : "",
                    ItemDim1Code: string.IsNullOrEmpty(line.Barcode) ? (line.ItemDim1Code ?? "") : "",
                    UsedBarcode: line.Barcode ?? "",
                    Qty1: line.Qty,
                    LDisRate1: line.DiscountRate,
                    PriceVI: line.UnitPrice,
                    LineDescription: line.LineDescription ?? ""
                )).ToList(),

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
                order.LastNebimSyncAt = DateTime.UtcNow;
                order.OrderNumber = result.OrderNumber;
                order.NebimOrderId = result.NebimOrderId;
                order.Status = OrderStatus.Processing;
                order.LastNebimSyncError = null;

                _logger.LogInformation("Order {OrderId} synced successfully. OrderNumber: {OrderNumber}",
                    orderId, result.OrderNumber);
            }
            else
            {
                order.LastNebimSyncError = result.Message;
                order.LastNebimSyncAt = DateTime.UtcNow;
                _logger.LogError("Order sync failed: {Error}", result.Message);
            }

            await _context.SaveChangesAsync();
            return result;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception during order sync for OrderId: {OrderId}", orderId);
            order.LastNebimSyncError = ex.Message;
            order.LastNebimSyncAt = DateTime.UtcNow;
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

    public async Task<OrderCalculationDto> CalculateOrderAsync(CreateOrderDto dto)
    {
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
            line.LineDescription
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
            order.OrderLines.Count,
            order.CreatedAt
        );
    }
}