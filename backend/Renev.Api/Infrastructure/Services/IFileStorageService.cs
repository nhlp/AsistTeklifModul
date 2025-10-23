// Services/IFileStorageService.cs
namespace Renev.Api.Services;

public interface IFileStorageService
{
    /// <summary>
    /// Dosyayı sisteme yükler ve dosya bilgilerini döndürür
    /// </summary>
    Task<(string storedFileName, string filePath, long fileSize)> SaveFileAsync(
        IFormFile file,
        string subFolder = "payment-documents");

    /// <summary>
    /// Dosyayı sistemden siler
    /// </summary>
    Task<bool> DeleteFileAsync(string filePath, string storedFileName);

    /// <summary>
    /// Dosyanın fiziksel yolunu döndürür
    /// </summary>
    string GetFilePath(string filePath, string storedFileName);

    /// <summary>
    /// Dosya var mı kontrol eder
    /// </summary>
    bool FileExists(string filePath, string storedFileName);
}