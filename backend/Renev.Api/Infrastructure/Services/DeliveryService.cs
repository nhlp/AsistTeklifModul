using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Domain.Enums;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Services;

namespace Renev.Api.Infrastructure.Services;

public class DeliveryService : IDeliveryService
{
    private readonly RenevDbContext _context;
    private readonly IAuditService _auditService;
    private readonly IEmailService _emailService;

    public DeliveryService(RenevDbContext context, IAuditService auditService, IEmailService emailService)
    {
        _context = context;
        _auditService = auditService;
        _emailService = emailService;
    }

    public async Task<List<DeliveryShipmentDto>> GetPendingShipmentsAsync()
    {
        // 1. Order-Based Waybills linked to DeliveryShipment (or not)
        // We want Waybills where (DeliveryShipment is null OR DeliveryShipment.Status == ReadyForShipment)
        
        var waybills = await _context.Waybills
            .Include(w => w.Customer)
            .AsNoTracking()
            .ToListAsync();

        var wholesaleWaybills = await _context.WholesaleWaybills
            .Include(w => w.Customer)
            .AsNoTracking()
            .ToListAsync();

        var existingDeliveries = await _context.DeliveryShipments
            .AsNoTracking()
            .ToListAsync();

        var pendingList = new List<DeliveryShipmentDto>();

        // Filter and Map Waybills
        foreach (var wb in waybills)
        {
            var delivery = existingDeliveries.FirstOrDefault(d => d.WaybillId == wb.Id);
            if (delivery == null || delivery.Status == DeliveryStatus.ReadyForShipment)
            {
                pendingList.Add(new DeliveryShipmentDto
                {
                    Id = wb.Id, // Use Waybill  ID for pending list to ensure uniqueness and for assignment logic
                    WaybillId = wb.Id,
                    WaybillNumber = wb.WaybillNumber,
                    CustomerName = wb.Customer?.CurrAccDescription ?? wb.CustomerCode,
                    AddressText = wb.ShippingAddressText ?? wb.BillingAddressText ?? "Adres Yok",
                    Status = delivery?.Status ?? DeliveryStatus.ReadyForShipment,
                    CreatedAt = wb.CreatedAt,
                    CourierUserId = delivery?.CourierUserId,
                    SourceType = "Waybill"
                });
            }
        }

        // Filter and Map Wholesale Waybills
        foreach (var wb in wholesaleWaybills)
        {
            var delivery = existingDeliveries.FirstOrDefault(d => d.WholesaleWaybillId == wb.Id);
            if (delivery == null || delivery.Status == DeliveryStatus.ReadyForShipment)
            {
                pendingList.Add(new DeliveryShipmentDto
                {
                    Id = wb.Id, // Use Wholesale Waybill ID
                    WholesaleWaybillId = wb.Id,
                    WholesaleWaybillNumber = wb.WaybillNumber,
                    CustomerName = wb.Customer?.CurrAccDescription ?? wb.CustomerCode,
                    AddressText = wb.ShippingAddressText ?? wb.BillingAddressText ?? "Adres Yok",
                    Status = delivery?.Status ?? DeliveryStatus.ReadyForShipment,
                    CreatedAt = wb.CreatedAt,
                    CourierUserId = delivery?.CourierUserId,
                    SourceType = "WholesaleWaybill",
                    WaybillNumber = wb.WaybillNumber
                });
            }
        }

        return pendingList.OrderByDescending(x => x.CreatedAt).ToList();
    }

    public async Task<List<DeliveryShipmentDto>> GetMyDeliveriesAsync(Guid courierUserId)
    {
        var deliveries = await _context.DeliveryShipments
            .Include(d => d.Waybill).ThenInclude(w => w.Customer)
            .Include(d => d.WholesaleWaybill).ThenInclude(w => w.Customer)
            .Where(d => d.CourierUserId == courierUserId)
            .OrderByDescending(d => d.CreatedAt)
            .ToListAsync();

        return deliveries.Select(d => new DeliveryShipmentDto
        {
            Id = d.Id,
            WaybillId = d.WaybillId,
            WaybillNumber = d.Waybill?.WaybillNumber,
            WholesaleWaybillId = d.WholesaleWaybillId,
            WholesaleWaybillNumber = d.WholesaleWaybill?.WaybillNumber,
            CustomerName = d.Waybill?.Customer?.CurrAccDescription ?? d.WholesaleWaybill?.Customer?.CurrAccDescription ?? "N/A",
            AddressText = d.Waybill?.ShippingAddressText ?? d.WholesaleWaybill?.ShippingAddressText ?? "N/A",
            CourierUserId = d.CourierUserId,
            Status = d.Status,
            CreatedAt = d.CreatedAt,
            DeliveredAt = d.DeliveredAt,
            SourceType = d.WaybillId.HasValue ? "Waybill" : "WholesaleWaybill"
        }).ToList();
    }

    public async Task AssignCourierAsync(AssignCourierRequest request, Guid assignedByUserId)
    {
        foreach (var item in request.Items)
        {
            DeliveryShipment? shipment;
            bool isNew = false;
            
            if (item.IsWholesale)
            {
                shipment = await _context.DeliveryShipments.FirstOrDefaultAsync(d => d.WholesaleWaybillId == item.Id);
                if (shipment == null)
                {
                    shipment = new DeliveryShipment { WholesaleWaybillId = item.Id };
                    _context.DeliveryShipments.Add(shipment);
                    isNew = true;
                }
            }
            else
            {
                shipment = await _context.DeliveryShipments.FirstOrDefaultAsync(d => d.WaybillId == item.Id);
                if (shipment == null)
                {
                    shipment = new DeliveryShipment { WaybillId = item.Id };
                    _context.DeliveryShipments.Add(shipment);
                    isNew = true;
                }
            }

            var oldStatus = shipment.Status;
            shipment.CourierUserId = request.CourierId;
            shipment.Status = DeliveryStatus.Assigned;
            shipment.CreatedBy = assignedByUserId.ToString(); // Or UpdatedBy logic

            if (isNew || oldStatus != DeliveryStatus.Assigned)
            {
                try
                {
                    await _context.SaveChangesAsync();
                }
                catch (Exception ex)
                {
                    throw new Exception($"DB Error: {ex.Message} Inner: {ex.InnerException?.Message}");
                }
                
                // Audit log, log errors but don't stop flow if audit fails
                try 
                {
                    await _auditService.LogChangeAsync<object>("STATUS_CHANGE", new { Status = oldStatus }, new { Status = shipment.Status, CourierId = request.CourierId }, "DeliveryShipment", shipment.Id.ToString());
                }
                catch
                {
                    // Audit failure shouldn't stop the process
                }
            }
        }
        await _context.SaveChangesAsync();
    }

    public async Task TakeCustodyAsync(List<Guid> deliveryShipmentIds, Guid courierUserId)
    {
        var shipments = await _context.DeliveryShipments
            .Where(d => deliveryShipmentIds.Contains(d.Id) && d.CourierUserId == courierUserId)
            .ToListAsync();

        foreach (var shipment in shipments)
        {
            if (shipment.Status == DeliveryStatus.Assigned)
            {
                var oldStatus = shipment.Status;
                shipment.Status = DeliveryStatus.InCustody;
                
                await _auditService.LogChangeAsync<object>("STATUS_CHANGE", new { Status = oldStatus }, new { Status = shipment.Status }, "DeliveryShipment", shipment.Id.ToString());
            }
        }
        await _context.SaveChangesAsync();
    }

    public async Task InitiateDeliveryAsync(Guid deliveryShipmentId, Guid courierUserId)
    {
        var shipment = await _context.DeliveryShipments
            .Include(d => d.Waybill).ThenInclude(w => w.Customer)
            .Include(d => d.WholesaleWaybill).ThenInclude(w => w.Customer)
            .FirstOrDefaultAsync(d => d.Id == deliveryShipmentId);

        if (shipment == null) throw new Exception("Sevkiyat bulunamadı.");
        
        // Ensure courier owns this
        // if (shipment.CourierUserId != courierUserId) throw new Exception("Yetkisiz işlem.");

        // Get Customer Email
        string? email = shipment.Waybill?.Customer?.Email ?? shipment.WholesaleWaybill?.Customer?.Email;
        if (string.IsNullOrEmpty(email)) throw new Exception("Müşteri email adresi bulunamadı.");

        // Generate Code
        var code = Random.Shared.Next(100000, 999999).ToString();
        shipment.DeliveryCode = code;
        shipment.DeliveryCodeExpiresAt = DateTime.UtcNow.AddHours(3).AddMinutes(15);
        shipment.CustomerEmail = email;

        await _context.SaveChangesAsync();

        // Send SMS/Email
        await _emailService.SendCustomEmailAsync(email, "Teslimat Doğrulama Kodu", 
            $"<h3>Merhaba,</h3><p>Sipariş teslimatı için doğrulama kodunuz:</p><h1>{code}</h1><p>Kurye personeline iletiniz.</p>");
    }

    public async Task CompleteDeliveryAsync(CompleteDeliveryRequest request, Guid courierUserId)
    {
        var shipment = await _context.DeliveryShipments
             .Include(d => d.Waybill).ThenInclude(w => w.Customer)
             .Include(d => d.WholesaleWaybill).ThenInclude(w => w.Customer)
             .FirstOrDefaultAsync(d => d.Id == request.DeliveryShipmentId);

        if (shipment == null) throw new Exception("Sevkiyat bulunamadı.");

        if (shipment.DeliveryCode != request.OtpCode)
             throw new Exception("Hatalı doğrulama kodu!");

        if (shipment.DeliveryCodeExpiresAt < DateTime.UtcNow.AddHours(3))
             throw new Exception("Doğrulama kodu süresi dolmuş. Yeniden kod isteyiniz.");

         var oldStatus = shipment.Status;
         shipment.Status = DeliveryStatus.Delivered;
         shipment.DeliveredAt = DateTime.UtcNow.AddHours(3);
         shipment.DeliveryLatitude = request.Latitude;
         shipment.DeliveryLongitude = request.Longitude;

         await _context.SaveChangesAsync();
         
         await _auditService.LogChangeAsync<object>("STATUS_CHANGE", new { Status = oldStatus }, new { Status = shipment.Status }, "DeliveryShipment", shipment.Id.ToString());

         // Send Success Email
         string? email = shipment.CustomerEmail;
         if (!string.IsNullOrEmpty(email))
         {
             await _emailService.SendCustomEmailAsync(email, "Teslimatınız Gerçekleşti", 
                 $"<h3>Teslimat Başarılı</h3><p>Siparişiniz başarıyla teslim edilmiştir. Bizi tercih ettiğiniz için teşekkür ederiz.</p>");
         }
    }

    public async Task FailDeliveryAsync(FailDeliveryRequest request, Guid courierUserId)
    {
         var shipment = await _context.DeliveryShipments.FirstOrDefaultAsync(d => d.Id == request.DeliveryShipmentId);
         if (shipment == null) throw new Exception("Sevkiyat bulunamadı.");

         var oldStatus = shipment.Status;
         shipment.Status = DeliveryStatus.DeliveryFailed;
         shipment.DeliveryFailureReason = request.Reason;
         shipment.DeliveryLatitude = request.Latitude;
         shipment.DeliveryLongitude = request.Longitude;

         await _context.SaveChangesAsync();
         
         await _auditService.LogChangeAsync<object>("STATUS_CHANGE", new { Status = oldStatus }, new { Status = shipment.Status, Reason = request.Reason }, "DeliveryShipment", shipment.Id.ToString());
    }
    public async Task<List<DeliveryShipmentDto>> GetAllShipmentsAsync()
    {
        var waybills = await _context.Waybills.Include(w => w.Customer).AsNoTracking().ToListAsync();
        var wholesaleWaybills = await _context.WholesaleWaybills.Include(w => w.Customer).AsNoTracking().ToListAsync();
        
        // Include CourierUser to get name
        var existingDeliveries = await _context.DeliveryShipments
            .Include(d => d.CourierUser)
            .AsNoTracking()
            .ToListAsync();

        var list = new List<DeliveryShipmentDto>();

        // Waybills
        foreach (var wb in waybills)
        {
            var delivery = existingDeliveries.FirstOrDefault(d => d.WaybillId == wb.Id);
            list.Add(new DeliveryShipmentDto
            {
                Id = wb.Id, 
                WaybillId = wb.Id,
                WaybillNumber = wb.WaybillNumber,
                CustomerName = wb.Customer?.CurrAccDescription ?? wb.CustomerCode,
                AddressText = wb.ShippingAddressText ?? wb.BillingAddressText ?? "Adres Yok",
                Status = delivery?.Status ?? DeliveryStatus.ReadyForShipment,
                CreatedAt = delivery?.CreatedAt ?? wb.CreatedAt,
                CourierUserId = delivery?.CourierUserId,
                CourierName = delivery?.CourierUser?.UserName, // Map Courier Name
                SourceType = "Waybill"
            });
        }

        // Wholesale
        foreach (var wb in wholesaleWaybills)
        {
            var delivery = existingDeliveries.FirstOrDefault(d => d.WholesaleWaybillId == wb.Id);
            list.Add(new DeliveryShipmentDto
            {
                Id = wb.Id,
                WholesaleWaybillId = wb.Id,
                WholesaleWaybillNumber = wb.WaybillNumber,
                WaybillNumber = wb.WaybillNumber, 
                CustomerName = wb.Customer?.CurrAccDescription ?? wb.CustomerCode,
                AddressText = wb.ShippingAddressText ?? wb.BillingAddressText ?? "Adres Yok",
                Status = delivery?.Status ?? DeliveryStatus.ReadyForShipment,
                CreatedAt = delivery?.CreatedAt ?? wb.CreatedAt,
                CourierUserId = delivery?.CourierUserId,
                CourierName = delivery?.CourierUser?.UserName, // Map Courier Name
                SourceType = "WholesaleWaybill"
            });
        }

        return list.OrderByDescending(x => x.CreatedAt).ToList();
    }

    public async Task<DeliveryDetailDto> GetDeliveryDetailAsync(Guid id)
    {
        // 1. Try to find by DeliveryShipment.Id
        var shipment = await _context.DeliveryShipments
             .Include(d => d.Waybill).ThenInclude(w => w.Customer)
             .Include(d => d.Waybill).ThenInclude(w => w.WaybillLines).ThenInclude(wl => wl.OrderLine)
             .Include(d => d.WholesaleWaybill).ThenInclude(w => w.Customer)
             .Include(d => d.WholesaleWaybill).ThenInclude(w => w.WholesaleWaybillLines)
             .Include(d => d.CourierUser)
             .AsNoTracking()
             .FirstOrDefaultAsync(d => d.Id == id);

        // 2. If not found, try to find by WaybillId/WholesaleWaybillId (maybe passed from list)
        if (shipment == null)
        {
            shipment = await _context.DeliveryShipments
                 .Include(d => d.Waybill).ThenInclude(w => w.Customer)
                 .Include(d => d.Waybill).ThenInclude(w => w.WaybillLines).ThenInclude(wl => wl.OrderLine)
                 .Include(d => d.WholesaleWaybill).ThenInclude(w => w.Customer)
                 .Include(d => d.WholesaleWaybill).ThenInclude(w => w.WholesaleWaybillLines)
                 .Include(d => d.CourierUser)
                 .AsNoTracking()
                 .FirstOrDefaultAsync(d => d.WaybillId == id || d.WholesaleWaybillId == id);
        }

        // 3. If still null, it might be a raw Waybill (Status = ReadyForShipment)
        if (shipment == null)
        {
            return await GetDetailForRawWaybillAsync(id);
        }

        // ... Existing Logic for Shipment ...
        // Build DTO
        var dto = new DeliveryDetailDto
        {
            Id = shipment.Id,
            Status = shipment.Status,
            SourceType = shipment.WaybillId.HasValue ? "Waybill" : "WholesaleWaybill",
            WaybillNumber = shipment.Waybill?.WaybillNumber ?? shipment.WholesaleWaybill?.WaybillNumber ?? "",
            CustomerName = shipment.Waybill?.Customer?.CurrAccDescription ?? shipment.WholesaleWaybill?.Customer?.CurrAccDescription ?? "",
            AddressText = shipment.Waybill?.ShippingAddressText ?? shipment.WholesaleWaybill?.ShippingAddressText ?? "",
            FailureReason = shipment.DeliveryFailureReason
        };

        // ITEMS mapping
        if (shipment.WholesaleWaybill != null)
        {
            dto.Items = shipment.WholesaleWaybill.WholesaleWaybillLines.Select(l => new DeliveryItemDto
            {
                ProductCode = l.ItemCode ?? "",
                ProductName = l.ItemDescription ?? "",
                Quantity = l.Quantity,
                SerialNumber = l.SerialNumber
            }).ToList();
        }
        else if (shipment.Waybill != null)
        {
            if (shipment.Waybill.WaybillLines.Any())
            {
                 dto.Items = shipment.Waybill.WaybillLines.Select(l => new DeliveryItemDto
                {
                    ProductCode = l.OrderLine?.ItemCode ?? "",
                    ProductName = l.OrderLine?.ItemDescription ?? "",
                    Quantity = l.Quantity,
                    SerialNumber = l.SerialNumber ?? "" 
                }).ToList();
            }
        }

        // TIMELINE
        var logs = await _context.AuditLogs
            .Where(l => l.EntityId == shipment.Id.ToString() && l.EntityType == "DeliveryShipment" && l.Action == "STATUS_CHANGE")
            .OrderBy(l => l.CreatedAt)
            .ToListAsync();

        // Helper to get user name
        string GetUserName(string userIdOrName)
        {
             // Simplified lookup
             return userIdOrName;
        }

        string creatorName = shipment.CreatedBy;
        if (Guid.TryParse(shipment.CreatedBy, out var creatorId))
        {
            var user = await _context.Users.FindAsync(creatorId);
            if (user != null) creatorName = user.UserName;
        }

        dto.Timeline.Add(new DeliveryTimelineEventDto
        {
            Status = "Oluşturuldu",
            Timestamp = shipment.CreatedAt,
            User = creatorName,
            Description = "Sevkiyat talebi oluşturuldu.",
            IsCompleted = true
        });

        foreach(var log in logs)
        {
            string statusText = "Durum Değişikliği";
            try {
                if(log.NewValues?.Contains("Assigned") == true || log.NewValues?.Contains(":20") == true) statusText = "Atandı";
                else if(log.NewValues?.Contains("InCustody") == true || log.NewValues?.Contains(":30") == true) statusText = "Zimmete Alındı";
                else if(log.NewValues?.Contains("Delivered") == true || log.NewValues?.Contains(":40") == true) statusText = "Teslim Edildi";
                else if(log.NewValues?.Contains("DeliveryFailed") == true || log.NewValues?.Contains(":50") == true) statusText = "Teslim Edilemedi";
            } catch {}

            dto.Timeline.Add(new DeliveryTimelineEventDto
            {
                Status = statusText,
                Timestamp = log.CreatedAt,
                User = log.UserName ?? "Sistem",
                Description = $"Durum güncellendi: {statusText}",
                IsCompleted = true
            });
        }

        return dto;
    }

    private async Task<DeliveryDetailDto> GetDetailForRawWaybillAsync(Guid id)
    {
        // Try Waybill
        var wb = await _context.Waybills
            .Include(w => w.Customer)
            .Include(w => w.WaybillLines).ThenInclude(wl => wl.OrderLine)
            .AsNoTracking()
            .FirstOrDefaultAsync(w => w.Id == id);

        if (wb != null)
        {
            var dto = new DeliveryDetailDto
            {
                Id = wb.Id,
                Status = DeliveryStatus.ReadyForShipment,
                SourceType = "Waybill",
                WaybillNumber = wb.WaybillNumber,
                CustomerName = wb.Customer?.CurrAccDescription ?? wb.CustomerCode,
                AddressText = wb.ShippingAddressText ?? wb.BillingAddressText ?? "",
            };
            
             dto.Items = wb.WaybillLines.Select(l => new DeliveryItemDto
            {
                ProductCode = l.OrderLine?.ItemCode ?? "",
                ProductName = l.OrderLine?.ItemDescription ?? "",
                Quantity = l.Quantity,
                SerialNumber = l.SerialNumber ?? "" 
            }).ToList();

            dto.Timeline.Add(new DeliveryTimelineEventDto { Status = "Hazır", Timestamp = wb.CreatedAt, User = "Sistem", Description = "İrsaliye oluşturuldu, sevkiyata hazır.", IsCompleted = true });
            return dto;
        }

        // Try Wholesale
        var wwb = await _context.WholesaleWaybills
            .Include(w => w.Customer)
            .Include(w => w.WholesaleWaybillLines)
            .AsNoTracking()
            .FirstOrDefaultAsync(w => w.Id == id);

        if (wwb != null)
        {
            var dto = new DeliveryDetailDto
            {
                Id = wwb.Id,
                Status = DeliveryStatus.ReadyForShipment,
                SourceType = "WholesaleWaybill",
                WaybillNumber = wwb.WaybillNumber,
                CustomerName = wwb.Customer?.CurrAccDescription ?? wwb.CustomerCode,
                AddressText = wwb.ShippingAddressText ?? wwb.BillingAddressText ?? "",
            };

            dto.Items = wwb.WholesaleWaybillLines.Select(l => new DeliveryItemDto
            {
                ProductCode = l.ItemCode ?? "",
                ProductName = l.ItemDescription ?? "",
                Quantity = l.Quantity,
                SerialNumber = l.SerialNumber
            }).ToList();

            dto.Timeline.Add(new DeliveryTimelineEventDto { Status = "Hazır", Timestamp = wwb.CreatedAt, User = "Sistem", Description = "İrsaliye oluşturuldu, sevkiyata hazır.", IsCompleted = true });
            return dto;
        }

        throw new Exception("Kayıt bulunamadı.");
    }
}
