// src/api/quoteApi.ts
import api from './apiClient';

// ==================== INTERFACES ====================

export interface QuoteListItemDto {
  id: string;
  quoteNumber: string;
  customerCode: string;
  customerName: string;
  productGroupDescription: string;
  modelDescription: string;
  quoteDate: string;
  validUntil?: string;
  currencyCode: string;
  totalAmount: number;
  status: QuoteStatus;
  isConvertedToContract: boolean;
  lineCount: number;
  createdAt: string;
}

export interface QuoteDetailDto {
  id: string;
  quoteNumber: string;
  customerId?: string;
  customerCode: string;
  customerName: string;
  productGroupCode: string;
  productGroupDescription: string;
  modelCode: string;
  modelDescription: string;
  quoteDate: string;
  validUntil?: string;
  currencyCode: string;
  taxTypeCode: string;
  grossAmount: number;
  discountAmount: number;
  netAmount: number;
  vatAmount: number;
  totalAmount: number;
  discountTypeCode?: string;
  discountRate: number;
  isDiscountPercentage: boolean;
  description?: string;
  notes?: string;
  status: QuoteStatus;
  salesManagerApprovedAt?: string;
  salesManagerApprovedBy?: string;
  ownerApprovedAt?: string;
  ownerApprovedBy?: string;
  rejectedAt?: string;
  rejectedBy?: string;
  rejectionReason?: string;
  isConvertedToContract: boolean;
  contractId?: string;
  isEmailSent: boolean;
  emailSentAt?: string;
  emailSentTo?: string;
  createdAt: string;
  createdBy: string;
  updatedAt?: string;
  updatedBy?: string;
  quoteLines: QuoteLineDto[];
}

export interface QuoteLineDto {
  id: string;
  lineNumber: number;
  itemDescription: string;
  productGroupDescription:string;
  productGroupCode:string;
  modelDescription:string;
  modelCode:string;
  qty: number;
  unitPrice: number;
  discountRate: number;
  lineAmount: number;
  netAmount: number;
  vatRate: number;
  vatAmount: number;
  totalAmount: number;
  lineDescription?: string;
}

export interface CreateQuoteDto {
  customerCode: string;
  customerName: string;
  productGroupCode: string;
  productGroupDescription: string;
  modelCode: string;
  modelDescription: string;
  quoteDate: string;
  validUntil?: string;
  currencyCode: string;
  taxTypeCode: string;
  discountTypeCode?: string;
  discountRate: number;
  isDiscountPercentage: boolean;
  description?: string;
  notes?: string;
  quoteLines: CreateQuoteLineDto[];
}

export interface CreateQuoteLineDto {
  itemDescription: string;
  qty: number;
  unitPrice: number;
  discountRate: number;
  vatRate: number;
  lineDescription?: string;
}

export interface UpdateQuoteDto extends CreateQuoteDto {
  id: string;
}

export interface QuoteSearchParams {
  quoteNumber?: string;
  customerCode?: string;
  quoteDateFrom?: string;
  quoteDateTo?: string;
  status?: QuoteStatus;
  isConvertedToContract?: boolean;
  productGroupCode?: string;
  modelCode?: string;
  skip?: number;
  take?: number;
}

export interface QuoteSearchResult {
  quotes: QuoteListItemDto[];
  total: number;
}

export interface ChangeQuoteStatusDto {
  quoteId: string;
  newStatus: QuoteStatus;
  reason?: string;
}

export interface SendQuoteEmailDto {
  quoteId: string;
  toEmail: string;
  ccEmail?: string;
  subject?: string;
  customMessage?: string;
}

export interface CalculateQuoteDto {
  taxTypeCode: string;
  currencyCode: string;
  discountRate: number;
  isDiscountPercentage: boolean;
  quoteLines: CreateQuoteLineDto[];
}

export interface CalculateQuoteResult {
  grossAmount: number;
  discountAmount: number;
  netAmount: number;
  vatAmount: number;
  totalAmount: number;
}

// ==================== ENUMS ====================

export enum QuoteStatus {
  Draft = 0,
  PendingSalesManager = 1,
  PendingOwner = 2,
  Approved = 3,
  Rejected = 4,
  Cancelled = 5,
  ConvertedToContract = 6
}

// ==================== API METHODS ====================

export const quoteApi = {
  /**
   * Teklif ara/filtrele
   */
  search: async (params: QuoteSearchParams): Promise<QuoteSearchResult> => {
    const response = await api.get('/api/Quotes/search', { params });
    return response.data;
  },

  /**
   * Teklif detayı getir
   */
  getById: async (id: string): Promise<QuoteDetailDto> => {
    const response = await api.get(`/api/Quotes/${id}`);
    return response.data;
  },

  /**
   * Yeni teklif oluştur
   */
  create: async (data: CreateQuoteDto): Promise<QuoteDetailDto> => {
    const response = await api.post('/api/Quotes', data);
    return response.data;
  },

  /**
   * Teklif güncelle
   */
  update: async (id: string, data: UpdateQuoteDto): Promise<QuoteDetailDto> => {
    const response = await api.put(`/api/Quotes/${id}`, data);
    return response.data;
  },

  /**
   * Teklif sil
   */
  delete: async (id: string): Promise<void> => {
    await api.delete(`/api/Quotes/${id}`);
  },

  /**
   * Teklif durumu değiştir (Onay/Red)
   */
  changeStatus: async (data: ChangeQuoteStatusDto): Promise<QuoteDetailDto> => {
    const response = await api.post('/api/Quotes/change-status', data);
    return response.data;
  },

  /**
   * Teklif hesaplama (kaydetmeden test)
   */
  calculate: async (data: CalculateQuoteDto): Promise<CalculateQuoteResult> => {
    const response = await api.post('/api/Quotes/calculate', data);
    return response.data;
  },

  /**
   * Teklifi email ile gönder
   */
  sendEmail: async (data: SendQuoteEmailDto): Promise<void> => {
    await api.post(`/api/Quotes/${data.quoteId}/send-email`, data);
  }
};

// ==================== HELPER FUNCTIONS ====================

/**
 * Teklif durumunun Türkçe metnini döndürür
 */
export const getQuoteStatusText = (status: QuoteStatus): string => {
  const texts: Record<QuoteStatus, string> = {
    [QuoteStatus.Draft]: 'Taslak',
    [QuoteStatus.PendingSalesManager]: 'Satış Müdürü Onayı Bekliyor',
    [QuoteStatus.PendingOwner]: 'İşletme Sahibi Onayı Bekliyor',
    [QuoteStatus.Approved]: 'Onaylandı',
    [QuoteStatus.Rejected]: 'Reddedildi',
    [QuoteStatus.Cancelled]: 'İptal',
    [QuoteStatus.ConvertedToContract]: 'Sözleşmeye Dönüştürüldü'
  };
  return texts[status] || 'Bilinmeyen';
};

/**
 * Teklif durumunun rengini döndürür (MUI Chip color)
 */
export const getQuoteStatusColor = (status: QuoteStatus): 'default' | 'warning' | 'info' | 'success' | 'error' => {
  const colors: Record<QuoteStatus, any> = {
    [QuoteStatus.Draft]: 'default',
    [QuoteStatus.PendingSalesManager]: 'warning',
    [QuoteStatus.PendingOwner]: 'info',
    [QuoteStatus.Approved]: 'success',
    [QuoteStatus.Rejected]: 'error',
    [QuoteStatus.Cancelled]: 'error',
    [QuoteStatus.ConvertedToContract]: 'success'
  };
  return colors[status] || 'default';
};

export default quoteApi;