import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api from '../../api/apiClient';
import { contractApi } from '../../api/contractApi';
import './OrderCreatePage.css';

// ==================== INTERFACES (Aynen korundu) ====================
interface Customer {
  id: string;
  currAccCode?: string;
  currAccDescription: string;
  customerType: number;
  creditLimit: number;
  isProspect?: boolean;
  prospectCode?: string;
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
  const [searchParams] = useSearchParams();
  const contractIdParam = searchParams.get('contractId');
  const isEditMode = Boolean(id);
  const isContractModeInit = useRef(false);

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
  const [taxTypeCode, setTaxTypeCode] = useState('1');
  const [currencyCode, setCurrencyCode] = useState('EUR');
  const [orderDate, setOrderDate] = useState(new Date().toISOString().split('T')[0]);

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

  // ==================== CUSTOMER SEARCH (GÜNCELLENDİ) ====================
  useEffect(() => {
    if (customerTimeoutRef.current) clearTimeout(customerTimeoutRef.current);

    if (customerSearch.length < 3) {
      setCustomerSuggestions([]);
      setShowCustomerDropdown(false);
      setLoadingCustomer(false);
      return;
    }

    setLoadingCustomer(true);
    customerTimeoutRef.current = window.setTimeout(async () => {
      try {
        // İSTEK: Hybrid arama API'sini kullan (Isolated Controller)
        const res = await api.get('/api/CustomerSearch/hybrid', {
          params: { search: customerSearch }
        });

        const customers = (res.data.customers || res.data || []).map((c: any) => ({
          id: c.currAccCode || c.id,
          currAccCode: c.currAccCode,
          currAccDescription: c.currAccDescription,
          creditLimit: c.creditLimit || 0,
          customerType: c.customerType || 0,
          isProspect: c.isProspect,
          prospectCode: c.prospectCode
        }));

        setCustomerSuggestions(customers);
        setShowCustomerDropdown(customers.length > 0);
      } catch (err) {
        console.error("Müşteri arama hatası:", err);
        setCustomerSuggestions([]);
      } finally {
        setLoadingCustomer(false);
      }
    }, 500);

  }, [customerSearch]); // orderType dependency kaldırıldı çünkü her iki modda da aynı API

  // ==================== CONTRACT INIT LOGIC ====================
  useEffect(() => {
    if (contractIdParam && !isContractModeInit.current && !isEditMode) {
      isContractModeInit.current = true;
      setOrderType('contract');

      const initContractOrder = async () => {
        try {
          const contractDetail = await contractApi.getById(contractIdParam);
          if (!contractDetail?.customerCode) return;

          // Müşteriyi bul
          const res = await api.get('/api/CustomerSearch/hybrid', {
            params: { search: contractDetail.customerCode }
          });
          const customers = res.data.customers || res.data || [];
          const customerData = customers.find((c: any) => c.currAccCode === contractDetail.customerCode) || customers[0];

          if (customerData) {
            const customer: Customer = {
              id: customerData.currAccCode || customerData.id,
              currAccCode: customerData.currAccCode,
              currAccDescription: customerData.currAccDescription,
              creditLimit: customerData.creditLimit || 0,
              customerType: customerData.customerType || 0,
              isProspect: customerData.isProspect,
              prospectCode: customerData.prospectCode
            };
            await handleSelectCustomer(customer);

            // MANULLY FETCH CONTRACTS (State update batching workaround)
            // handleSelectCustomer sees stale orderType ('normal') here, so we fetch contracts manually.
            try {
              setLoadingContracts(true);
              const contractRes = await api.get(`/api/StoreOrders/contracts/${customer.currAccCode}`);
              setActiveContracts(contractRes.data);
            } catch (e) {
              console.error("Auto-fetch contracts error:", e);
            } finally {
              setLoadingContracts(false);
            }
          }
        } catch (error) {
          console.error("Contract init error:", error);
          setError("Sözleşme bilgileri yüklenirken hata oluştu.");
        }
      };
      initContractOrder();
    }
  }, [contractIdParam, isEditMode]);

  // Contract seçimi: ActiveContracts yüklendikten sonra
  useEffect(() => {
    if (contractIdParam && activeContracts.length > 0 && !selectedContract) {
      const target = activeContracts.find(c => c.id === contractIdParam);
      if (target) {
        setSelectedContract(target);
      }
    }
  }, [activeContracts, contractIdParam, selectedContract]);

  // ==================== SELECT CUSTOMER ====================
  const handleSelectCustomer = async (customer: Customer) => {
    setSelectedCustomer(customer);
    setCustomerSearch('');
    setShowCustomerDropdown(false);
    setError(null);

    // Her durumda depoları çek (Backend zorunlu kılıyor)
    if (customer.currAccCode) {
      setLoadingWarehouses(true);
      try {
        const res = await api.get(`/api/StoreOrders/customer-warehouses/${customer.currAccCode}`);
        setCustomerWarehouses(res.data);
        if (res.data.length === 1) setSelectedWarehouseCode(res.data[0].warehouseCode);
      } catch (err) {
        console.error("Depo hatası:", err);
        setError("Müşteri depoları yüklenemedi");
      } finally { setLoadingWarehouses(false); }
    }

    // Contract modunda ek verileri çek
    if (orderType === 'contract' && customer.currAccCode) {
      setLoadingContracts(true);
      try {
        const res = await api.get(`/api/StoreOrders/contracts/${customer.currAccCode}`);
        setActiveContracts(res.data);
      } catch (err) {
        console.error("Sözleşme hatası:", err);
        setError("Aktif sözleşmeler yüklenemedi");
      } finally { setLoadingContracts(false); }
    }
  };

  // ==================== PRODUCT SEARCH ====================
  useEffect(() => {
    if (isProgrammaticChange.current) {
      isProgrammaticChange.current = false;
      return;
    }

    if (productTimeoutRef.current) clearTimeout(productTimeoutRef.current);

    if (orderType === 'contract' && !selectedContract) {
      setProductSuggestions([]); setShowProductDropdown(false); return;
    }

    if (productSearch.length < 3) {
      setProductSuggestions([]); setShowProductDropdown(false); return;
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
            params: { contractId: selectedContract.id, searchTerm: productSearch }
          });

          items = res.data.map((p: any) => ({
            itemCode: p.itemCode,
            itemDescription: p.itemDescription,
            salePrice: p.salePrice,
            docCurrencyCode: currencyCode,
            inventoryQty1: p.stockQty,
            colorCode: p.colorCode || "",
            itemDim1Code: p.itemDim1Code || "",
            barcode: p.barcode || "",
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

  // ==================== ORDER LINE LOGIC ====================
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
    if (!selectedCustomer) { setError("Lütfen bir müşteri seçiniz"); return; }
    if (!selectedWarehouseCode) { setError("Lütfen bir depo seçiniz"); return; } // Zorunlu
    if (orderLines.length === 0) { setError("Lütfen en az bir ürün ekleyiniz"); return; }

    setLoadingSubmit(true);
    setError(null);

    try {
      const payload = {
        CustomerCode: selectedCustomer.currAccCode,
        CustomerName: selectedCustomer.currAccDescription,
        CustomerWarehouseCode: selectedWarehouseCode || "",
        OrderDate: orderDate,
        TaxTypeCode: taxTypeCode,
        CurrencyCode: currencyCode,
        Lines: orderLines.map(l => ({
          Barcode: l.barcode || "",
          ItemCode: l.itemCode,
          ItemDescription: l.itemDescription,
          Quantity: l.qty,
          UnitPrice: l.unitPrice
        }))
      };

      await api.post('/api/StoreOrders/create-store-order', payload);
      setSuccess(true);
      setTimeout(() => navigate('/orders'), 1500);

    } catch (err: any) {
      console.error("Sipariş hatası:", err);
      setError(err.response?.data?.message || "Sipariş oluşturulamadı");
    } finally {
      setLoadingSubmit(false);
    }
  };

  return (
    <div className="order-page-container">
      {/* HEADER */}
      <div className="page-header">
        <h1 className="page-title">{isEditMode ? '📝 Sipariş Düzenle' : '➕ Yeni Sipariş Oluştur'}</h1>
        <button className="btn btn-secondary" onClick={() => navigate('/orders')}>← Geri Dön</button>
      </div>

      {error && <div className="alert alert-danger">⚠️ {error}</div>}
      {success && <div className="alert alert-success">✅ Sipariş başarıyla oluşturuldu!</div>}

      {/* MODE SELECTION */}
      <div className="mode-switch-container">
        <button className={`mode-btn ${orderType === 'normal' ? 'active' : ''}`} onClick={() => handleModeChange('normal')}>📦 Normal Sipariş</button>
        <button className={`mode-btn ${orderType === 'contract' ? 'active' : ''}`} onClick={() => handleModeChange('contract')}>🤝 Sözleşmeli Sipariş</button>
      </div>

      {/* 1. CUSTOMER & DETAILS */}
      <div className="card">
        <h3 className="section-title">👤 1. Müşteri ve Koşullar</h3>

        {!selectedCustomer ? (
          <div className="form-group" ref={customerDropdownRef}>
            <label className="form-label">Müşteri Arama </label>
            <div className="input-loading-wrapper">
              <input type="text" className="form-input" placeholder="🔍 Müşteri Kodu veya Adı..." value={customerSearch} onChange={(e) => setCustomerSearch(e.target.value)} autoFocus />
              {loadingCustomer && <div className="spinner input-loading-icon"></div>}
            </div>

            {showCustomerDropdown && customerSuggestions.length > 0 && (
              <div className="search-dropdown">
                {customerSuggestions.map(c => (
                  <div key={c.id} className="search-item" onClick={() => handleSelectCustomer(c)}>
                    <div className="search-item-title">{c.currAccCode || c.id}</div>
                    <div className="search-item-subtitle">{c.currAccDescription}</div>
                    {c.creditLimit > 0 && <div className="search-item-meta">💳 Limit: {formatMoney(c.creditLimit)}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="customer-info-card">
              <div className="customer-avatar">{selectedCustomer.currAccDescription.charAt(0)}</div>
              <div className="customer-details">
                <h3>{selectedCustomer.currAccDescription}</h3>
                <p>📋 {selectedCustomer.currAccCode}</p>
              </div>
              <button className="btn btn-secondary change-customer-btn" onClick={resetSelection}>🔄 Değiştir</button>
            </div>

            <div className="sub-options-grid">
              <div className="form-group">
                <label className="form-label">🏭 Depo {loadingWarehouses && <span className="spinner"></span>}</label>
                <select className="form-select" value={selectedWarehouseCode} onChange={(e) => setSelectedWarehouseCode(e.target.value)} disabled={loadingWarehouses || customerWarehouses.length === 0}>
                  <option value="">-- Depo Seçiniz --</option>
                  {customerWarehouses.map(w => <option key={w.warehouseCode} value={w.warehouseCode}>{w.warehouseDescription}</option>)}
                </select>
              </div>

              {orderType === 'contract' && (
                <div className="form-group">
                  <label className="form-label">📄 Sözleşme {loadingContracts && <span className="spinner"></span>}</label>
                  <select className="form-select" value={selectedContract?.id || ''} onChange={(e) => {
                    const c = activeContracts.find(ac => ac.id === e.target.value) || null;
                    setSelectedContract(c); setOrderLines([]); setProductSearch('');
                  }} disabled={loadingContracts || activeContracts.length === 0}>
                    <option value="">-- Sözleşme Seçiniz --</option>
                    {activeContracts.map(c => <option key={c.id} value={c.id}>{c.contractNumber}</option>)}
                  </select>
                </div>
              )}
            </div>
          </>
        )}

        {selectedCustomer && (
          <div className="grid-3">
            <div className="form-group">
              <label className="form-label">📅 Tarih</label>
              <input type="date" className="form-input" value={orderDate} onChange={e => setOrderDate(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">💱 Para Birimi</label>
              <select className="form-select" value={currencyCode} onChange={e => setCurrencyCode(e.target.value)}>
                <option value="EUR">€ EUR</option><option value="TRY">₺ TRY</option><option value="USD">$ USD</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">🧾 Vergi</label>
              <select className="form-select" value={taxTypeCode} onChange={e => setTaxTypeCode(e.target.value)}>
                <option value="4">Muaf (%0)</option><option value="1">Dahil (%20)</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* 2. PRODUCT SEARCH */}
      <div className={`card ${!selectedCustomer ? 'disabled' : ''}`}>
        <h3 className="section-title">🛍️ 2. Ürün Ekleme</h3>
        <div className="form-group" ref={productDropdownRef}>
          <div className="input-loading-wrapper">
            <input type="text" className="form-input" placeholder={orderType === 'contract' && !selectedContract ? "⚠️ Önce sözleşme seçiniz..." : "🔍 Ürün ara..."} value={productSearch} onChange={e => setProductSearch(e.target.value)} disabled={orderType === 'contract' && !selectedContract} />
            {loadingProducts && <div className="spinner input-loading-icon"></div>}
          </div>
          {showProductDropdown && productSuggestions.length > 0 && (
            <div className="search-dropdown">
              {productSuggestions.map((p, i) => (
                <div key={i} className="search-item" onClick={() => addProduct(p)}>
                  <div className="search-item-title">{p.itemCode} <span className="badge">{p.itemDim1Code}</span></div>
                  <div className="search-item-subtitle">{p.itemDescription}</div>
                  <div className="search-item-meta"><span>📦 {p.inventoryQty1}</span><span>💰 {formatMoney(p.salePrice)} {p.docCurrencyCode}</span></div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. ORDER LINES */}
      {orderLines.length > 0 && (
        <div className="card">
          <h3 className="section-title">📋 3. Detaylar ({orderLines.length})</h3>
          <div className="order-table-wrapper"> {/* Responsive Wrapper */}
            <table className="order-table">
              <thead>
                <tr>
                  <th>Kod</th>
                  <th>Açıklama</th>
                  <th style={{ width: '80px' }}>Miktar</th>
                  <th style={{ width: '100px' }}>Fiyat</th>
                  <th>Toplam</th>
                  <th style={{ width: '50px' }}></th>
                </tr>
              </thead>
              <tbody>
                {orderLines.map(line => (
                  <tr key={line.id}>
                    <td><strong className="text-primary">{line.itemCode}</strong></td>
                    <td>
                      <div className="line-desc">{line.itemDescription}</div>
                      {line.itemDim1Code && <div className="line-meta">📏 {line.itemDim1Code}</div>}
                    </td>
                    <td><input type="number" className="table-input" value={line.qty} onChange={e => handleLineChange(line.id, 'qty', e.target.value)} min="1" /></td>
                    <td><input type="number" className="table-input" value={line.unitPrice} onChange={e => handleLineChange(line.id, 'unitPrice', e.target.value)} min="0" step="0.01" /></td>
                    <td><strong>{formatMoney(line.totalAmount)}</strong></td>
                    <td><button className="btn-icon-danger" onClick={() => removeLine(line.id)}>🗑️</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="totals-section">
            <div className="total-row"><span>Ara Toplam:</span><span>{formatMoney(netAmount)} {currencyCode}</span></div>
            <div className="total-row"><span>KDV:</span><span>{formatMoney(vatAmount)} {currencyCode}</span></div>
            <div className="total-row grand-total"><span>GENEL TOPLAM:</span><span>{formatMoney(totalAmount)} {currencyCode}</span></div>
          </div>

          <div className="actions-footer">
            <button className="btn btn-primary" onClick={handleSubmit} disabled={loadingSubmit}>
              {loadingSubmit ? 'Kaydediliyor...' : '✅ Siparişi Tamamla'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrderCreatePage;