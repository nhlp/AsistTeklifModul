namespace Renev.Api.Domain.Entities
{
    public class Bank
    {
        // Birincil anahtar (Primary Key) ve Foreign Key olarak kullanılacak
        public string BankCode { get; set; } = null!;

        public string BankDescription { get; set; } = null!;


        public DateTime CreatedDate { get; set; }


        // NAVIGASYON PROPERTY: İlişkili şubeleri getirmek için (Opsiyonel ama önerilir)
        public ICollection<BankBranch> Branches { get; set; } = new List<BankBranch>();
    }
}