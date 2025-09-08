namespace Renev.Api.Domain.Enums;

// Bu enum, Nebim dökümanındaki müşteri tiplerini temsil eder.
// Değerler, dökümandaki sayılarla aynıdır.
public enum CustomerTypeCode
{
    ToptanMusteri = 0,
    Bayi = 1,
    KonsinyeBayi = 2,
    YurtDisiMusteri = 3,
    YurtDisiBayi = 4,
    PerakendeMusteri = 100 // Perakende için ayrı bir numara verelim (Nebim'in model type'ı ile karışmasın)
}