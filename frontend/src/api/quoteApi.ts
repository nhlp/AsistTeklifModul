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
  contractId?: string;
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
  revisionNote?: string;
  softwareVersionCode?: string;    // "Baslangic" | "Standart" | "Ileri" | "Kurumsal"
  campaignDiscountAmount?: number; // İlk alım kampanya indirimi
  monthlyMaintenanceFee?: number;  // Hesaplanan aylık bakım ücreti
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
  softwareVersionCode?: string;     // "Baslangic" | "Standart" | "Ileri" | "Kurumsal"
  campaignDiscountAmount?: number;  // İlk alım kampanya indirimi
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
    const response = await api.post(`/api/Quotes/update/${id}`, data);
    return response.data;
  },

  /**
   * Teklif sil
   */
  delete: async (id: string): Promise<void> => {
    await api.post(`/api/Quotes/delete/${id}`);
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
  },

  /**
   * Revize özeti: orijinal sözleşme satırları vs güncel teklif satırları
   */
  getRevisionDiff: async (quoteId: string): Promise<RevisionDiffDto> => {
    const response = await api.get(`/api/contracts/revision-diff/${quoteId}`);
    return response.data;
  }
};

// ==================== HELPER FUNCTIONS ====================

/**
 * Teklif durumunun Türkçe metnini döndürür
 */
/**
 * Teklif durumunun Türkçe metnini döndürür
 */
export const getQuoteStatusText = (status: QuoteStatus | string | number): string => {
  // Gelen değer string ise (Backend Enum Converter yüzünden) uygun formata çevir veya direkt kontrol et
  const statusStr = String(status);

  if (statusStr === '0' || statusStr === 'Draft') return 'Onay Bekliyor';
  if (statusStr === '1' || statusStr === 'PendingSalesManager') return 'Satış Müdürü Onayı Bekliyor';
  if (statusStr === '2' || statusStr === 'PendingOwner') return 'İşletme Sahibi Onayı Bekliyor';
  if (statusStr === '3' || statusStr === 'Approved') return 'Onaylandı';
  if (statusStr === '4' || statusStr === 'Rejected') return 'Reddedildi';
  if (statusStr === '5' || statusStr === 'Cancelled') return 'İptal';
  if (statusStr === '6' || statusStr === 'ConvertedToContract') return 'Sözleşmeye Dönüştürüldü';

  return 'Bilinmeyen: ' + statusStr;
};

/**
 * Teklif durumunun rengini döndürür (MUI Chip color)
 */
/**
 * Teklif durumunun rengini döndürür (MUI Chip color)
 */
export const getQuoteStatusColor = (status: QuoteStatus | string | number): 'default' | 'warning' | 'info' | 'success' | 'error' => {
  const statusStr = String(status);

  if (statusStr === '0' || statusStr === 'Draft') return 'default';
  if (statusStr === '1' || statusStr === 'PendingSalesManager') return 'warning';
  if (statusStr === '2' || statusStr === 'PendingOwner') return 'info';
  if (statusStr === '3' || statusStr === 'Approved') return 'success';
  if (statusStr === '4' || statusStr === 'Rejected') return 'error';
  if (statusStr === '5' || statusStr === 'Cancelled') return 'error';
  if (statusStr === '6' || statusStr === 'ConvertedToContract') return 'success';

  return 'default';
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