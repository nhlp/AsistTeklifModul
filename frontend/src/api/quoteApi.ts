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
  customerEmail?: string; // ✅ YENİ: Müşteri Email'i
  productGroupCode: string;
  productGroupDescription: string;
  modelCode: string;
  modelDescription: string;
  quoteDate: string;
  validUntil?: string;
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
  paymentPlan?: PaymentPlanItemDto[];
  currencyCode: string;
  vatRate: string;
}

export interface QuoteLineDto {
  id: string;
  lineNumber: number;
  productGroupCode: string;
  productGroupDescription: string;
  modelCode: string;
  modelDescription: string;
  qty: number;
  unitPrice: number;
  netPrice: number;              // YENİ
  discountRate: number;
  discountAmount: number;
  lineAmount: number;
  netAmount: number;
  vatRate: number;
  vatAmount: number;
  totalAmount: number;
  currencyCode: string;          // YENİ - satır bazında
  exchangeRate?: number;         // YENİ
  totalAmountInTRY: number;      // YENİ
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
  discountTypeCode?: string;
  discountRate: number;
  isDiscountPercentage: boolean;
  description?: string;
  notes?: string;
  quoteLines: CreateQuoteLineDto[];
  paymentPlanItems?: CreatePaymentPlanItemDto[];
}

export interface CreateQuoteLineDto {

  productGroupCode: string;
  productGroupDescription: string;
  modelCode: string;
  modelDescription: string;
  qty: number;
  unitPrice: number;
  netPrice: number;
  vatRate: number;
  currencyCode: string;
  exchangeRate?: number;
}

export interface UpdateQuoteDto extends CreateQuoteDto {
  id: string;
}

export interface PaymentPlanItemDto {
  id?: string;
  installmentNumber: number;
  dueDate: string;
  amount: number;
  paymentMethod: string;
  notes?: string;
  currencyCode: string;
  exchangeRate: number;
  amountInTRY: number;
}

export interface CreatePaymentPlanItemDto {
  installmentNumber: number;
  dueDate: string;
  amount: number;
  paymentMethod: string;
  notes?: string;
  currencyCode: string;
  exchangeRate?: number;
  amountInTRY: number; // Frontend'in hesaplayıp gönderdiği TL karşılığı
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
  searchTerm?: string;
  skip?: number;
  take?: number;
}

export interface QuoteSearchResult {
  quotes: QuoteListItemDto[];
  totalCount: number;
  skip: number;
  take: number;
  hasMore: boolean;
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
  includePaymentPlan: boolean;   // YENİ
}

export interface CalculateQuoteDto {
  discountRate: number;
  isDiscountPercentage: boolean;
  quoteLines: CreateQuoteLineDto[];
}

export interface CalculateQuoteResult {
  grossAmount: number;
  lineDiscountAmount: number;
  subTotal: number;
  bottomDiscountAmount: number;
  netAmount: number;
  vatAmount: number;
  totalAmount: number;
  lines: QuoteLineCalculationDto[];
}

export interface QuoteLineCalculationDto {
  qty: number;
  unitPrice: number;
  netPrice: number;
  lineAmount: number;
  discountRate: number;
  discountAmount: number;
  netAmount: number;
  vatRate: number;
  vatAmount: number;
  totalAmount: number;
  currencyCode: string;
  exchangeRate?: number;
  totalAmountInTRY: number;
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

/**
 * Para birimi listesi
 */
export const CURRENCIES = [
  { code: 'TRY', label: 'TRY (₺)', symbol: '₺' },
  { code: 'USD', label: 'USD ($)', symbol: '$' },
  { code: 'EUR', label: 'EUR (€)', symbol: '€' },
  { code: 'GBP', label: 'GBP (£)', symbol: '£' }
];

/**
 * Ödeme yöntemleri
 */
export const PAYMENT_METHODS = [
  'Çek',
  'Senet',
  'Nakit',
  'Havale/EFT',
  'Kredi Kartı'
];

export default quoteApi;