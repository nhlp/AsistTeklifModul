// Controllers/SalesOpportunitiesController.cs - Satış Fırsatları (Excel "Satış Fırsat Raporu" karşılığı)
// Mevcut Müşteri Adayı Takip Süreci'nden (LeadsController/LeadStatus) bağımsız, ayrı bir modüldür.
using ClosedXML.Excel;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Constants;
using Renev.Api.Domain.Entities;
using Renev.Api.Domain.Enums;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Infrastructure.Services;
using System.Globalization;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/sales-opportunities")]
[Authorize]
public class SalesOpportunitiesController : ControllerBase
{
    private readonly RenevDbContext _context;
    private readonly ILogger<SalesOpportunitiesController> _logger;

    public SalesOpportunitiesController(RenevDbContext context, ILogger<SalesOpportunitiesController> logger)
    {
        _context = context;
        _logger = logger;
    }

    private static string NormalizeTr(string? s)
    {
        if (string.IsNullOrWhiteSpace(s)) return string.Empty;
        var t = s.Trim()
            .Replace('İ', 'I').Replace('ı', 'i')
            .Replace('Ü', 'U').Replace('ü', 'u')
            .Replace('Ö', 'O').Replace('ö', 'o')
            .Replace('Ş', 'S').Replace('ş', 's')
            .Replace('Ğ', 'G').Replace('ğ', 'g')
            .Replace('Ç', 'C').Replace('ç', 'c');
        return t.ToLowerInvariant();
    }

    private static SalesOpportunityDto ToDto(SalesOpportunity o) => new(
        o.Id, o.Category, o.CustomerId, o.MusteriAdi, o.CustomerId.HasValue,
        o.TeklifTarihi, o.FirsatTipi, o.FirsatAciklamasi, o.Icerik,
        o.Il, o.TeklifRandevuTarihi,
        o.DovizliTeklif, o.IlkTeklifBedeli, o.NebimExtraBedeli, o.SonTeklifBedeli, o.SonNebimExtraBedeli,
        o.Durum, o.Yorum, o.CreatedAt, o.UpdatedAt
    );

    [HttpGet]
    [Authorize(Policy = Permissions.SalesOpportunities.View)]
    public async Task<ActionResult<List<SalesOpportunityDto>>> GetOpportunities(
        [FromQuery] SalesOpportunityCategory category,
        [FromQuery] string? search = null)
    {
        var query = _context.SalesOpportunities.Where(o => o.Category == category);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(o =>
                (o.MusteriAdi != null && o.MusteriAdi.ToLower().Contains(term)) ||
                (o.Durum != null && o.Durum.ToLower().Contains(term)) ||
                (o.Yorum != null && o.Yorum.ToLower().Contains(term)) ||
                (o.FirsatAciklamasi != null && o.FirsatAciklamasi.ToLower().Contains(term)) ||
                (o.Il != null && o.Il.ToLower().Contains(term)));
        }

        var results = await query.OrderByDescending(o => o.CreatedAt).ToListAsync();
        return Ok(results.Select(ToDto).ToList());
    }

    [HttpGet("{id:guid}")]
    [Authorize(Policy = Permissions.SalesOpportunities.View)]
    public async Task<ActionResult<SalesOpportunityDto>> GetOpportunity(Guid id)
    {
        var o = await _context.SalesOpportunities.FirstOrDefaultAsync(x => x.Id == id);
        if (o == null) return NotFound("Fırsat kaydı bulunamadı.");
        return ToDto(o);
    }

    [HttpPost]
    [Authorize(Policy = Permissions.SalesOpportunities.Create)]
    public async Task<ActionResult<SalesOpportunityDto>> CreateOpportunity(CreateSalesOpportunityDto dto)
    {
        var customer = await _context.Customers.FirstOrDefaultAsync(c => c.Id == dto.CustomerId && !c.IsDeleted);
        if (customer == null) return BadRequest(new { message = "Seçilen müşteri/müşteri adayı bulunamadı." });

        var opportunity = new SalesOpportunity
        {
            Category = dto.Category,
            CustomerId = customer.Id,
            MusteriAdi = customer.CurrAccDescription?.Trim() ?? string.Empty,
            TeklifTarihi = dto.TeklifTarihi,
            FirsatTipi = dto.FirsatTipi?.Trim(),
            FirsatAciklamasi = dto.FirsatAciklamasi?.Trim(),
            Icerik = dto.Icerik?.Trim(),
            Il = dto.Il?.Trim(),
            TeklifRandevuTarihi = dto.TeklifRandevuTarihi,
            DovizliTeklif = dto.DovizliTeklif?.Trim(),
            IlkTeklifBedeli = dto.IlkTeklifBedeli,
            NebimExtraBedeli = dto.NebimExtraBedeli,
            SonTeklifBedeli = dto.SonTeklifBedeli,
            SonNebimExtraBedeli = dto.SonNebimExtraBedeli,
            Durum = dto.Durum?.Trim(),
            Yorum = dto.Yorum?.Trim()
        };

        await _context.SalesOpportunities.AddAsync(opportunity);
        await _context.SaveChangesAsync();

        return CreatedAtAction(nameof(GetOpportunity), new { id = opportunity.Id }, ToDto(opportunity));
    }

    [HttpPost("update/{id:guid}")]
    [Authorize(Policy = Permissions.SalesOpportunities.Edit)]
    public async Task<IActionResult> UpdateOpportunity(Guid id, UpdateSalesOpportunityDto dto)
    {
        var opportunity = await _context.SalesOpportunities.FirstOrDefaultAsync(o => o.Id == id);
        if (opportunity == null) return NotFound("Fırsat kaydı bulunamadı.");

        var customer = await _context.Customers.FirstOrDefaultAsync(c => c.Id == dto.CustomerId && !c.IsDeleted);
        if (customer == null) return BadRequest(new { message = "Seçilen müşteri/müşteri adayı bulunamadı." });

        opportunity.CustomerId = customer.Id;
        opportunity.MusteriAdi = customer.CurrAccDescription?.Trim() ?? string.Empty;
        opportunity.TeklifTarihi = dto.TeklifTarihi;
        opportunity.FirsatTipi = dto.FirsatTipi?.Trim();
        opportunity.FirsatAciklamasi = dto.FirsatAciklamasi?.Trim();
        opportunity.Icerik = dto.Icerik?.Trim();
        opportunity.Il = dto.Il?.Trim();
        opportunity.TeklifRandevuTarihi = dto.TeklifRandevuTarihi;
        opportunity.DovizliTeklif = dto.DovizliTeklif?.Trim();
        opportunity.IlkTeklifBedeli = dto.IlkTeklifBedeli;
        opportunity.NebimExtraBedeli = dto.NebimExtraBedeli;
        opportunity.SonTeklifBedeli = dto.SonTeklifBedeli;
        opportunity.SonNebimExtraBedeli = dto.SonNebimExtraBedeli;
        opportunity.Durum = dto.Durum?.Trim();
        opportunity.Yorum = dto.Yorum?.Trim();
        opportunity.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();
        return Ok(new { message = "Fırsat kaydı güncellendi.", id = opportunity.Id });
    }

    [HttpPost("bulk-delete")]
    [Authorize(Policy = Permissions.SalesOpportunities.Edit)]
    public async Task<IActionResult> BulkDelete(BulkDeleteSalesOpportunitiesDto dto)
    {
        if (dto.Ids == null || dto.Ids.Count == 0)
            return BadRequest(new { message = "Silinecek kayıt seçilmedi." });

        var opportunities = await _context.SalesOpportunities.Where(o => dto.Ids.Contains(o.Id)).ToListAsync();
        foreach (var o in opportunities)
        {
            o.IsDeleted = true;
            o.UpdatedAt = DateTime.UtcNow;
        }
        await _context.SaveChangesAsync();

        return Ok(new { deletedCount = opportunities.Count, notFoundCount = dto.Ids.Count - opportunities.Count });
    }

    // --- Excel İçe Aktarma ---
    // Format sabit ve bilinen bir rapordur (Satış Fırsat Raporu): sayfa adına ve başlık metnine göre
    // okunur, sütun sırasına bağımlı değildir. Lead içe aktarımındaki gibi genel amaçlı sütun
    // eşleştirme sihirbazına burada gerek yoktur.

    private static string ResolveHeaderTarget(string normalizedHeader)
    {
        var h = normalizedHeader;
        if (h.Contains("musteri adi")) return "musteriAdi";
        if (h == "teklif tarihi") return "teklifTarihi";
        if (h.Contains("firsat") && h.Contains("tipi")) return "firsatTipi";
        if (h.Contains("firsat") && h.Contains("aciklama")) return "firsatAciklamasi";
        if (h == "icerik") return "icerik";
        if (h.Contains("dovizli")) return "dovizliTeklif";
        if (h == "il") return "il";
        if (h.Contains("randevu") || (h.Contains("teklif") && h.Contains("verilme"))) return "teklifRandevuTarihi";
        if (h.Contains("son") && h.Contains("nebimextra")) return "sonNebimExtraBedeli";
        if (h.Contains("nebimextra")) return "nebimExtraBedeli";
        if (h.Contains("son teklif")) return "sonTeklifBedeli";
        if (h.Contains("ilk teklif")) return "ilkTeklifBedeli";
        if (h == "durum") return "durum";
        if (h.Contains("yorum")) return "yorum";
        return "ignore";
    }

    private static decimal? TryGetDecimal(IXLCell cell)
    {
        try
        {
            if (cell.TryGetValue(out double d)) return (decimal)d;
            var text = cell.GetFormattedString().Trim();
            if (string.IsNullOrWhiteSpace(text) || ExcelImportHelper.IsExcelErrorValue(text)) return null;
            text = text.Replace(".", "").Replace(",", ".");
            return decimal.TryParse(text, NumberStyles.Any, CultureInfo.InvariantCulture, out var parsed) ? parsed : null;
        }
        catch { return null; }
    }

    /// <summary>
    /// Verilen worksheet'te "Müşteri Adı" başlığını içeren satırı bulur (rapor başlığı ilk satırda
    /// birleştirilmiş hücre olduğundan başlıklar genelde 2. satırdadır, ama esnek arar).
    /// </summary>
    private static (int HeaderRow, Dictionary<int, string> ColumnTargets)? FindHeaderRow(IXLWorksheet ws)
    {
        var usedRange = ws.RangeUsed();
        if (usedRange == null) return null;

        var lastHeaderScanRow = Math.Min(usedRange.LastRow().RowNumber(), 10);
        for (var r = 1; r <= lastHeaderScanRow; r++)
        {
            var row = ws.Row(r);
            var lastCol = usedRange.LastColumn().ColumnNumber();
            var targets = new Dictionary<int, string>();
            var foundName = false;
            for (var c = 1; c <= lastCol; c++)
            {
                var text = row.Cell(c).GetFormattedString().Trim();
                if (string.IsNullOrWhiteSpace(text)) continue;
                var normalized = NormalizeTr(text);
                var target = ResolveHeaderTarget(normalized);
                if (target == "musteriAdi") foundName = true;
                if (target != "ignore") targets[c] = target;
            }
            if (foundName) return (r, targets);
        }
        return null;
    }

    private async Task<List<SalesOpportunity>> ReadSheetAsync(
        IXLWorksheet ws,
        SalesOpportunityCategory category,
        Dictionary<string, Guid> customerLookup,
        HashSet<string> existingDedupeKeys,
        List<SalesOpportunityImportRowResult> unmatched,
        List<SalesOpportunityImportRowResult> skipped)
    {
        var result = new List<SalesOpportunity>();
        var header = FindHeaderRow(ws);
        if (header == null) return result;

        var (headerRow, columnTargets) = header.Value;
        var usedRange = ws.RangeUsed()!;
        var lastRow = usedRange.LastRow().RowNumber();

        for (var r = headerRow + 1; r <= lastRow; r++)
        {
            var row = ws.Row(r);

            string? GetText(string target)
            {
                foreach (var kv in columnTargets)
                    if (kv.Value == target)
                    {
                        var v = row.Cell(kv.Key).GetFormattedString().Trim();
                        if (!ExcelImportHelper.IsExcelErrorValue(v) && !string.IsNullOrWhiteSpace(v)) return v;
                    }
                return null;
            }

            DateTime? GetDate(string target)
            {
                foreach (var kv in columnTargets)
                    if (kv.Value == target) return ExcelImportHelper.TryGetDate(row.Cell(kv.Key));
                return null;
            }

            decimal? GetDecimal(string target)
            {
                foreach (var kv in columnTargets)
                    if (kv.Value == target) return TryGetDecimal(row.Cell(kv.Key));
                return null;
            }

            var musteriAdi = GetText("musteriAdi");
            if (string.IsNullOrWhiteSpace(musteriAdi)) continue; // tamamen boş/isimsiz satır

            var normalizedName = NormalizeTr(musteriAdi);
            customerLookup.TryGetValue(normalizedName, out var matchedCustomerId);

            var ilkTeklif = GetDecimal("ilkTeklifBedeli");
            var teklifTarihi = GetDate("teklifTarihi");
            var teklifRandevuTarihi = GetDate("teklifRandevuTarihi");

            var dedupeKey = string.Join("|", category, normalizedName, ilkTeklif, teklifTarihi?.Date, teklifRandevuTarihi?.Date);
            if (!existingDedupeKeys.Add(dedupeKey))
            {
                skipped.Add(new SalesOpportunityImportRowResult(ws.Name, r, $"'{musteriAdi}' için aynı satır zaten aktarılmış."));
                continue;
            }

            if (matchedCustomerId == Guid.Empty)
            {
                unmatched.Add(new SalesOpportunityImportRowResult(ws.Name, r, $"'{musteriAdi}' sistemde kayıtlı bir müşteri/müşteri adayıyla eşleşmedi."));
            }

            result.Add(new SalesOpportunity
            {
                Category = category,
                CustomerId = matchedCustomerId == Guid.Empty ? null : matchedCustomerId,
                MusteriAdi = musteriAdi.Length > 200 ? musteriAdi[..200] : musteriAdi,
                TeklifTarihi = teklifTarihi,
                FirsatTipi = GetText("firsatTipi"),
                FirsatAciklamasi = GetText("firsatAciklamasi"),
                Icerik = GetText("icerik"),
                Il = GetText("il"),
                TeklifRandevuTarihi = teklifRandevuTarihi,
                DovizliTeklif = GetText("dovizliTeklif"),
                IlkTeklifBedeli = ilkTeklif,
                NebimExtraBedeli = GetDecimal("nebimExtraBedeli"),
                SonTeklifBedeli = GetDecimal("sonTeklifBedeli"),
                SonNebimExtraBedeli = GetDecimal("sonNebimExtraBedeli"),
                Durum = GetText("durum"),
                Yorum = GetText("yorum")
            });
        }

        return result;
    }

    [HttpPost("import")]
    [Authorize(Policy = Permissions.SalesOpportunities.Create)]
    public async Task<ActionResult<SalesOpportunityImportResultDto>> ImportOpportunities(IFormFile file)
    {
        if (file == null || file.Length == 0) return BadRequest(new { message = "Dosya yüklenmedi." });

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (extension != ".xlsx" && extension != ".xlsm")
            return BadRequest(new { message = "Sadece .xlsx formatındaki Excel dosyaları desteklenir." });

        XLWorkbook workbook;
        try
        {
            var stream = new MemoryStream();
            await file.CopyToAsync(stream);
            stream.Position = 0;
            workbook = new XLWorkbook(stream);
        }
        catch (Exception ex)
        {
            return BadRequest(new { message = $"Excel dosyası okunamadı: {ex.Message}" });
        }

        // Sayfaları isimden bağımsız, içeriğine göre bul: "Güncel Müşteri" / "Müşteri Adayı"
        IXLWorksheet? guncelSheet = null;
        IXLWorksheet? adaySheet = null;
        foreach (var ws in workbook.Worksheets)
        {
            var n = NormalizeTr(ws.Name);
            if (n.Contains("guncel")) guncelSheet = ws;
            else if (n.Contains("aday")) adaySheet = ws;
        }
        if (guncelSheet == null && adaySheet == null)
            return BadRequest(new { message = "Excel'de 'Güncel Müşteri' veya 'Müşteri Adayı' adında bir sayfa bulunamadı." });

        // Eşleştirme için mevcut müşteri/müşteri adaylarını hafızaya al (Türkçe-duyarsız normalize edilmiş ada göre)
        var customers = await _context.Customers
            .Where(c => !c.IsDeleted && c.CurrAccDescription != null)
            .Select(c => new { c.Id, c.CurrAccDescription })
            .ToListAsync();
        var customerLookup = new Dictionary<string, Guid>();
        foreach (var c in customers)
        {
            var key = NormalizeTr(c.CurrAccDescription);
            if (!string.IsNullOrEmpty(key) && !customerLookup.ContainsKey(key))
                customerLookup[key] = c.Id;
        }

        // Zaten aktarılmış kayıtlarla tekrar eşleşmeyi önlemek için dedupe anahtarlarını önceden hesapla
        var existingOpportunities = await _context.SalesOpportunities
            .Select(o => new { o.Category, o.MusteriAdi, o.IlkTeklifBedeli, o.TeklifTarihi, o.TeklifRandevuTarihi })
            .ToListAsync();
        var existingDedupeKeys = existingOpportunities
            .Select(o => string.Join("|", o.Category, NormalizeTr(o.MusteriAdi), o.IlkTeklifBedeli, o.TeklifTarihi?.Date, o.TeklifRandevuTarihi?.Date))
            .ToHashSet();

        var unmatched = new List<SalesOpportunityImportRowResult>();
        var skipped = new List<SalesOpportunityImportRowResult>();
        var newOpportunities = new List<SalesOpportunity>();

        if (guncelSheet != null)
            newOpportunities.AddRange(await ReadSheetAsync(guncelSheet, SalesOpportunityCategory.GuncelMusteri, customerLookup, existingDedupeKeys, unmatched, skipped));
        if (adaySheet != null)
            newOpportunities.AddRange(await ReadSheetAsync(adaySheet, SalesOpportunityCategory.MusteriAdayi, customerLookup, existingDedupeKeys, unmatched, skipped));

        if (newOpportunities.Count > 0)
        {
            await _context.SalesOpportunities.AddRangeAsync(newOpportunities);
            await _context.SaveChangesAsync();
        }

        _logger.LogInformation("Sales opportunity Excel import completed: {Imported} imported, {Unmatched} unmatched, {Skipped} skipped.",
            newOpportunities.Count, unmatched.Count, skipped.Count);

        return Ok(new SalesOpportunityImportResultDto(
            newOpportunities.Count,
            newOpportunities.Count(o => o.CustomerId.HasValue),
            unmatched.Count,
            skipped.Count,
            unmatched,
            skipped
        ));
    }
}
