import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api/apiClient';

// Interface'ler değişmeden kalıyor
interface Customer {
  id: string;
  currAccCode?: string;
  currAccDescription: string;
  customerType: number;
  creditLimit: number;
}

interface ProductSearchItem {
  itemCode: string;
  itemDescription: string;
  colorCode?: string;
  colorDescription?: string;
  itemDim1Code?: string;
  barcode: string;
  lotCode?: string;
  inventoryQty1: number;
  salePrice: number;
  docCurrencyCode: string;
}

interface OrderLine {
  id: string;
  itemCode: string;
  itemDescription: string;
  colorCode?: string;
  colorDescription?: string;
  itemDim1Code?: string;
  barcode?: string;
  lotCode?: string;
  lotQty: number;
  qty: number;
  unitPrice: number;
  discountRate: number;
  vatRate: number;
  lineAmount: number;
  netAmount: number;
  totalAmount: number;
}

const OrderCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>(); // URL'den ID alıyoruz
  const isEditMode = Boolean(id); // ID varsa true, yoksa false döner (edit mode)

  // --- Mevcut State'ler ---
  const [showDeliveryOptions, setShowDeliveryOptions] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerSuggestions, setCustomerSuggestions] = useState<Customer[]>([]);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const [taxTypeCode, setTaxTypeCode] = useState('1');
  const [currencyCode, setCurrencyCode] = useState('TRY');
  const [orderDate, setOrderDate] = useState(new Date().toISOString().split('T')[0]);
  const [deliveryDate, setDeliveryDate] = useState('');
  const [shipmentMethod, setShipmentMethod] = useState('2');
  const [deliveryCompanyCode, setDeliveryCompanyCode] = useState('ARAS');
  const [orderNote, setOrderNote] = useState('');

  const [barcodeSearch, setBarcodeSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [productSuggestions, setProductSuggestions] = useState<ProductSearchItem[]>([]);
  const [showProductDropdown, setShowProductDropdown] = useState(false);

  const [orderLines, setOrderLines] = useState<OrderLine[]>([]);

  const [grossAmount, setGrossAmount] = useState(0);
  const [netAmount, setNetAmount] = useState(0);
  const [vatAmount, setVatAmount] = useState(0);
  const [totalAmount, setTotalAmount] = useState(0);

  // --- Yeni/Güncellenmiş State'ler ---
  const [loading, setLoading] = useState(false); // Kaydetme/güncelleme sırasındaki yüklenme durumu
  const [loadingOrder, setLoadingOrder] = useState(isEditMode); // Sadece edit modunda sipariş verisini çekerkenki yüklenme durumu
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // --- Ref'ler ---
  const customerTimeoutRef = useRef<number | null>(null);
  const productTimeoutRef = useRef<number | null>(null);
  const customerDropdownRef = useRef<HTMLDivElement>(null);
  const productDropdownRef = useRef<HTMLDivElement>(null);

  // Tarih formatını düzelten helper fonksiyon
const formatDateForInput = (dateString: string | null) => {
    if (!dateString) return '';
    // UTC tarihini local date input formatına çevir (YYYY-MM-DD)
    const date = new Date(dateString);
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const formatDateForAPI = (dateString: string) => {
    if (!dateString) return null;
    // Date input'tan gelen tarihi (YYYY-MM-DD) UTC noon olarak gönder
    // Bu sayede timezone farkları sorun olmaz
    return `${dateString}T12:00:00.000Z`;
  };

  // --- YENİ: Sipariş Yükleme Fonksiyonu (Edit Mode için) ---
  const loadOrderForEdit = async (orderId: string) => {

    setLoadingOrder(true);
    try {
      const response = await api.get(`/api/Orders/${orderId}`);
      const order = response.data;
      console.log('✅ Loading order for edit:', order);

      // Form state'lerini gelen veri ile doldur
      setSelectedCustomer({
        id: order.customerId, // Varsa customerId, yoksa rastgele bir id
        currAccCode: order.customerCode,
        currAccDescription: order.customerName,
        customerType: 0, // Bu bilgiler API'den gelmiyorsa varsayılan değerler
        creditLimit: 0,
      });
      setOrderDate(formatDateForInput(order.orderDate));
      setDeliveryDate(order.deliveryDate ? formatDateForInput(order.deliveryDate) : '');
      setTaxTypeCode(order.taxTypeCode);
      setCurrencyCode(order.currencyCode);
      setOrderDate(new Date(order.orderDate).toISOString().split('T')[0]);
      setDeliveryDate(order.deliveryDate ? new Date(order.deliveryDate).toISOString().split('T')[0] : '');
      setShipmentMethod(order.shipmentMethod.toString());
      setDeliveryCompanyCode(order.deliveryCompanyCode || 'ARAS');
      setOrderNote(order.description || '');

      // Satırları doldur (backend'den gelen satır verisini frontend'deki OrderLine formatına map'liyoruz)
      const lines: OrderLine[] = order.orderLines.map((line: any) => ({
        id: line.id || Math.random().toString(36).substr(2, 9), // ID yoksa geçici bir ID oluştur
        itemCode: line.itemCode,
        itemDescription: line.itemDescription,
        colorCode: line.colorCode,
        colorDescription: line.colorDescription,
        itemDim1Code: line.itemDim1Code,
        barcode: line.barcode,
        lotCode: line.lotCode,
        lotQty: line.lotQty,
        qty: line.qty,
        unitPrice: line.unitPrice,
        discountRate: line.discountRate,
        vatRate: line.vatRate,
        lineAmount: line.qty * line.unitPrice, // Gerekirse yeniden hesapla
        netAmount: (line.qty * line.unitPrice) * (1 - line.discountRate / 100), // Gerekirse yeniden hesapla
        totalAmount: ((line.qty * line.unitPrice) * (1 - line.discountRate / 100)) * (1 + line.vatRate / 100) // Gerekirse yeniden hesapla
      }));

      setOrderLines(lines);
      calculateTotals(lines); // Toplamları hesapla

    } catch (err: any) {
      console.error('❌ Order load error:', err);
      setError('Sipariş yüklenemedi: ' + (err.response?.data?.message || err.message));
    } finally {
      setLoadingOrder(false); // Yükleme tamamlandı
    }
  };

  // --- YENİ: Edit Mode için Veri Yükleme useEffect'i ---
  useEffect(() => {
    if (isEditMode && id) {
      loadOrderForEdit(id);
    }
  }, [id, isEditMode]);
  // shipmentMethod değişince kontrol et:
  useEffect(() => {
    setShowDeliveryOptions(shipmentMethod === '2' || shipmentMethod === '3');

    // Anında teslim seçilince kargo firmasını temizle
    if (shipmentMethod === '1') {
      setDeliveryCompanyCode('');
    }
  }, [shipmentMethod]);

  // Müşteri arama useEffect (Değişiklik yok)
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

  // Ürün arama useEffect (Değişiklik yok)
  useEffect(() => {
    if (productTimeoutRef.current) clearTimeout(productTimeoutRef.current);
    if (productSearch.length < 3) {
      setProductSuggestions([]);
      setShowProductDropdown(false);
      return;
    }
    productTimeoutRef.current = window.setTimeout(async () => {
      try {
        const response = await api.get('/api/Products/search-sp', {
          params: {
            searchTerm: productSearch,
            customerCode: selectedCustomer?.currAccCode || '',
            currencyCode: currencyCode,
          },
        });
        setProductSuggestions(response.data || []);
        setShowProductDropdown(true);
      } catch (err: any) {
        setError('Ürün arama hatası: ' + (err.response?.data?.message || err.message));
      }
    }, 500);
  }, [productSearch, currencyCode, selectedCustomer]);

  // Dropdown'ları kapatma useEffect (Değişiklik yok)
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (customerDropdownRef.current && !customerDropdownRef.current.contains(event.target as Node)) {
        setShowCustomerDropdown(false);
      }
      if (productDropdownRef.current && !productDropdownRef.current.contains(event.target as Node)) {
        setShowProductDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);


  const handleBarcodeKeyPress = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && barcodeSearch.trim().length > 0) {
      try {
        const response = await api.get('/api/Products/search-sp', {
          params: {
            searchTerm: barcodeSearch,
            customerCode: selectedCustomer?.currAccCode || '',
            currencyCode: currencyCode
          }
        });

        const products = response.data || [];
        if (products.length > 0) {
          addProduct(products[0]);
          setBarcodeSearch('');
        } else {
          setError('Barkod bulunamadı');
          setTimeout(() => setError(null), 3000);
        }
      } catch (err) {
        console.error('Barcode search error:', err);
        setError('Barkod arama hatası');
        setTimeout(() => setError(null), 3000);
      }
    }
  };

  const selectCustomer = (customer: Customer) => {
    console.log('Selected customer:', customer);
    setSelectedCustomer(customer);
    setCustomerSearch('');
    setShowCustomerDropdown(false);
  };

  const addProduct = (product: ProductSearchItem) => {
    const existingIndex = orderLines.findIndex(
      l => l.itemCode === product.itemCode &&
        l.colorCode === product.colorCode &&
        l.itemDim1Code === product.itemDim1Code
    );

    if (existingIndex >= 0) {
      const updated = [...orderLines];
      const existingLine = updated[existingIndex];
      existingLine.qty += 1;

      const lineAmount = existingLine.qty * existingLine.unitPrice;
      const lineDiscount = lineAmount * (existingLine.discountRate / 100);
      const lineNetAmount = lineAmount - lineDiscount;
      const lineVatAmount = lineNetAmount * (existingLine.vatRate / 100);

      updated[existingIndex] = {
        ...existingLine,
        lineAmount,
        netAmount: lineNetAmount,
        totalAmount: lineNetAmount + lineVatAmount
      };

      setOrderLines(updated);
      calculateTotals(updated);
    } else {
      const newLine: OrderLine = {
        id: Math.random().toString(36).substr(2, 9),
        itemCode: product.itemCode,
        itemDescription: product.itemDescription,
        colorCode: product.colorCode,
        colorDescription: product.colorDescription,
        itemDim1Code: product.itemDim1Code,
        barcode: product.barcode,
        lotCode: product.lotCode,
        lotQty: 1,
        qty: 1,
        unitPrice: product.salePrice,
        discountRate: 0,
        vatRate: taxTypeCode === '4' ? 0 : 18,
        lineAmount: product.salePrice,
        netAmount: product.salePrice,
        totalAmount: taxTypeCode === '4' ? product.salePrice : product.salePrice * 1.18
      };

      const updated = [...orderLines, newLine];
      setOrderLines(updated);
      calculateTotals(updated);
    }

    setProductSearch('');
    setShowProductDropdown(false);
  };

  const removeLine = (id: string) => {
    const updated = orderLines.filter(l => l.id !== id);
    setOrderLines(updated);
    calculateTotals(updated);
  };

  const updateLine = (id: string, field: keyof OrderLine, value: any) => {
    const updated = orderLines.map(line => {
      if (line.id === id) {
        const updatedLine = { ...line, [field]: parseFloat(value) || 0 };

        const lineAmount = updatedLine.qty * updatedLine.unitPrice;
        const lineDiscount = lineAmount * (updatedLine.discountRate / 100);
        const lineNetAmount = lineAmount - lineDiscount;
        const lineVatAmount = lineNetAmount * (updatedLine.vatRate / 100);

        return {
          ...updatedLine,
          lineAmount,
          netAmount: lineNetAmount,
          totalAmount: lineNetAmount + lineVatAmount
        };
      }
      return line;
    });

    setOrderLines(updated);
    calculateTotals(updated);
  };

  const calculateTotals = (lines: OrderLine[]) => {
    const gross = lines.reduce((sum, l) => sum + l.lineAmount, 0);
    const net = lines.reduce((sum, l) => sum + l.netAmount, 0);
    const vat = lines.reduce((sum, l) => sum + (l.netAmount * l.vatRate / 100), 0);
    const total = net + vat;

    setGrossAmount(gross);
    setNetAmount(net);
    setVatAmount(vat);
    setTotalAmount(total);
  };


  // --- GÜNCELLENDİ: Hem Create hem de Update işlemini yapan handleSubmit ---
const handleSubmit = async () => {
  // Validation
  if (!selectedCustomer || !selectedCustomer.currAccCode) {
    setError('Lütfen müşteri seçin');
    return;
  }
  if (orderLines.length === 0) {
    setError('En az 1 ürün ekleyin');
    return;
  }
  
  setLoading(true);
  setError(null);
  
  try {
    // API'ye gönderilecek veri (payload)
    const orderData = {
      customerCode: selectedCustomer.currAccCode,
      customerName: selectedCustomer.currAccDescription,
      orderDate: formatDateForAPI(orderDate),
      deliveryDate: deliveryDate ? formatDateForAPI(deliveryDate) : null,
      officeCode: 'M',
      warehouseCode: 'M',
      deliveryCompanyCode: deliveryCompanyCode || null, // ✅ Boş string yerine null
      shipmentMethod: parseInt(shipmentMethod),
      roundsmanCode: null,
      taxTypeCode: taxTypeCode,
      currencyCode: currencyCode,
      discountTypeCode: null,
      discountRate: 0,
      isDiscountPercentage: true,
      description: orderNote,
      orderLines: orderLines.map(line => ({
        itemCode: line.itemCode,
        itemDescription: line.itemDescription,
        colorCode: line.colorCode || null,
        colorDescription: line.colorDescription || null,
        itemDim1Code: line.itemDim1Code || null,
        itemDim2Code: null,
        barcode: line.barcode || null,
        lotCode: line.lotCode || null,
        lotQty: line.lotQty,
        qty: line.qty,
        unitPrice: line.unitPrice,
        discountRate: line.discountRate,
        vatRate: line.vatRate,
        minPrice: null,
        lineDescription: null
      }))
    };

    if (isEditMode && id) {
      // UPDATE
      console.log('📝 Updating order:', id);
      
      // ✅ PUT için id ekle
      const updatePayload = {
        id: id,
        ...orderData
      };
      
      await api.put(`/api/Orders/${id}`, updatePayload);
      console.log('✅ Order updated');
    } else {
      // CREATE
      console.log('📤 Creating order');
      await api.post('/api/Orders', orderData);
      console.log('✅ Order created');
    }
    
    setSuccess(true);
    setTimeout(() => navigate('/orders'), 2000);
    
  } catch (err: any) {
    console.error('❌ Order save error:', err.response?.data);
    const errorMsg = err.response?.data?.errors
      ? Object.values(err.response.data.errors).flat().join(', ')
      : err.response?.data?.message || err.response?.data?.title || 'Sipariş kaydedilemedi';
    setError(errorMsg);
  } finally {
    setLoading(false);
  }
};

  // --- GÜNCELLENDİ: Buton aktiflik kontrolü ---
  const canSubmit = Boolean(
    selectedCustomer &&
    selectedCustomer.currAccCode &&
    orderLines.length > 0 &&
    !loading && // Kaydetme işlemi devam etmiyorsa
    !loadingOrder // Sipariş yükleme işlemi devam etmiyorsa
  );

  // --- YENİ VE KULLANICI DOSTU STİL TANIMLAMALARI ---
  const s = {
    // Sayfanın genel yapısı
    page: {
      maxWidth: '1200px',
      margin: '0 auto',
      padding: '24px',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji"',
      backgroundColor: '#f8f9fa' // Açık gri arka plan
    } as React.CSSProperties,

    // Üst başlık alanı
    header: {
      marginBottom: '24px',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingBottom: '16px',
      borderBottom: '1px solid #dee2e6'
    } as React.CSSProperties,
    title: {
      fontSize: '28px',
      fontWeight: '700',
      color: '#212529' // Koyu gri başlık
    } as React.CSSProperties,

    // İçerik kartları
    card: {
      backgroundColor: '#ffffff',
      border: '1px solid #e9ecef',
      borderRadius: '8px',
      padding: '24px',
      marginBottom: '20px',
      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -2px rgba(0, 0, 0, 0.05)'
    } as React.CSSProperties,
    sectionTitle: {
      fontSize: '18px',
      fontWeight: '600',
      marginBottom: '20px',
      color: '#343a40',
      borderBottom: '2px solid #0d6efd', // Modern mavi
      paddingBottom: '10px'
    } as React.CSSProperties,

    // Form Elemanları
    label: {
      display: 'block',
      fontSize: '14px',
      fontWeight: '500',
      marginBottom: '8px',
      color: '#495057' // Okunabilir etiket rengi
    } as React.CSSProperties,
    input: {
      width: '100%',
      padding: '10px 14px',
      fontSize: '15px',
      border: '1px solid #ced4da', // Belirgin border
      borderRadius: '6px',
      backgroundColor: '#ffffff', // Beyaz arka plan
      color: '#212529', // Koyu yazı rengi
      outline: 'none',
      boxSizing: 'border-box',
      transition: 'border-color 0.2s, box-shadow 0.2s'
    } as React.CSSProperties,
    select: {
      width: '100%',
      padding: '10px 14px',
      fontSize: '15px',
      border: '1px solid #ced4da',
      borderRadius: '6px',
      backgroundColor: '#ffffff',
      color: '#212529',
      boxSizing: 'border-box',
      cursor: 'pointer'
    } as React.CSSProperties,

    // Butonlar
    btn: {
      padding: '12px 24px',
      border: 'none',
      borderRadius: '6px',
      fontSize: '15px',
      fontWeight: '600',
      cursor: 'pointer',
      transition: 'background-color 0.2s, opacity 0.2s'
    } as React.CSSProperties,

    // Tablo Stilleri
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

    // Grid (Izgara) Yapıları
    grid2: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', // Mobil uyumlu
      gap: '20px'
    } as React.CSSProperties,
    grid3: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', // Mobil uyumlu
      gap: '20px'
    } as React.CSSProperties,
    // Sipariş Toplamları Alanı
    totalsContainer: {
      backgroundColor: '#f8f9fa',
      padding: '20px',
      borderRadius: '8px',
      marginTop: '20px',
      border: '1px solid #e9ecef'
    } as React.CSSProperties,
    totalsRow: {
      display: 'flex',
      justifyContent: 'space-between',
      padding: '12px 0',
      fontSize: '15px',
      borderBottom: '1px solid #e9ecef'
    } as React.CSSProperties,
    totalsLabel: {
      color: '#495057' // Okunabilir etiket rengi
    } as React.CSSProperties,
    totalsValue: {
      color: '#212529', // Koyu ve okunabilir değer rengi (EN ÖNEMLİ DÜZELTME)
      fontWeight: '600'
    } as React.CSSProperties,
    grandTotalRow: {
      display: 'flex',
      justifyContent: 'space-between',
      paddingTop: '20px',
      marginTop: '10px',
      fontSize: '20px'
    } as React.CSSProperties,
    grandTotalLabel: {
      fontWeight: '700',
      color: '#212529'
    } as React.CSSProperties,
    grandTotalValue: {
      fontWeight: '700',
      color: '#198754', // Başarı ve toplamı belirten modern bir yeşil
      fontSize: '22px'
    } as React.CSSProperties,
  };

  // --- YENİ: Edit modunda veri yüklenirken gösterilecek ekran ---
  if (loadingOrder) {
    return (
      <div style={s.page}>
        <div style={{ textAlign: 'center', padding: '50px', fontSize: '18px', color: '#555' }}>
          Sipariş bilgileri yükleniyor...
        </div>
      </div>
    );
  }

  // --- RENDER (JSX) KISMI ---
  return (
    <div style={s.page}>
      <div style={s.header}>
        {/* Başlık dinamik hale getirildi */}
        <h1 style={s.title}>{isEditMode ? 'Sipariş Düzenle' : 'Yeni Sipariş Oluştur'}</h1>
        <button onClick={() => navigate('/orders')} style={{ ...s.btn, backgroundColor: '#6c757d' }}>← Sipariş Listesi</button>
      </div>

      {error && <div style={{ padding: '12px 16px', backgroundColor: '#fee', color: '#c00', borderRadius: '6px', marginBottom: '16px', fontSize: '14px' }}>{error}</div>}
      {success && <div style={{ padding: '12px 16px', backgroundColor: '#efe', color: '#0a0', borderRadius: '6px', marginBottom: '16px', fontSize: '14px' }}>
        {/* Başarı mesajı dinamik hale getirildi */}
        ✓ Sipariş başarıyla {isEditMode ? 'güncellendi' : 'oluşturuldu'}!
      </div>}

      {/* Formun geri kalanı (müşteri, sevkiyat, ürün ekleme, satırlar) aynı kalıyor */}
      {/* ... (Bu kısımları orijinal kodunuzdan olduğu gibi kopyalayabilirsiniz) ... */}

      {/* 1. Sipariş Detayları */}
      <div style={s.card}>
        <h3 style={s.sectionTitle}>Sipariş Detayları</h3>

        <div style={s.grid2}>
          {/* Müşteri */}
          <div>
            <label style={s.label}>Müşteri Ara *</label>
            <div ref={customerDropdownRef} style={{ position: 'relative' }}>
              <input
                type="text"
                placeholder="Müşteri adı veya kodu..."
                value={customerSearch}
                // Edit modunda müşteri zaten seçili olduğu için inputu disable edebiliriz
                disabled={isEditMode}
                onChange={(e) => setCustomerSearch(e.target.value)}
                style={s.input}
              />
              {showCustomerDropdown && customerSuggestions.length > 0 && (
                <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, backgroundColor: 'white', border: '1px solid #ddd', borderRadius: '6px', maxHeight: '200px', overflowY: 'auto', zIndex: 1000, marginTop: '4px', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
                  {customerSuggestions.map((c) => (
                    <div key={c.id} onClick={() => selectCustomer(c)} style={{ padding: '10px', cursor: 'pointer', borderBottom: '1px solid #f5f5f5' }}
                      onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f8f9fa'}
                      onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'white'}>
                      <div style={{ fontWeight: '600', color: '#1976d2', fontSize: '13px' }}>{c.currAccCode}</div>
                      <div style={{ fontSize: '12px', color: '#666' }}>{c.currAccDescription}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {selectedCustomer && (
              <div style={{ marginTop: '8px', padding: '8px 12px', backgroundColor: '#e3f2fd', borderRadius: '4px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px' }}>
                <span><strong>{selectedCustomer.currAccCode}</strong> - {selectedCustomer.currAccDescription}</span>
                {/* Edit modunda müşteri silinemez */}
                {!isEditMode && <button onClick={() => setSelectedCustomer(null)} style={{ padding: '4px 8px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '3px', cursor: 'pointer', fontSize: '11px' }}>✕</button>}
              </div>
            )}
          </div>

          {/* Vergi Tipi */}
          <div>
            <label style={s.label}>Vergi Tipi *</label>
            <select value={taxTypeCode} onChange={(e) => setTaxTypeCode(e.target.value)} style={s.select}>
              <option value="">Seçiniz</option>
              <option value="1">Dahil</option>
              <option value="2">Hariç</option>
              <option value="4">Muaf</option>
            </select>
          </div>
        </div>

        <div style={{ ...s.grid3, marginTop: '16px' }}>
          <div>
            <label style={s.label}>Para Birimi *</label>
            <select value={currencyCode} onChange={(e) => setCurrencyCode(e.target.value)} style={s.select}>
              <option value="TRY">Türk Lirası (TRY)</option>
              <option value="USD">Amerikan Doları (USD)</option>
              <option value="EUR">Euro (EUR)</option>
            </select>
          </div>

          <div>
            <label style={s.label}>Sipariş Tarihi *</label>
            <input type="date" value={orderDate} onChange={(e) => setOrderDate(e.target.value)} style={s.input} />
          </div>

          <div>
            <label style={s.label}>Teslim Tarihi</label>
            <input type="date" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} style={s.input} placeholder="mm/dd/yyyy" />
          </div>
        </div>
      </div>

      {/* 2. Sevkiyat */}
      <div style={s.card}>
        <h3 style={s.sectionTitle}>2. Sevkiyat Bilgileri</h3>

        <div style={s.grid2}>
          <div>
            <label style={s.label}>Teslimat Yöntemi *</label>
            <select value={shipmentMethod} onChange={(e) => setShipmentMethod(e.target.value)} style={s.select}>
              <option value="1">Anında Teslim</option>
              <option value="2">Kargo</option>
              <option value="3">Teslimatçı</option>
            </select>
          </div>

          {shipmentMethod === '2' && (
            <div>
              <label style={s.label}>Kargo Firması *</label>
              <select value={deliveryCompanyCode} onChange={(e) => setDeliveryCompanyCode(e.target.value)} style={s.select}>
                <option value="">Seçiniz</option>
                <option value="ARAS">Aras Kargo</option>
                <option value="MNG">MNG Kargo</option>
                <option value="YURTICI">Yurtiçi Kargo</option>
                <option value="PTT">PTT Kargo</option>
              </select>
            </div>
          )} {shipmentMethod === '3' && (
            <div>
              <label style={s.label}>Teslimatçı *</label>
              <select value={deliveryCompanyCode} onChange={(e) => setDeliveryCompanyCode(e.target.value)} style={s.select}>
                <option value="">Seçiniz</option>
                <option value="TEST1">Test Teslimatçı 1</option>
                <option value="TEST2">Test Teslimatçı 2</option>
                <option value="TEST3">Test Teslimatçı 3</option>
              </select>
            </div>
          )}
        </div>

        <div style={{ marginTop: '16px' }}>
          <label style={s.label}>Sipariş Notu</label>
          <textarea value={orderNote} onChange={(e) => setOrderNote(e.target.value)} style={{ ...s.input, minHeight: '80px', resize: 'vertical' }} placeholder="Özel notlar..." />
        </div>
      </div>

      {/* 3. Ürün Ekle - ARTIK SINIRLAMA YOK */}
      <div style={s.card}>
        <h3 style={s.sectionTitle}>3. Ürün Ekle</h3>

        {/* Barkod */}
        <div style={{ marginBottom: '16px' }}>
          <label style={s.label}>Barkod ile Ekle</label>
          <input
            type="text"
            placeholder="Barkodu okutun veya girip Enter'a basın..."
            value={barcodeSearch}
            onChange={(e) => setBarcodeSearch(e.target.value)}
            onKeyPress={handleBarcodeKeyPress}
            style={s.input}
          />
        </div>

        {/* Ürün Ara */}
        <div>
          <label style={s.label}>Ürün Adı/Kodu ile Ara</label>
          <div ref={productDropdownRef} style={{ position: 'relative' }}>
            <input
              type="text"
              placeholder="Ürün ara (min 3 karakter)..."
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              style={s.input}
            />
            {showProductDropdown && productSuggestions.length > 0 && (
              <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, backgroundColor: 'white', border: '1px solid #ddd', borderRadius: '6px', maxHeight: '300px', overflowY: 'auto', zIndex: 1000, marginTop: '4px', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
                {productSuggestions.map((p, idx) => (
                  <div key={idx} onClick={() => addProduct(p)} style={{ padding: '10px', cursor: 'pointer', borderBottom: '1px solid #f5f5f5' }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f8f9fa'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'white'}>
                    <div style={{ fontWeight: '600', color: '#1976d2', fontSize: '13px' }}>{p.itemCode}</div>
                    <div style={{ fontSize: '12px', color: '#666' }}>{p.itemDescription} • {p.salePrice.toFixed(2)} {p.docCurrencyCode} • Stok: {p.inventoryQty1}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Satırlar */}
      {orderLines.length > 0 && (
        <div style={s.card}>
          <h3 style={s.sectionTitle}>Sipariş Satırları ({orderLines.length})</h3>
          <div style={{ overflowX: 'auto' }}>
            <table style={s.table}>
              <thead>
                <tr>
                  <th style={s.th}>Ürün</th>
                  <th style={s.th} align="right">Miktar</th>
                  <th style={s.th} align="right">Fiyat</th>
                  <th style={s.th} align="right">İsk %</th>
                  <th style={s.th} align="right">Toplam</th>
                  <th style={s.th}></th>
                </tr>
              </thead>
              <tbody>
                {orderLines.map(line => (
                  <tr key={line.id}>
                    <td style={s.td}>
                      <div style={{ fontWeight: '600', fontSize: '13px' }}>{line.itemCode}</div>
                      <div style={{ fontSize: '12px', color: '#666' }}>{line.itemDescription}</div>
                    </td>
                    <td style={s.td} align="right">
                      <input type="number" value={line.qty} onChange={(e) => updateLine(line.id, 'qty', e.target.value)} style={{ width: '70px', padding: '6px', fontSize: '13px', border: '1px solid #ddd', borderRadius: '4px', textAlign: 'right' }} min="0" step="1" />
                    </td>
                    <td style={s.td} align="right">
                      <input type="number" value={line.unitPrice} onChange={(e) => updateLine(line.id, 'unitPrice', e.target.value)} style={{ width: '90px', padding: '6px', fontSize: '13px', border: '1px solid #ddd', borderRadius: '4px', textAlign: 'right' }} step="0.01" />
                    </td>
                    <td style={s.td} align="right">
                      <input type="number" value={line.discountRate} onChange={(e) => updateLine(line.id, 'discountRate', e.target.value)} style={{ width: '60px', padding: '6px', fontSize: '13px', border: '1px solid #ddd', borderRadius: '4px', textAlign: 'right' }} min="0" max="100" />
                    </td>
                    <td style={{ ...s.td, fontWeight: '600', color: '#2e7d32' }} align="right">{line.totalAmount.toFixed(2)}</td>
                    <td style={s.td}>
                      <button onClick={() => removeLine(line.id)} style={{ padding: '6px 10px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>Sil</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={s.totalsContainer}>
            <div style={s.totalsRow}>
              <span style={s.totalsLabel}>Brüt Tutar:</span>
              <span style={s.totalsValue}>{grossAmount.toFixed(2)} {currencyCode}</span>
            </div>
            <div style={s.totalsRow}>
              <span style={s.totalsLabel}>Net Tutar:</span>
              <span style={s.totalsValue}>{netAmount.toFixed(2)} {currencyCode}</span>
            </div>
            <div style={{ ...s.totalsRow, borderBottom: 'none' }}>
              <span style={s.totalsLabel}>KDV Tutarı:</span>
              <span style={s.totalsValue}>{vatAmount.toFixed(2)} {currencyCode}</span>
            </div>
            <div style={s.grandTotalRow}>
              <span style={s.grandTotalLabel}>GENEL TOPLAM:</span>
              <span style={s.grandTotalValue}>{totalAmount.toFixed(2)} {currencyCode}</span>
            </div>
          </div>
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
        <button onClick={() => navigate('/orders')} style={{ ...s.btn, backgroundColor: '#6c757d' }}>İptal</button>
        {/* Buton metni ve durumu dinamik hale getirildi */}
        <button
          onClick={handleSubmit}
          disabled={!canSubmit}
          style={{ ...s.btn, backgroundColor: canSubmit ? '#28a745' : '#ccc', cursor: canSubmit ? 'pointer' : 'not-allowed', opacity: canSubmit ? 1 : 0.6 }}
        >
          {loading ? 'Kaydediliyor...' : isEditMode ? 'Güncelle' : 'Siparişi Kaydet'}
        </button>
      </div>

      {/* Debug Info alanı dinamik hale getirildi */}
      {import.meta.env.DEV && (
        <div style={{ marginTop: '20px', padding: '12px', backgroundColor: '#f0f0f0', borderRadius: '6px', fontSize: '12px', fontFamily: 'monospace' }}>
          <div><strong>Debug Info:</strong></div>
          <div>Mode: {isEditMode ? `EDIT (ID: ${id})` : 'CREATE'}</div>
          <div>Customer: {selectedCustomer ? `✓ ${selectedCustomer.currAccCode}` : '✗ Not selected'}</div>
          <div>Lines: {orderLines.length}</div>
          <div>Can Submit: {canSubmit ? '✓ YES' : '✗ NO'}</div>
          <div>Loading Order: {loadingOrder.toString()}</div>
          <div>Loading Submit: {loading.toString()}</div>
        </div>
      )}
    </div>
  );
};

export default OrderCreatePage;