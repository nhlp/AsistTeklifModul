// Dosya: Integration/NebimV3/Models/NebimApiException.cs

// GÜNCELLENDİ: Namespace, dosyanın konumuyla uyumlu hale getirildi.
namespace Renev.Api.Integration.NebimV3.Models;

// Nebim'e özel hataları yakalamak için custom exception sınıfı
public class NebimApiException : Exception
{
    public string? ErrorCode { get; }
    public int? StatusCode { get; }
    public List<NebimError>? Errors { get; }

    public NebimApiException(string message) : base(message) { }

    public NebimApiException(string message, string? errorCode, int? statusCode = null) : base(message)
    {
        ErrorCode = errorCode;
        StatusCode = statusCode;
    }

    public NebimApiException(string message, List<NebimError> errors, int? statusCode = null) : base(message)
    {
        Errors = errors;
        StatusCode = statusCode;
    }
}