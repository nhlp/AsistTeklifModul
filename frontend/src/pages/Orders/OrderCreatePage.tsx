import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api from '../../api/apiClient';
import { contractApi, ContractDetailDto } from '../../api/contractApi';
import { getTodayLocalDate } from '../../utils/dateUtils';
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
  status: number; // 0:Draft, 1:Pending, 2:Active, 3:Completed, 4:Cancelled, 5:Revised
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
  const [selectedContractDetail, setSelectedContractDetail] = useState<ContractDetailDto | null>(null);
  const [customerWarehouses, setCustomerWarehouses] = useState<NebimWarehouse[]>([]);
  const [selectedWarehouseCode, setSelectedWarehouseCode] = useState('');

  // Loading States
  const [loadingWarehouses, setLoadingWarehouses] = useState(false);
  const [loadingContracts, setLoadingContracts] = useState(false);

  // Order Details
  const [taxTypeCode, setTaxTypeCode] = useState('1');
  const [currencyCode, setCurrencyCode] = useState('EUR');
  const [orderDate, setOrderDate] = useState(getTodayLocalDate());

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
  const [isContractLinesExpanded, setIsContractLinesExpanded] = useState(false);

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
    setSelectedContractDetail(null);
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

  // Load contract details when contract is selected
  useEffect(() => {
    const loadContractDetails = async () => {
      if (selectedContract?.id) {
        try {
          const details = await contractApi.getById(selectedContract.id);
          setSelectedContractDetail(details);
          // Sözleşme bilgilerinden para birimi ve vergi tipini otomatik doldur
          if (details.currencyCode) setCurrencyCode(details.currencyCode);
          if (details.taxTypeCode) setTaxTypeCode(details.taxTypeCode);

          setIsContractLinesExpanded(false); // Start collapsed
        } catch (error) {
          console.error("Contract details error:", error);
        }
      } else {
        setSelectedContractDetail(null);
        setIsContractLinesExpanded(false);
      }
    };
    loadContractDetails();
  }, [selectedContract]);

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
            productGroupCode: p.productGroupCode,
            modelCode: p.modelCode,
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

    // FİYAT BELİRLEME MANTIĞI:
    // Eğer sözleşmeli sipariş ise ve ürünün grubu/modeli sözleşmede varsa, sözleşme fiyatını kullan
    let price = p.salePrice || 0;

    if (orderType === 'contract' && selectedContractDetail) {
      const matchedLine = selectedContractDetail.contractLines.find(line =>
        line.productGroupCode === p.productGroupCode &&
        line.modelCode === p.modelCode
      );

      if (matchedLine) {
        if (matchedLine) {
          // Effective net price per unit (Net Amount includes discounts)
          // This ensures the price matches the "Net Price" shown in the summary table
          price = matchedLine.qty > 0 ? (matchedLine.netAmount / matchedLine.qty) : matchedLine.unitPrice;
        }
      }
    }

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
        ContractId: selectedContract?.id,
        ContractNumber: selectedContract?.contractNumber,
        Lines: orderLines.map(l => ({
          Barcode: l.barcode || "",
          ItemCode: l.itemCode,
          ItemDescription: l.itemDescription,
          Quantity: l.qty,
          UnitPrice: l.unitPrice,
          ColorCode: l.colorCode,
          ColorDescription: l.colorDescription,
          ItemDim1Code: l.itemDim1Code,
          LotCode: l.lotCode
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
                    {activeContracts.map(c => {
                      // ENUM: Active=0, Pending=1, Cancelled=2, Completed=3, Expired=4
                      const statusText = c.status === 1 ? '(Bekliyor)' : c.status === 2 ? '(İptal)' : c.status === 0 ? '(Aktif)' : c.status === 4 ? '(Süresi Doldu)' : '';
                      const style = c.status === 1 || c.status === 2 || c.status === 4 ? { color: 'red' } : {};
                      return (
                        <option key={c.id} value={c.id} style={style}>
                          {c.contractNumber} {statusText}
                        </option>
                      );
                    })}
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

      {/* CONTRACT LINES SUMMARY - Show contract line details when contract is selected */}
      {orderType === 'contract' && selectedContractDetail && selectedContractDetail.contractLines.length > 0 && (
        <div className="card" style={{ background: 'var(--bg-card)', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', border: '1px solid var(--border-color)' }}>
          <div style={{ padding: '20px' }}>
            <div
              onClick={() => setIsContractLinesExpanded(!isContractLinesExpanded)}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: isContractLinesExpanded ? '20px' : '0',
                cursor: 'pointer',
                userSelect: 'none',
                transition: 'margin-bottom 0.2s'
              }}
            >
              <h3 className="section-title" style={{ margin: 0, fontSize: '18px', fontWeight: 'bold' }}>
                📋 Sözleşme Satırları Özeti
              </h3>
              <div style={{
                background: 'var(--bg-page)',
                border: '1px solid var(--border-color)',
                padding: '4px 12px',
                borderRadius: '20px',
                fontSize: '14px',
                fontWeight: 'bold',
                color: 'var(--text-secondary)'
              }}>
                {selectedContractDetail.contractLines.length} Kalem {isContractLinesExpanded ? '▲' : '▼'}
              </div>
            </div>

            {isContractLinesExpanded && (


              <div style={{ overflowX: 'auto', borderRadius: '8px' }}>
                <table style={{
                  width: '100%',
                  borderCollapse: 'separate',
                  borderSpacing: '0',
                  background: 'white',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                }}>
                  <thead>
                    <tr style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
                      <th style={{ padding: '12px', textAlign: 'left', color: 'white', fontWeight: 'bold', fontSize: '13px' }}>#</th>
                      <th style={{ padding: '12px', textAlign: 'left', color: 'white', fontWeight: 'bold', fontSize: '13px' }}>Ürün Bilgisi</th>
                      <th style={{ padding: '12px', textAlign: 'center', color: 'white', fontWeight: 'bold', fontSize: '13px' }}>Miktar</th>
                      <th style={{ padding: '12px', textAlign: 'center', color: 'white', fontWeight: 'bold', fontSize: '13px' }}>Kullanılan</th>
                      <th style={{ padding: '12px', textAlign: 'center', color: 'white', fontWeight: 'bold', fontSize: '13px' }}>Kalan</th>
                      <th style={{ padding: '12px', textAlign: 'right', color: 'white', fontWeight: 'bold', fontSize: '13px' }}>Net Fiyat</th>
                      <th style={{ padding: '12px', textAlign: 'right', color: 'white', fontWeight: 'bold', fontSize: '13px' }}>Toplam</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedContractDetail.contractLines.map((line, index) => (
                      <tr key={line.id} style={{
                        background: index % 2 === 0 ? '#f8f9fa' : 'white',
                        transition: 'all 0.2s ease',
                        cursor: 'default'
                      }}
                        onMouseEnter={(e) => e.currentTarget.style.background = '#e3f2fd'}
                        onMouseLeave={(e) => e.currentTarget.style.background = index % 2 === 0 ? '#f8f9fa' : 'white'}
                      >
                        <td style={{ padding: '12px', color: '#667eea', fontWeight: 'bold', fontSize: '14px' }}>
                          {line.lineNumber}
                        </td>
                        <td style={{ padding: '12px' }}>
                          <div style={{ fontWeight: 'bold', color: '#2c3e50', fontSize: '14px', marginBottom: '4px' }}>
                            {line.productGroupDescription}
                          </div>
                          <div style={{ color: '#7f8c8d', fontSize: '12px' }}>
                            {line.modelDescription}
                          </div>
                        </td>
                        <td style={{ padding: '12px', textAlign: 'center' }}>
                          <span style={{
                            background: '#e3f2fd',
                            color: '#1976d2',
                            padding: '4px 12px',
                            borderRadius: '12px',
                            fontWeight: 'bold',
                            fontSize: '13px'
                          }}>
                            {line.qty}
                          </span>
                        </td>
                        <td style={{ padding: '12px', textAlign: 'center' }}>
                          <span style={{
                            background: line.usedQty > 0 ? '#fff3e0' : '#f5f5f5',
                            color: line.usedQty > 0 ? '#e65100' : '#9e9e9e',
                            padding: '4px 12px',
                            borderRadius: '12px',
                            fontWeight: 'bold',
                            fontSize: '13px'
                          }}>
                            {line.usedQty}
                          </span>
                        </td>
                        <td style={{ padding: '12px', textAlign: 'center' }}>
                          <span style={{
                            background: line.remainingQty > 0 ? '#e8f5e9' : '#ffebee',
                            color: line.remainingQty > 0 ? '#2e7d32' : '#c62828',
                            padding: '4px 12px',
                            borderRadius: '12px',
                            fontWeight: 'bold',
                            fontSize: '13px'
                          }}>
                            {line.remainingQty}
                          </span>
                        </td>
                        <td style={{ padding: '12px', textAlign: 'right', color: '#2c3e50', fontSize: '13px' }}>
                          {formatMoney(line.qty > 0 ? line.netAmount / line.qty : 0)} {selectedContractDetail.currencyCode}
                        </td>
                        <td style={{ padding: '12px', textAlign: 'right', fontWeight: 'bold', color: '#27ae60', fontSize: '14px' }}>
                          {formatMoney(line.totalAmount)} {selectedContractDetail.currencyCode}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
                      <td colSpan={6} style={{ padding: '12px', textAlign: 'right', color: 'white', fontWeight: 'bold', fontSize: '14px' }}>
                        GENEL TOPLAM:
                      </td>
                      <td style={{ padding: '12px', textAlign: 'right', color: 'white', fontWeight: 'bold', fontSize: '16px' }}>
                        {formatMoney(selectedContractDetail.totalAmount)} {selectedContractDetail.currencyCode}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>

          {/* Additional Info Bar */}
          {isContractLinesExpanded && (
            <div style={{
              marginTop: '16px',
              display: 'flex',
              gap: '12px',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              padding: '12px',
              background: 'rgba(255,255,255,0.15)',
              borderRadius: '8px',
              backdropFilter: 'blur(10px)'
            }}>
              <div style={{ fontSize: '13px' }}>
                <span style={{ opacity: 0.9 }}>📦 Net Tutar: </span>
                <span style={{ fontWeight: 'bold' }}>{formatMoney(selectedContractDetail.netAmount)} {selectedContractDetail.currencyCode}</span>
              </div>
              <div style={{ fontSize: '13px' }}>
                <span style={{ opacity: 0.9 }}>💰 KDV: </span>
                <span style={{ fontWeight: 'bold' }}>{formatMoney(selectedContractDetail.vatAmount)} {selectedContractDetail.currencyCode}</span>
              </div>
              <div style={{ fontSize: '13px' }}>
                <span style={{ opacity: 0.9 }}>🎯 İskonto: </span>
                <span style={{ fontWeight: 'bold' }}>{formatMoney(selectedContractDetail.discountAmount)} {selectedContractDetail.currencyCode}</span>
              </div>
            </div>
          )}
        </div>
      )}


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
                  <div className="search-item-meta">
                    <span>📦 {p.inventoryQty1}</span>
                    <span>💰 {formatMoney(
                      (orderType === 'contract' && selectedContractDetail)
                        ? (() => {
                          const l = selectedContractDetail.contractLines.find(l => l.productGroupCode === p.productGroupCode && l.modelCode === p.modelCode);
                          return l ? (l.qty > 0 ? l.netAmount / l.qty : l.unitPrice) : p.salePrice;
                        })()
                        : p.salePrice
                    )} {p.docCurrencyCode}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. ORDER LINES */}
      {
        orderLines.length > 0 && (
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
                      <td><input type="number" className="table-input" value={line.unitPrice} onChange={e => handleLineChange(line.id, 'unitPrice', e.target.value)} min="0" step="0.01" disabled={orderType === 'contract'} /></td>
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
        )
      }
    </div >
  );
};

export default OrderCreatePage;