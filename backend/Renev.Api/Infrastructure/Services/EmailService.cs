using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Renev.Api.Domain.Entities;
using Renev.Api.Services.Abstract;
using System.Net;
using System.Net.Mail;
using System.Text;

namespace Renev.Api.Services;

/// <summary>
/// Email gönderme servisi arayüzü
/// </summary>
public interface IEmailService
{
    // ✅ GÜNCELLENDİ: includePaymentPlan bayrağı eklendi
    Task<bool> SendQuoteEmailAsync(Quote quote, string toEmail, string? subject = null, string? customMessage = null, bool includePaymentPlan = false);
    Task<bool> SendContractEmailAsync(CustomerContract contract, string toEmail, string? subject = null, string? customMessage = null);
    Task<bool> SendOrderEmailAsync(Order order, string toEmail, string? subject = null, string? customMessage = null);
    Task<bool> SendCustomEmailAsync(string toEmail, string subject, string body, string? ccEmail = null);
}

/// <summary>
/// SMTP üzerinden email gönderimi yapan servis implementasyonu
/// </summary>
public class EmailService : IEmailService
{
    private readonly ILogger<EmailService> _logger;
    private readonly IConfiguration _configuration;
    private readonly IPdfService _pdfService;

    public EmailService(
     ILogger<EmailService> logger,
     IConfiguration configuration,
     IPdfService pdfService)
    {
        _logger = logger;
        _configuration = configuration;
        _pdfService = pdfService;
    }

    /// <summary>
    /// Teklif email'i gönder - YENİ: PDF eki ile
    /// </summary>
    // ✅ GÜNCELLENDİ: includePaymentPlan bayrağı eklendi
    public async Task<bool> SendQuoteEmailAsync(Quote quote, string toEmail, string? subject = null, string? customMessage = null, bool includePaymentPlan = false)
    {
        try
        {
            _logger.LogInformation("📧 Teklif maili gönderiliyor: {QuoteNumber} -> {Email} (Ödeme Planı: {IncludePlan})", quote.QuoteNumber, toEmail, includePaymentPlan);

            var emailSubject = subject ?? $"Teklif - {quote.QuoteNumber}";
            // ✅ GÜNCELLENDİ: Bayrak email body'sine gönderildi
            var emailBody = BuildQuoteEmailBody(quote, customMessage, includePaymentPlan);

            // PDF oluştur
            _logger.LogInformation("📄 PDF oluşturuluyor...");
            // ✅ GÜNCELLENDİ: Bayrak PDF servisine gönderildi
            var pdfBytes = _pdfService.GenerateQuotePdf(quote, includePaymentPlan);
            var pdfFileName = $"Teklif_{quote.QuoteNumber}.pdf";

            // PDF eki ile gönder
            await SendEmailWithAttachmentAsync(toEmail, emailSubject, emailBody, pdfBytes, pdfFileName);

            _logger.LogInformation("✅ Teklif maili başarıyla gönderildi: {Email}", toEmail);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "❌ Teklif maili gönderilemedi: {QuoteId} -> {Email}", quote.Id, toEmail);
            return false;
        }
    }

    /// <summary>
    /// Sözleşme email'i gönder
    /// </summary>
    public async Task<bool> SendContractEmailAsync(CustomerContract contract, string toEmail, string? subject = null, string? customMessage = null)
    {
        try
        {
            _logger.LogInformation("📧 Sözleşme maili gönderiliyor: {ContractNumber} -> {Email}", contract.ContractNumber, toEmail);
            var emailSubject = subject ?? $"Sözleşme - {contract.ContractNumber}";
            var emailBody = BuildContractEmailBody(contract, customMessage);

            await SendEmailAsync(toEmail, emailSubject, emailBody);

            _logger.LogInformation("✅ Sözleşme maili başarıyla gönderildi: {Email}", toEmail);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "❌ Sözleşme maili gönderilemedi: {ContractId} -> {Email}", contract.Id, toEmail);
            return false;
        }
    }

    /// <summary>
    /// Sipariş email'i gönder
    /// </summary>
    public async Task<bool> SendOrderEmailAsync(Order order, string toEmail, string? subject = null, string? customMessage = null)
    {
        try
        {
            _logger.LogInformation("📧 Sipariş maili gönderiliyor: {OrderNumber} -> {Email}", order.OrderNumber, toEmail);
            var emailSubject = subject ?? $"Sipariş Onayı - {order.OrderNumber}";
            var emailBody = BuildOrderEmailBody(order, customMessage);

            await SendEmailAsync(toEmail, emailSubject, emailBody);

            _logger.LogInformation("✅ Sipariş maili başarıyla gönderildi: {Email}", toEmail);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "❌ Sipariş maili gönderilemedi: {OrderId} -> {Email}", order.Id, toEmail);
            return false;
        }
    }

    /// <summary>
    /// Özel email gönder
    /// </summary>
    public async Task<bool> SendCustomEmailAsync(string toEmail, string subject, string body, string? ccEmail = null)
    {
        try
        {
            await SendEmailAsync(toEmail, subject, body, ccEmail);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "❌ Email gönderilemedi: {Email}", toEmail);
            return false;
        }
    }

    // ==================== PRIVATE HELPERS ====================

    /// <summary>
    /// SMTP ile email gönder (EK OLMADAN)
    /// </summary>
    private async Task SendEmailAsync(string toEmail, string subject, string body, string? ccEmail = null)
    {
        var smtpHost = _configuration["Email:SmtpHost"] ?? "smtp.gmail.com";
        var smtpPort = int.Parse(_configuration["Email:SmtpPort"] ?? "587");
        // ✅ DÜZELTME: appsettings.json'daki doğru anahtarlar okundu
        var smtpUser = _configuration["Email:Username"] ?? throw new InvalidOperationException("SMTP user (Email:Username) not configured");
        var smtpPass = _configuration["Email:Password"] ?? throw new InvalidOperationException("SMTP password (Email:Password) not configured");
        var fromEmail = _configuration["Email:FromAddress"] ?? smtpUser;
        var fromName = _configuration["Email:FromName"] ?? "RENEV Elektrik";

        using var client = new SmtpClient(smtpHost, smtpPort)
        {
            EnableSsl = true,
            Credentials = new NetworkCredential(smtpUser, smtpPass)
        };

        var message = new MailMessage
        {
            From = new MailAddress(fromEmail, fromName),
            Subject = subject,
            Body = body,
            IsBodyHtml = true
        };

        message.To.Add(toEmail);

        if (!string.IsNullOrWhiteSpace(ccEmail))
        {
            message.CC.Add(ccEmail);
        }

        await client.SendMailAsync(message);
    }

    /// <summary>
    /// SMTP ile email gönder (PDF EKİ İLE) - YENİ
    /// </summary>
    private async Task SendEmailWithAttachmentAsync(
  string toEmail,
  string subject,
  string body,
  byte[] attachmentBytes,
  string attachmentFileName)
    {
        var smtpHost = _configuration["Email:SmtpHost"] ?? "smtp.gmail.com";
        var smtpPort = int.Parse(_configuration["Email:SmtpPort"] ?? "587");
        // ✅ DÜZELTME: appsettings.json'daki doğru anahtarlar okundu
        var smtpUser = _configuration["Email:Username"] ?? throw new InvalidOperationException("SMTP user (Email:Username) not configured");
        var smtpPass = _configuration["Email:Password"] ?? throw new InvalidOperationException("SMTP password (Email:Password) not configured");
        var fromEmail = _configuration["Email:FromAddress"] ?? smtpUser;
        var fromName = _configuration["Email:FromName"] ?? "RENEV Elektrik";

        using var client = new SmtpClient(smtpHost, smtpPort)
        {
            EnableSsl = true,
            Credentials = new NetworkCredential(smtpUser, smtpPass)
        };

        var message = new MailMessage
        {
            From = new MailAddress(fromEmail, fromName),
            Subject = subject,
            Body = body,
            IsBodyHtml = true
        };

        message.To.Add(toEmail);

        // PDF eki ekle
        using var attachmentStream = new MemoryStream(attachmentBytes);
        var attachment = new Attachment(attachmentStream, attachmentFileName, "application/pdf");
        message.Attachments.Add(attachment);

        await client.SendMailAsync(message);
    }

    // ==================== EMAIL BODY BUILDERS ====================

    /// <summary>
    /// Teklif email body'si - Basit HTML
    /// </summary>
    // ✅ GÜNCELLENDİ: includePaymentPlan bayrağı eklendi
    private string BuildQuoteEmailBody(Quote quote, string? customMessage, bool includePaymentPlan)
    {
        var sb = new StringBuilder();

        sb.AppendLine("<!DOCTYPE html>");
        sb.AppendLine("<html>");
        sb.AppendLine("<head>");
        sb.AppendLine("<style>");
        sb.AppendLine("body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }");
        sb.AppendLine(".container { max-width: 600px; margin: 0 auto; padding: 20px; }");
        sb.AppendLine(".header { background-color: #1976d2; color: white; padding: 20px; text-align: center; }");
        sb.AppendLine(".content { background-color: #f9f9f9; padding: 20px; }");
        sb.AppendLine(".info-box { background-color: white; padding: 15px; margin: 10px 0; border-left: 4px solid #1976d2; }");
        sb.AppendLine(".footer { text-align: center; padding: 20px; font-size: 12px; color: #666; }");
        sb.AppendLine("table { width: 100%; border-collapse: collapse; margin: 15px 0; }");
        sb.AppendLine("th, td { padding: 10px; text-align: left; border-bottom: 1px solid #ddd; }");
        sb.AppendLine("th { background-color: #1976d2; color: white; }");
        sb.AppendLine(".total { font-weight: bold; font-size: 18px; color: #2e7d32; }");
        sb.AppendLine("</style>");
        sb.AppendLine("</head>");
        sb.AppendLine("<body>");
        sb.AppendLine("<div class='container'>");

        // Header
        sb.AppendLine("<div class='header'>");
        sb.AppendLine("<h1>TEKLİF FORMU</h1>");
        sb.AppendLine($"<p>{quote.QuoteNumber}</p>");
        sb.AppendLine("</div>");

        // Custom Message
        if (!string.IsNullOrWhiteSpace(customMessage))
        {
            sb.AppendLine("<div class='content'>");
            sb.AppendLine($"<p>{customMessage}</p>");
            sb.AppendLine("</div>");
        }

        // Teklif Bilgileri
        sb.AppendLine("<div class='info-box'>");
        sb.AppendLine("<h3>Teklif Bilgileri</h3>");
        sb.AppendLine($"<p><strong>Teklif No:</strong> {quote.QuoteNumber}</p>");
        sb.AppendLine($"<p><strong>Tarih:</strong> {quote.QuoteDate:dd.MM.yyyy}</p>");
        if (quote.ValidUntil.HasValue)
        {
            sb.AppendLine($"<p><strong>Geçerlilik:</strong> {quote.ValidUntil.Value:dd.MM.yyyy}</p>");
        }
        sb.AppendLine("</div>");

        // Müşteri Bilgileri
        sb.AppendLine("<div class='info-box'>");
        sb.AppendLine("<h3>Müşteri Bilgileri</h3>");
        sb.AppendLine($"<p><strong>Müşteri Kodu:</strong> {quote.CustomerCode}</p>");
        sb.AppendLine($"<p><strong>Müşteri Adı:</strong> {quote.CustomerName}</p>");
        sb.AppendLine("</div>");

        // Ürün Bilgileri
        sb.AppendLine("<div class='info-box'>");
        sb.AppendLine("<h3>Ürün Bilgileri</h3>");
        sb.AppendLine($"<p><strong>Ana Grup:</strong> {quote.ProductGroupDescription}</p>");
        sb.AppendLine($"<p><strong>Model:</strong> {quote.ModelDescription}</p>");
        sb.AppendLine("</div>");

        // Satırlar Tablosu (Özet)
        sb.AppendLine("<div class='info-box'>");
        sb.AppendLine("<h3>Teklif Detayları</h3>");
        sb.AppendLine("<table>");
        sb.AppendLine("<tr><th>Ürün</th><th>Miktar</th><th>Toplam (TL)</th></tr>");

        foreach (var line in quote.QuoteLines.OrderBy(l => l.LineNumber))
        {
            sb.AppendLine($"<tr>");
            // ✅ DÜZELTME: ItemDescription -> ModelDescription
            sb.AppendLine($"<td>{line.ModelDescription}</td>");
            sb.AppendLine($"<td>{line.Qty:N2}</td>");
            sb.AppendLine($"<td>{line.TotalAmountInTRY:N2} ₺</td>");
            sb.AppendLine($"</tr>");
        }

        sb.AppendLine("</table>");
        sb.AppendLine("</div>");

        // Tutarlar (Her zaman TL)
        sb.AppendLine("<div class='info-box'>");
        sb.AppendLine("<p><strong>Ara Toplam:</strong> " + $"{quote.NetAmount:N2} ₺</p>");
        sb.AppendLine("<p><strong>KDV:</strong> " + $"{quote.VatAmount:N2} ₺</p>");
        sb.AppendLine("<p class='total'><strong>GENEL TOPLAM:</strong> " + $"{quote.TotalAmount:N2} ₺</p>");
        sb.AppendLine("</div>");

        // ✅ GÜNCELLENDİ: Ödeme Planı (varsa ve istenmişse)
        if (includePaymentPlan && quote.PaymentPlanItems != null && quote.PaymentPlanItems.Any())
        {
            sb.AppendLine("<div class='info-box'>");
            sb.AppendLine("<h3>Ödeme Planı</h3>");
            sb.AppendLine("<table>");
            sb.AppendLine("<tr><th>Taksit</th><th>Tarih</th><th>Tutar</th><th>Ödeme Yöntemi</th></tr>");

            foreach (var item in quote.PaymentPlanItems.OrderBy(p => p.InstallmentNumber))
            {
                sb.AppendLine($"<tr>");
                sb.AppendLine($"<td>{item.InstallmentNumber}. Taksit</td>");
                sb.AppendLine($"<td>{item.DueDate:dd.MM.yyyy}</td>");
                sb.AppendLine($"<td>{item.Amount:N2} ₺</td>");
                sb.AppendLine($"<td>{item.PaymentMethod}</td>");
                sb.AppendLine($"</tr>");
            }

            sb.AppendLine("</table>");
            sb.AppendLine("</div>");
        }

        // Not
        sb.AppendLine("<div class='info-box'>");
        sb.AppendLine("<p><em>📎 Detaylı teklif PDF ekte yer almaktadır.</em></p>");
        sb.AppendLine("</div>");

        // Footer
        sb.AppendLine("<div class='footer'>");
        sb.AppendLine("<p>RENEV Elektrik</p>");
        sb.AppendLine("<p>Bu otomatik bir emaildir, lütfen yanıtlamayın.</p>");
        sb.AppendLine("</div>");

        sb.AppendLine("</div>");
        sb.AppendLine("</body>");
        sb.AppendLine("</html>");

        return sb.ToString();
    }

    /// <summary>
    /// Sözleşme email body'si
    /// </summary>
    private string BuildContractEmailBody(CustomerContract contract, string? customMessage)
    {
        var sb = new StringBuilder();
        sb.AppendLine($"<h2>Sözleşme - {contract.ContractNumber}</h2>");

        if (!string.IsNullOrWhiteSpace(customMessage))
        {
            sb.AppendLine($"<p>{customMessage}</p>");
        }

        sb.AppendLine($"<p><strong>Müşteri:</strong> {contract.CustomerName}</p>");
        sb.AppendLine($"<p><strong>Başlangıç:</strong> {contract.StartDate:dd.MM.yyyy}</p>");
        sb.AppendLine($"<p><strong>Bitiş:</strong> {contract.EndDate:dd.MM.yyyy}</p>");
        sb.AppendLine($"<p><strong>Toplam Tutar:</strong> {contract.TotalAmount:N2} ₺</p>");

        return sb.ToString();
    }

    /// <summary>
    /// Sipariş email body'si
    /// </summary>
    private string BuildOrderEmailBody(Order order, string? customMessage)
    {
        var sb = new StringBuilder();
        sb.AppendLine($"<h2>Sipariş Onayı - {order.OrderNumber}</h2>");

        if (!string.IsNullOrWhiteSpace(customMessage))
        {
            sb.AppendLine($"<p>{customMessage}</p>");
        }

        sb.AppendLine($"<p><strong>Müşteri:</strong> {order.CustomerName}</p>");
        sb.AppendLine($"<p><strong>Sipariş Tarihi:</strong> {order.OrderDate:dd.MM.yyyy}</p>");
        sb.AppendLine($"<p><strong>Toplam Tutar:</strong> {order.TotalAmount:N2} ₺</p>");

        return sb.ToString();
    }
}

