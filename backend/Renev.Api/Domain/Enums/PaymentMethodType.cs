namespace Renev.Api.Domain.Enums;

/// <summary>
/// Ödeme Yöntemi Tipleri (Nebim dökümanına göre)
/// </summary>
public enum PaymentMethodType
{
    Cash = 99,           // Nakit
    CreditCard = 91,     // Kredi Kartı
    BankTransfer = 160,   // Banka Havalesi/EFT
    CreditCheck = 7,    // Kredi Çeki
    Check = 130,        // Çek (Nebim ModelType)
    PromissoryNote = 145 // Senet (Nebim ModelType)
}