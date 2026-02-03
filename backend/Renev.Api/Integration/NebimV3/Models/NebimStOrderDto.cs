namespace Renev.Api.Integration.NebimV3.Models;

public class NebimStOrderDto
{
    public string NebimOrderLineId { get; set; } = string.Empty;
    // Diğer potansiyel alanlar (SELECT * ile gelen ve kullanmak istediklerimiz)
    // Şimdilik sadece ID ve belki birkaç temel alan, ama dinamik de olabilir.
    // Kullanıcı "stOrder'da alanları getirmemiz gerekiyor" dediği için
    // Dictionary olarak tutabiliriz veya temel alanları ekleyebiliriz.
    
    // Pratik olması için Dictionary özelliği ekliyorum, böylece SELECT * sonucundaki her şeyi tutabiliriz.
    public Dictionary<string, object> Data { get; set; } = new();

    public NebimStOrderDto() { }

    public NebimStOrderDto(string id) 
    {
        NebimOrderLineId = id;
    }
}
