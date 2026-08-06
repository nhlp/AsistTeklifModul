using ClosedXML.Excel;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Infrastructure.Persistence;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class PriceListController : ControllerBase
{
    private readonly RenevDbContext _context;

    public PriceListController(RenevDbContext context)
    {
        _context = context;
    }

    [HttpPost("upload")]
    public async Task<IActionResult> Upload(IFormFile file)
    {
        if (file == null || file.Length == 0)
            return BadRequest("Dosya seçilmedi.");

        try
        {
            using var stream = new MemoryStream();
            await file.CopyToAsync(stream);
            using var workbook = new XLWorkbook(stream);
            var worksheet = workbook.Worksheet(1);

            // 1. Versiyon İsmi (Genelde 1. satırda birleştirilmiş hücrede veya ilk hücrede)
            string versionName = worksheet.Cell(1, 1).Value.ToString().Trim();
            if (string.IsNullOrEmpty(versionName))
            {
                // Alternatif: 2. satırı dene
                versionName = worksheet.Cell(2, 1).Value.ToString().Trim();
            }

            if (string.IsNullOrEmpty(versionName))
                return BadRequest("Excel dosyasında versiyon ismi bulunamadı (1. veya 2. satırda bekleniyor).");

            // Mevcut versiyonu sil (üzerine yazmak için)
            var existingVersion = await _context.PriceListVersions
                .Include(v => v.Items)
                .FirstOrDefaultAsync(v => v.Name == versionName);

            if (existingVersion != null)
            {
                _context.PriceListItems.RemoveRange(existingVersion.Items);
                _context.PriceListVersions.Remove(existingVersion);
                await _context.SaveChangesAsync();
            }

            var newVersion = new PriceListVersion { Name = versionName };
            _context.PriceListVersions.Add(newVersion);

            // 2. Satırları Oku
            // Başlık satırını bul (içinde "Birim Fiyatı" geçen satır)
            int headerRowIndex = 0;
            for (int r = 1; r <= 10; r++)
            {
                var row = worksheet.Row(r);
                if (row.Cells().Any(c => c.Value.ToString().Contains("Birim Fiyatı", StringComparison.OrdinalIgnoreCase)))
                {
                    headerRowIndex = r;
                    break;
                }
            }

            if (headerRowIndex == 0) headerRowIndex = 4; // Varsayılan

            var lastRow = worksheet.LastRowUsed().RowNumber();
            string currentCategory = "Genel";
            int displayOrder = 1;

            for (int r = headerRowIndex + 1; r <= lastRow; r++)
            {
                var row = worksheet.Row(r);
                string itemCode = row.Cell(1).Value.ToString().Trim();
                string itemName = row.Cell(2).Value.ToString().Trim();
                string unitPriceStr = row.Cell(3).Value.ToString().Replace("TL", "").Replace(".", "").Trim();
                string personHourStr = row.Cell(8).Value.ToString().Trim();

                if (string.IsNullOrEmpty(itemName)) continue;

                // Eğer Birim Fiyat boşsa ama isim doluysa bu bir Kategori başlığı olabilir
                if (string.IsNullOrEmpty(unitPriceStr) && !string.IsNullOrEmpty(itemName))
                {
                    currentCategory = itemName;
                    continue;
                }

                decimal unitPrice = 0;
                decimal.TryParse(unitPriceStr, out unitPrice);

                decimal? personHour = null;
                if (decimal.TryParse(personHourStr, out var ph)) personHour = ph;

                // Kişi/Gün arayüzde hesaplanır: Kişi/Saat × Adet / 8
                decimal? personDay = null;

                var item = new PriceListItem
                {
                    Version = newVersion,
                    Category = currentCategory,
                    ItemCode = itemCode,
                    ItemName = itemName,
                    UnitPrice = unitPrice,
                    PersonHour = personHour,
                    PersonDay = personDay,
                    DisplayOrder = displayOrder++
                };

                _context.PriceListItems.Add(item);
            }

            await _context.SaveChangesAsync();

            return Ok(new { message = $"'{versionName}' başarıyla yüklendi.", versionId = newVersion.Id });
        }
        catch (Exception ex)
        {
            return StatusCode(500, $"Excel işlenirken hata oluştu: {ex.Message}");
        }
    }

    [HttpGet("versions")]
    public async Task<IActionResult> GetVersions()
    {
        var versions = await _context.PriceListVersions
            .OrderByDescending(v => v.CreatedAt)
            .Select(v => new { v.Id, v.Name, v.CreatedAt })
            .ToListAsync();
        return Ok(versions);
    }

    [HttpGet("items/{versionId}")]
    public async Task<IActionResult> GetItems(Guid versionId)
    {
        var items = await _context.PriceListItems
            .Where(i => i.VersionId == versionId)
            .OrderBy(i => i.DisplayOrder)
            .ToListAsync();
        return Ok(items);
    }

    [HttpDelete("versions/{versionId}")]
    public async Task<IActionResult> DeleteVersion(Guid versionId)
    {
        var version = await _context.PriceListVersions
            .Include(v => v.Items)
            .FirstOrDefaultAsync(v => v.Id == versionId);

        if (version == null)
            return NotFound("Versiyon bulunamadı.");

        _context.PriceListItems.RemoveRange(version.Items);
        _context.PriceListVersions.Remove(version);
        await _context.SaveChangesAsync();

        return Ok(new { message = $"'{version.Name}' başarıyla silindi." });
    }
}
