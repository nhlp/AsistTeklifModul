namespace Renev.Api.Domain.Enums;
public enum DeliveryStatus
{
    ReadyForShipment = 10,  // Depoda hazır, sevkiyat bekliyor
    Assigned = 20,          // Kuryeye atandı
    InCustody = 30,         // Kurye teslim aldı (Zimmet)
    Delivered = 40,         // Müşteriye teslim edildi
    DeliveryFailed = 50,    // Teslim edilemedi
    Returned = 60           // İade (Opsiyonel / İleri aşama)
}
