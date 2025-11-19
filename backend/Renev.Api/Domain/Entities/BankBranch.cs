namespace Renev.Api.Domain.Entities
{
    // Eğer BankBranchID kullanıyorsanız, ID olarak bu kullanılmalı.
    // Ancak sizin veri aktarımı yaptığınız kodlar BankCode + BankBranchCode'u kullanıyor.
    public class BankBranch
    {
        // 1. Yöntem: Identity (Önerilen)
        public int BankBranchID { get; set; } // PK için otomatik artan

        // 2. İş Anahtarları
        public string BankCode { get; set; } = null!; // Foreign Key
        public string BankBranchCode { get; set; } = null!;

        public string Description { get; set; } = null!;
        public string CountryCode { get; set; } = null!;
        public string StateCode { get; set; } = null!;
        public string CityCode { get; set; } = null!;
        public int IsBlocked { get; set; }

        // Yönetim alanları
        public string CreatedUserName { get; set; } = null!;
        public DateTime CreatedDate { get; set; }

        // NAVIGASYON PROPERTY: Hangi bankaya ait olduğunu gösterir
        public Bank Bank { get; set; } = null!;
    }
}