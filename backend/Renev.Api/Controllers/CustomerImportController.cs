// Controllers/CustomerImportController.cs - Excel'den toplu müşteri içe aktarma + toplu Nebim gönderimi

using ClosedXML.Excel;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Domain.Enums;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Infrastructure.Services;
using System.Globalization;
using System.Security.Claims;
using System.Text.Json;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/customers")]
[Authorize]
public class CustomerImportController : ControllerBase
{
    private readonly RenevDbContext _context;
    private readonly ILogger<CustomerImportController> _logger;

    public CustomerImportController(RenevDbContext context, ILogger<CustomerImportController> logger)
    {
        _context = context;
        _logger = logger;
    }

    // Sütun eşleştirmede kullanılabilecek hedef alanlar
    private static readonly HashSet<string> ValidTargets = new()
    {
        "ignore", "currAccCode", "name", "firstName", "lastName", "identityNum",
        "taxOffice", "taxNumber", "mersisNum", "creditLimit", "surum",
        "phone", "email", "address",
        "contactName", "contactRole", "contactPhone", "contactEmail"
    };

    /// <summary>
    /// Excel dosyasını okuyup sütunları ve ilk satırları önizleme olarak döner.
    /// Kullanıcı bu önizleme üzerinden sütun eşleştirmesi yapar.
    /// </summary>
    [HttpPost("import/preview")]
    public async Task<IActionResult> PreviewImport(IFormFile file)
    {
        var (worksheet, error) = await ExcelImportHelper.OpenWorksheetAsync(file);
        if (worksheet == null) return BadRequest(new { message = error });

        var range = worksheet.RangeUsed();
        if (range == null) return BadRequest(new { message = "Excel dosyası boş." });

        var columnCount = range.ColumnCount();
        var totalRows = range.RowCount();

        var previewRows = range.Rows()
            .Take(6)
            .Select(row => Enumerable.Range(1, columnCount)
                .Select(i => row.Cell(i).GetFormattedString().Trim())
                .ToList())
            .ToList();

        return Ok(new { columnCount, totalRows, rows = previewRows });
    }

    /// <summary>
    /// Toplu içe aktarım için kullanılabilecek, sütun başlıklarını ve iki örnek satırı içeren
    /// boş bir Excel şablonu üretip indirir. Kullanıcı yükleme yapmadan önce bunu referans alabilir.
    /// </summary>
    [HttpGet("import/template")]
    public IActionResult DownloadImportTemplate()
    {
        var headers = new[]
        {
            "Nebim Kodu", "Firma Unvanı", "Ad (Perakende)", "Soyad (Perakende)",
            "Vergi Dairesi", "Vergi No", "TC Kimlik No", "Mersis No", "Kredi Limiti", "Sürüm",
            "Telefon", "E-Posta", "Adres",
            "İletişim Kişisi - Ad Soyad", "İletişim Kişisi - Görev", "İletişim Kişisi - Telefon", "İletişim Kişisi - E-Posta"
        };

        // Kurumsal ve bireysel (perakende) müşteri satırlarına birer örnek
        var sampleRows = new[]
        {
            new[]
            {
                "", "ABC Ticaret Ltd. Şti.", "", "", "Kadıköy V.D.", "1234567890", "", "", "50000", "2024",
                "0212 555 00 00", "info@abcticaret.com", "Örnek Mah. Test Cad. No:1 Kadıköy/İstanbul",
                "Ahmet Yılmaz", "Satın Alma Sorumlusu", "0532 111 22 33", "ahmet@abcticaret.com"
            },
            new[]
            {
                "", "", "Mehmet", "Demir", "", "", "12345678901", "", "", "",
                "0533 222 33 44", "mehmet.demir@example.com", "", "", "", "", ""
            }
        };

        using var workbook = new XLWorkbook();
        var ws = workbook.Worksheets.Add("Müşteriler");

        for (var i = 0; i < headers.Length; i++)
            ws.Cell(1, i + 1).Value = headers[i];
        var headerRow = ws.Row(1);
        headerRow.Style.Font.Bold = true;
        headerRow.Style.Fill.BackgroundColor = XLColor.FromArgb(0xE3, 0xF2, 0xFD);

        for (var r = 0; r < sampleRows.Length; r++)
            for (var c = 0; c < sampleRows[r].Length; c++)
                ws.Cell(r + 2, c + 1).Value = sampleRows[r][c];

        var noteRow = sampleRows.Length + 3;
        ws.Cell(noteRow, 1).Value = "Not: Yukarıdaki iki satır örnektir; silip kendi verilerinizi girebilir, " +
            "ya da üzerine yazarak devam edebilirsiniz. Aynı satırda ya 'Firma Unvanı' ya da 'Ad/Soyad' doldurulmalıdır.";
        ws.Range(noteRow, 1, noteRow, headers.Length).Merge();
        ws.Cell(noteRow, 1).Style.Font.Italic = true;
        ws.Cell(noteRow, 1).Style.Font.FontColor = XLColor.FromArgb(0x75, 0x75, 0x75);
        ws.Cell(noteRow, 1).Style.Alignment.WrapText = true;

        ws.SheetView.FreezeRows(1);
        ws.Columns().AdjustToContents();

        using var stream = new MemoryStream();
        workbook.SaveAs(stream);

        return File(
            stream.ToArray(),
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "musteri_ice_aktarma_ornek_sablon.xlsx");
    }

    /// <summary>
    /// Excel'i verilen sütun eşleştirmesine göre satır satır okuyup Renev DB'ye yazar.
    /// Nebim'e GÖNDERMEZ — gönderim kararı kullanıcıya bırakılır (bulk-send-nebim).
    /// </summary>
    [HttpPost("import")]
    public async Task<IActionResult> ImportCustomers(
        IFormFile file,
        [FromForm] string mapping,
        [FromForm] bool hasHeaderRow = true,
        [FromForm] int customerType = (int)CustomerTypeCode.ToptanMusteri)
    {
        List<string>? columnTargets;
        try
        {
            columnTargets = JsonSerializer.Deserialize<List<string>>(mapping);
        }
        catch
        {
            return BadRequest(new { message = "Sütun eşleştirmesi (mapping) çözümlenemedi." });
        }

        if (columnTargets == null || columnTargets.Count == 0)
            return BadRequest(new { message = "Sütun eşleştirmesi boş." });

        if (columnTargets.Any(t => !ValidTargets.Contains(t)))
            return BadRequest(new { message = "Geçersiz sütun hedefi içeren eşleştirme." });

        if (!columnTargets.Contains("name") && !columnTargets.Contains("firstName"))
            return BadRequest(new { message = "En az bir 'Firma Unvanı' (veya 'Ad') sütunu eşleştirilmelidir." });

        if (!Enum.IsDefined(typeof(CustomerTypeCode), customerType))
            return BadRequest(new { message = "Geçersiz müşteri tipi." });

        var (worksheet, error) = await ExcelImportHelper.OpenWorksheetAsync(file);
        if (worksheet == null) return BadRequest(new { message = error });

        var range = worksheet.RangeUsed();
        if (range == null) return BadRequest(new { message = "Excel dosyası boş." });

        var columnCount = Math.Min(range.ColumnCount(), columnTargets.Count);

        // Mükerrer kontrolü için mevcut kayıtları hafızaya al
        var existingCodes = (await _context.Customers
                .Where(c => !c.IsDeleted && c.CurrAccCode != null)
                .Select(c => c.CurrAccCode!)
                .ToListAsync())
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var existingNames = (await _context.Customers
                .Where(c => !c.IsDeleted && c.CurrAccDescription != null)
                .Select(c => c.CurrAccDescription!)
                .ToListAsync())
            .Select(n => n.Trim().ToLowerInvariant())
            .ToHashSet();

        var codesInFile = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var newCustomers = new List<Customer>();
        var skipped = new List<object>();
        int emptyRows = 0;

        var dataRows = range.Rows().Skip(hasHeaderRow ? 1 : 0);

        foreach (var row in dataRows)
        {
            var rowNumber = row.RowNumber();
            var cells = Enumerable.Range(1, columnCount)
                .Select(i => row.Cell(i).GetFormattedString().Trim())
                .ToList();

            // Sütun sırasına göre alanları topla
            string? firstNonEmpty(string target) =>
                cells.Where((v, i) => columnTargets[i] == target && !string.IsNullOrWhiteSpace(v)).FirstOrDefault();

            List<string> allNonEmpty(string target) =>
                cells.Where((v, i) => columnTargets[i] == target && !string.IsNullOrWhiteSpace(v)).ToList();

            var name = firstNonEmpty("name");
            var firstName = firstNonEmpty("firstName");
            var lastName = firstNonEmpty("lastName");
            var currAccCode = firstNonEmpty("currAccCode");

            var description = !string.IsNullOrWhiteSpace(name)
                ? name
                : $"{firstName} {lastName}".Trim();

            if (string.IsNullOrWhiteSpace(description) && string.IsNullOrWhiteSpace(currAccCode))
            {
                emptyRows++;
                continue; // tamamen boş satır
            }

            if (string.IsNullOrWhiteSpace(description))
            {
                skipped.Add(new { row = rowNumber, reason = "Firma unvanı / ad boş." });
                continue;
            }

            if (!string.IsNullOrWhiteSpace(currAccCode))
            {
                if (existingCodes.Contains(currAccCode))
                {
                    skipped.Add(new { row = rowNumber, reason = $"Nebim kodu '{currAccCode}' zaten kayıtlı." });
                    continue;
                }
                if (!codesInFile.Add(currAccCode))
                {
                    skipped.Add(new { row = rowNumber, reason = $"Nebim kodu '{currAccCode}' dosyada mükerrer." });
                    continue;
                }
            }
            else if (existingNames.Contains(description.ToLowerInvariant()))
            {
                skipped.Add(new { row = rowNumber, reason = $"'{description}' isimli kayıt zaten mevcut." });
                continue;
            }

            decimal creditLimit = 0;
            var creditLimitRaw = firstNonEmpty("creditLimit");
            if (!string.IsNullOrWhiteSpace(creditLimitRaw))
            {
                if (!decimal.TryParse(creditLimitRaw, NumberStyles.Any, CultureInfo.GetCultureInfo("tr-TR"), out creditLimit))
                    decimal.TryParse(creditLimitRaw, NumberStyles.Any, CultureInfo.InvariantCulture, out creditLimit);
            }

            var communications = new List<CustomerCommunication>();
            foreach (var phone in allNonEmpty("phone"))
                communications.Add(new CustomerCommunication { CommAddress = phone, CommunicationType = CommunicationTypeCode.Telefon });
            foreach (var mail in allNonEmpty("email"))
                communications.Add(new CustomerCommunication { CommAddress = mail, CommunicationType = CommunicationTypeCode.EPosta });

            var addresses = allNonEmpty("address")
                .Select(a => new CustomerAddress
                {
                    Address = a,
                    AddressTypeCode = "2",
                    CountryCode = "TR"
                })
                .ToList();

            // İletişim kişileri: soldan sağa gidilir, her "contactName" yeni kişi başlatır;
            // rol/telefon/e-posta sütunları o anki kişiye eklenir.
            var contacts = new List<CustomerContact>();
            CustomerContact? currentContact = null;
            CustomerContact EnsureContact()
            {
                if (currentContact == null) { currentContact = new CustomerContact(); contacts.Add(currentContact); }
                return currentContact;
            }
            for (int i = 0; i < columnCount; i++)
            {
                var value = cells[i];
                if (string.IsNullOrWhiteSpace(value)) continue;
                switch (columnTargets[i])
                {
                    case "contactName":
                        currentContact = new CustomerContact { Name = value };
                        contacts.Add(currentContact);
                        break;
                    case "contactRole": EnsureContact().Role = value; break;
                    case "contactPhone": EnsureContact().Phone = value; break;
                    case "contactEmail": EnsureContact().Email = value; break;
                }
            }

            var customer = new Customer
            {
                CurrAccCode = string.IsNullOrWhiteSpace(currAccCode) ? null : currAccCode,
                CurrAccDescription = Truncate(description, 100),
                CustomerType = (CustomerTypeCode)customerType,
                FirstName = Truncate(firstName, 60),
                LastName = Truncate(lastName, 60),
                IdentityNum = Truncate(firstNonEmpty("identityNum"), 20),
                TaxOffice = Truncate(firstNonEmpty("taxOffice"), 100),
                TaxNumber = Truncate(firstNonEmpty("taxNumber"), 20),
                MersisNum = Truncate(firstNonEmpty("mersisNum"), 20),
                Surum = Truncate(firstNonEmpty("surum"), 100),
                CreditLimit = creditLimit,
                Email = firstNonEmpty("email") ?? string.Empty,
                IsProspect = false,
                IsDeleted = false,
                IsSyncedWithNebim = false, // Nebim'e gönderim kullanıcı kararıyla yapılır
                Communications = communications,
                Addresses = addresses,
                Contacts = contacts
            };

            newCustomers.Add(customer);
            existingNames.Add(description.Trim().ToLowerInvariant());
        }

        if (newCustomers.Any())
        {
            await _context.Customers.AddRangeAsync(newCustomers);
            await _context.SaveChangesAsync();
        }

        _logger.LogInformation("Excel import completed: {Imported} imported, {Skipped} skipped, {Empty} empty rows.",
            newCustomers.Count, skipped.Count, emptyRows);

        return Ok(new
        {
            imported = newCustomers.Count,
            skippedCount = skipped.Count,
            emptyRows,
            skipped
        });
    }

    /// <summary>
    /// Seçilen müşterileri Nebim'e aktarım kuyruğuna (outbox) ekler.
    /// CurrAccCode'u olanlar Nebim'e kodlarıyla birlikte gönderilir.
    /// </summary>
    [HttpPost("bulk-send-nebim")]
    public async Task<IActionResult> BulkSendToNebim([FromBody] BulkSendToNebimDto dto)
    {
        if (dto.Ids == null || dto.Ids.Count == 0)
            return BadRequest(new { message = "Gönderilecek müşteri seçilmedi." });

        var customers = await _context.Customers
            .Where(c => dto.Ids.Contains(c.Id) && !c.IsDeleted)
            .ToListAsync();

        // Zaten kuyrukta bekleyen mesajları tekrar ekleme
        var pendingContents = await _context.OutboxMessages
            .Where(m => m.ProcessedOnUtc == null && (m.Type == "CustomerCreated" || m.Type == "CustomerUpdated"))
            .Select(m => m.Content)
            .ToListAsync();

        var pendingIds = new HashSet<Guid>();
        foreach (var content in pendingContents)
        {
            try
            {
                using var doc = JsonDocument.Parse(content);
                if (doc.RootElement.TryGetProperty("Id", out var idEl) && idEl.TryGetGuid(out var pid))
                    pendingIds.Add(pid);
            }
            catch { /* bozuk içerik — yoksay */ }
        }

        int queued = 0;
        var skipped = new List<object>();

        foreach (var customer in customers)
        {
            if (customer.IsSyncedWithNebim)
            {
                skipped.Add(new { customer.Id, name = customer.CurrAccDescription, reason = "Zaten Nebim ile senkronize." });
                continue;
            }
            if (customer.IsProspect)
            {
                skipped.Add(new { customer.Id, name = customer.CurrAccDescription, reason = "Müşteri adayları Nebim'e gönderilemez." });
                continue;
            }
            if (pendingIds.Contains(customer.Id))
            {
                skipped.Add(new { customer.Id, name = customer.CurrAccDescription, reason = "Zaten gönderim kuyruğunda." });
                continue;
            }

            await _context.OutboxMessages.AddAsync(new OutboxMessage
            {
                Type = "CustomerCreated",
                Content = JsonSerializer.Serialize(new { customer.Id })
            });
            queued++;
        }

        await _context.SaveChangesAsync();

        _logger.LogInformation("Bulk Nebim send: {Queued} queued, {Skipped} skipped.", queued, skipped.Count);

        return Ok(new { queued, skippedCount = skipped.Count, skipped });
    }

    /// <summary>
    /// Seçilen müşterileri toplu soft-delete yapar.
    /// Nebim ile senkronize edilmiş kayıtlar silinmez, atlanır.
    /// Silinenlerin bekleyen Nebim gönderim (outbox) mesajları da iptal edilir.
    /// </summary>
    [HttpPost("bulk-delete")]
    public async Task<IActionResult> BulkDeleteCustomers([FromBody] BulkDeleteCustomersDto dto)
    {
        if (dto.Ids == null || dto.Ids.Count == 0)
            return BadRequest(new { message = "Silinecek müşteri seçilmedi." });

        var customers = await _context.Customers
            .Where(c => dto.Ids.Contains(c.Id) && !c.IsDeleted)
            .ToListAsync();

        var userId = User.FindFirstValue("sub") ?? "system";
        var now = DateTime.UtcNow.AddHours(3);

        int deleted = 0;
        var deletedIds = new HashSet<Guid>();
        var skipped = new List<object>();

        foreach (var customer in customers)
        {
            if (customer.IsSyncedWithNebim)
            {
                skipped.Add(new { customer.Id, name = customer.CurrAccDescription, reason = "Nebim ile senkronize kayıt silinemez." });
                continue;
            }

            customer.IsDeleted = true;
            customer.DeletedAt = now;
            customer.DeletedBy = userId;
            deletedIds.Add(customer.Id);
            deleted++;
        }

        // Silinen müşterilerin kuyruğa alınmış ama işlenmemiş Nebim mesajlarını iptal et
        if (deletedIds.Any())
        {
            var pendingMessages = await _context.OutboxMessages
                .Where(m => m.ProcessedOnUtc == null && (m.Type == "CustomerCreated" || m.Type == "CustomerUpdated"))
                .ToListAsync();

            foreach (var message in pendingMessages)
            {
                try
                {
                    using var doc = JsonDocument.Parse(message.Content);
                    if (doc.RootElement.TryGetProperty("Id", out var idEl) &&
                        idEl.TryGetGuid(out var pid) && deletedIds.Contains(pid))
                    {
                        message.ProcessedOnUtc = now;
                        message.Error = "Müşteri silindiği için gönderim iptal edildi.";
                    }
                }
                catch { /* bozuk içerik — yoksay */ }
            }
        }

        await _context.SaveChangesAsync();

        _logger.LogInformation("Bulk delete: {Deleted} deleted, {Skipped} skipped by user {UserId}.", deleted, skipped.Count, userId);

        return Ok(new { deleted, skippedCount = skipped.Count, skipped });
    }

    private static string? Truncate(string? value, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        return value.Length <= maxLength ? value : value.Substring(0, maxLength);
    }
}

public record BulkSendToNebimDto(List<Guid> Ids);
public record BulkDeleteCustomersDto(List<Guid> Ids);
