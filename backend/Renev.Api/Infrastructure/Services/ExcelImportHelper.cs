// Infrastructure/Services/ExcelImportHelper.cs - Excel içe aktarma denetleyicileri arasında paylaşılan yardımcılar
using ClosedXML.Excel;

namespace Renev.Api.Infrastructure.Services;

public static class ExcelImportHelper
{
    // Excel'in hesaplayamadığı/okuyamadığı hücrelerde görülen hata metinleri (TR ve EN)
    private static readonly HashSet<string> ErrorValueTexts = new(StringComparer.OrdinalIgnoreCase)
    {
        "#DEĞER!", "#DEGER!", "#VALUE!", "#YOK", "#N/A", "#AD?", "#NAME?",
        "#BOŞ!", "#BOS!", "#NULL!", "#SAYI/0!", "#DIV/0!", "#BAŞV!", "#BASV!", "#REF!"
    };

    public static bool IsExcelErrorValue(string? value) =>
        !string.IsNullOrWhiteSpace(value) && ErrorValueTexts.Contains(value.Trim());

    public static async Task<(IXLWorksheet? Worksheet, string? Error)> OpenWorksheetAsync(IFormFile? file)
    {
        if (file == null || file.Length == 0)
            return (null, "Dosya yüklenmedi.");

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (extension != ".xlsx" && extension != ".xlsm")
            return (null, "Sadece .xlsx formatındaki Excel dosyaları desteklenir.");

        try
        {
            var stream = new MemoryStream();
            await file.CopyToAsync(stream);
            stream.Position = 0;
            var workbook = new XLWorkbook(stream);
            var worksheet = workbook.Worksheets.FirstOrDefault();
            return worksheet == null ? (null, "Excel dosyasında sayfa bulunamadı.") : (worksheet, null);
        }
        catch (Exception ex)
        {
            return (null, $"Excel dosyası okunamadı: {ex.Message}");
        }
    }

    /// <summary>
    /// Hücreyi tarih olarak okumayı dener. Hata değeri, boş hücre ya da ayrıştırılamayan
    /// metin durumunda null döner (satırı bozmadan alanı boş bırakmak için).
    /// </summary>
    public static DateTime? TryGetDate(IXLCell cell)
    {
        try
        {
            if (cell.DataType == XLDataType.DateTime)
                return cell.GetDateTime();

            var text = cell.GetFormattedString().Trim();
            if (string.IsNullOrWhiteSpace(text) || IsExcelErrorValue(text)) return null;

            if (DateTime.TryParse(text, System.Globalization.CultureInfo.GetCultureInfo("tr-TR"),
                    System.Globalization.DateTimeStyles.None, out var dt))
                return dt;
            if (DateTime.TryParse(text, System.Globalization.CultureInfo.InvariantCulture,
                    System.Globalization.DateTimeStyles.None, out dt))
                return dt;

            return null;
        }
        catch
        {
            return null; // hücre hata değeri içeriyor (örn. #DEĞER!) — boş bırak
        }
    }
}
