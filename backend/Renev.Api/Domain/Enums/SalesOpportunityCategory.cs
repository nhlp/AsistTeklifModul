namespace Renev.Api.Domain.Enums;

// Satış Fırsatları modülü — Excel "Satış Fırsat Raporu" dosyasındaki iki sayfaya karşılık gelir.
// Mevcut Müşteri Adayı Takip Süreci'nden (LeadStatus) bağımsızdır.
public enum SalesOpportunityCategory
{
    GuncelMusteri = 1, // "Güncel Müşteri" sayfası — mevcut müşterilere açılan fırsatlar
    MusteriAdayi = 2   // "Müşteri Adayı" sayfası — müşteri adaylarına açılan fırsatlar
}
