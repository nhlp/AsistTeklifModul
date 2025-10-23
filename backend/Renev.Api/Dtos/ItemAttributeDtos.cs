namespace Renev.Api.Dtos;

/// <summary>
/// Ürün Ana Grubu DTO (AttributeTypeCode=1)
/// </summary>
public class ProductGroupDto
{
    public string AttributeCode { get; set; } = string.Empty;
    public string AttributeDescription { get; set; } = string.Empty;
}

/// <summary>
/// Model DTO (AttributeTypeCode=5)
/// </summary>
public class ModelDto
{
    public string AttributeCode { get; set; } = string.Empty;
    public string AttributeDescription { get; set; } = string.Empty;
}