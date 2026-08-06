namespace Renev.Api.Dtos;

/// <summary>
/// Dashboard özet verileri (KPI + grafikler)
/// </summary>
public class DashboardSummaryDto
{
    public DashboardKpisDto Kpis { get; set; } = new();
    public List<MonthlyTrendItemDto> MonthlyTrend { get; set; } = new();
    public List<QuoteStatusCountDto> StatusDistribution { get; set; } = new();
    public List<TopCustomerDto> TopCustomers { get; set; } = new();
}

public class DashboardKpisDto
{
    // Bu ay / geçen ay oluşturulan teklif sayısı
    public int QuotesThisMonth { get; set; }
    public int QuotesPrevMonth { get; set; }

    // Bu ay oluşturulan teklif tutarı (TL)
    public decimal QuoteAmountThisMonth { get; set; }
    public decimal QuoteAmountPrevMonth { get; set; }

    // Bu ay / geçen ay yeni müşteri kaydı (aday hariç)
    public int NewCustomersThisMonth { get; set; }
    public int NewCustomersPrevMonth { get; set; }

    // Bu ay yeni müşteri adayı kaydı
    public int NewProspectsThisMonth { get; set; }

    // Şu an onay bekleyen teklif sayısı (Satış Müdürü + İşletme Sahibi)
    public int PendingApprovalCount { get; set; }

    // Son 6 ayda oluşturulan tekliflerin sözleşmeye dönüşüm oranı (%)
    public decimal ConversionRatePercent { get; set; }
}

public class MonthlyTrendItemDto
{
    public int Year { get; set; }
    public int Month { get; set; }

    /// <summary>"Oca 26" gibi kısa etiket (frontend gösterimi için)</summary>
    public string Label { get; set; } = string.Empty;

    public int QuoteCount { get; set; }
    public decimal QuoteAmount { get; set; }
    public int NewCustomerCount { get; set; }
}

public class QuoteStatusCountDto
{
    public int Status { get; set; }
    public string StatusName { get; set; } = string.Empty;
    public int Count { get; set; }
}

public class TopCustomerDto
{
    public string CustomerCode { get; set; } = string.Empty;
    public string CustomerName { get; set; } = string.Empty;
    public int QuoteCount { get; set; }
    public decimal TotalAmount { get; set; }
}
