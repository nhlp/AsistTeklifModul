
using Renev.Api.Domain.Enums;
using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Dtos;

// ============= FINANCIAL STATUS & REPORTS =============

public record FinancialStatusDto(
    string CustomerCode,
    string CustomerName,
    string? Email,
    string? Phone,
    decimal Balance, // Güncel Bakiye (Borç - Alacak)
    decimal TotalDebit, // Toplam Borç
    decimal TotalCredit, // Toplam Alacak
    decimal CreditLimit,
    decimal RemainingLimit, // Kalan Limit
    decimal RiskLimit, // Risk Limiti (Şimdilik CreditLimit ile aynı)
    decimal RiskBalance, // Risk Bakiyesi (Şimdilik Balance)
    decimal UnclosedInvoicesTotal, // Kapanmamış Faturalar Toplamı
    DateTime? LastMovementDate, // Son Hareket Tarihi
    List<FinancialMovementDto>? LastMovements
);

public record FinancialMovementDto(
    DateTime Date,
    string DocumentType,
    string DocumentNumber,
    string Description,
    decimal Debt, // Borç
    decimal Credit, // Alacak
    decimal Balance // Bakiye
);

public record SalesPerformanceDto(
    DateTime StartDate,
    DateTime EndDate,
    decimal TotalSalesAmount,
    int TotalOrders,
    int TotalContracts,
    decimal AverageOrderValue,
    List<SalesByPersonDto> SalesByPerson
);

public record SalesByPersonDto(
    string SalesPersonName,
    decimal TotalAmount,
    int OrderCount
);

public record OperationalPerformanceDto(
    DateTime StartDate,
    DateTime EndDate,
    double AveragePreparationTimeHours, // Ortalama Hazırlık Süresi (Saat)
    double AverageApprovalTimeHours, // Ortalama Onay Süresi (Saat)
    int OrdersShippedOnTime,
    int OrdersShippedLate
);

// Bağımsız Ödeme Filtreleme
public record PaymentSearchFilterDto(
    DateTime? StartDate,
    DateTime? EndDate,
    PaymentMethodType? PaymentMethod,
    string? CustomerCode,
    string? SearchTerm,
    int Skip = 0,
    int Take = 50
);

public record IndependentPaymentSearchResultDto(
    List<PaymentDocumentDto> Payments,
    int TotalCount,
    decimal TotalAmount
);
