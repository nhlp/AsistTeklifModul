import apiClient from './apiClient';

// Satış Fırsatları modülü — Excel "Satış Fırsat Raporu" karşılığı.
// Mevcut Müşteri Adayı Takip Süreci'nden (leadApi/LeadStatus) bağımsızdır.
export const SalesOpportunityCategory = {
    GuncelMusteri: 1,
    MusteriAdayi: 2,
} as const;
export type SalesOpportunityCategoryValue = typeof SalesOpportunityCategory[keyof typeof SalesOpportunityCategory];

export const SalesOpportunityCategoryLabels: Record<number, string> = {
    [SalesOpportunityCategory.GuncelMusteri]: 'Güncel Müşteri',
    [SalesOpportunityCategory.MusteriAdayi]: 'Müşteri Adayı',
};

export interface SalesOpportunity {
    id: string;
    category: number;
    customerId?: string | null;
    musteriAdi: string;
    customerLinked: boolean; // CustomerId sistemde kayıtlı bir müşteriye gerçekten bağlı mı
    teklifTarihi?: string | null;
    firsatTipi?: string | null;
    firsatAciklamasi?: string | null;
    icerik?: string | null;
    il?: string | null;
    teklifRandevuTarihi?: string | null;
    dovizliTeklif?: string | null;
    ilkTeklifBedeli?: number | null;
    nebimExtraBedeli?: number | null;
    sonTeklifBedeli?: number | null;
    sonNebimExtraBedeli?: number | null;
    durum?: string | null;
    yorum?: string | null;
    createdAt: string;
    updatedAt?: string | null;
}

export interface SalesOpportunityFormValues {
    category: number;
    customerId: string;
    teklifTarihi?: string | null;
    firsatTipi?: string | null;
    firsatAciklamasi?: string | null;
    icerik?: string | null;
    il?: string | null;
    teklifRandevuTarihi?: string | null;
    dovizliTeklif?: string | null;
    ilkTeklifBedeli?: number | null;
    nebimExtraBedeli?: number | null;
    sonTeklifBedeli?: number | null;
    sonNebimExtraBedeli?: number | null;
    durum?: string | null;
    yorum?: string | null;
}

export interface SalesOpportunityImportRowResult {
    sheet: string;
    row: number;
    reason: string;
}

export interface SalesOpportunityImportResult {
    imported: number;
    matchedCustomerCount: number;
    unmatchedCount: number;
    skippedCount: number;
    unmatched: SalesOpportunityImportRowResult[];
    skipped: SalesOpportunityImportRowResult[];
}

export interface SalesOpportunityBulkDeleteResult {
    deletedCount: number;
    notFoundCount: number;
}

export const salesOpportunityApi = {
    list: async (category: number, search?: string): Promise<SalesOpportunity[]> => {
        const response = await apiClient.get('/api/sales-opportunities', { params: { category, search: search || undefined } });
        return response.data;
    },
    get: async (id: string): Promise<SalesOpportunity> => {
        const response = await apiClient.get(`/api/sales-opportunities/${id}`);
        return response.data;
    },
    create: async (payload: SalesOpportunityFormValues): Promise<SalesOpportunity> => {
        const response = await apiClient.post('/api/sales-opportunities', payload);
        return response.data;
    },
    update: async (id: string, payload: Omit<SalesOpportunityFormValues, 'category'>) => {
        const response = await apiClient.post(`/api/sales-opportunities/update/${id}`, payload);
        return response.data;
    },
    bulkDelete: async (ids: string[]): Promise<SalesOpportunityBulkDeleteResult> => {
        const response = await apiClient.post('/api/sales-opportunities/bulk-delete', { ids });
        return response.data;
    },
    importExcel: async (file: File): Promise<SalesOpportunityImportResult> => {
        const formData = new FormData();
        formData.append('file', file);
        const response = await apiClient.post('/api/sales-opportunities/import', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
        return response.data;
    },
};
