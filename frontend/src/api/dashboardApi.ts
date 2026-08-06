import apiClient from './apiClient';

export interface DashboardKpisDto {
    quotesThisMonth: number;
    quotesPrevMonth: number;
    quoteAmountThisMonth: number;
    quoteAmountPrevMonth: number;
    newCustomersThisMonth: number;
    newCustomersPrevMonth: number;
    newProspectsThisMonth: number;
    pendingApprovalCount: number;
    conversionRatePercent: number;
}

export interface MonthlyTrendItemDto {
    year: number;
    month: number;
    label: string;
    quoteCount: number;
    quoteAmount: number;
    newCustomerCount: number;
}

export interface QuoteStatusCountDto {
    status: number;
    statusName: string;
    count: number;
}

export interface TopCustomerDto {
    customerCode: string;
    customerName: string;
    quoteCount: number;
    totalAmount: number;
}

export interface DashboardSummaryDto {
    kpis: DashboardKpisDto;
    monthlyTrend: MonthlyTrendItemDto[];
    statusDistribution: QuoteStatusCountDto[];
    topCustomers: TopCustomerDto[];
}

export const dashboardApi = {
    getSummary: async (months = 6): Promise<DashboardSummaryDto> => {
        const response = await apiClient.get('/api/dashboard/summary', { params: { months } });
        return response.data;
    }
};
