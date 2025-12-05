import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api/apiClient';
import './OrderCreatePage.css';

// ==================== INTERFACES ====================
interface Customer {
  id: string;
  currAccCode?: string;
  currAccDescription: string;
  customerType: number;
  creditLimit: number;
}

interface NebimWarehouse {
  warehouseCode: string;
  warehouseDescription: string;
}

interface ContractListItem {
  id: string;
  contractNumber: string;
  contractLines: {
      productGroupCode: string;
      productGroupDescription: string;
      modelCode: string;
      modelDescription: string; 
  }[];
}

interface ProductSearchItem {
  itemCode: string;
  itemDescription: string;
  salePrice: number;
  docCurrencyCode: string;
  inventoryQty1: number;
  productGroupCode?: string;
  modelCode?: string;
  colorCode?: string;
  colorDescription?: string;
  itemDim1Code?: string;
  barcode?: string;
  lotCode?: string;
}

interface OrderLine {
  id: string;
  itemCode: string;
  itemDescription: string;
  qty: number;
  unitPrice: number;
  discountRate: number;
  vatRate: number;
  lineAmount: number;
  netAmount: number;
  totalAmount: number;
  colorCode?: string;
  colorDescription?: string;
  itemDim1Code?: string;
  barcode?: string;
  lotCode?: string;
}

const TAX_RATES: Record<string, number> = { '1': 20, '2': 20, '4': 0 };

const OrderCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id);

  // ==================== STATE ====================
  const [orderType, setOrderType] = useState<'normal' | 'contract'>('normal');
  
  // Customer
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerSuggestions, setCustomerSuggestions] = useState<Customer[]>([]);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [loadingCustomer, setLoadingCustomer] = useState(false);

  // Contract & Warehouse
  const [activeContracts, setActiveContracts] = useState<ContractListItem[]>([]);
  const [selectedContract, setSelectedContract] = useState<ContractListItem | null>(null);
  const [customerWarehouses, setCustomerWarehouses] = useState<NebimWarehouse[]>([]);
  const [selectedWarehouseCode, setSelectedWarehouseCode] = useState('');
  
  // Loading States
  const [loadingWarehouses, setLoadingWarehouses] = useState(false);
  const [loadingContracts, setLoadingContracts] = useState(false);

  // Order Details
  const [taxTypeCode, setTaxTypeCode] = useState('4');
  const [currencyCode, setCurrencyCode] = useState('EUR');
  const [orderDate, setOrderDate] = useState(new Date().toISOString().split('T')[0]);
  const [orderNote, setOrderNote] = useState('');

  // Product Search
  const [productSearch, setProductSearch] = useState('');
  const [productSuggestions, setProductSuggestions] = useState<ProductSearchItem[]>([]);
  const [showProductDropdown, setShowProductDropdown] = useState(false);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [orderLines, setOrderLines] = useState<OrderLine[]>([]);

  // Totals
  const [netAmount, setNetAmount] = useState(0);
  const [vatAmount, setVatAmount] = useState(0);
  const [totalAmount, setTotalAmount] = useState(0);

  // Global UI
  const [loadingSubmit, setLoadingSubmit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Refs
  const customerTimeoutRef = useRef<number | null>(null);
  const productTimeoutRef = useRef<number | null>(null);
  const customerDropdownRef = useRef<HTMLDivElement>(null);
  const productDropdownRef = useRef<HTMLDivElement>(null);
  const isProgrammaticChange = useRef(false);

  // ==================== HELPERS ====================
  const formatMoney = (amount: number) => 
    new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);
  
  const resetSelection = () => {
    setSelectedCustomer(null);
    setCustomerSearch('');
    setSelectedContract(null);
    setActiveContracts([]);
    setCustomerWarehouses([]);
    setSelectedWarehouseCode('');
    setOrderLines([]);
    setNetAmount(0);
    setVatAmount(0);
    setTotalAmount(0);
    setProductSearch('');
    setError(null);
  };

  const handleModeChange = (mode: 'normal' | 'contract') => {
    if (orderType !== mode) {
      setOrderType(mode);
      resetSelection();
    }
  };

  // ==================== CLICK OUTSIDE HANDLER ====================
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

  // ==================== CUSTOMER SEARCH ====================
  useEffect(() => {
    if (customerTimeoutRef.current) clearTimeout(customerTimeoutRef.current);
    
    if (customerSearch.length < 2) {
      setCustomerSuggestions([]);
      setShowCustomerDropdown(false);
      setLoadingCustomer(false);
      return;
    }

    setLoadingCustomer(true);
    customerTimeoutRef.current = window.setTimeout(async () => {
      try {
        let customers = [];
        if (orderType === 'normal') {
           const res = await api.get('/api/Customers', { 
             params: { searchTerm: customerSearch, take: 10 } 
           });
           customers = res.data.customers || res.data || [];
        } else {
           const res = await api.get('/api/StoreOrders/search-customers', { 
             params: { search: customerSearch } 
           });
           customers = res.data.map((c: any) => ({
             id: c.currAccCode, 
             currAccCode: c.currAccCode, 
             currAccDescription: c.currAccDescription, 
             creditLimit: c.creditLimit,
             customerType: 0
           }));
        }
        setCustomerSuggestions(customers);
        setShowCustomerDropdown(customers.length > 0);
      } catch (err) {
        console.error("Müşteri arama hatası:", err);
        setCustomerSuggestions([]);
      } finally {
        setLoadingCustomer(false);
      }
    }, 500);
  }, [customerSearch, orderType]);

  // ==================== SELECT CUSTOMER & FETCH DEPENDENCIES ====================
  const handleSelectCustomer = async (customer: Customer) => {
    setSelectedCustomer(customer);
    setCustomerSearch('');
    setShowCustomerDropdown(false);
    setError(null);
    
    // Sözleşmeli modda depo ve sözleşmeleri çek
    if (orderType === 'contract' && customer.currAccCode) {
      // 1. Depoları Çek
      setLoadingWarehouses(true);
      try {
        const res = await api.get(`/api/StoreOrders/customer-warehouses/${customer.currAccCode}`);
        setCustomerWarehouses(res.data);
        if (res.data.length === 1) {
          setSelectedWarehouseCode(res.data[0].warehouseCode);
        }
      } catch (err) {
        console.error("Depo yükleme hatası:", err);
        setError("Müşteri depoları yüklenemedi");
      } finally {
        setLoadingWarehouses(false);
      }

      // 2. Sözleşmeleri Çek
      setLoadingContracts(true);
      try {
        const res = await api.get(`/api/StoreOrders/contracts/${customer.currAccCode}`);
        setActiveContracts(res.data);
      } catch (err) {
        console.error("Sözleşme yükleme hatası:", err);
        setError("Aktif sözleşmeler yüklenemedi");
      } finally {
        setLoadingContracts(false);
      }
    }
  };

  // ==================== PRODUCT SEARCH ====================
  useEffect(() => {
    if (isProgrammaticChange.current) { 
      isProgrammaticChange.current = false; 
      return; 
    }
    
    if (productTimeoutRef.current) clearTimeout(productTimeoutRef.current);
    
    // Contract modunda sözleşme seçili değilse arama yapma
    if (orderType === 'contract' && !selectedContract) {
      setProductSuggestions([]);
      setShowProductDropdown(false);
      return;
    }
    
    // Minimum karakter kontrolü
    if (productSearch.length < 3) { 
      setProductSuggestions([]); 
      setShowProductDropdown(false); 
      return; 
    }

    setLoadingProducts(true);

    productTimeoutRef.current = window.setTimeout(async () => {
      try {
        let items: ProductSearchItem[] = [];

        if (orderType === 'normal') {
           const res = await api.get('/api/Products/search-sp-v2', {
             params: { 
               searchTerm: productSearch, 
               customerCode: selectedCustomer?.currAccCode || '', 
               currencyCode, 
               maxResults: 20 
             }
           });
           items = res.data || [];

        } else if (orderType === 'contract' && selectedContract) {
           const res = await api.get('/api/StoreOrders/contract-products-search', {
             params: { 
                 contractId: selectedContract.id,
                 searchTerm: productSearch 
             }
           });
           
           items = res.data.map((p: any) => ({
             itemCode: p.itemCode,
             itemDescription: p.itemDescription,
             salePrice: p.salePrice,
             docCurrencyCode: currencyCode,
             inventoryQty1: p.stockQty,
             colorCode: p.colorCode || "",
             itemDim1Code: p.itemDim1Code || "",
             hasVariants: p.hasVariants,
             barcode: p.barcode || "",
             unitOfMeasureCode: p.unitOfMeasureCode || "ADET",
             vatRate: p.vatRate || 0,
             imageUrl: p.imageUrl || null
           }));
        }

        setProductSuggestions(items);
        setShowProductDropdown(items.length > 0);

      } catch (err) {
        console.error("Ürün arama hatası:", err);
        setProductSuggestions([]);
        setShowProductDropdown(false);
      } finally {
        setLoadingProducts(false);
      }
    }, 500);

  }, [productSearch, orderType, selectedContract, currencyCode, selectedCustomer]);

  // ==================== ADD PRODUCT TO LIST ====================
  const addProduct = (p: ProductSearchItem) => {
    isProgrammaticChange.current = true;
    setProductSearch('');
    setShowProductDropdown(false);

    const vatRate = TAX_RATES[taxTypeCode] || 0;
    const existingIndex = orderLines.findIndex(l => l.itemCode === p.itemCode);
    
    const price = p.salePrice || 0; 

    if (existingIndex >= 0) {
      const newLines = [...orderLines];
      newLines[existingIndex].qty += 1;
      updateLineTotals(newLines[existingIndex], vatRate);
      setOrderLines(newLines);
      calculateOrderTotals(newLines);
    } else {
      const newLine: OrderLine = {
        id: Math.random().toString(36).substring(7),
        itemCode: p.itemCode,
        barcode: p.barcode,
        itemDescription: p.itemDescription,
        qty: 1,
        unitPrice: price,
        discountRate: 0,
        vatRate: vatRate,
        lineAmount: 0, 
        netAmount: 0, 
        totalAmount: 0,
        colorCode: p.colorCode,
        colorDescription: p.colorDescription,
        itemDim1Code: p.itemDim1Code
      };
      updateLineTotals(newLine, vatRate);
      const newLines = [...orderLines, newLine];
      setOrderLines(newLines);
      calculateOrderTotals(newLines);
    }
  };

  const updateLineTotals = (line: OrderLine, vat: number) => {
    line.lineAmount = line.qty * line.unitPrice;
    line.netAmount = line.lineAmount * (1 - line.discountRate / 100);
    line.totalAmount = line.netAmount * (1 + vat / 100);
  };

  const calculateOrderTotals = (lines: OrderLine[]) => {
    const net = lines.reduce((sum, l) => sum + l.netAmount, 0);
    const vat = lines.reduce((sum, l) => sum + (l.netAmount * l.vatRate / 100), 0);
    setNetAmount(net);
    setVatAmount(vat);
    setTotalAmount(net + vat);
  };

  const handleLineChange = (id: string, field: keyof OrderLine, val: string) => {
     const vat = TAX_RATES[taxTypeCode] || 0;
     const newLines = orderLines.map(line => {
       if (line.id === id) {
         const numVal = parseFloat(val) || 0;
         const updated = { ...line, [field]: numVal };
         updateLineTotals(updated, vat);
         return updated;
       }
       return line;
     });
     setOrderLines(newLines);
     calculateOrderTotals(newLines);
  };

  const removeLine = (id: string) => {
    const newLines = orderLines.filter(l => l.id !== id);
    setOrderLines(newLines);
    calculateOrderTotals(newLines);
  };

  // ==================== SUBMIT ====================
  const handleSubmit = async () => {
    // Validasyonlar
    if (!selectedCustomer) {
      setError("Lütfen bir müşteri seçiniz");
      return;
    }
    
    if (orderType === 'contract' && !selectedWarehouseCode) {
      setError("Lütfen bir depo seçiniz");
      return;
    }
    
    if (orderLines.length === 0) {
      setError("Lütfen en az bir ürün ekleyiniz");
      return;
    }

    setLoadingSubmit(true);
    setError(null);
    
    try {
      const payload = {
        CustomerCode: selectedCustomer.currAccCode, 
        CustomerWarehouseCode: selectedWarehouseCode || "", 
        OrderDate: orderDate, 
        Lines: orderLines.map(l => ({
          Barcode: l.barcode || "", 
          ItemCode: l.itemCode,
          Quantity: l.qty
        }))
      };
     
      console.log("Backend'e giden veri:", payload);

      await api.post('/api/StoreOrders/create-store-order', payload);
      setSuccess(true);
      
      setTimeout(() => {
        navigate('/orders');
      }, 1500);
      
    } catch (err: any) {
      console.error("Sipariş oluşturma hatası:", err);
      setError(err.response?.data?.message || "Sipariş oluşturulurken bir hata oluştu");
    } finally {
      setLoadingSubmit(false);
    }
  };

  // ==================== RENDER ====================
  return (
    <div className="order-page-container">
      {/* HEADER */}
      <div className="page-header">
        <h1 className="page-title">
          {isEditMode ? '📝 Sipariş Düzenle' : '✨ Yeni Sipariş Oluştur'}
        </h1>
        <button className="btn btn-secondary" onClick={() => navigate('/orders')}>
          ← Geri Dön
        </button>
      </div>

      {/* ALERTS */}
      {error && (
        <div className="alert alert-danger">
          ⚠️ {error}
        </div>
      )}
      
      {success && (
        <div className="alert alert-success">
          ✅ Sipariş başarıyla oluşturuldu! Yönlendiriliyorsunuz...
        </div>
      )}

      {/* MODE SELECTION */}
      <div className="mode-switch-container">
        <button 
          className={`mode-btn ${orderType === 'normal' ? 'active' : ''}`}
          onClick={() => handleModeChange('normal')}
        >
          📦 Normal Sipariş
        </button>
        <button 
          className={`mode-btn ${orderType === 'contract' ? 'active' : ''}`}
          onClick={() => handleModeChange('contract')}
        >
          🤝 Sözleşmeli / Mağaza Siparişi
        </button>
      </div>

      {/* 1. CUSTOMER & DETAILS CARD */}
      <div className="card">
        <h3 className="section-title">
          👤 1. Müşteri ve Koşullar
        </h3>
        
        {/* Müşteri Seçilmemişse -> Arama Göster */}
        {!selectedCustomer ? (
           <div className="form-group" ref={customerDropdownRef}>
              <label className="form-label">Müşteri Arama</label>
              <div className="input-loading-wrapper">
                 <input 
                   type="text" 
                   className="form-input" 
                   placeholder={
                     orderType === 'contract' 
                       ? "🔍 Nebim Müşteri Kodu veya Adı yazın..." 
                       : "🔍 Müşteri Kodu, Adı veya Vergi No..."
                   }
                   value={customerSearch}
                   onChange={(e) => setCustomerSearch(e.target.value)}
                   autoFocus
                 />
                 {loadingCustomer && <div className="spinner input-loading-icon"></div>}
              </div>
              
              {showCustomerDropdown && customerSuggestions.length > 0 && (
                <div className="search-dropdown">
                  {customerSuggestions.map(c => (
                    <div 
                      key={c.id} 
                      className="search-item" 
                      onClick={() => handleSelectCustomer(c)}
                    >
                      <div className="search-item-title">
                        {c.currAccCode || c.id}
                      </div>
                      <div className="search-item-subtitle">
                        {c.currAccDescription}
                      </div>
                      {c.creditLimit > 0 && (
                        <div style={{fontSize:'0.75rem', color:'var(--text-secondary)', marginTop:'4px'}}>
                          💳 Kredi Limiti: {formatMoney(c.creditLimit)} TL
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              
              {!loadingCustomer && customerSearch.length >= 2 && customerSuggestions.length === 0 && (
                <div style={{
                  marginTop: '8px', 
                  padding: '12px', 
                  backgroundColor: 'var(--warning-bg)',
                  borderRadius: '8px',
                  fontSize: '0.9rem',
                  color: 'var(--warning-text)'
                }}>
                  ℹ️ Eşleşen müşteri bulunamadı
                </div>
              )}
           </div>
        ) : (
           /* Müşteri Seçilmişse -> INFO CARD Göster */
           <>
             <div className="customer-info-card">
               <div className="customer-avatar">
                  {selectedCustomer.currAccDescription.charAt(0).toUpperCase()}
               </div>
               <div className="customer-details">
                 <h3>{selectedCustomer.currAccDescription}</h3>
                 <p>📋 {selectedCustomer.currAccCode || selectedCustomer.id}</p>
               </div>
               <button 
                 className="btn btn-secondary change-customer-btn" 
                 onClick={resetSelection}
                 type="button"
               >
                 🔄 Müşteriyi Değiştir
               </button>
             </div>

             {/* Sadece Sözleşmeli Moddaysa Depo/Sözleşme Seçimlerini Göster */}
             {orderType === 'contract' && (
               <div className="sub-options-grid">
                 {/* Depo Seçimi */}
                 <div className="form-group">
                    <label className="form-label">
                      🏭 Teslim Alacak Depo
                      {loadingWarehouses && <span className="spinner"></span>}
                    </label>
                    <select 
                      className="form-select" 
                      value={selectedWarehouseCode}
                      onChange={(e) => setSelectedWarehouseCode(e.target.value)}
                      disabled={loadingWarehouses || customerWarehouses.length === 0}
                    >
                      <option value="">-- Depo Seçiniz --</option>
                      {customerWarehouses.map(w => (
                        <option key={w.warehouseCode} value={w.warehouseCode}>
                          {w.warehouseDescription}
                        </option>
                      ))}
                    </select>
                    {customerWarehouses.length === 0 && !loadingWarehouses && (
                      <div style={{fontSize:'0.8rem', color:'var(--text-secondary)', marginTop:'4px'}}>
                        ⚠️ Bu müşteriye tanımlı depo bulunamadı
                      </div>
                    )}
                 </div>

                 {/* Sözleşme Seçimi */}
                 <div className="form-group">
                   <label className="form-label">
                       📄 Aktif Sözleşme
                       {loadingContracts && <span className="spinner"></span>}
                   </label>
                   <select 
                     className="form-select"
                     onChange={(e) => {
                         const c = activeContracts.find(ac => ac.id === e.target.value) || null;
                         setSelectedContract(c);
                         setOrderLines([]); 
                         setProductSearch('');
                     }}
                     disabled={loadingContracts || activeContracts.length === 0}
                   >
                     <option value="">-- Sözleşme Seçiniz --</option>
                     
                     {activeContracts.map(c => {
                         const hasLines = c.contractLines && c.contractLines.length > 0;
                         const firstLine = hasLines ? c.contractLines[0] : null;
                         const groupDesc = firstLine?.productGroupDescription || 'Grup Yok';
                         const modelDesc = firstLine?.modelDescription || 'Model Yok';

                         return (
                           <option key={c.id} value={c.id}>
                             {c.contractNumber} 
                             {hasLines 
                               ? ` - ${groupDesc} / ${modelDesc}`
                               : ' - (Detay Yok)'} 
                           </option>
                         );
                     })}
                   </select>
                   {activeContracts.length === 0 && !loadingContracts && (
                     <div style={{fontSize:'0.8rem', color:'var(--text-secondary)', marginTop:'4px'}}>
                       ⚠️ Bu müşteriye ait aktif sözleşme bulunamadı
                     </div>
                   )}
                 </div>
               </div>
             )}
           </>
        )}

        {/* Ortak Alanlar (Tarih, Para Birimi, Vergi) */}
        {selectedCustomer && (
          <div className="grid-3">
             <div className="form-group">
               <label className="form-label">📅 Sipariş Tarihi</label>
               <input 
                 type="date" 
                 className="form-input" 
                 value={orderDate} 
                 onChange={e => setOrderDate(e.target.value)} 
               />
             </div>
             
             <div className="form-group">
               <label className="form-label">💱 Para Birimi</label>
               <select 
                 className="form-select" 
                 value={currencyCode} 
                 onChange={e => setCurrencyCode(e.target.value)}
               >
                 <option value="EUR">€ EUR - Euro</option>
                 <option value="TRY">₺ TRY - Türk Lirası</option>
                 <option value="USD">$ USD - Amerikan Doları</option>
               </select>
             </div>
             
             <div className="form-group">
               <label className="form-label">🧾 Vergi Tipi</label>
               <select 
                 className="form-select" 
                 value={taxTypeCode} 
                 onChange={e => setTaxTypeCode(e.target.value)}
               >
                 <option value="4">🆓 Muaf (KDV %0)</option>
                 <option value="1">📊 Dahil (KDV %20)</option>
               </select>
             </div>
          </div>
        )}
      </div>

      {/* 2. PRODUCT ENTRY */}
      <div 
        className="card" 
        style={{
          opacity: (!selectedCustomer) ? 0.5 : 1, 
          pointerEvents: (!selectedCustomer) ? 'none' : 'auto'
        }}
      >
        <h3 className="section-title">
          🛍️ 2. Ürün Ekleme
        </h3>
        
        <div className="form-group" ref={productDropdownRef}>
          <div className="input-loading-wrapper">
             <input 
               type="text" 
               className="form-input" 
               placeholder={
                 orderType === 'contract' && !selectedContract
                   ? "⚠️ Önce yukarıdan bir sözleşme seçiniz..."
                   : "🔍 Ürün Kodu, Barkod veya İsim ile ara..."
               }
               value={productSearch}
               onChange={e => setProductSearch(e.target.value)}
               disabled={orderType === 'contract' && !selectedContract}
             />
             {loadingProducts && <div className="spinner input-loading-icon"></div>}
          </div>

          {showProductDropdown && productSuggestions.length > 0 && (
             <div className="search-dropdown">
                {productSuggestions.map((p, i) => (
                   <div 
                     key={i} 
                     className="search-item" 
                     onClick={() => addProduct(p)}
                   >
                      <div className="search-item-title">
                        {p.itemCode}
                        {p.itemDim1Code && (
                          <span style={{
                            marginLeft: '8px',
                            fontSize: '0.75rem',
                            padding: '2px 6px',
                            backgroundColor: 'var(--primary-light)',
                            borderRadius: '4px',
                            color: 'var(--primary-color)'
                          }}>
                            {p.itemDim1Code}
                          </span>
                        )}
                      </div>
                      
                      <div className="search-item-subtitle">
                        {p.itemDescription}
                      </div>
                      
                      <div style={{
                        fontSize:'0.8rem', 
                        color:'var(--text-secondary)', 
                        display:'flex', 
                        gap:'12px',
                        marginTop: '6px'
                      }}>
                         <span>📦 Stok: {p.inventoryQty1}</span>
                         <span>💰 {formatMoney(p.salePrice)} {p.docCurrencyCode}</span>
                      </div>
                   </div>
                ))}
             </div>
          )}
          
          {!loadingProducts && productSearch.length >= 3 && productSuggestions.length === 0 && (
            <div style={{
              marginTop: '8px',
              padding: '12px',
              backgroundColor: 'var(--warning-bg)',
              borderRadius: '8px',
              fontSize: '0.9rem',
              color: 'var(--warning-text)'
            }}>
              ℹ️ Eşleşen ürün bulunamadı
            </div>
          )}
        </div>
      </div>

      {/* 3. ORDER GRID */}
      {orderLines.length > 0 && (
        <div className="card">
           <h3 className="section-title">
             📋 3. Sipariş Detayları ({orderLines.length} Ürün)
           </h3>
           
           <div className="order-table-container">
             <table className="order-table">
               <thead>
                 <tr>
                   <th>Ürün Kodu</th>
                   <th>Açıklama</th>
                   <th>Miktar</th>
                   <th>Birim Fiyat</th>
                   <th>Toplam</th>
                   <th>İşlem</th>
                 </tr>
               </thead>
               <tbody>
                 {orderLines.map(line => (
                   <tr key={line.id}>
                     <td>
                       <strong style={{color: 'var(--primary-color)'}}>
                         {line.itemCode}
                       </strong>
                     </td>
                     <td>
                        <div>{line.itemDescription}</div>
                        {line.itemDim1Code && (
                          <div style={{
                            fontSize:'0.8rem', 
                            color:'var(--text-secondary)',
                            marginTop: '4px'
                          }}>
                            📏 Beden: {line.itemDim1Code}
                          </div>
                        )}
                     </td>
                     <td>
                       <input 
                         type="number" 
                         className="table-input" 
                         value={line.qty} 
                         onChange={e => handleLineChange(line.id, 'qty', e.target.value)}
                         min="1"
                       />
                     </td>
                     <td>
                       <input 
                         type="number" 
                         className="table-input" 
                         value={line.unitPrice} 
                         onChange={e => handleLineChange(line.id, 'unitPrice', e.target.value)}
                         min="0"
                         step="0.01"
                       />
                     </td>
                     <td>
                       <strong style={{color: 'var(--text-primary)'}}>
                         {formatMoney(line.totalAmount)} {currencyCode}
                       </strong>
                     </td>
                     <td>
                       <button 
                         className="btn btn-danger-outline" 
                         onClick={() => removeLine(line.id)}
                         type="button"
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
           <div className="totals-section">
              <div className="total-row">
                <span>Ara Toplam:</span> 
                <span>{formatMoney(netAmount)} {currencyCode}</span>
              </div>
              <div className="total-row">
                <span>KDV (%{TAX_RATES[taxTypeCode] || 0}):</span> 
                <span>{formatMoney(vatAmount)} {currencyCode}</span>
              </div>
              <div className="total-row grand-total">
                <span>💰 GENEL TOPLAM:</span> 
                <span>{formatMoney(totalAmount)} {currencyCode}</span>
              </div>
           </div>

           {/* SUBMIT BUTTON */}
           <div style={{marginTop:24, textAlign:'right'}}>
              <button 
                className="btn btn-primary" 
                onClick={handleSubmit} 
                disabled={loadingSubmit}
                type="button"
              >
                 {loadingSubmit ? (
                   <> 
                     <span className="spinner" style={{
                       borderColor:'rgba(255,255,255,0.3)', 
                       borderTopColor:'white'
                     }}></span> 
                     Kaydediliyor... 
                   </> 
                 ) : (
                   <>✅ Siparişi Tamamla</>
                 )}
              </button>
           </div>
        </div>
      )}
      
      {/* BOS STATE - Henüz ürün eklenmemişse */}
      {selectedCustomer && orderLines.length === 0 && (
        <div style={{
          textAlign: 'center',
          padding: '48px 24px',
          color: 'var(--text-secondary)'
        }}>
          <div style={{fontSize: '3rem', marginBottom: '16px'}}>📦</div>
          <h3 style={{marginBottom: '8px', color: 'var(--text-primary)'}}>
            Henüz ürün eklenmedi
          </h3>
          <p>
            Yukarıdaki arama kutusundan ürün ekleyerek siparişinizi oluşturmaya başlayın
          </p>
        </div>
      )}
    </div>
  );
};

export default OrderCreatePage;