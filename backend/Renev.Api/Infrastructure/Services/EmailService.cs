using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Renev.Api.Domain.Entities;
using System.Net;
using System.Net.Mail;
using System.Text; // StringBuilder için eklendi

namespace Renev.Api.Services;

/// <summary>
/// Email gönderme servisi arayüzü
/// </summary>
public interface IEmailService
{
    Task<bool> SendQuoteEmailAsync(Quote quote, string toEmail, string? subject = null, string? customMessage = null);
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

    public EmailService(
        ILogger<EmailService> logger,
        IConfiguration configuration)
    {
        _logger = logger;
        _configuration = configuration;
    }

    /// <summary>
    /// Teklif email'i gönder
    /// </summary>
    public async Task<bool> SendQuoteEmailAsync(Quote quote, string toEmail, string? subject = null, string? customMessage = null)
    {
        try
        {
            _logger.LogInformation("📧 Teklif maili gönderiliyor: {QuoteNumber} -> {Email}", quote.QuoteNumber, toEmail);
            var emailSubject = subject ?? $"Teklif - {quote.QuoteNumber}";
            var emailBody = BuildQuoteEmailBody(quote, customMessage);

            await SendEmailAsync(toEmail, emailSubject, emailBody);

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
            _logger.LogInformation("📧 Özel mail gönderiliyor -> {Email}", toEmail);
            await SendEmailAsync(toEmail, subject, body, ccEmail);
            _logger.LogInformation("✅ Özel mail başarıyla gönderildi: {Email}", toEmail);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "❌ Özel mail gönderilemedi -> {Email}", toEmail);
            return false;
        }
    }

    // ========== PRIVATE HELPER METHODS ==========

    /// <summary>
    /// Appsettings.json dosyasındaki ayarlara göre SMTP kullanarak e-posta gönderir.
    /// </summary>
    private async Task SendEmailAsync(string toEmail, string subject, string body, string? ccEmail = null)
    {
        using var smtp = new SmtpClient
        {
            Host = _configuration["Email:SmtpHost"],
            Port = int.Parse(_configuration["Email:SmtpPort"]),
            EnableSsl = true,
            Credentials = new NetworkCredential(
                _configuration["Email:Username"],
                _configuration["Email:Password"]
            )
        };

        var message = new MailMessage
        {
            From = new MailAddress(_configuration["Email:FromAddress"]),
            Subject = subject,
            Body = body,
            IsBodyHtml = true
        };

        message.To.Add(toEmail);
        if (!string.IsNullOrEmpty(ccEmail))
        {
            message.CC.Add(ccEmail);
        }

        await smtp.SendMailAsync(message);
    }

    /// <summary>
    /// Teklif email içeriği oluşturur
    /// </summary>

    private string BuildQuoteEmailBody(Quote quote, string? customMessage)
    {
        var lineItemsHtml = new StringBuilder();
        int lineNumber = 1;

        foreach (var line in quote.QuoteLines)
        {
            var lineAmount = line.Qty * line.UnitPrice;
            var discountAmount = lineAmount * (line.DiscountRate / 100);
            var netAmount = lineAmount - discountAmount;

            lineItemsHtml.Append($@"
            <tr>
                <td style=""padding: 12px; border-bottom: 1px solid #e9ecef; text-align: center;"">{lineNumber}</td>
                <td style=""padding: 12px; border-bottom: 1px solid #e9ecef;"">
                    <strong>{line.ItemDescription}</strong><br>
                    <span style=""color: #6c757d; font-size: 13px;"">
                        Ana Grup: {line.ProductGroupDescription ?? "-"} | Model: {line.ModelDescription ?? "-"}
                    </span>
                </td>
                <td style=""padding: 12px; border-bottom: 1px solid #e9ecef; text-align: center;"">{line.Qty:N2}</td>
                <td style=""padding: 12px; border-bottom: 1px solid #e9ecef; text-align: right;"">{line.UnitPrice:N2}</td>
                <td style=""padding: 12px; border-bottom: 1px solid #e9ecef; text-align: center;"">{line.DiscountRate:N0}%</td>
                <td style=""padding: 12px; border-bottom: 1px solid #e9ecef; text-align: right;"">{discountAmount:N2}</td>
                <td style=""padding: 12px; border-bottom: 1px solid #e9ecef; text-align: right; font-weight: 600;"">{line.TotalAmount:N2}</td>
            </tr>");
            lineNumber++;
        }

        return $@"
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset=""utf-8"">
        <meta name=""viewport"" content=""width=device-width, initial-scale=1.0"">
        <style>
            * {{
                margin: 0;
                padding: 0;
                box-sizing: border-box;
            }}
            body {{
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                line-height: 1.6;
                color: #212529;
                background-color: #f8f9fa;
                padding: 20px;
            }}
            .email-container {{
                max-width: 800px;
                margin: 0 auto;
                background-color: #ffffff;
                border-radius: 8px;
                overflow: hidden;
                box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            }}
            .header {{
                background: linear-gradient(135deg, #0d6efd 0%, #0b5ed7 100%);
                color: #ffffff;
                padding: 40px 30px;
                text-align: center;
            }}
            .header h1 {{
                font-size: 28px;
                font-weight: 600;
                margin-bottom: 8px;
            }}
            .header p {{
                font-size: 14px;
                opacity: 0.9;
            }}
            .content {{
                padding: 40px 30px;
            }}
            .greeting {{
                font-size: 16px;
                margin-bottom: 20px;
                color: #495057;
            }}
            .custom-message {{
                background-color: #e7f3ff;
                border-left: 4px solid #0d6efd;
                padding: 15px 20px;
                margin-bottom: 30px;
                color: #004085;
            }}
            .info-section {{
                background-color: #f8f9fa;
                border-radius: 8px;
                padding: 25px;
                margin-bottom: 30px;
            }}
            .info-section h2 {{
                font-size: 18px;
                color: #212529;
                margin-bottom: 20px;
                border-bottom: 2px solid #0d6efd;
                padding-bottom: 10px;
            }}
            .info-grid {{
                display: grid;
                grid-template-columns: repeat(2, 1fr);
                gap: 15px;
            }}
            .info-item {{
                display: flex;
                flex-direction: column;
            }}
            .info-label {{
                font-size: 12px;
                text-transform: uppercase;
                color: #6c757d;
                font-weight: 600;
                letter-spacing: 0.5px;
                margin-bottom: 5px;
            }}
            .info-value {{
                font-size: 15px;
                color: #212529;
                font-weight: 500;
            }}
            .table-section {{
                margin-bottom: 30px;
            }}
            .table-section h2 {{
                font-size: 18px;
                color: #212529;
                margin-bottom: 20px;
            }}
            .items-table {{
                width: 100%;
                border-collapse: collapse;
                background-color: #ffffff;
                border: 1px solid #e9ecef;
                border-radius: 8px;
                overflow: hidden;
            }}
            .items-table thead {{
                background-color: #f8f9fa;
            }}
            .items-table th {{
                padding: 12px;
                text-align: left;
                font-size: 13px;
                font-weight: 600;
                color: #495057;
                text-transform: uppercase;
                letter-spacing: 0.5px;
                border-bottom: 2px solid #dee2e6;
            }}
            .items-table th.text-center {{
                text-align: center;
            }}
            .items-table th.text-right {{
                text-align: right;
            }}
            .totals-section {{
                background-color: #f8f9fa;
                border-radius: 8px;
                padding: 25px;
                margin-top: 20px;
            }}
            .total-row {{
                display: flex;
                justify-content: space-between;
                padding: 10px 0;
                border-bottom: 1px solid #dee2e6;
                font-size: 15px;
            }}
            .total-row:last-child {{
                border-bottom: none;
            }}
            .total-label {{
                color: #6c757d;
                font-weight: 500;
            }}
            .total-value {{
                color: #212529;
                font-weight: 600;
            }}
            .grand-total {{
                margin-top: 15px;
                padding-top: 15px;
                border-top: 3px solid #0d6efd;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }}
            .grand-total .label {{
                font-size: 18px;
                font-weight: 700;
                color: #212529;
            }}
            .grand-total .value {{
                font-size: 24px;
                font-weight: 800;
                color: #198754;
            }}
            .description-section {{
                background-color: #fff3cd;
                border-left: 4px solid #ffc107;
                padding: 20px;
                margin-top: 30px;
                border-radius: 4px;
            }}
            .description-section h3 {{
                font-size: 14px;
                font-weight: 600;
                color: #856404;
                margin-bottom: 10px;
                text-transform: uppercase;
            }}
            .description-section p {{
                font-size: 14px;
                color: #856404;
                line-height: 1.6;
            }}
            .footer {{
                background-color: #212529;
                color: #ffffff;
                padding: 30px;
                text-align: center;
            }}
            .footer-company {{
                font-size: 20px;
                font-weight: 700;
                margin-bottom: 10px;
            }}
            .footer-note {{
                font-size: 13px;
                opacity: 0.7;
                margin-top: 15px;
            }}
            @media only screen and (max-width: 600px) {{
                .content {{
                    padding: 20px 15px;
                }}
                .info-grid {{
                    grid-template-columns: 1fr;
                }}
                .items-table {{
                    font-size: 12px;
                }}
                .items-table th,
                .items-table td {{
                    padding: 8px 5px;
                }}
            }}
        </style>
    </head>
    <body>
        <div class=""email-container"">
            <!-- HEADER -->
            <div class=""header"">
                <h1>FİYAT TEKLİFİ</h1>
                <p>Teklif No: {quote.QuoteNumber}</p>
            </div>

            <!-- CONTENT -->
            <div class=""content"">
                <!-- Greeting -->
                <div class=""greeting"">
                    <p>Sayın <strong>{quote.CustomerName}</strong>,</p>
                    <p style=""margin-top: 10px;"">Talebiniz doğrultusunda hazırlanan fiyat teklifimiz aşağıda sunulmuştur.</p>
                </div>

                <!-- Custom Message -->
                {(string.IsNullOrEmpty(customMessage) ? "" : $@"
                <div class=""custom-message"">
                    {customMessage}
                </div>")}

                <!-- Quote Information -->
                <div class=""info-section"">
                    <h2>Teklif Bilgileri</h2>
                    <div class=""info-grid"">
                        <div class=""info-item"">
                            <span class=""info-label"">Teklif Numarası</span>
                            <span class=""info-value"">{quote.QuoteNumber}</span>
                        </div>
                        <div class=""info-item"">
                            <span class=""info-label"">Teklif Tarihi</span>
                            <span class=""info-value"">{quote.QuoteDate:dd MMMM yyyy}</span>
                        </div>
                        <div class=""info-item"">
                            <span class=""info-label"">Geçerlilik Tarihi</span>
                            <span class=""info-value"">{(quote.ValidUntil.HasValue ? quote.ValidUntil.Value.ToString("dd MMMM yyyy") : "Belirtilmemiş")}</span>
                        </div>
                        <div class=""info-item"">
                            <span class=""info-label"">Para Birimi</span>
                            <span class=""info-value"">{quote.CurrencyCode}</span>
                        </div>
                        <div class=""info-item"">
                            <span class=""info-label"">Ürün Ana Grubu</span>
                            <span class=""info-value"">{quote.ProductGroupDescription}</span>
                        </div>
                        <div class=""info-item"">
                            <span class=""info-label"">Model</span>
                            <span class=""info-value"">{quote.ModelDescription}</span>
                        </div>
                    </div>
                </div>

                <!-- Items Table -->
                <div class=""table-section"">
                    <h2>Teklif Detayları</h2>
                    <table class=""items-table"">
                        <thead>
                            <tr>
                                <th class=""text-center"" style=""width: 50px;"">#</th>
                                <th>Ürün / Hizmet Açıklaması</th>
                                <th class=""text-center"" style=""width: 80px;"">Miktar</th>
                                <th class=""text-right"" style=""width: 100px;"">Birim Fiyat</th>
                                <th class=""text-center"" style=""width: 80px;"">İskonto</th>
                                <th class=""text-right"" style=""width: 100px;"">İsk. Tutarı</th>
                                <th class=""text-right"" style=""width: 120px;"">Toplam</th>
                            </tr>
                        </thead>
                        <tbody>
                            {lineItemsHtml}
                        </tbody>
                    </table>
                </div>

                <!-- Totals -->
                <div class=""totals-section"">
                    <div class=""total-row"">
                        <span class=""total-label"">Brüt Tutar:</span>
                        <span class=""total-value"">{quote.GrossAmount:N2} {quote.CurrencyCode}</span>
                    </div>
                    <div class=""total-row"">
                        <span class=""total-label"">Toplam İskonto:</span>
                        <span class=""total-value"">-{quote.DiscountAmount:N2} {quote.CurrencyCode}</span>
                    </div>
                    <div class=""total-row"">
                        <span class=""total-label"">Ara Toplam:</span>
                        <span class=""total-value"">{quote.NetAmount:N2} {quote.CurrencyCode}</span>
                    </div>
                    <div class=""total-row"">
                        <span class=""total-label"">KDV Tutarı:</span>
                        <span class=""total-value"">{quote.VatAmount:N2} {quote.CurrencyCode}</span>
                    </div>
                    <div class=""grand-total"">
                        <span class=""label"">GENEL TOPLAM</span>
                        <span class=""value"">{quote.TotalAmount:N2} {quote.CurrencyCode}</span>
                    </div>
                </div>

                <!-- Description -->
                {(!string.IsNullOrEmpty(quote.Description) ? $@"
                <div class=""description-section"">
                    <h3>Açıklama</h3>
                    <p>{quote.Description}</p>
                </div>" : "")}

                <!-- Closing -->
                <div style=""margin-top: 40px; padding-top: 20px; border-top: 1px solid #e9ecef; color: #6c757d; font-size: 14px;"">
                    <p>Teklif kapsamında belirtilen tüm ürün ve hizmetler, geçerlilik süresi dahilinde yukarıda belirtilen şartlarda geçerlidir.</p>
                    <p style=""margin-top: 10px;"">Herhangi bir sorunuz olması durumunda lütfen bizimle iletişime geçmekten çekinmeyin.</p>
                </div>
            </div>

            <!-- FOOTER -->
            <div class=""footer"">
                <div class=""footer-company"">RENEV PROJE</div>
                <p>Saygılarımızla</p>
                <div class=""footer-note"">
                    Bu e-posta sistem tarafından otomatik olarak oluşturulmuştur.<br>
                    Teklif No: {quote.QuoteNumber} | Tarih: {DateTime.Now:dd.MM.yyyy HH:mm}
                </div>
            </div>
        </div>
    </body>
    </html>";
    }
    /// <summary>
    /// Sözleşme email içeriği oluşturur
    /// </summary>

    private string BuildContractEmailBody(CustomerContract contract, string? customMessage)
    {
        return $@"
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset=""utf-8"">
        <meta name=""viewport"" content=""width=device-width, initial-scale=1.0"">
        <style>
            * {{
                margin: 0;
                padding: 0;
                box-sizing: border-box;
            }}
            body {{
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                line-height: 1.6;
                color: #212529;
                background-color: #f8f9fa;
                padding: 20px;
            }}
            .email-container {{
                max-width: 800px;
                margin: 0 auto;
                background-color: #ffffff;
                border-radius: 8px;
                overflow: hidden;
                box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            }}
            .header {{
                background: linear-gradient(135deg, #198754 0%, #157347 100%);
                color: #ffffff;
                padding: 40px 30px;
                text-align: center;
            }}
            .header h1 {{
                font-size: 28px;
                font-weight: 600;
                margin-bottom: 8px;
            }}
            .header p {{
                font-size: 14px;
                opacity: 0.9;
            }}
            .content {{
                padding: 40px 30px;
            }}
            .greeting {{
                font-size: 16px;
                margin-bottom: 20px;
                color: #495057;
            }}
            .custom-message {{
                background-color: #d1f2eb;
                border-left: 4px solid #198754;
                padding: 15px 20px;
                margin-bottom: 30px;
                color: #0f5132;
            }}
            .info-section {{
                background-color: #f8f9fa;
                border-radius: 8px;
                padding: 25px;
                margin-bottom: 30px;
            }}
            .info-section h2 {{
                font-size: 18px;
                color: #212529;
                margin-bottom: 20px;
                border-bottom: 2px solid #198754;
                padding-bottom: 10px;
            }}
            .info-grid {{
                display: grid;
                grid-template-columns: repeat(2, 1fr);
                gap: 15px;
            }}
            .info-item {{
                display: flex;
                flex-direction: column;
            }}
            .info-label {{
                font-size: 12px;
                text-transform: uppercase;
                color: #6c757d;
                font-weight: 600;
                letter-spacing: 0.5px;
                margin-bottom: 5px;
            }}
            .info-value {{
                font-size: 15px;
                color: #212529;
                font-weight: 500;
            }}
            .payment-status {{
                background-color: #ffffff;
                border: 2px solid #e9ecef;
                border-radius: 8px;
                padding: 25px;
                margin-top: 20px;
            }}
            .payment-status h3 {{
                font-size: 16px;
                color: #212529;
                margin-bottom: 15px;
            }}
            .payment-row {{
                display: flex;
                justify-content: space-between;
                padding: 12px 0;
                border-bottom: 1px solid #e9ecef;
            }}
            .payment-row:last-child {{
                border-bottom: none;
            }}
            .payment-label {{
                color: #6c757d;
                font-weight: 500;
            }}
            .payment-value {{
                font-weight: 600;
            }}
            .payment-value.paid {{
                color: #198754;
            }}
            .payment-value.remaining {{
                color: #dc3545;
            }}
            .footer {{
                background-color: #212529;
                color: #ffffff;
                padding: 30px;
                text-align: center;
            }}
            .footer-company {{
                font-size: 20px;
                font-weight: 700;
                margin-bottom: 10px;
            }}
            .footer-note {{
                font-size: 13px;
                opacity: 0.7;
                margin-top: 15px;
            }}
            @media only screen and (max-width: 600px) {{
                .content {{
                    padding: 20px 15px;
                }}
                .info-grid {{
                    grid-template-columns: 1fr;
                }}
            }}
        </style>
    </head>
    <body>
        <div class=""email-container"">
            <!-- HEADER -->
            <div class=""header"">
                <h1>SÖZLEŞME ONAY BİLDİRİMİ</h1>
                <p>Sözleşme No: {contract.ContractNumber}</p>
            </div>

            <!-- CONTENT -->
            <div class=""content"">
                <!-- Greeting -->
                <div class=""greeting"">
                    <p>Sayın <strong>{contract.CustomerName}</strong>,</p>
                    <p style=""margin-top: 10px;"">Sözleşmeniz başarıyla oluşturulmuştur. Detaylar aşağıda yer almaktadır.</p>
                </div>

                <!-- Custom Message -->
                {(string.IsNullOrEmpty(customMessage) ? "" : $@"
                <div class=""custom-message"">
                    {customMessage}
                </div>")}

                <!-- Contract Information -->
                <div class=""info-section"">
                    <h2>Sözleşme Bilgileri</h2>
                    <div class=""info-grid"">
                        <div class=""info-item"">
                            <span class=""info-label"">Sözleşme Numarası</span>
                            <span class=""info-value"">{contract.ContractNumber}</span>
                        </div>
                        <div class=""info-item"">
                            <span class=""info-label"">Referans Teklif No</span>
                            <span class=""info-value"">{contract.QuoteNumber}</span>
                        </div>
                        <div class=""info-item"">
                            <span class=""info-label"">Sözleşme Tarihi</span>
                            <span class=""info-value"">{contract.ContractDate:dd MMMM yyyy}</span>
                        </div>
                        <div class=""info-item"">
                            <span class=""info-label"">Durum</span>
                            <span class=""info-value"">{contract.Status}</span>
                        </div>
                        <div class=""info-item"">
                            <span class=""info-label"">Başlangıç Tarihi</span>
                            <span class=""info-value"">{(contract.StartDate.HasValue ? contract.StartDate.Value.ToString("dd MMMM yyyy") : "Belirtilmemiş")}</span>
                        </div>
                        <div class=""info-item"">
                            <span class=""info-label"">Bitiş Tarihi</span>
                            <span class=""info-value"">{(contract.EndDate.HasValue ? contract.EndDate.Value.ToString("dd MMMM yyyy") : "Belirtilmemiş")}</span>
                        </div>
                    </div>
                </div>

                <!-- Payment Status -->
                <div class=""payment-status"">
                    <h3>Ödeme Durumu</h3>
                    <div class=""payment-row"">
                        <span class=""payment-label"">Toplam Tutar:</span>
                        <span class=""payment-value"">{contract.TotalAmount:N2} {contract.CurrencyCode}</span>
                    </div>
                    <div class=""payment-row"">
                        <span class=""payment-label"">Ödenen Tutar:</span>
                        <span class=""payment-value paid"">{contract.PaidAmount:N2} {contract.CurrencyCode}</span>
                    </div>
                    <div class=""payment-row"">
                        <span class=""payment-label"">Kalan Tutar:</span>
                        <span class=""payment-value remaining"">{contract.RemainingAmount:N2} {contract.CurrencyCode}</span>
                    </div>
                </div>

                <!-- Description -->
                {(!string.IsNullOrEmpty(contract.Description) ? $@"
                <div style=""background-color: #fff3cd; border-left: 4px solid #ffc107; padding: 20px; margin-top: 30px; border-radius: 4px;"">
                    <h3 style=""font-size: 14px; font-weight: 600; color: #856404; margin-bottom: 10px; text-transform: uppercase;"">Açıklama</h3>
                    <p style=""font-size: 14px; color: #856404; line-height: 1.6;"">{contract.Description}</p>
                </div>" : "")}

                <!-- Closing -->
                <div style=""margin-top: 40px; padding-top: 20px; border-top: 1px solid #e9ecef; color: #6c757d; font-size: 14px;"">
                    <p>Sözleşme ile ilgili herhangi bir sorunuz olması durumunda lütfen bizimle iletişime geçmekten çekinmeyin.</p>
                </div>
            </div>

            <!-- FOOTER -->
            <div class=""footer"">
                <div class=""footer-company"">RENEV PROJE</div>
                <p>Saygılarımızla</p>
                <div class=""footer-note"">
                    Bu e-posta sistem tarafından otomatik olarak oluşturulmuştur.<br>
                    Sözleşme No: {contract.ContractNumber} | Tarih: {DateTime.Now:dd.MM.yyyy HH:mm}
                </div>
            </div>
        </div>
    </body>
    </html>";
    }
    /// <summary>
    /// Sipariş email içeriği oluşturur
    /// </summary>
    /// <summary>
    /// Sipariş email içeriği oluşturur
    /// </summary>
    private string BuildOrderEmailBody(Order order, string? customMessage)
    {
        var lineItemsHtml = new StringBuilder();
        int lineNumber = 1;

        foreach (var line in order.OrderLines)
        {
            lineItemsHtml.Append($@"
            <tr>
                <td style='padding: 10px; border-bottom: 1px solid #ddd; text-align: center;'>{lineNumber}</td>
                <td style='padding: 10px; border-bottom: 1px solid #ddd;'>
                    <strong>{line.ItemDescription}</strong><br>
                    <small style='color: #666;'>Kod: {line.ItemCode ?? "-"}</small>
                </td>
                <td style='padding: 10px; border-bottom: 1px solid #ddd; text-align: center;'>{line.Qty:N2}</td>
                <td style='padding: 10px; border-bottom: 1px solid #ddd; text-align: right;'>{line.UnitPrice:N2}</td>
                <td style='padding: 10px; border-bottom: 1px solid #ddd; text-align: right; font-weight: bold;'>{line.TotalAmount:N2}</td>
            </tr>");
            lineNumber++;
        }

        return $@"
<!DOCTYPE html>
<html>
<head>
    <meta charset='utf-8'>
    <style>
        body {{ font-family: Arial, sans-serif; line-height: 1.6; color: #333; background: #f5f5f5; padding: 20px; }}
        .container {{ max-width: 800px; margin: 0 auto; background: white; }}
        .header {{ background: #0dcaf0; color: white; padding: 30px; text-align: center; }}
        .content {{ padding: 30px; }}
        .info-box {{ background: #f8f9fa; padding: 20px; margin: 20px 0; border-left: 4px solid #0dcaf0; }}
        .info-row {{ margin: 10px 0; }}
        .label {{ font-weight: bold; color: #666; }}
        table {{ width: 100%; border-collapse: collapse; margin: 20px 0; }}
        th {{ background: #f8f9fa; padding: 12px; text-align: left; font-size: 12px; text-transform: uppercase; }}
        .total-box {{ background: #f8f9fa; padding: 20px; margin: 20px 0; border: 2px solid #0dcaf0; text-align: right; }}
        .footer {{ background: #333; color: white; padding: 20px; text-align: center; }}
    </style>
</head>
<body>
    <div class='container'>
        <div class='header'>
            <h1 style='margin: 0;'>SİPARİŞ ONAYI</h1>
            <p style='margin: 10px 0 0 0;'>Sipariş No: {order.OrderNumber}</p>
        </div>
        
        <div class='content'>
            <p>Sayın <strong>{order.CustomerName}</strong>,</p>
            <p>Siparişiniz başarıyla alınmıştır.</p>
            
            {(!string.IsNullOrEmpty(customMessage) ? $"<div style='background: #cff4fc; padding: 15px; margin: 20px 0; border-left: 4px solid #0dcaf0;'>{customMessage}</div>" : "")}
            
            <div class='info-box'>
                <h3 style='margin-top: 0;'>Sipariş Bilgileri</h3>
                <div class='info-row'><span class='label'>Sipariş No:</span> {order.OrderNumber}</div>
                <div class='info-row'><span class='label'>Tarih:</span> {order.OrderDate:dd.MM.yyyy}</div>
                <div class='info-row'><span class='label'>Teslimat:</span> {(order.DeliveryDate.HasValue ? order.DeliveryDate.Value.ToString("dd.MM.yyyy") : "Belirtilmemiş")}</div>
                <div class='info-row'><span class='label'>Sözleşme:</span> {order.ContractNumber ?? "-"}</div>
                <div class='info-row'><span class='label'>Durum:</span> {order.Status}</div>
            </div>
            
            <h3>Sipariş Detayları</h3>
            <table>
                <thead>
                    <tr>
                        <th style='width: 40px; text-align: center;'>#</th>
                        <th>Ürün</th>
                        <th style='width: 80px; text-align: center;'>Miktar</th>
                        <th style='width: 100px; text-align: right;'>Birim Fiyat</th>
                        <th style='width: 100px; text-align: right;'>Toplam</th>
                    </tr>
                </thead>
                <tbody>
                    {lineItemsHtml}
                </tbody>
            </table>
            
            <div class='total-box'>
                <h2 style='margin: 0; color: #0dcaf0;'>GENEL TOPLAM: {order.TotalAmount:N2} {order.CurrencyCode}</h2>
            </div>
            
            <p style='margin-top: 30px; color: #666; font-size: 14px;'>Siparişiniz en kısa sürede hazırlanacaktır.</p>
        </div>
        
        <div class='footer'>
            <h3 style='margin: 0 0 10px 0;'>RENEV PROJE</h3>
            <p style='margin: 0;'>Saygılarımızla</p>
            <p style='margin: 15px 0 0 0; font-size: 12px; opacity: 0.7;'>
                Bu e-posta otomatik olarak oluşturulmuştur.<br>
                {order.OrderNumber} | {DateTime.Now:dd.MM.yyyy HH:mm}
            </p>
        </div>
    </div>
</body>
</html>";
    }
}
