import apiClient from './apiClient';

export const LeadStatus = {
    Aday: 1,
    Onaylandi: 2,
    FirsatGirildi: 3,
    Kazanildi: 4,
    Kaybedildi: 5,
    SuresiDoldu: 6,
} as const;

export const LeadStatusLabels: Record<number, string> = {
    [LeadStatus.Aday]: 'Aday',
    [LeadStatus.Onaylandi]: 'Onaylandı',
    [LeadStatus.FirsatGirildi]: 'Fırsat Girildi',
    [LeadStatus.Kazanildi]: 'Kazanıldı',
    [LeadStatus.Kaybedildi]: 'Kaybedildi',
    [LeadStatus.SuresiDoldu]: 'Süresi Doldu',
};

export const LeadStatusColors: Record<number, 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info'> = {
    [LeadStatus.Aday]: 'default',
    [LeadStatus.Onaylandi]: 'info',
    [LeadStatus.FirsatGirildi]: 'primary',
    [LeadStatus.Kazanildi]: 'success',
    [LeadStatus.Kaybedildi]: 'error',
    [LeadStatus.SuresiDoldu]: 'warning',
};

export interface LeadAddress {
    address: string;
    cityCode?: string | null;
    districtCode?: string | null;
}

export interface LeadContact {
    name?: string | null;
    phone?: string | null;
}

export const CommunicationType = {
    Telefon: 1, Fax: 2, EPosta: 3, EvTelefonu: 4, IsTelefonu: 5, IsMobilTelefonu: 6, OzelMobilTelefonu: 7,
} as const;

export const CommunicationTypeLabels: Record<number, string> = {
    [CommunicationType.Telefon]: 'Sabit Telefon',
    [CommunicationType.Fax]: 'Faks',
    [CommunicationType.EPosta]: 'E-Posta',
    [CommunicationType.EvTelefonu]: 'Ev Telefonu',
    [CommunicationType.IsTelefonu]: 'İş Telefonu',
    [CommunicationType.IsMobilTelefonu]: 'İş Mobil Telefonu',
    [CommunicationType.OzelMobilTelefonu]: 'Özel Mobil Telefonu',
};

export interface LeadCommunication {
    commAddress: string;
    communicationType: number;
}

export interface Lead {
    id: string;
    currAccDescription: string;
    prospectCode?: string | null;
    leadStatus: number;
    createdAt: string;
    adayOnayTarihi?: string | null;
    firsatAcilisTarihi?: string | null;
    kalanGun?: number | null;
    not?: string | null;
    sorumluKullaniciId?: string | null;
    sorumluKullaniciAdi?: string | null;
    addresses: LeadAddress[];
    contacts: LeadContact[];
    communications: LeadCommunication[];
    email?: string | null;
    phone?: string | null;
    kaynak?: string | null;
    onayDurumu?: string | null;
    sonDurum?: string | null;
    excelKalanSureTarihi?: string | null;
    excelKalanGun?: number | null;
    excelFirsatGecerlilikTarihi?: string | null;
}

export interface LeadDetail extends Lead {}

export interface CreateLeadPayload {
    currAccDescription: string;
    addresses: LeadAddress[];
    contacts: LeadContact[];
    communications: LeadCommunication[];
    not?: string | null;
    sorumluKullaniciId?: string | null;
    kaynak?: string | null;
    onayDurumu?: string | null;
    sonDurum?: string | null;
}

export interface LeadImportPreview {
    columnCount: number;
    totalRows: number;
    rows: string[][];
}

export interface LeadImportResult {
    imported: number;
    skippedCount: number;
    emptyRows: number;
    skipped: { row: number; reason: string }[];
}

export interface LeadBulkDeleteResult {
    deletedCount: number;
    notFoundCount: number;
    failed: { id: string; name?: string | null; reason: string }[];
}

export type UpdateLeadPayload = CreateLeadPayload & {
    // Boş bırakılırsa mevcut durum korunur. "Kazanıldı" bu uçtan ayarlanamaz.
    leadStatus?: number | null;
    adayOnayTarihi?: string | null;
};

export const leadApi = {
    list: async (status?: number): Promise<Lead[]> => {
        const response = await apiClient.get('/api/leads', { params: status ? { status } : undefined });
        return response.data;
    },
    get: async (id: string): Promise<LeadDetail> => {
        const response = await apiClient.get(`/api/leads/${id}`);
        return response.data;
    },
    create: async (payload: CreateLeadPayload): Promise<Lead> => {
        const response = await apiClient.post('/api/leads', payload);
        return response.data;
    },
    update: async (id: string, payload: UpdateLeadPayload) => {
        const response = await apiClient.post(`/api/leads/update/${id}`, payload);
        return response.data;
    },
    onayla: async (id: string): Promise<Lead> => {
        const response = await apiClient.post(`/api/leads/${id}/onayla`, {});
        return response.data;
    },
    girFirsat: async (id: string, firsatAcilisTarihi?: string | null): Promise<Lead> => {
        const response = await apiClient.post(`/api/leads/${id}/firsat`, { firsatAcilisTarihi: firsatAcilisTarihi ?? null });
        return response.data;
    },
    kazanildi: async (id: string, customerType: number) => {
        const response = await apiClient.post(`/api/leads/${id}/kazanildi`, { customerType });
        return response.data;
    },
    kaybedildi: async (id: string): Promise<Lead> => {
        const response = await apiClient.post(`/api/leads/${id}/kaybedildi`, {});
        return response.data;
    },
    // NOT: Şu an kalıcı (hard) silme yapılır — ileride soft delete'e çevrilecek.
    bulkDelete: async (ids: string[]): Promise<LeadBulkDeleteResult> => {
        const response = await apiClient.post('/api/leads/bulk-delete', { ids });
        return response.data;
    },
    previewImport: async (file: File): Promise<LeadImportPreview> => {
        const formData = new FormData();
        formData.append('file', file);
        const response = await apiClient.post('/api/leads/import/preview', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
        return response.data;
    },
    importLeads: async (file: File, mapping: string[], hasHeaderRow: boolean): Promise<LeadImportResult> => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('mapping', JSON.stringify(mapping));
        formData.append('hasHeaderRow', String(hasHeaderRow));
        const response = await apiClient.post('/api/leads/import', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
        return response.data;
    },
};
