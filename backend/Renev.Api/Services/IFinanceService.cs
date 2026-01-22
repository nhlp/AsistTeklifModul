
using Renev.Api.Dtos;

namespace Renev.Api.Services;

public interface IFinanceService
{
    // Bağımsız Ödeme İşlemleri
    Task<PaymentDocumentDto> CreateIndependentPaymentWithFilesAsync(CreatePaymentFormDto dto, List<IFormFile> files, string userId);
    Task<IndependentPaymentSearchResultDto> SearchPaymentsAsync(PaymentSearchFilterDto filter);
    
    // Raporlama & Durum
    Task<FinancialStatusDto> GetCustomerFinancialStatusAsync(string currAccCode);
    Task<SalesPerformanceDto> GetSalesPerformanceReportAsync(DateTime startDate, DateTime endDate);
    Task<OperationalPerformanceDto> GetOperationalPerformanceReportAsync(DateTime startDate, DateTime endDate);
}
