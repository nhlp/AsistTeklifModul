using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using System.Security.Claims;

namespace Renev.Api.Hubs;

[Authorize]
public class NotificationHub : Hub
{
    // Şu an için ekstra bir metoda gerek yok.
    // Client'lar bağlanacak ve server onlara push yapacak.
}

/// <summary>
/// SignalR'ın kullanıcıyı JWT claim'inden doğru bulmasını sağlar.
/// Varsayılan provider bazen claim URI formatı farkından dolayı hata yapabilir.
/// Bu provider, hem "sub" hem de "nameidentifier" claim'lerini kontrol eder.
/// </summary>
public class JwtUserIdProvider : IUserIdProvider
{
    public string? GetUserId(HubConnectionContext connection)
    {
        // Önce ClaimTypes.NameIdentifier dene (tam URI formatı)
        var userId = connection.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        
        // Bulamazsa "nameidentifier" kısa adını dene
        if (string.IsNullOrEmpty(userId))
        {
            userId = connection.User?.FindFirst("nameidentifier")?.Value;
        }
        
        // Bulamazsa "sub" claim'ini dene (JWT standard)
        if (string.IsNullOrEmpty(userId))
        {
            userId = connection.User?.FindFirst("sub")?.Value;
        }
        
        return userId;
    }
}
