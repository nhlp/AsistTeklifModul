// GÜNCELLENDİ: Integration/NebimV3/Models/NebimPaymentModels.cs
using System.Text.Json.Serialization;

namespace Renev.Api.Integration.NebimV3.Models
{
    // -----------------------------------------------------------------
    // Model 99: NAKİT TAHSİLAT FİŞİ (Cash Collection Slip)
    // -----------------------------------------------------------------
    public class NebimCashPaymentRequest
    {
        public int ModelType { get; set; } = 99;
        public string? DocumentNumber { get; set; }
        public string OfficeCode { get; set; } = string.Empty;
        public string CashAccountCode { get; set; } = string.Empty; // Kasa Kodu
        public int CashTransTypeCode { get; set; } = 1; // 1=Tahsilat, 2=Ödeme
        public string DocCurrencyCode { get; set; } = string.Empty;
        public string LocalCurrencyCode { get; set; } = string.Empty;
        public string? Description { get; set; }

        public List<NebimPaymentLine> Lines { get; set; } = new List<NebimPaymentLine>();
    }

    // -----------------------------------------------------------------
    // Model 91: KREDİ KARTI TAHSİLAT FİŞİ (Credit Card Collection Slip)
    // -----------------------------------------------------------------
    public class NebimCreditCardPaymentRequest
    {
        public int ModelType { get; set; } = 91;
        public int CompanyCode { get; set; } = 1; // Varsayılan
        public int CreditCardPaymentTypeCode { get; set; } = 3; // 1=POS, 2=Sanal POS, 3=Manuel
        public string CurrAccCode { get; set; } = string.Empty;
        public int CurrAccTypeCode { get; set; } = 3;
        public string DocCurrencyCode { get; set; } = string.Empty;
        public decimal ExchangeRate { get; set; } = 1;
        public bool IsCompleted { get; set; } = true;
        public bool IsLocked { get; set; } = false;
        public string OfficeCode { get; set; } = string.Empty;
        public string PaymentDate { get; set; } = string.Empty; // Format: /Date(1678886400000)/
        public string? Description { get; set; }
        public string DocumentNumber { get; set; } = string.Empty;

        public List<NebimCreditCardLine> Lines { get; set; } = new List<NebimCreditCardLine>();
    }

    public class NebimCreditCardLine
    {
        public string AcquirerBankCode { get; set; } = string.Empty; // POS Bankası
        public decimal Amount { get; set; }
        public int CreditCardInstallmentCount { get; set; } = 0; // 0=Peşin, 1=2 Taksit...
        public string CreditCardNum { get; set; } = string.Empty;
        public string CreditCardTypeCode { get; set; } = string.Empty; // '01'=Visa
        public string IssuerBankCode { get; set; } = string.Empty; // Kart Sahibi Banka
    }

    // -----------------------------------------------------------------
    // Model 160: BANKA TAHSİLAT FİŞİ (Bank Collection Slip)
    // -----------------------------------------------------------------
    public class NebimBankTransferRequest
    {
        public int ModelType { get; set; } = 160;

        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]

        public string? DocumentNumber { get; set; } 
        public string DocumentDate { get; set; } = string.Empty; // Format: /Date(1678886400000)/
        public string OfficeCode { get; set; } = string.Empty;
        public string BankCurrAccCode { get; set; } = string.Empty; // Bizim Banka Hesap Kodumuz
        public bool CreateWithDocCurrencyCode { get; set; } = false;
        public bool IsCompleted { get; set; } = true;
        public string? Description { get; set; }

        public List<NebimBankTransferLine> Lines { get; set; } = new List<NebimBankTransferLine>();
    }

    public class NebimBankTransferLine
    {
        public int CurrAccTypeCode { get; set; } = 3;
        public string CurrAccCode { get; set; } = string.Empty;
        public string BankCode { get; set; } = string.Empty; // Alıcı (Müşteri) Banka Kodu
        public string BankBranchCode { get; set; } = "99999";
        public string BankAccNo { get; set; } = string.Empty;
        public string IBAN { get; set; } = string.Empty;
        public string DueDate { get; set; } = string.Empty; // Format: /Date(1678886400000)/
        public string DocCurrencyCode { get; set; } = string.Empty;
        public decimal Amount { get; set; }
        public string LineDescription { get; set; } = string.Empty;
    }

    // -----------------------------------------------------------------
    // ORTAK MODELLER (Çek/Senet/Nakit/Banka Line için)
    // -----------------------------------------------------------------
    public class NebimPaymentLine
    {
        public string CurrAccCode { get; set; } = string.Empty;
        public string CurrAccCurrencyCode { get; set; } = string.Empty;
        public string DocCurrencyCode { get; set; } = string.Empty;
        public int CurrAccTypeCode { get; set; } = 3;
        public decimal Amount { get; set; }
        public decimal ExchangeRate { get; set; } = 1;
    }

    // -----------------------------------------------------------------
    // ÇEK (130) ve SENET (145) (Frontend'deki buildApiPayload'a göre güncellendi)
    // -----------------------------------------------------------------
    public class NebimChequeRequest
    {
        public int ModelType { get; set; } = 130;
        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public string? DocumentNumber { get; set; } 
        public decimal Amount { get; set; }
        public string? Description { get; set; }
        public int CurrAccTypeCode { get; set; } = 3;
        public string CurrAccCode { get; set; } = string.Empty;
        public string BankCode { get; set; } = string.Empty;
        public string BankBranchCode { get; set; } = "99999";
        public string CurrencyCode { get; set; } = string.Empty;
        public DateTime DueDate { get; set; }
    }

    public class NebimPromissoryNoteRequest
    {
        public int ModelType { get; set; } = 145;
        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public string? DocumentNumber { get; set; } 
        public decimal Amount { get; set; }
        public string? Description { get; set; }
        public int CurrAccTypeCode { get; set; } = 3;
        public string CurrAccCode { get; set; } = string.Empty;
        public string CurrencyCode { get; set; } = string.Empty;
        public DateTime DueDate { get; set; }
    }


    // -----------------------------------------------------------------
    // NEBIM GENEL YANIT MODELLERİ (Ortak)
    // -----------------------------------------------------------------
    public class NebimPaymentResponse
    {
        public string? HeaderID { get; set; }
        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public string? DocumentNumber { get; set; }
        public string? ChequeID { get; set; } // Çek/Senet için
        public string? Series { get; set; }
        public string? SeriesNumber { get; set; }
        public string? ChequeCode { get; set; }

        
    }
    // Model 131: ÇEK/SENET CARİ İŞLEM FİŞİ (Cheque/Promissory Note Curr. Acc. Transaction Slip)
    // -----------------------------------------------------------------

    public class NebimChequeTransactionLine
    {
        // Frontend'deki JSON örneğine göre doldurulur
        // Cheque/Promissory Note'un kimliği (ChequeCode veya ChequeID)
        public string BankCode { get; set; } = string.Empty;
        public string BankBranchCode { get; set; } = string.Empty;
        public string ChequeCode { get; set; } = string.Empty;
        public int ChequeTypeCode { get; set; } // Çek ise 1, Senet ise 2 

    }

    public class NebimChequeTransactionRequest
    {
        public int ModelType { get; set; } = 131;
        public int ChequeTransTypeCode { get; set; } // 1=Alınan (Tahsilat), 2=Verilen (Ödeme)
        public int CurrAccTypeCode { get; set; } = 3; // Cari Hesap Tipi (3=Toptan Müşteri)
        public string CurrAccCode { get; set; } = string.Empty; // Müşteri Cari Hesap Kodu
        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public List<NebimChequeTransactionLine> Lines { get; set; } = new List<NebimChequeTransactionLine>();
    }

}