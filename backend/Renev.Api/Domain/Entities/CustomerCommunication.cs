using System.ComponentModel.DataAnnotations;
using Renev.Api.Domain.Enums; // Bu using ifadesini eklediğinizden emin olun

namespace Renev.Api.Domain.Entities;

public class CustomerCommunication
{
    public Guid Id { get; set; } = Guid.NewGuid();

    // DEĞİŞTİ: Alanın adı "CommunicationType" oldu ve tipi "CommunicationTypeCode" enum'ı oldu.
    public CommunicationTypeCode CommunicationType { get; set; }

    [MaxLength(100)]
    public required string CommAddress { get; set; }

    // --- Uygulamaya Özel Alanlar ---
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // --- İlişki Alanları ---
    public Guid CustomerId { get; set; }
    public Customer Customer { get; set; } = null!;
}