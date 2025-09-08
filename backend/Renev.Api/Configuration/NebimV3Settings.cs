// Configuration/NebimV3Settings.cs
using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Configuration;

public class NebimV3Settings
{
    public const string SectionName = "NebimV3";

    [Required]
    [Url]
    public string BaseUrl { get; set; } = string.Empty;

    [Required]
    [MaxLength(128)]
    public string DatabaseName { get; set; } = string.Empty;

    [Required]
    [MaxLength(5)]
    public string UserGroupCode { get; set; } = string.Empty;

    [Required]
    [MaxLength(15)]
    public string UserName { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string Password { get; set; } = string.Empty;

    [Range(5, 60)]
    public int SessionTimeoutMinutes { get; set; } = 20;

    [Range(1, 10)]
    public int RetryCount { get; set; } = 3;

    [Range(1, 60)]
    public int RetryDelaySeconds { get; set; } = 5;

    public NebimDefaultSettings DefaultSettings { get; set; } = new();
}

public class NebimDefaultSettings
{
    [Required]
    [MaxLength(5)]
    public string OfficeCode { get; set; } = "M";

    [Required]
    [MaxLength(10)]
    public string WholeSalePriceGroupCode { get; set; } = "PSF";

    [Required]
    [MaxLength(10)]
    public string RetailSalePriceGroupCode { get; set; } = "PSF";

    [Required]
    [MaxLength(10)]
    public string CurrencyCode { get; set; } = "TRY";

    [Range(0, 4)]
    public int DefaultCustomerTypeCode { get; set; } = 0;

    [Required]
    [MaxLength(10)]
    public string DefaultWarehouseCode { get; set; } = "M";

    [Required]
    [MaxLength(30)]
    public string DefaultStoreCode { get; set; } = "M01";
}