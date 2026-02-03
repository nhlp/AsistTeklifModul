// Dosya: Integration/NebimV3/Models/NebimResponseModels.cs

using Renev.Api.Dtos;
using System.Text.Json.Serialization;

// GÜNCELLENDİ: Namespace, dosyanın konumuyla uyumlu hale getirildi.
namespace Renev.Api.Integration.NebimV3.Models;

// Nebim'den gelen tüm yanıtların genel yapısını temsil eder.
public class NebimApiResponse<T>
{
    [JsonPropertyName("success")]
    public bool Success { get; set; }

    [JsonPropertyName("message")]
    public string? Message { get; set; }

    [JsonPropertyName("data")]
    public T? Data { get; set; }

    [JsonPropertyName("errors")]
    public List<string>? Errors { get; set; }
	
	   [JsonPropertyName("ExceptionMessage")]
    public string? ExceptionMessage { get; set; }
    public string? RawResponse { get; set; }
}

// Müşteri oluşturma/güncelleme yanıtı için data modeli
public class CustomerActionResponse
{
    [JsonPropertyName("currAccCode")]
    public string? CurrAccCode { get; set; }

    [JsonPropertyName("message")]
    public string? Message { get; set; }
    public List<NebimPostalAddressDto>? PostalAddresses { get; set; }
}

// Hata yanıtları için model (NebimApiException tarafından kullanılır)
public class NebimError
{
    [JsonPropertyName("errorCode")]
    public string? ErrorCode { get; set; }

    [JsonPropertyName("errorMessage")]
    public string? ErrorMessage { get; set; }
}

// Bu sınıfı NebimResponseModels.cs dosyasının içine ekleyin
public class NebimConnectResponse
{
    [JsonPropertyName("Status")]
    public string? Status { get; set; }

    [JsonPropertyName("StatusCode")]
    public int StatusCode { get; set; }

    [JsonPropertyName("SessionID")]
    public string? SessionID { get; set; }
}

public class NebimFetchedOrderDto
{
    public string HeaderId { get; set; } = string.Empty;
    public string OrderNumber { get; set; } = string.Empty;
    public List<NebimFetchedOrderLineDto> Lines { get; set; } = new();
}

public class NebimFetchedOrderLineDto
{
    public string LineId { get; set; } = string.Empty;
    public string ItemCode { get; set; } = string.Empty;
    public decimal Qty { get; set; }
    public decimal ShippedQty { get; set; }
    public decimal RemainingQty => Qty - ShippedQty;
    public string? Barcode { get; set; }
    public string? LineDescription { get; set; }
}