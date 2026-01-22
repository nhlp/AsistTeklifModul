namespace Renev.Api.Integration.NebimV3.Models;

public class NebimWaybillRequest
{
    public int ModelType { get; set; } = 52; // Toptan Satış İrsaliyesi
    public string CustomerCode { get; set; } = string.Empty;
    public string CustomerWarehouseCode { get; set; } = string.Empty;
    public string ShippingPostalAddressID { get; set; } = string.Empty;
    public string BillingPostalAddressID { get; set; } = string.Empty;
    public string OfficeCode { get; set; } = "M";
    public bool IsOrderBase { get; set; } = true;
    public string OperationDate { get; set; } = string.Empty; // YYYYMMDD
    public string ShippingDate { get; set; } = string.Empty; // YYYYMMDD
    public string WarehouseCode { get; set; } = string.Empty;
    public string DeliveryCompanyCode { get; set; } = "";
    public string Description { get; set; } = "";
    public string ExportFileNumber { get; set; } = "";
    public bool IsCompleted { get; set; } = true;
    public bool IsLocked { get; set; } = false;
    public bool IsPrinted { get; set; } = false;
    public bool IsReturn { get; set; } = false;
    public List<NebimWaybillLine> Lines { get; set; } = new();
}

public class NebimWaybillLine
{
    public string OrderLineID { get; set; } = string.Empty; // Nebim GUID
    public double Qty1 { get; set; }
    public string ReturnReasonCode { get; set; } = "";
    public string UsedBarcode { get; set; } = ""; // Barcode
    public string ProductSerialNumber { get; set; } = ""; // Serial Number
}

public class NebimWaybillResponse
{
    public string HeaderID { get; set; } = string.Empty;
    public string ShippingNumber { get; set; } = string.Empty; // İrsaliye No
}
