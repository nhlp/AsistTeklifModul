using System;

namespace Renev.Api.Dtos;

public class NotificationDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; }
    /// <summary>Deep link URL for navigation (e.g. /quotes/{id})</summary>
    public string? Link { get; set; }
}
