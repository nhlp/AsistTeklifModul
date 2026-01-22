
namespace Renev.Api.Integration.NebimV3.Models;

public class NebimStockResult
{
    public bool Success { get; set; }
    public string Message { get; set; } = string.Empty;
    public double AvailableStock { get; set; }
    public double ReservedStock { get; set; }
}
