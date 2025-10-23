// Services/LocalFileStorageService.cs
using Microsoft.AspNetCore.Http;
using System.IO;
using System.Security.Cryptography;

namespace Renev.Api.Services;

public class LocalFileStorageService : IFileStorageService
{
    private readonly IWebHostEnvironment _environment;
    private readonly ILogger<LocalFileStorageService> _logger;
    private const string BaseUploadFolder = "uploads";

    // İzin verilen dosya uzantıları
    private static readonly string[] AllowedExtensions =
    {
        ".pdf", ".docx", ".doc", ".xlsx", ".xls",
        ".jpg", ".jpeg", ".png", ".txt"
    };

    // Maksimum dosya boyutu (10MB)
    private const long MaxFileSize = 10 * 1024 * 1024;

    // MIME type kontrolü için mapping
    private static readonly Dictionary<string, List<string>> AllowedMimeTypes = new()
    {
        { ".csv", new List<string> { "text/csv" } },
        { ".txt", new List<string> { "text/plain" } },
        { ".pdf", new List<string> { "application/pdf" } },
        { ".docx", new List<string> { "application/vnd.openxmlformats-officedocument.wordprocessingml.document" } },
        { ".doc", new List<string> { "application/msword" } },
        { ".xlsx", new List<string> { "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" } },
        { ".xls", new List<string> { "application/vnd.ms-excel" } },
        { ".jpg", new List<string> { "image/jpeg" } },
        { ".jpeg", new List<string> { "image/jpeg" } },
        { ".png", new List<string> { "image/png" } }
    };

    public LocalFileStorageService(
        IWebHostEnvironment environment,
        ILogger<LocalFileStorageService> logger)
    {
        _environment = environment;
        _logger = logger;
    }

    public async Task<(string storedFileName, string filePath, long fileSize)> SaveFileAsync(
        IFormFile file,
        string subFolder = "payment-documents")
    {
        try
        {
            // 1. Validasyonlar
            ValidateFile(file);

            // 2. Dosya yolu oluştur (yıl/ay klasör yapısı)
            var now = DateTime.Now;
            var relativePath = Path.Combine(
                BaseUploadFolder,
                subFolder,
                now.Year.ToString(),
                now.Month.ToString("D2") // 01, 02, ... 12
            );

            var absolutePath = Path.Combine(_environment.ContentRootPath, relativePath);

            // 3. Klasör yoksa oluştur
            if (!Directory.Exists(absolutePath))
            {
                Directory.CreateDirectory(absolutePath);
                _logger.LogInformation("Created directory: {Path}", absolutePath);
            }

            // 4. Güvenli dosya adı oluştur
            var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
            var originalNameWithoutExt = Path.GetFileNameWithoutExtension(file.FileName);

            // Dosya adını temizle (Türkçe karakterler, özel karakterler)
            var safeOriginalName = SanitizeFileName(originalNameWithoutExt);

            // Benzersiz dosya adı: {guid}_{safe-original-name}{ext}
            var storedFileName = $"{Guid.NewGuid()}_{safeOriginalName}{extension}";

            // 5. Dosyayı kaydet
            var fullPath = Path.Combine(absolutePath, storedFileName);

            using (var stream = new FileStream(fullPath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            _logger.LogInformation(
                "File saved successfully. Original: {OriginalName}, Stored: {StoredName}, Size: {Size} bytes",
                file.FileName, storedFileName, file.Length);

            // 6. Relative path döndür (database'e kaydedilecek)
            return (storedFileName, relativePath, file.Length);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error saving file: {FileName}", file.FileName);
            throw;
        }
    }

    public async Task<bool> DeleteFileAsync(string filePath, string storedFileName)
    {
        try
        {
            var fullPath = Path.Combine(_environment.ContentRootPath, filePath, storedFileName);

            if (File.Exists(fullPath))
            {
                await Task.Run(() => File.Delete(fullPath));
                _logger.LogInformation("File deleted: {FilePath}", fullPath);
                return true;
            }

            _logger.LogWarning("File not found for deletion: {FilePath}", fullPath);
            return false;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting file: {FilePath}/{FileName}", filePath, storedFileName);
            return false;
        }
    }

    public string GetFilePath(string filePath, string storedFileName)
    {
        return Path.Combine(_environment.ContentRootPath, filePath, storedFileName);
    }

    public bool FileExists(string filePath, string storedFileName)
    {
        var fullPath = GetFilePath(filePath, storedFileName);
        return File.Exists(fullPath);
    }

    // ============ PRIVATE HELPER METHODS ============

    private void ValidateFile(IFormFile file)
    {
        // Dosya boş mu?
        if (file == null || file.Length == 0)
        {
            throw new InvalidOperationException("Dosya boş olamaz.");
        }

        // Dosya boyutu kontrolü
        if (file.Length > MaxFileSize)
        {
            var maxSizeMB = MaxFileSize / (1024 * 1024);
            throw new InvalidOperationException($"Dosya boyutu {maxSizeMB}MB'dan büyük olamaz.");
        }

        // Dosya uzantısı kontrolü
        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();

        if (string.IsNullOrEmpty(extension) || !AllowedExtensions.Contains(extension))
        {
            throw new InvalidOperationException(
                $"İzin verilmeyen dosya türü. İzin verilen türler: {string.Join(", ", AllowedExtensions)}");
        }

        // MIME type kontrolü (güvenlik için önemli!)
        if (!AllowedMimeTypes.TryGetValue(extension, out var allowedMimeTypes) ||
            !allowedMimeTypes.Contains(file.ContentType, StringComparer.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                $"Dosya içeriği uzantısıyla uyuşmuyor. Beklenen: {extension}, Gelen MIME: {file.ContentType}");
        }
    }

    private string SanitizeFileName(string fileName)
    {
        // Türkçe karakterleri değiştir
        fileName = fileName
            .Replace('ı', 'i')
            .Replace('İ', 'I')
            .Replace('ş', 's')
            .Replace('Ş', 'S')
            .Replace('ğ', 'g')
            .Replace('Ğ', 'G')
            .Replace('ü', 'u')
            .Replace('Ü', 'U')
            .Replace('ö', 'o')
            .Replace('Ö', 'O')
            .Replace('ç', 'c')
            .Replace('Ç', 'C');

        // Özel karakterleri temizle
        var invalidChars = Path.GetInvalidFileNameChars();
        fileName = string.Join("_", fileName.Split(invalidChars, StringSplitOptions.RemoveEmptyEntries));

        // Boşlukları alt çizgi yap
        fileName = fileName.Replace(' ', '_');

        // Maksimum 50 karakter
        if (fileName.Length > 50)
        {
            fileName = fileName.Substring(0, 50);
        }

        return fileName;
    }
}
