using Renev.Api.Domain.Entities;

namespace Renev.Api.Services.Abstract;

/// <summary>
/// PDF oluşturma servisi arayüzü
/// </summary>
public interface IPdfService
{
    // ✅ GÜNCELLENDİ: includePaymentPlan parametresi eklendi
    byte[] GenerateQuotePdf(Quote quote, bool includePaymentPlan = false);
}
