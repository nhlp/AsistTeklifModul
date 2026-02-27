using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Hubs;
using Microsoft.AspNetCore.SignalR;
using Renev.Api.Dtos;

namespace Renev.Api.Services;

public interface INotificationService
{
    Task<List<NotificationDto>> GetUnreadNotificationsAsync(string userIdStr);
    Task CreateNotificationAsync(string userIdStr, string title, string message, string? link = null);
    Task MarkAsReadAsync(Guid notificationId, string userIdStr);
    Task MarkAllAsReadAsync(string userIdStr);
}

public class NotificationService : INotificationService
{
    private readonly RenevDbContext _context;
    private readonly IHubContext<NotificationHub> _hubContext;
    private readonly ILogger<NotificationService> _logger;

    public NotificationService(
        RenevDbContext context,
        IHubContext<NotificationHub> hubContext,
        ILogger<NotificationService> logger)
    {
        _context = context;
        _hubContext = hubContext;
        _logger = logger;
    }

    public async Task<List<NotificationDto>> GetUnreadNotificationsAsync(string userIdStr)
    {
        if (!Guid.TryParse(userIdStr, out var userId)) return new List<NotificationDto>();

        var notifications = await _context.Notifications
            .Where(n => n.UserId == userId && !n.IsRead)
            .OrderByDescending(n => n.CreatedAt)
            .Take(20)
            .Select(n => new NotificationDto 
            {
                Id = n.Id,
                Title = n.Title,
                Message = n.Message,
                CreatedAt = n.CreatedAt,
                IsRead = n.IsRead,
                Link = n.Link
            })
            .ToListAsync();

        return notifications;
    }

    public async Task CreateNotificationAsync(string userIdStr, string title, string message, string? link = null)
    {
        if (!Guid.TryParse(userIdStr, out var userId)) return;

        var notification = new Notification
        {
            UserId = userId,
            Title = title,
            Message = message,
            Link = link,
            CreatedAt = DateTime.UtcNow.AddHours(3),
            IsRead = false
        };

        _context.Notifications.Add(notification);
        await _context.SaveChangesAsync();

        // SignalR ile anlık gönderim
        try
        {
            var dto = new NotificationDto
            {
                Id = notification.Id,
                Title = notification.Title,
                Message = notification.Message,
                CreatedAt = notification.CreatedAt,
                IsRead = notification.IsRead,
                Link = notification.Link
            };
            
            // JwtUserIdProvider ClaimTypes.NameIdentifier'dan userId'yi okur.
            // userId.ToString() lowercase guid formatı döndürür — claim ile eşleşmeli.
            var signalRUserId = userId.ToString();
            
            _logger.LogInformation("[SignalR] Kullanıcıya bildirim gönderiliyor: {UserId}", signalRUserId);
            
            await _hubContext.Clients.User(signalRUserId).SendAsync("ReceiveNotification", dto);
            
            _logger.LogInformation("[SignalR] Bildirim gönderildi: {NotificationId} -> {UserId}", notification.Id, signalRUserId);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to send SignalR notification to user {UserId}", userId);
        }
    }

    public async Task MarkAsReadAsync(Guid notificationId, string userIdStr)
    {
        if (!Guid.TryParse(userIdStr, out var userId)) return;

        var notification = await _context.Notifications
            .FirstOrDefaultAsync(n => n.Id == notificationId && n.UserId == userId);

        if (notification != null && !notification.IsRead)
        {
            notification.IsRead = true;
            await _context.SaveChangesAsync();
        }
    }

    public async Task MarkAllAsReadAsync(string userIdStr)
    {
         if (!Guid.TryParse(userIdStr, out var userId)) return;

         var unreadNotifications = await _context.Notifications
            .Where(n => n.UserId == userId && !n.IsRead)
            .ToListAsync();

         if (unreadNotifications.Any())
         {
             foreach (var notification in unreadNotifications)
             {
                 notification.IsRead = true;
             }
             await _context.SaveChangesAsync();
         }
    }
}
