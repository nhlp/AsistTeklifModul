// src/api/contractApi.ts
import api from './apiClient';

// ==================== CORE CONTRACT INTERFACES ====================

export interface ContractListItemDto {
  id: string;
  contractNumber: string;
  quoteId?: string;
  quoteNumber?: string;
  customerCode: string;
  customerName: string;
  contractDate: string;
  startDate?: string;
  endDate?: string;
  currencyCode: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: ContractStatus;
  isPaymentDocumentEntered: boolean;
  isConvertedToOrder: boolean;
  convertedOrderCount: number;
  lineCount: number;
  createdAt: string;
}

export interface ContractDetailDto {
  id: string;
  contractNumber: string;
  quoteId?: string;
  quoteNumber?: string;
  customerCode: string;
  customerName: string;
  contractDate: string;
  startDate?: string;
  endDate?: string;
  taxTypeCode: string;
  currencyCode: string;
  grossAmount: number;
  discountAmount: number;
  netAmount: number;
  vatAmount: number;
  totalAmount: number;
  isPaymentDocumentEntered: boolean;
  paymentDocumentNumber?: string;
  paidAmount: number;
  remainingAmount: number;
  isConvertedToOrder: boolean;
  convertedOrderCount: number;
  status: ContractStatus;
  description?: string;
  notes?: string;
  revisionNote?: string;
  createdAt: string;
  createdBy: string;
  updatedAt?: string;
  updatedBy?: string;
  contractLines: ContractLineDto[];
}

export interface ContractLineDto {
  id: string;
  lineNumber: number;
  itemDescription: string;
  productGroupCode: string;
  productGroupDescription: string;
  modelCode: string;
  modelDescription: string;
  qty: number;
  remainingQty: number;
  usedQty: number;
  unitPrice: number;
  discountRate: number;
  lineAmount: number;
  netAmount: number;
  vatRate: number;
  vatAmount: number;
  totalAmount: number;
  lineDescription?: string;
}

export interface ConvertQuoteToContractDto {
  quoteId: string;
  startDate?: string;
  endDate?: string;
  additionalNotes?: string;
}

export interface UpdateContractDto {
  id: string;
  startDate?: string;
  endDate?: string;
  description?: string;
  notes?: string;
}

export interface ContractSearchParams {
  contractNumber?: string;
  quoteNumber?: string;
  customerCode?: string;
  contractDateFrom?: string;
  contractDateTo?: string;
  status?: ContractStatus;
  isPaymentDocumentEntered?: boolean;
  isConvertedToOrder?: boolean;
  productGroupCode?: string;
  modelCode?: string;
  searchTerm?: string;
  skip?: number;
  take?: number;
}

export interface ContractSearchResult {
  contracts: ContractListItemDto[];
  totalCount: number;
  skip: number;
  take: number;
  hasMore: boolean;
}

export interface EnterPaymentDocumentDto {
  contractId: string;
  paymentDocumentNumber: string;
  paidAmount: number;
  notes?: string;
}

export interface SendContractEmailDto {
  contractId: string;
  toEmail: string;
  ccEmail?: string;
  subject?: string;
  customMessage?: string;
}

// ==================== PAYMENT DOCUMENT INTERFACES ====================

export interface PaymentDocumentDto {
  id: string;
  contractId: string;
  paymentDocumentNumber: string;
  paidAmount: number;
  paymentDate: string;
  paymentMethod: PaymentMethodType;
  notes?: string;
  createdAt: string;
  createdBy: string;
  createdByName: string;
  files: PaymentDocumentFileDto[];

  officeCode?: string;
  currAccCode?: string;
  docCurrencyCode?: string;
  cashAccountCode?: string;
  creditCardTypeCode?: string;
  acquirerBankCode?: string;
  issuerBankCode?: string;
  bankCurrAccCode?: string;
  iban?: string;
  bankCode?: string;
  bankBranchCode?: string;
  dueDate?: string;
  transferDueDate?: string;
  nebimDocumentNumber?: string;
  nebimChequeId?: string;
}

export interface PaymentDocumentFileDto {
  id: string;
  paymentDocumentId: string;
  originalFileName: string;
  contentType: string;
  fileSize: number;
  description?: string;
  uploadedAt: string;
  uploadedBy: string;
  uploadedByName: string;
}

export interface CreatePaymentDocumentDto {
  contractId: string;
  paymentDocumentNumber: string;
  paidAmount: number;
  paymentDate?: string;
  notes?: string;
}

export interface PaymentHistoryDto {
  payments: PaymentDocumentDto[];
  totalPaid: number;
  remainingAmount: number;
  paymentCount: number;
}

export interface UploadFileResponseDto {
  fileId: string;
  originalFileName: string;
  contentType: string;
  fileSize: number;
  uploadedAt: string;
}

// ==================== ENUMS ====================

export enum ContractStatus {
  Active = 0,
  Pending = 1,
  Cancelled = 2,
  Completed = 3,
  Expired = 4,
  RevisionRequested = 5
}
export enum PaymentMethodType {
  Cash = 99,
  CreditCard = 91,
  BankTransfer = 160,
  Check = 130,
  PromissoryNote = 145
}

// ==================== STATUS CHANGE DTOs ====================

export interface CancelContractDto {
  contractId: string;
  cancellationReason: string;
  refundPayments?: boolean;
}

export interface ReviseContractDto {
  contractId: string;
  revisionReason: string;
}

export interface RequestRevisionDto {
  contractId: string;
  revisionNote: string;
}

// ==================== API METHODS ====================

export const contractApi = {
  /**
   * Tekliften sözleşme oluştur
   */
  createFromQuote: async (data: ConvertQuoteToContractDto): Promise<ContractDetailDto> => {
    const response = await api.post('/api/Contracts/from-quote', data);
    return response.data;
  },

  /**
   * Sözleşme detayı getir
   */
  getById: async (id: string): Promise<ContractDetailDto> => {
    const response = await api.get(`/api/Contracts/${id}`);
    return response.data;
  },

  /**
   * Teklif ID'sine göre sözleşme getir
   */
  getByQuoteId: async (quoteId: string): Promise<ContractDetailDto> => {
    const response = await api.get(`/api/Contracts/by-quote/${quoteId}`);
    return response.data;
  },

  /**
   * Sözleşme ara/filtrele
   */
  search: async (params: ContractSearchParams): Promise<ContractSearchResult> => {
    const response = await api.get('/api/Contracts/search', { params });
    return response.data;
  },

  /**
   * Sözleşme güncelle
   */
  update: async (id: string, data: UpdateContractDto): Promise<ContractDetailDto> => {
    const response = await api.post(`/api/Contracts/update/${id}`, data);
    return response.data;
  },

  /**
   * Sözleşme sil
   */
  delete: async (id: string): Promise<void> => {
    await api.post(`/api/Contracts/delete/${id}`);
  },

  /**
   * Ödeme evrakı girişi (Eski/Basit metod)
   */
  enterPayment: async (data: EnterPaymentDocumentDto): Promise<ContractDetailDto> => {
    const response = await api.post(`/api/Contracts/${data.contractId}/enter-payment`, data);
    return response.data;
  },

  /**
   * Sözleşmeyi email ile gönder
   */
  sendEmail: async (data: SendContractEmailDto): Promise<void> => {
    await api.post(`/api/Contracts/${data.contractId}/send-email`, data);
  },

  // --- Yeni Eklenen Ödeme Metotları ---

  /**
   * Ödeme kaydı oluştur (dosyasız)
   */
  createPayment: async (data: CreatePaymentDocumentDto): Promise<PaymentDocumentDto> => {
    const response = await api.post(`/api/Contracts/${data.contractId}/payments`, data);
    return response.data;
  },

  /**
   * Ödeme kaydına dosya yükle
   */
  uploadPaymentFile: async (
    paymentDocumentId: string,
    file: File,
    description?: string
  ): Promise<UploadFileResponseDto> => {
    const formData = new FormData();
    formData.append('file', file);
    if (description) {
      formData.append('description', description);
    }
    const response = await api.post(
      `/api/Contracts/payments/${paymentDocumentId}/upload`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return response.data;
  },

  /**
   * Ödeme geçmişini getir
   */
  getPaymentHistory: async (contractId: string): Promise<PaymentHistoryDto> => {
    const response = await api.get(`/api/Contracts/${contractId}/payments`);
    return response.data;
  },

  /**
   * Ödeme dosyasını indir
   */
  downloadPaymentFile: async (fileId: string): Promise<void> => {
    try { // Hata yakalamayı ekleyelim
      const response = await api.get(`/api/Contracts/payment-files/${fileId}/download`, {
        responseType: 'blob', // Yanıtı blob olarak al (Bu doğru)
      });

      // --- Dosya Adını Alma (İyileştirilmiş) ---
      const contentDisposition = response.headers['content-disposition'];
      let fileName = 'indirilen_dosya'; // Başlık yoksa veya parse edilemezse varsayılan ad

      if (contentDisposition) {
        // Genellikle filename="dosyaadi.png" formatında gelir
        const fileNameMatch = contentDisposition.match(/filename="?([^"]+)"?/i);
        if (fileNameMatch && fileNameMatch[1]) {
          fileName = decodeURIComponent(fileNameMatch[1]); // URI decode etmeyi unutma (Türkçe karakterler vs. için)
        } else {
          // Daha karmaşık header formatları için fallback (nadiren gerekir)
          const complexMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
          if (complexMatch && complexMatch[1]) {
            fileName = decodeURIComponent(complexMatch[1].replace(/['"]/g, ''));
          }
        }
      } else {
        console.warn('Content-Disposition başlığı eksik/geçersiz. Varsayılan dosya adı kullanılıyor.');
        // Başlık yoksa Content-Type'dan uzantıyı tahmin etmeye çalışabiliriz (opsiyonel)
        const contentType = response.headers['content-type'];
        if (contentType) {
          if (contentType.includes('png')) fileName += '.png';
          else if (contentType.includes('jpeg')) fileName += '.jpg';
          else if (contentType.includes('pdf')) fileName += '.pdf';
          else if (contentType.includes('text')) fileName += '.txt';
          else if (contentType.includes('csv')) fileName += '.csv';
          else if (
            contentType.includes('spreadsheet') ||
            contentType.includes('excel') ||
            contentType.includes('xls')
          ) fileName += '.xlsx';
          else if (contentType.includes('word') || contentType.includes('doc')) fileName += '.docx';
        }
      }


      const url = window.URL.createObjectURL(response.data);

      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', fileName); // Alınan veya varsayılan dosya adı
      document.body.appendChild(link);
      link.click(); // İndirmeyi tetikle

      // Temizlik
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url); // Belleği serbest bırak

    } catch (error: any) {
      console.error("Dosya indirme hatası:", error);
      throw error; // Hatanın çağrıldığı yere iletilmesi (gerekirse)
    }
  },

  /**
   * Ödeme dosyasını sil
   */
  deletePaymentFile: async (fileId: string): Promise<void> => {
    await api.post(`/api/Contracts/payment-files/delete/${fileId}`);
  },

  /**
   * Ödeme kaydını sil
   */
  deletePayment: async (paymentDocumentId: string): Promise<void> => {
    await api.post(`/api/Contracts/payments/delete/${paymentDocumentId}`);
  },

  /**
   * Ödeme kaydı oluştur + dosya yükle (tek seferde)
   */
  // contractApi.ts içinde createPaymentWithFiles metodunu güncelle
  createPaymentWithFiles: async (
    contractId: string,
    paymentData: any, // FormData olarak gideceği için any
    files: File[]
  ): Promise<PaymentDocumentDto> => {
    const formData = new FormData();

    // Tüm alanları FormData'ya ekle
    Object.keys(paymentData).forEach(key => {
      const value = paymentData[key];
      if (value !== undefined && value !== null) {
        formData.append(key, value.toString());
      }
    });

    // Dosyaları ekle
    files.forEach((file) => {
      formData.append('files', file);
    });

    const response = await api.post(
      `/api/Contracts/${contractId}/payments/with-files`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return response.data;
  },

  /**
   * Sözleşme iptal et (Ödeme sonrası - Finans Müdürü yetkisi)
   */
  cancelContract: async (data: CancelContractDto): Promise<ContractDetailDto> => {
    const response = await api.post(`/api/Contracts/${data.contractId}/cancel`, data);
    return response.data;
  },

  /**
   * Sözleşme revize et - Teklifi düzenleme moduna döndürür
   */
  reviseContract: async (data: ReviseContractDto): Promise<ContractDetailDto> => {
    const response = await api.post(`/api/Contracts/${data.contractId}/revise`, data);
    return response.data;
  },

  /**
   * Sözleşme için revize iste (Yönetici Onayı)
   */
  requestRevision: async (data: RequestRevisionDto): Promise<ContractDetailDto> => {
    const response = await api.post(`/api/Contracts/${data.contractId}/request-revision`, data);
    return response.data;
  },
};

// ==================== HELPER FUNCTIONS ====================

/**
 * Sözleşme durumunun Türkçe metnini döndürür
 * Backend JsonStringEnumConverter kullandığı için hem string hem numeric değerleri destekler
 */
export const getContractStatusText = (status: ContractStatus | string | number): string => {
  // Gelen değer string ise (Backend Enum Converter yüzünden) uygun formata çevir veya direkt kontrol et
  const statusStr = String(status);

  if (statusStr === '0' || statusStr === 'Active') return 'Aktif';
  if (statusStr === '1' || statusStr === 'Pending') return 'Ödeme Bekliyor';
  if (statusStr === '2' || statusStr === 'Cancelled') return 'İptal';
  if (statusStr === '3' || statusStr === 'Completed') return 'Tamamlandı';
  if (statusStr === '4' || statusStr === 'Expired') return 'Süresi Doldu';
  if (statusStr === '5' || statusStr === 'RevisionRequested') return 'Düzeltme İsteniyor';

  return 'Bilinmeyen: ' + statusStr;
};

/**
 * Sözleşme durumunun rengini döndürür (MUI Chip color)
 * Backend JsonStringEnumConverter kullandığı için hem string hem numeric değerleri destekler
 */
export const getContractStatusColor = (status: ContractStatus | string | number): 'default' | 'warning' | 'error' | 'success' | 'info' => {
  const statusStr = String(status);

  if (statusStr === '0' || statusStr === 'Active') return 'success';
  if (statusStr === '1' || statusStr === 'Pending') return 'warning';
  if (statusStr === '2' || statusStr === 'Cancelled') return 'error';
  if (statusStr === '3' || statusStr === 'Completed') return 'info';
  if (statusStr === '4' || statusStr === 'Expired') return 'default';
  if (statusStr === '5' || statusStr === 'RevisionRequested') return 'error';

  return 'default';
};

/**
 * Dosya boyutunu okunabilir formata çevirir
 */
export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
};

/**
 * Dosya türüne göre ikon döndürür
 */
export const getFileIcon = (contentType: string): string => {
  if (contentType.includes('pdf')) return '📄';
  if (contentType.includes('word') || contentType.includes('document')) return '📝';
  if (contentType.includes('excel') || contentType.includes('spreadsheet')) return '📊';
  if (contentType.includes('image')) return '🖼️';
  return '📎';
};

export default contractApi;