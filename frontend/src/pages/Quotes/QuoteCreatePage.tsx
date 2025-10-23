// src/pages/Quotes/QuoteCreatePage.tsx

import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api/apiClient';
import { quoteApi, CreateQuoteDto, CreateQuoteLineDto } from '../../api/quoteApi';
import ProductGroupSelector from '../../components/ProductGroupSelector';
import ModelSelector from '../../components/ModelSelector';

// ==================== INTERFACES ====================
interface Customer {
  id: string;
  currAccCode?: string;
  currAccDescription: string;
  customerType: number;
  creditLimit: number;
}

interface QuoteLine {
  id: string;
  lineNumber: number;
  itemDescription: string;
  productGroupCode: string; 
  productGroupDescription: string; 
  modelCode: string; 
  modelDescription: string; 
  qty: number;
  unitPrice: number;
  discountRate: number;
  vatRate: number;
  lineAmount: number;
  netAmount: number;
  vatAmount: number;
  totalAmount: number;
  lineDescription?: string;
}

// ==================== KDV ORANLARI ====================
const TAX_RATES: Record<string, number> = {
  '1': 20, // Dahil
  '2': 20, // Hariç
  '4': 0   // Muaf
};

const QuoteCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id);

  // ==================== STATE ====================
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerSuggestions, setCustomerSuggestions] = useState<Customer[]>([]);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  // ✅ DEĞİŞİKLİK: Bu state'leri kaldırdık, satır bazında tutacağız
  // const [productGroupCode, setProductGroupCode] = useState('');
  // const [modelCode, setModelCode] = useState('');

  const [taxTypeCode, setTaxTypeCode] = useState('4');
  const [currencyCode, setCurrencyCode] = useState('EUR');
  const [quoteDate, setQuoteDate] = useState(new Date().toISOString().split('T')[0]);
  const [validUntil, setValidUntil] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');

  const [quoteLines, setQuoteLines] = useState<QuoteLine[]>([]);

  // ✅ YENİ: Yeni satır için state'ler
  const [newLineDescription, setNewLineDescription] = useState('');
  const [newLineProductGroupCode, setNewLineProductGroupCode] = useState('');
  const [newLineProductGroupDesc, setNewLineProductGroupDesc] = useState('');
  const [newLineModelCode, setNewLineModelCode] = useState('');
  const [newLineModelDesc, setNewLineModelDesc] = useState('');
  const [newLineQty, setNewLineQty] = useState<number>(1);
  const [newLineUnitPrice, setNewLineUnitPrice] = useState<number>(0);
  const [newLineDiscountRate, setNewLineDiscountRate] = useState<number>(0);

  const [grossAmount, setGrossAmount] = useState(0);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [netAmount, setNetAmount] = useState(0);
  const [vatAmount, setVatAmount] = useState(0);
  const [totalAmount, setTotalAmount] = useState(0);

  const [loading, setLoading] = useState(false);
  const [loadingQuote, setLoadingQuote] = useState(isEditMode);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const customerTimeoutRef = useRef<number | null>(null);
  const customerDropdownRef = useRef<HTMLDivElement>(null);
  const quoteDateRef = useRef<HTMLInputElement>(null);  // ← YENİ
const validUntilRef = useRef<HTMLInputElement>(null); // ← YENİ

  // ==================== HELPER FUNCTIONS ====================
  const formatDateForInput = (dateString: string | null) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const formatDateForAPI = (dateString: string) => {
    if (!dateString) return '';
    return `${dateString}T12:00:00.000Z`;
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(price);
  };

  // ==================== QUOTE LOADING (EDIT MODE) ====================
  const loadQuoteForEdit = async (quoteId: string) => {
    setLoadingQuote(true);
    try {
      const quote = await quoteApi.getById(quoteId);

      setSelectedCustomer({
        id: quote.customerId || '',
        currAccCode: quote.customerCode,
        currAccDescription: quote.customerName,
        customerType: 0,
        creditLimit: 0,
      });

      setQuoteDate(formatDateForInput(quote.quoteDate));
      setValidUntil(quote.validUntil ? formatDateForInput(quote.validUntil) : '');
      setTaxTypeCode(quote.taxTypeCode);
      setCurrencyCode(quote.currencyCode);
      setDescription(quote.description || '');
      setNotes(quote.notes || '');

      // ✅ NOT: Backend'den gelen satırlarda productGroup ve model bilgisi yoksa,
      // sadece itemDescription var. Bu yüzden boş bırakıyoruz.
      const lines: QuoteLine[] = quote.quoteLines.map((line) => ({
        id: line.id,
        lineNumber: line.lineNumber,
        itemDescription: line.itemDescription,
        productGroupCode: '',
        productGroupDescription: '',
        modelCode: '',
        modelDescription: '',
        qty: line.qty,
        unitPrice: line.unitPrice,
        discountRate: line.discountRate,
        vatRate: line.vatRate,
        lineAmount: line.lineAmount,
        netAmount: line.netAmount,
        vatAmount: line.vatAmount,
        totalAmount: line.totalAmount,
        lineDescription: line.lineDescription
      }));

      setQuoteLines(lines);
      calculateTotals(lines);
    } catch (err: any) {
      console.error('❌ Quote load error:', err);
      setError('Teklif yüklenemedi: ' + (err.response?.data?.message || err.message));
    } finally {
      setLoadingQuote(false);
    }
  };

  useEffect(() => {
    if (isEditMode && id) {
      loadQuoteForEdit(id);
    }
  }, [id, isEditMode]);

  // ==================== CUSTOMER SEARCH ====================
  useEffect(() => {
    if (customerTimeoutRef.current) clearTimeout(customerTimeoutRef.current);
    if (customerSearch.length < 2) {
      setCustomerSuggestions([]);
      setShowCustomerDropdown(false);
      return;
    }

    customerTimeoutRef.current = window.setTimeout(async () => {
      try {
        const response = await api.get('/api/Customers', {
          params: { searchTerm: customerSearch, skip: 0, take: 10 },
        });
        const customers = response.data.customers || response.data || [];
        setCustomerSuggestions(customers);
        setShowCustomerDropdown(customers.length > 0);
      } catch (err: any) {
        setError('Müşteri arama hatası: ' + (err.response?.data?.message || err.message));
      }
    }, 500);
  }, [customerSearch]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (customerDropdownRef.current && !customerDropdownRef.current.contains(event.target as Node)) {
        setShowCustomerDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (quoteLines.length > 0) {
      const vatRate = TAX_RATES[taxTypeCode] || 0;

      const updatedLines = quoteLines.map(line => {
        const lineAmount = line.qty * line.unitPrice;
        const lineDiscount = lineAmount * (line.discountRate / 100);
        const lineNetAmount = lineAmount - lineDiscount;
        const lineVatAmount = lineNetAmount * (vatRate / 100);

        return {
          ...line,
          vatRate: vatRate,
          lineAmount,
          netAmount: lineNetAmount,
          vatAmount: lineVatAmount,
          totalAmount: lineNetAmount + lineVatAmount
        };
      });

      setQuoteLines(updatedLines);
      calculateTotals(updatedLines);
    }
  }, [taxTypeCode]);

  // ==================== LINE ACTIONS ====================
const selectCustomer = (customer: Customer) => {
  setSelectedCustomer(customer);
  setCustomerSearch(`${customer.currAccCode} - ${customer.currAccDescription}`);
  setShowCustomerDropdown(false);
};

  const addLine = () => {
    if (!newLineDescription.trim()) {
      setError('Ürün açıklaması giriniz');
      setTimeout(() => setError(null), 3000);
      return;
    }

    if (!newLineProductGroupCode) {
      setError('Ürün ana grubu seçiniz');
      setTimeout(() => setError(null), 3000);
      return;
    }

    if (!newLineModelCode) {
      setError('Model seçiniz');
      setTimeout(() => setError(null), 3000);
      return;
    }

    if (newLineQty <= 0 || newLineUnitPrice <= 0) {
      setError('Miktar ve fiyat 0\'dan büyük olmalı');
      setTimeout(() => setError(null), 3000);
      return;
    }

    const vatRate = TAX_RATES[taxTypeCode] || 0;
    const lineAmount = newLineQty * newLineUnitPrice;
    const lineDiscount = lineAmount * (newLineDiscountRate / 100);
    const lineNetAmount = lineAmount - lineDiscount;
    const lineVatAmount = lineNetAmount * (vatRate / 100);

    const newLine: QuoteLine = {
      id: Math.random().toString(36).substr(2, 9),
      lineNumber: quoteLines.length + 1,
      itemDescription: newLineDescription,
      productGroupCode: newLineProductGroupCode,
      productGroupDescription: newLineProductGroupDesc,
      modelCode: newLineModelCode,
      modelDescription: newLineModelDesc,
      qty: newLineQty,
      unitPrice: newLineUnitPrice,
      discountRate: newLineDiscountRate,
      vatRate: vatRate,
      lineAmount: lineAmount,
      netAmount: lineNetAmount,
      vatAmount: lineVatAmount,
      totalAmount: lineNetAmount + lineVatAmount
    };

    const updated = [...quoteLines, newLine];
    setQuoteLines(updated);
    calculateTotals(updated);

    // Reset form
    setNewLineDescription('');
    setNewLineProductGroupCode('');
    setNewLineProductGroupDesc('');
    setNewLineModelCode('');
    setNewLineModelDesc('');
    setNewLineQty(1);
    setNewLineUnitPrice(0);
    setNewLineDiscountRate(0);
  };

  const removeLine = (id: string) => {
    const updated = quoteLines.filter(l => l.id !== id);
    const renumbered = updated.map((line, index) => ({
      ...line,
      lineNumber: index + 1
    }));
    setQuoteLines(renumbered);
    calculateTotals(renumbered);
  };

  const updateLine = (id: string, field: keyof QuoteLine, value: any) => {
    const vatRate = TAX_RATES[taxTypeCode] || 0;

    const updated = quoteLines.map(line => {
      if (line.id === id) {
        const updatedLine = { ...line, [field]: parseFloat(value) || 0 };

        const lineAmount = updatedLine.qty * updatedLine.unitPrice;
        const lineDiscount = lineAmount * (updatedLine.discountRate / 100);
        const lineNetAmount = lineAmount - lineDiscount;
        const lineVatAmount = lineNetAmount * (vatRate / 100);

        return {
          ...updatedLine,
          vatRate,
          lineAmount,
          netAmount: lineNetAmount,
          vatAmount: lineVatAmount,
          totalAmount: lineNetAmount + lineVatAmount
        };
      }
      return line;
    });

    setQuoteLines(updated);
    calculateTotals(updated);
  };

  const calculateTotals = (lines: QuoteLine[]) => {
    const gross = lines.reduce((sum, l) => sum + l.lineAmount, 0);
    const discount = lines.reduce((sum, l) => sum + (l.lineAmount - l.netAmount), 0);
    const net = lines.reduce((sum, l) => sum + l.netAmount, 0);
    const vat = lines.reduce((sum, l) => sum + l.vatAmount, 0);
    const total = net + vat;

    setGrossAmount(gross);
    setDiscountAmount(discount);
    setNetAmount(net);
    setVatAmount(vat);
    setTotalAmount(total);
  };

  // ==================== SUBMIT ====================
  const handleSubmit = async () => {
    if (!selectedCustomer || !selectedCustomer.currAccCode) {
      setError('Lütfen müşteri seçin');
      return;
    }
    if (quoteLines.length === 0) {
      setError('En az 1 ürün ekleyin');
      return;
    }

    // ✅ İlk satırdan productGroup ve model bilgisini al
    const firstLine = quoteLines[0];

    setLoading(true);
    setError(null);

    try {
      const quoteData: CreateQuoteDto = {
        customerCode: selectedCustomer.currAccCode,
        customerName: selectedCustomer.currAccDescription,
        productGroupCode: firstLine.productGroupCode,
        productGroupDescription: firstLine.productGroupDescription,
        modelCode: firstLine.modelCode,
        modelDescription: firstLine.modelDescription,
        quoteDate: formatDateForAPI(quoteDate),
        validUntil: validUntil ? formatDateForAPI(validUntil) : undefined,
        currencyCode: currencyCode,
        taxTypeCode: taxTypeCode,
        discountRate: 0,
        isDiscountPercentage: true,
        description: description || undefined,
        notes: notes || undefined,
        quoteLines: quoteLines.map(line => ({
          itemDescription: line.itemDescription,
          productGroupCode: line.productGroupCode,          
          productGroupDescription: line.productGroupDescription, 
          modelCode: line.modelCode,                         
          modelDescription: line.modelDescription,     
          qty: line.qty,
          unitPrice: line.unitPrice,
          discountRate: line.discountRate,
          vatRate: line.vatRate,
          lineDescription: line.lineDescription
        }))
      };
   console.log('📤 Sending quote data:', JSON.stringify(quoteData, null, 2)); // Debug için

      if (isEditMode && id) {
        await quoteApi.update(id, { id, ...quoteData });
      } else {
        await quoteApi.create(quoteData);
      }

      setSuccess(true);
      setTimeout(() => navigate('/quotes'), 2000);

    } catch (err: any) {
      console.error('❌ Quote save error:', err.response?.data);
      const errorMsg = err.response?.data?.errors
        ? Object.values(err.response.data.errors).flat().join(', ')
        : err.response?.data?.message || err.response?.data?.title || 'Teklif kaydedilemedi';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const canSubmit = Boolean(
    selectedCustomer &&
    selectedCustomer.currAccCode &&
    quoteLines.length > 0 &&
    !loading &&
    !loadingQuote
  );

  // ==================== STYLES ====================
  const styles = {
    page: {
      maxWidth: '1400px',
      margin: '0 auto',
      padding: '24px',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      backgroundColor: '#f8f9fa',
      minHeight: '100vh'
    } as React.CSSProperties,

    header: {
      marginBottom: '24px',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingBottom: '16px',
      borderBottom: '2px solid #dee2e6'
    } as React.CSSProperties,

    title: {
      fontSize: '28px',
      fontWeight: '700',
      color: '#212529'
    } as React.CSSProperties,

    card: {
      backgroundColor: '#ffffff',
      border: '1px solid #e9ecef',
      borderRadius: '12px',
      padding: '24px',
      marginBottom: '20px',
      boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
    } as React.CSSProperties,

    sectionTitle: {
      fontSize: '18px',
      fontWeight: '600',
      marginBottom: '20px',
      color: '#343a40',
      borderBottom: '2px solid #0d6efd',
      paddingBottom: '10px'
    } as React.CSSProperties,

    label: {
      display: 'block',
      fontSize: '14px',
      fontWeight: '500',
      marginBottom: '8px',
      color: '#495057'
    } as React.CSSProperties,

    input: {
      width: '100%',
      padding: '12px 14px',
      fontSize: '15px',
      border: '2px solid #e5e7eb',
      borderRadius: '8px',
      backgroundColor: '#ffffff',
      color: '#212529',
      outline: 'none',
      boxSizing: 'border-box',
      transition: 'all 0.2s ease'
    } as React.CSSProperties,


dateInput: {
  width: '100%',
  padding: '12px 14px',
  fontSize: '15px',
  borderWidth: '2px',
  borderStyle: 'solid',
  borderColor: '#e5e7eb',
  borderRadius: '8px',
  backgroundColor: '#ffffff',
  color: '#212529',
  outline: 'none',
  boxSizing: 'border-box',
  transition: 'all 0.2s ease',
  paddingRight: '44px',
  cursor: 'pointer'
} as React.CSSProperties,

dateWrapper: {
  position: 'relative',
  width: '100%'
} as React.CSSProperties,

dateIcon: {
  position: 'absolute',
  right: '14px',
  top: '50%',
  transform: 'translateY(-50%)',
  pointerEvents: 'none',
  fontSize: '20px',
  userSelect: 'none'
} as React.CSSProperties,



    inputFocused: {
      borderColor: '#0d6efd',
      boxShadow: '0 0 0 4px rgba(13, 110, 253, 0.1)'
    } as React.CSSProperties,

    select: {
      width: '100%',
      padding: '12px 14px',
      fontSize: '15px',
      border: '2px solid #e5e7eb',
      borderRadius: '8px',
      backgroundColor: '#ffffff',
      color: '#212529',
      boxSizing: 'border-box',
      cursor: 'pointer'
    } as React.CSSProperties,

    btn: {
      padding: '12px 24px',
      border: 'none',
      borderRadius: '8px',
      fontSize: '15px',
      fontWeight: '600',
      cursor: 'pointer',
      transition: 'all 0.2s ease'
    } as React.CSSProperties,

    dropdown: {
      position: 'absolute',
      top: '100%',
      left: 0,
      right: 0,
      marginTop: '8px',
      backgroundColor: 'white',
      border: '1px solid #e5e7eb',
      borderRadius: '12px',
      boxShadow: '0 10px 40px rgba(0,0,0,0.15)',
      maxHeight: '400px',
      overflowY: 'auto',
      zIndex: 1000
    } as React.CSSProperties,

    dropdownItem: {
      padding: '16px 20px',
      cursor: 'pointer',
      borderBottom: '1px solid #f3f4f6',
      transition: 'background-color 0.15s ease'
    } as React.CSSProperties,

    table: {
      width: '100%',
      borderCollapse: 'collapse',
      fontSize: '14px'
    } as React.CSSProperties,

    th: {
      padding: '12px 10px',
      textAlign: 'left',
      borderBottom: '2px solid #dee2e6',
      fontWeight: '600',
      backgroundColor: '#f8f9fa',
      color: '#495057'
    } as React.CSSProperties,

    td: {
      padding: '12px 10px',
      borderBottom: '1px solid #e9ecef',
      color: '#212529'
    } as React.CSSProperties,

    grid2: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
      gap: '20px'
    } as React.CSSProperties,

    grid3: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
      gap: '20px'
    } as React.CSSProperties,

    totalsContainer: {
      backgroundColor: '#f8f9fa',
      padding: '24px',
      borderRadius: '12px',
      marginTop: '20px',
      border: '2px solid #e9ecef'
    } as React.CSSProperties,

    totalsRow: {
      display: 'flex',
      justifyContent: 'space-between',
      padding: '12px 0',
      fontSize: '16px',
      borderBottom: '1px solid #dee2e6'
    } as React.CSSProperties,

    grandTotalRow: {
      display: 'flex',
      justifyContent: 'space-between',
      paddingTop: '20px',
      marginTop: '12px',
      fontSize: '22px',
      borderTop: '3px solid #0d6efd'
    } as React.CSSProperties,

    spinner: {
      width: '20px',
      height: '20px',
      border: '3px solid rgba(13, 110, 253, 0.2)',
      borderTopColor: '#0d6efd',
      borderRadius: '50%',
      animation: 'spin 0.8s linear infinite'
    } as React.CSSProperties
  };

  if (loadingQuote) {
    return (
      <div style={styles.page}>
        <div style={{ textAlign: 'center', padding: '100px 24px' }}>
          <div style={styles.spinner}></div>
          <p style={{ marginTop: '20px', fontSize: '18px', color: '#6c757d' }}>
            Teklif bilgileri yükleniyor...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <style>
        {`
          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          
          .dropdown-item:hover {
            background-color: #f8f9fa;
          }
        `}
      </style>

      {/* HEADER */}
      <div style={styles.header}>
        <h1 style={styles.title}>
          {isEditMode ? '📝 Teklif Düzenle' : '➕ Yeni Teklif Oluştur'}
        </h1>
        <button
          onClick={() => navigate('/quotes')}
          style={{ ...styles.btn, backgroundColor: '#6c757d', color: 'white' }}
        >
          ← Teklif Listesi
        </button>
      </div>

      {/* ALERTS */}
      {error && (
        <div style={{
          padding: '16px 20px',
          backgroundColor: '#fee',
          color: '#c00',
          borderRadius: '8px',
          marginBottom: '20px',
          border: '2px solid #fcc',
          fontSize: '15px',
          fontWeight: '500'
        }}>
          ❌ {error}
        </div>
      )}

      {success && (
        <div style={{
          padding: '16px 20px',
          backgroundColor: '#d1f2eb',
          color: '#0f5132',
          borderRadius: '8px',
          marginBottom: '20px',
          border: '2px solid #badbcc',
          fontSize: '15px',
          fontWeight: '500'
        }}>
          ✓ Teklif başarıyla {isEditMode ? 'güncellendi' : 'oluşturuldu'}!
        </div>
      )}

      {/* 1. MÜŞTERİ VE TEMEL BİLGİLER */}
      <div style={styles.card}>
        <h3 style={styles.sectionTitle}>1. Teklif Detayları</h3>

        <div style={styles.grid2}>
          {/* Müşteri */}
          <div>
            <label style={styles.label}>Müşteri Ara *</label>
            <div ref={customerDropdownRef} style={{ position: 'relative' }}>
              <input
                type="text"
                placeholder="Müşteri adı veya kodu..."
                value={customerSearch}
                disabled={isEditMode}
                onChange={(e) => setCustomerSearch(e.target.value)}
                style={{
                  ...styles.input,
                  ...(showCustomerDropdown && customerSearch.length >= 2 ? styles.inputFocused : {})
                }}
              />
              {showCustomerDropdown && customerSuggestions.length > 0 && (
                <div style={styles.dropdown}>
                  {customerSuggestions.map((c) => (
                    <div
                      key={c.id}
                      onClick={() => selectCustomer(c)}
                      style={styles.dropdownItem}
                      className="dropdown-item"
                    >
                      <div>
                        <div style={{ fontWeight: '700', color: '#0d6efd', fontSize: '14px', marginBottom: '4px' }}>
                          {c.currAccCode}
                        </div>
                        <div style={{ fontSize: '13px', color: '#6c757d' }}>
                          {c.currAccDescription}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
{selectedCustomer && !isEditMode && (
  <button
    onClick={() => {
      setSelectedCustomer(null);
      setCustomerSearch('');
    }}
    style={{
      marginTop: '12px',
      padding: '8px 16px',
      backgroundColor: '#6c757d',
      color: 'white',
      border: 'none',
      borderRadius: '6px',
      cursor: 'pointer',
      fontSize: '13px',
      fontWeight: '600'
    }}
  >
    ✕ Müşteriyi Değiştir
  </button>
)}
          </div>

          {/* Vergi Tipi */}
          <div>
            <label style={styles.label}>Vergi Tipi * 🔄</label>
            <select
              value={taxTypeCode}
              onChange={(e) => setTaxTypeCode(e.target.value)}
              style={{
                ...styles.select,
                borderColor: '#0d6efd',
                borderWidth: '2px'
              }}
            >
              <option value="">Seçiniz</option>
              <option value="1">✓ Dahil (KDV %20)</option>
              <option value="4">🆓 Muaf (KDV %0)</option>
            </select>
            <div style={{
              marginTop: '8px',
              fontSize: '12px',
              color: '#6c757d',
              fontStyle: 'italic'
            }}>
              💡 Vergi tipi değiştiğinde tüm satırlar otomatik güncellenir
            </div>
          </div>
        </div>

        <div style={{ ...styles.grid3, marginTop: '20px' }}>
          <div>
            <label style={styles.label}>Para Birimi *</label>
            <select
              value={currencyCode}
              onChange={(e) => setCurrencyCode(e.target.value)}
              style={styles.select}
            >
              <option value="EUR">🇪🇺 Euro (EUR)</option>
              <option value="TRY">🇹🇷 Türk Lirası (TRY)</option>
              <option value="USD">🇺🇸 Dolar (USD)</option>
            </select>
          </div>

          <div>
  <label style={styles.label}>Teklif Tarihi *</label>
  <div style={styles.dateWrapper}>
    <input
      ref={quoteDateRef}
      type="date"
      value={quoteDate}
      onChange={(e) => setQuoteDate(e.target.value)}
      style={styles.dateInput}
      onClick={() => quoteDateRef.current?.showPicker?.()}
    />
    <span style={styles.dateIcon}>📅</span>
  </div>
</div>

<div>
  <label style={styles.label}>Geçerlilik Tarihi</label>
  <div style={styles.dateWrapper}>
    <input
      ref={validUntilRef}
      type="date"
      value={validUntil}
      onChange={(e) => setValidUntil(e.target.value)}
      style={styles.dateInput}
      onClick={() => validUntilRef.current?.showPicker?.()}
    />
    <span style={styles.dateIcon}>📅</span>
  </div>
</div>
        </div>
      </div>

      {/* 2. NOTLAR */}
      <div style={styles.card}>
        <h3 style={styles.sectionTitle}>2. Notlar</h3>

        <div style={styles.grid2}>
          <div>
            <label style={styles.label}>Açıklama</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{
                ...styles.input,
                minHeight: '100px',
                resize: 'vertical',
                fontFamily: 'inherit'
              }}
              placeholder="Teklif açıklaması..."
            />
          </div>

          <div>
            <label style={styles.label}>Notlar</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              style={{
                ...styles.input,
                minHeight: '100px',
                resize: 'vertical',
                fontFamily: 'inherit'
              }}
              placeholder="İç notlar..."
            />
          </div>
        </div>
      </div>

      {/* 3. ÜRÜN EKLEME - ✅ YENİ: Ürün Grubu ve Model burada */}
      <div style={styles.card}>
        <h3 style={styles.sectionTitle}>3. Ürün Ekle</h3>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
          {/* Ürün Ana Grubu */}
          <div>
            <ProductGroupSelector
              value={newLineProductGroupCode}
              onChange={(code, description) => {
                setNewLineProductGroupCode(code);
                setNewLineProductGroupDesc(description);
              }}
              required
            />
          </div>

          {/* Model */}
          <div>
            <ModelSelector
              value={newLineModelCode}
              onChange={(code, description) => {
                setNewLineModelCode(code);
                setNewLineModelDesc(description);
              }}
              required
            />
          </div>
        </div>

        <div style={{ marginBottom: '20px' }}>
          <label style={styles.label}>Ürün Açıklaması *</label>
          <input
            type="text"
            placeholder="Ürün/hizmet açıklaması..."
            value={newLineDescription}
            onChange={(e) => setNewLineDescription(e.target.value)}
            style={styles.input}
            maxLength={200}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
          <div>
            <label style={styles.label}>Miktar *</label>
            <input
              type="number"
              value={newLineQty}
              onChange={(e) => setNewLineQty(parseFloat(e.target.value) || 0)}
              style={styles.input}
              min="0.01"
              step="1"
            />
          </div>

          <div>
            <label style={styles.label}>Birim Fiyat *</label>
            <input
              type="number"
              value={newLineUnitPrice}
              onChange={(e) => setNewLineUnitPrice(parseFloat(e.target.value) || 0)}
              style={styles.input}
              min="0"
              step="0.01"
            />
          </div>

          <div>
            <label style={styles.label}>İskonto %</label>
            <input
              type="number"
              value={newLineDiscountRate}
              onChange={(e) => setNewLineDiscountRate(parseFloat(e.target.value) || 0)}
              style={styles.input}
              min="0"
              max="100"
            />
          </div>
        </div>

        <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
          <button
            onClick={addLine}
            style={{
              ...styles.btn,
              backgroundColor: '#198754',
              color: 'white'
            }}
          >
            ➕ Satır Ekle
          </button>
        </div>
      </div>

      {/* 4. ÜRÜN LİSTESİ */}
      {quoteLines.length > 0 && (
        <div style={styles.card}>
          <h3 style={styles.sectionTitle}>
            📋 Teklif Satırları ({quoteLines.length})
          </h3>

          <div style={{ overflowX: 'auto' }}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>#</th>
                  <th style={styles.th}>Ürün Grubu</th>
                  <th style={styles.th}>Model</th>
                  <th style={styles.th}>Ürün Açıklaması</th>
                  <th style={styles.th} align="right">Miktar</th>
                  <th style={styles.th} align="right">Birim Fiyat</th>
                  <th style={styles.th} align="right">İsk %</th>
                  <th style={styles.th} align="right">KDV %</th>
                  <th style={styles.th} align="right">Toplam</th>
                  <th style={styles.th}></th>
                </tr>
              </thead>
              <tbody>
                {quoteLines.map(line => (
                  <tr key={line.id}>
                    <td style={styles.td}>
                      <div style={{
                        padding: '4px 8px',
                        backgroundColor: '#e7f3ff',
                        borderRadius: '6px',
                        fontWeight: '700',
                        fontSize: '13px',
                        color: '#0d6efd',
                        textAlign: 'center',
                        display: 'inline-block'
                      }}>
                        {line.lineNumber}
                      </div>
                    </td>
                    <td style={styles.td}>
                      <div style={{ fontSize: '13px', color: '#6c757d' }}>
                        {line.productGroupDescription || '-'}
                      </div>
                    </td>
                    <td style={styles.td}>
                      <div style={{ fontSize: '13px', color: '#6c757d' }}>
                        {line.modelDescription || '-'}
                      </div>
                    </td>
                    <td style={styles.td}>
                      <div style={{
                        fontSize: '14px',
                        color: '#212529',
                        fontWeight: '500'
                      }}>
                        {line.itemDescription}
                      </div>
                    </td>
                    <td style={styles.td} align="right">
                      <input
                        type="number"
                        value={line.qty}
                        onChange={(e) => updateLine(line.id, 'qty', e.target.value)}
                        style={{
                          width: '80px',
                          padding: '8px',
                          fontSize: '14px',
                          border: '2px solid #e5e7eb',
                          borderRadius: '6px',
                          textAlign: 'right',
                          fontWeight: '600'
                        }}
                        min="0.01"
                        step="1"
                      />
                    </td>
                    <td style={styles.td} align="right">
                      <input
                        type="number"
                        value={line.unitPrice}
                        onChange={(e) => updateLine(line.id, 'unitPrice', e.target.value)}
                        style={{
                          width: '100px',
                          padding: '8px',
                          fontSize: '14px',
                          border: '2px solid #e5e7eb',
                          borderRadius: '6px',
                          textAlign: 'right',
                          fontWeight: '600'
                        }}
                        step="0.01"
                      />
                    </td>
                    <td style={styles.td} align="right">
                      <input
                        type="number"
                        value={line.discountRate}
                        onChange={(e) => updateLine(line.id, 'discountRate', e.target.value)}
                        style={{
                          width: '70px',
                          padding: '8px',
                          fontSize: '14px',
                          border: '2px solid #e5e7eb',
                          borderRadius: '6px',
                          textAlign: 'right',
                          fontWeight: '600'
                        }}
                        min="0"
                        max="100"
                      />
                    </td>
                    <td style={styles.td} align="right">
                      <div style={{
                        padding: '8px 12px',
                        backgroundColor: line.vatRate === 0 ? '#fef3c7' : '#e7f3ff',
                        borderRadius: '6px',
                        fontWeight: '700',
                        fontSize: '14px',
                        color: line.vatRate === 0 ? '#92400e' : '#0d6efd',
                        textAlign: 'center'
                      }}>
                        {line.vatRate}%
                      </div>
                    </td>
                    <td style={{
                      ...styles.td,
                      fontWeight: '700',
                      color: '#198754',
                      fontSize: '16px'
                    }} align="right">
                      {formatPrice(line.totalAmount)}
                    </td>
                    <td style={styles.td}>
                      <button
                        onClick={() => removeLine(line.id)}
                        style={{
                          padding: '8px 14px',
                          backgroundColor: '#dc3545',
                          color: 'white',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '13px',
                          fontWeight: '600',
                          transition: 'all 0.2s'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#bb2d3b'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#dc3545'}
                      >
                        🗑️ Sil
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* TOTALS */}
          <div style={styles.totalsContainer}>
            <div style={styles.totalsRow}>
              <span style={{ color: '#6c757d', fontWeight: '500' }}>Brüt Tutar:</span>
              <span style={{ color: '#212529', fontWeight: '700', fontSize: '17px' }}>
                {formatPrice(grossAmount)} {currencyCode}
              </span>
            </div>
            <div style={styles.totalsRow}>
              <span style={{ color: '#6c757d', fontWeight: '500' }}>Toplam İskonto:</span>
              <span style={{ color: '#212529', fontWeight: '700', fontSize: '17px' }}>
                -{formatPrice(discountAmount)} {currencyCode}
              </span>
            </div>
            <div style={styles.totalsRow}>
              <span style={{ color: '#6c757d', fontWeight: '500' }}>Ara Toplam:</span>
              <span style={{ color: '#212529', fontWeight: '700', fontSize: '17px' }}>
                {formatPrice(netAmount)} {currencyCode}
              </span>
            </div>
            <div style={{
              ...styles.totalsRow,
              borderBottom: 'none',
              backgroundColor: taxTypeCode === '4' ? '#fef3c7' : 'transparent',
              borderRadius: '6px',
              margin: '0 -12px',
              padding: '12px'
            }}>
              <span style={{ color: '#6c757d', fontWeight: '500' }}>
                KDV Tutarı ({TAX_RATES[taxTypeCode] || 0}%):
              </span>
              <span style={{ color: '#212529', fontWeight: '700', fontSize: '17px' }}>
                {formatPrice(vatAmount)} {currencyCode}
              </span>
            </div>
            <div style={styles.grandTotalRow}>
              <span style={{ fontWeight: '700', color: '#212529' }}>💰 GENEL TOPLAM:</span>
              <span style={{ fontWeight: '800', color: '#198754', fontSize: '26px' }}>
                {formatPrice(totalAmount)} {currencyCode}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ACTION BUTTONS */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '16px',
        marginTop: '32px',
        padding: '24px',
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        border: '2px solid #e9ecef'
      }}>
        <div style={{ fontSize: '14px', color: '#6c757d' }}>
          {quoteLines.length > 0 && (
            <>
              <strong>{quoteLines.length}</strong> ürün •
              <strong> {formatPrice(totalAmount)} {currencyCode}</strong>
            </>
          )}
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            onClick={() => navigate('/quotes')}
            style={{
              ...styles.btn,
              backgroundColor: '#6c757d',
              color: 'white'
            }}
          >
            ❌ İptal
          </button>

          <button
            onClick={handleSubmit}
            disabled={!canSubmit}
            style={{
              ...styles.btn,
              backgroundColor: canSubmit ? '#198754' : '#dee2e6',
              color: canSubmit ? 'white' : '#6c757d',
              cursor: canSubmit ? 'pointer' : 'not-allowed',
              opacity: canSubmit ? 1 : 0.6,
              minWidth: '180px'
            }}
          >
            {loading ? (
              <>
                <span style={{ display: 'inline-block', marginRight: '8px' }}>
                  <div style={{ ...styles.spinner, borderColor: 'rgba(255,255,255,0.2)', borderTopColor: 'white', width: '16px', height: '16px' }}></div>
                </span>
                Kaydediliyor...
              </>
            ) : isEditMode ? (
              '✏️ Güncelle'
            ) : (
              '✓ Teklifi Kaydet'
            )}
          </button>
        </div>
      </div>

      {/* DEBUG INFO */}
      {import.meta.env.DEV && (
        <div style={{
          marginTop: '24px',
          padding: '16px',
          backgroundColor: '#f8f9fa',
          borderRadius: '8px',
          fontSize: '12px',
          fontFamily: 'monospace',
          border: '1px solid #dee2e6'
        }}>
          <div style={{ fontWeight: '700', marginBottom: '8px' }}>🔧 Debug Info:</div>
          <div>Mode: {isEditMode ? `EDIT (ID: ${id})` : 'CREATE'}</div>
          <div>Customer: {selectedCustomer ? `✓ ${selectedCustomer.currAccCode}` : '✗ Not selected'}</div>
          <div>Tax Type: {taxTypeCode} ({TAX_RATES[taxTypeCode] || 0}% KDV)</div>
          <div>Lines: {quoteLines.length}</div>
          <div>Can Submit: {canSubmit ? '✓ YES' : '✗ NO'}</div>
          <div>Total: {formatPrice(totalAmount)} {currencyCode}</div>
        </div>
      )}
    </div>
  );
};

export default QuoteCreatePage;