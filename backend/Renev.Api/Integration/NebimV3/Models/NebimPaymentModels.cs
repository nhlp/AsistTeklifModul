using System.Text.Json.Serialization;

namespace Renev.Api.Integration.NebimV3.Models
{
    // -----------------------------------------------------------------
    // ORTAK LINE MODELİ (Nakit, KK, Havale için)
    // -----------------------------------------------------------------
    public class NebimPaymentLine
    {
        public string CurrAccCode { get; set; } = string.Empty;
        public int CurrAccTypeCode { get; set; } = 3;
        public decimal Amount { get; set; }
        public string DocCurrencyCode { get; set; } = string.Empty;
        public string CurrAccCurrencyCode { get; set; } = string.Empty;
        public decimal ExchangeRate { get; set; } = 1;
    }

    // -----------------------------------------------------------------
    // Model 99: NAKİT TAHSİLAT FİŞİ
    // -----------------------------------------------------------------
    public class NebimCashPaymentRequest
    {
        public int ModelType { get; set; } = 99;
        public string? DocumentNumber { get; set; }
        public string OfficeCode { get; set; } = string.Empty;
        public string CashAccountCode { get; set; } = string.Empty;
        public int CashTransTypeCode { get; set; } = 1;
        public string DocCurrencyCode { get; set; } = string.Empty;
        public string LocalCurrencyCode { get; set; } = "TRY";
        public string? Description { get; set; }

        public List<NebimPaymentLine> Lines { get; set; } = new List<NebimPaymentLine>();
    }

    // -----------------------------------------------------------------
    // Model 91: KREDİ KARTI TAHSİLAT FİŞİ
    // -----------------------------------------------------------------
    public class NebimCreditCardPaymentRequest
    {
        public int ModelType { get; set; } = 91;
        public string DocumentNumber { get; set; } = string.Empty;
        public string OfficeCode { get; set; } = string.Empty;
        public string CreditCardTypeCode { get; set; } = string.Empty;
        public int CreditCardPaymentTypeCode { get; set; } = 3;
        public string Params { get; set; } = string.Empty;
        public string DocCurrencyCode { get; set; } = string.Empty;
        public string LocalCurrencyCode { get; set; } = "TRY";
        public string? Description { get; set; }

        // FinanceService generic NebimPaymentLine kullanıyor
        public List<NebimPaymentLine> Lines { get; set; } = new List<NebimPaymentLine>();
    }

    // -----------------------------------------------------------------
    // Model 160: BANKA TAHSİLAT FİŞİ
    // -----------------------------------------------------------------
    public class NebimBankTransferRequest
    {
        public int ModelType { get; set; } = 160;
        public string? DocumentNumber { get; set; }
        public string OfficeCode { get; set; } = string.Empty;
        public string BankCurrAccCode { get; set; } = string.Empty;
        public string DocCurrencyCode { get; set; } = string.Empty;
        public string LocalCurrencyCode { get; set; } = "TRY";
        public string? Description { get; set; }

        // FinanceService generic NebimPaymentLine kullanıyor
        public List<NebimPaymentLine> Lines { get; set; } = new List<NebimPaymentLine>();
    }

    // -----------------------------------------------------------------
    // Model 130: ÇEK GİRİŞİ (Müşteri Çeki)
    // -----------------------------------------------------------------
    public class NebimChequeRequest
    {
        public int ModelType { get; set; } = 130;
        public string? DocumentNumber { get; set; }
        public string OfficeCode { get; set; } = string.Empty;
        
        public List<NebimChequeLine> Lines { get; set; } = new List<NebimChequeLine>();
    }

    public class NebimChequeLine
    {
        public string CurrAccCode { get; set; } = string.Empty;
        public int CurrAccTypeCode { get; set; } = 3;
        public decimal Amount { get; set; }
        public string DueDate { get; set; } = string.Empty; // /Date(...)/
        public string BankCode { get; set; } = string.Empty;
        public int ChequeCount { get; set; } = 1;
        public string DocCurrencyCode { get; set; } = string.Empty;
        public string ChequeNumber { get; set; } = string.Empty;
    }

    // -----------------------------------------------------------------
    // Model 145: SENET GİRİŞİ (Müşteri Senedi)
    // -----------------------------------------------------------------
    public class NebimPromissoryNoteRequest
    {
        public int ModelType { get; set; } = 145;
        public string? DocumentNumber { get; set; }
        public string OfficeCode { get; set; } = string.Empty;

        public List<NebimPromissoryNoteLine> Lines { get; set; } = new List<NebimPromissoryNoteLine>();
    }

    public class NebimPromissoryNoteLine
    {
        public string CurrAccCode { get; set; } = string.Empty;
        public int CurrAccTypeCode { get; set; } = 3;
        public decimal Amount { get; set; }
        public string DueDate { get; set; } = string.Empty; // /Date(...)/
        public string DocCurrencyCode { get; set; } = string.Empty;
        public string PromissoryNoteNumber { get; set; } = string.Empty;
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