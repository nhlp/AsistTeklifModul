namespace Renev.Api.Integration.NebimV3.Models;

public class NebimWholesaleWaybillRequest
{
    public int ModelType { get; set; } = 60; // Toptan Satış İrsaliyesi (Siparişten Bağımsız)
    public string ShippingNumber { get; set; } = string.Empty;
    public string CustomerCode { get; set; } = string.Empty;
    public string OfficeCode { get; set; } = "M";
    public string OperationDate { get; set; } = string.Empty; // YYYYMMDD
    public bool IsOrderBase { get; set; } = false;
    public string Series { get; set; } = "A";
    public int SeriesNumber { get; set; }
    public string ShippingDate { get; set; } = string.Empty; // YYYYMMDD
    public string BillingPostalAddressID { get; set; } = string.Empty;
    public string ShippingPostalAddressID { get; set; } = string.Empty;
    public string WarehouseCode { get; set; } = string.Empty;
    public string DeliveryCompanyCode { get; set; } = "";
    public string Description { get; set; } = "";
    public string ExportFileNumber { get; set; } = "";
    public bool IsCompleted { get; set; } = true;
    public bool IsPrinted { get; set; } = false;
    public bool IsReturn { get; set; } = false;
    public List<NebimWholesaleWaybillLine> Lines { get; set; } = new();
}

public class NebimWholesaleWaybillLine
{
    public string ProductSerialNumber { get; set; } = string.Empty;
    public string UsedBarcode { get; set; } = string.Empty;
    public double Qty1 { get; set; } = 1;
}
