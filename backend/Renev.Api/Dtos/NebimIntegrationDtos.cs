namespace Renev.Api.Dtos;

public class NebimCustomerDto
{
    public string CurrAccCode { get; set; } = string.Empty;
    public string CurrAccDescription { get; set; } = string.Empty;
    public string OfficeCode { get; set; } = string.Empty;
    public decimal CreditLimit { get; set; }
    public string Email { get; set; }
    public string Phone { get; set; }
}

public class NebimWarehouseDto
{
    public string WarehouseCode { get; set; } = string.Empty;
    public string WarehouseDescription { get; set; } = string.Empty;
}

// YENİ DTO'lar

public class NebimStockDto
{
    public string ItemCode { get; set; } = string.Empty;
    public decimal AvailableStock { get; set; }
    public decimal ReservedStock { get; set; }
}

public class NebimBalanceDto
{
    public string CurrAccCode { get; set; } = string.Empty;
    public decimal Balance { get; set; } // Current Balance (Risk Bakiyesi)
    public decimal CreditLimit { get; set; }
}