
namespace Renev.Api.Dtos;

public record NebimFetchedWaybillDto
{
    public string HeaderId { get; init; } = string.Empty;
    public string ShippingNumber { get; init; } = string.Empty;
    public List<NebimFetchedWaybillLineDto> Lines { get; init; } = new();
}

public record NebimFetchedWaybillLineDto
{
    public string LineId { get; init; } = string.Empty;
    public string ItemCode { get; init; } = string.Empty;
    public string ItemDescription { get; init; } = string.Empty;
    public decimal Qty { get; init; }
    public string? Barcode { get; init; }
    public string? ColorCode { get; init; }
    public string? ItemDim1Code { get; init; }
    public string? Unit { get; init; }
    public decimal Price { get; init; }
}
