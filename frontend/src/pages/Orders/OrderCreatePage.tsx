// src/pages/Orders/OrderCreatePage.tsx
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api/apiClient';
import { contractApi } from '../../api/contractApi';

// ==================== INTERFACES ====================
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
  itemDim2Code?: string;
  barcode: string;
  lotCode?: string;
  lotQty1?: number;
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

// ==================== KDV ORANLARI ====================
const TAX_RATES: Record<string, number> = {
  '1': 20, // Dahil
  '2': 20, // Hariç
  '4': 0   // Muaf
};

const OrderCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id);

  // ==================== STATE ====================
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerSuggestions, setCustomerSuggestions] = useState<Customer[]>([]);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const [taxTypeCode, setTaxTypeCode] = useState('4'); // Default: Muaf
  const [currencyCode, setCurrencyCode] = useState('EUR');
  const [orderDate, setOrderDate] = useState(new Date().toISOString().split('T')[0]);
  const [deliveryDate, setDeliveryDate] = useState('');
  const [shipmentMethod, setShipmentMethod] = useState('2');
  const [deliveryCompanyCode, setDeliveryCompanyCode] = useState('ARAS');
  const [orderNote, setOrderNote] = useState('');

  const [barcodeSearch, setBarcodeSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [productSuggestions, setProductSuggestions] = useState<ProductSearchItem[]>([]);
  const [showProductDropdown, setShowProductDropdown] = useState(false);
  const [loadingProducts, setLoadingProducts] = useState(false); // ✅ YENİ

  const [orderLines, setOrderLines] = useState<OrderLine[]>([]);

  const [grossAmount, setGrossAmount] = useState(0);
  const [netAmount, setNetAmount] = useState(0);
  const [vatAmount, setVatAmount] = useState(0);
  const [totalAmount, setTotalAmount] = useState(0);

  const [loading, setLoading] = useState(false);
  const [loadingOrder, setLoadingOrder] = useState(isEditMode);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [contractId, setContractId] = useState<string | null>(null);
  const [contractNumber, setContractNumber] = useState<string | null>(null);
  // ==================== REFS ====================
  const customerTimeoutRef = useRef<number | null>(null);
  const productTimeoutRef = useRef<number | null>(null);
  const customerDropdownRef = useRef<HTMLDivElement>(null);
  const productDropdownRef = useRef<HTMLDivElement>(null);
  const isProgrammaticChange = useRef(false);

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
    if (!dateString) return null;
    return `${dateString}T12:00:00.000Z`;
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(price);
  };

  const getStockStatus = (stock: number) => {
    if (stock > 10) return { text: 'Stokta Var', color: '#2e7d32', bg: '#e8f5e9' };
    if (stock > 0) return { text: 'Az Stok', color: '#ef6c00', bg: '#fff3e0' };
    return { text: 'Stokta Yok', color: '#c62828', bg: '#ffebee' };
  };

  // ==================== ORDER LOADING (EDIT MODE) ====================
  const loadOrderForEdit = async (orderId: string) => {
    setLoadingOrder(true);
    try {
      const response = await api.get(`/api/Orders/${orderId}`);
      const order = response.data;

      setSelectedCustomer({
        id: order.customerId,
        currAccCode: order.customerCode,
        currAccDescription: order.customerName,
        customerType: 0,
        creditLimit: 0,
      });

      setOrderDate(formatDateForInput(order.orderDate));
      setDeliveryDate(order.deliveryDate ? formatDateForInput(order.deliveryDate) : '');
      setTaxTypeCode(order.taxTypeCode);
      setCurrencyCode(order.currencyCode);
      setShipmentMethod(order.shipmentMethod.toString());
      setDeliveryCompanyCode(order.deliveryCompanyCode || 'ARAS');
      setOrderNote(order.description || '');

      const lines: OrderLine[] = order.orderLines.map((line: any) => ({
        id: line.id || Math.random().toString(36).substr(2, 9),
        itemCode: line.itemCode,
        itemDescription: line.itemDescription,
        colorCode: line.colorCode,
        colorDescription: line.colorDescription,
        itemDim1Code: line.itemDim1Code,
        barcode: line.barcode,
        lotCode: line.lotCode,
        lotQty: line.lotQty || 1,
        qty: line.qty,
        unitPrice: line.unitPrice,
        discountRate: line.discountRate,
        vatRate: line.vatRate,
        lineAmount: line.qty * line.unitPrice,
        netAmount: (line.qty * line.unitPrice) * (1 - line.discountRate / 100),
        totalAmount: ((line.qty * line.unitPrice) * (1 - line.discountRate / 100)) * (1 + line.vatRate / 100)
      }));

      setOrderLines(lines);
      calculateTotals(lines);
    } catch (err: any) {
      console.error('❌ Order load error:', err);
      setError('Sipariş yüklenemedi: ' + (err.response?.data?.message || err.message));
    } finally {
      setLoadingOrder(false);
    }
  };

  useEffect(() => {
    if (isEditMode && id) {
      loadOrderForEdit(id);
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

  // ==================== PRODUCT SEARCH (YENİ - OPTIMIZED) ====================
  useEffect(() => {
    if (isProgrammaticChange.current) {
      isProgrammaticChange.current = false;
      return;
    }

    if (productTimeoutRef.current) clearTimeout(productTimeoutRef.current);

    if (productSearch.length < 3) {
      setProductSuggestions([]);
      setShowProductDropdown(false);
      setLoadingProducts(false);
      return;
    }

    setLoadingProducts(true); // ✅ Loading başlat

    productTimeoutRef.current = window.setTimeout(async () => {
      try {
        const response = await api.get('/api/Products/search-sp-v2', {
          params: {
            searchTerm: productSearch,
            customerCode: selectedCustomer?.currAccCode || '',
            currencyCode: currencyCode,
            maxResults: 50
          },
        });

        setProductSuggestions(response.data || []);
        setShowProductDropdown(true);

        if (response.data.length === 0) {
          setError('Ürün bulunamadı');
          setTimeout(() => setError(null), 3000);
        }
      } catch (err: any) {
        setError('Ürün arama hatası: ' + (err.response?.data?.message || err.message));
        setProductSuggestions([]);
      } finally {
        setLoadingProducts(false); // ✅ Loading bitir
      }
    }, 500);
  }, [productSearch, currencyCode, selectedCustomer]);

  // ==================== DROPDOWN CLOSE ====================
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

  // ==================== TAX TYPE CHANGE (KDV değişince satırları güncelle) ====================
  useEffect(() => {
    if (orderLines.length > 0) {
      const vatRate = TAX_RATES[taxTypeCode] || 0;

      const updatedLines = orderLines.map(line => {
        const lineAmount = line.qty * line.unitPrice;
        const lineDiscount = lineAmount * (line.discountRate / 100);
        const lineNetAmount = lineAmount - lineDiscount;
        const lineVatAmount = lineNetAmount * (vatRate / 100);

        return {
          ...line,
          vatRate: vatRate,
          lineAmount,
          netAmount: lineNetAmount,
          totalAmount: lineNetAmount + lineVatAmount
        };
      });

      setOrderLines(updatedLines);
      calculateTotals(updatedLines);
    }
  }, [taxTypeCode]);


  useEffect(() => {
    const loadContractData = async () => {
      // URL'den contract bilgilerini oku
      const urlParams = new URLSearchParams(window.location.search);
      const contractIdFromUrl = urlParams.get('contractId');
      const contractNumberFromUrl = urlParams.get('contractNumber');

      if (contractIdFromUrl && contractNumberFromUrl && !isEditMode) {
        setContractId(contractIdFromUrl);
        setContractNumber(contractNumberFromUrl);
        try {
          const contract = await contractApi.getById(contractIdFromUrl);

          // Müşteri bilgilerini doldur
          setSelectedCustomer({
            id: contract.customerCode || '', //customerId customerCoe mu kontrol edilecek ??
            currAccCode: contract.customerCode,
            currAccDescription: contract.customerName,
            customerType: 0,
            creditLimit: 0,
          });

          // Para birimi ve vergi tipini doldur
          setCurrencyCode(contract.currencyCode);
          setTaxTypeCode(contract.taxTypeCode);

          // Sipariş notuna contract bilgisini ekle
          setOrderNote(`Sözleşme Referansı: ${contract.contractNumber}\n${contract.description || ''}`);

          // Contract satırlarını sipariş satırlarına dönüştür (placeholder olarak)
          // NOT: Kullanıcı gerçek ürünleri manuel seçecek, bu sadece bilgi amaçlı
          const contractInfo = contract.contractLines.map((line, index) =>
            `${index + 1}. ${line.itemDescription} - Miktar: ${line.remainingQty} - Fiyat: ${line.unitPrice}`
          ).join('\n');

          setOrderNote(prev => prev + '\n\nSözleşme Satırları:\n' + contractInfo);

          // Kullanıcıya bilgi ver
          alert(`✅ Sözleşme bilgileri yüklendi: ${contract.contractNumber}\n\nLütfen ürünleri manuel olarak seçip ekleyin.`);

        } catch (err) {
          console.error('Contract yüklenemedi:', err);
          alert('⚠️ Sözleşme bilgileri yüklenemedi. Lütfen manuel olarak girin.');
        }
      }
    };

    loadContractData();
  }, [isEditMode]);

  // ==================== PRODUCT ACTIONS ====================
  const handleBarcodeKeyPress = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && barcodeSearch.trim().length > 0) {
      setLoadingProducts(true);
      try {
        const response = await api.get('/api/Products/search-sp-v2', {
          params: {
            searchTerm: barcodeSearch,
            customerCode: selectedCustomer?.currAccCode || '',
            currencyCode: currencyCode,
            maxResults: 1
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
      } finally {
        setLoadingProducts(false);
      }
    }
  };

  const selectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer);
    setCustomerSearch(`${customer.currAccCode} - ${customer.currAccDescription}`);
    setShowCustomerDropdown(false);
  };

  const addProduct = (product: ProductSearchItem) => {
    const existingIndex = orderLines.findIndex(
      l => l.itemCode === product.itemCode &&
        l.colorCode === product.colorCode &&
        l.itemDim1Code === product.itemDim1Code
    );

    const vatRate = TAX_RATES[taxTypeCode] || 0;

    if (existingIndex >= 0) {
      const updated = [...orderLines];
      const existingLine = updated[existingIndex];
      existingLine.qty += 1;

      const lineAmount = existingLine.qty * existingLine.unitPrice;
      const lineDiscount = lineAmount * (existingLine.discountRate / 100);
      const lineNetAmount = lineAmount - lineDiscount;
      const lineVatAmount = lineNetAmount * (vatRate / 100);

      updated[existingIndex] = {
        ...existingLine,
        vatRate,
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
        lotQty: product.lotQty1 || 1,
        qty: 1,
        unitPrice: product.salePrice,
        discountRate: 0,
        vatRate: vatRate,
        lineAmount: product.salePrice,
        netAmount: product.salePrice,
        totalAmount: product.salePrice * (1 + vatRate / 100)
      };

      const updated = [...orderLines, newLine];
      setOrderLines(updated);
      calculateTotals(updated);
    }

    isProgrammaticChange.current = true;
    setProductSearch('');
    setShowProductDropdown(false);
  };

  const removeLine = (id: string) => {
    const updated = orderLines.filter(l => l.id !== id);
    setOrderLines(updated);
    calculateTotals(updated);
  };

  const updateLine = (id: string, field: keyof OrderLine, value: any) => {
    const vatRate = TAX_RATES[taxTypeCode] || 0;

    const updated = orderLines.map(line => {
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

  // ==================== SUBMIT ====================
  const handleSubmit = async () => {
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
      const orderData = {
        customerCode: selectedCustomer.currAccCode,
        customerName: selectedCustomer.currAccDescription,
        orderDate: formatDateForAPI(orderDate),
        deliveryDate: deliveryDate ? formatDateForAPI(deliveryDate) : null,
        officeCode: 'M',
        warehouseCode: 'M',
        deliveryCompanyCode: deliveryCompanyCode || null,
        shipmentMethod: parseInt(shipmentMethod),
        roundsmanCode: null,
        taxTypeCode: taxTypeCode,
        currencyCode: currencyCode,
        discountTypeCode: null,
        discountRate: 0,
        isDiscountPercentage: true,
        description: orderNote,
        contractId: contractId ? contractId : null,
        contractNumber: contractNumber ? contractNumber : null,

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
        const updatePayload = { id: id, ...orderData };
        await api.put(`/api/Orders/${id}`, updatePayload);
      } else {
        await api.post('/api/Orders', orderData);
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

  const canSubmit = Boolean(
    selectedCustomer &&
    selectedCustomer.currAccCode &&
    orderLines.length > 0 &&
    !loading &&
    !loadingOrder
  );

  // ==================== SKELETON LOADER ====================
  const ProductSkeletonLoader = () => (
    <div style={styles.skeletonContainer}>
      {[1, 2, 3, 4, 5].map(i => (
        <div key={i} style={styles.dropdownItem}>
          <div style={{ flex: 1 }}>
            <div style={{ ...styles.skeletonBox, width: '30%', marginBottom: '8px' }} className="shimmer"></div>
            <div style={{ ...styles.skeletonBox, width: '70%', marginBottom: '8px' }} className="shimmer"></div>
            <div style={{ ...styles.skeletonBox, width: '50%' }} className="shimmer"></div>
          </div>
          <div>
            <div style={{ ...styles.skeletonBox, width: '80px', height: '24px', marginBottom: '8px' }} className="shimmer"></div>
            <div style={{ ...styles.skeletonBox, width: '80px', height: '20px' }} className="shimmer"></div>
          </div>
        </div>
      ))}
    </div>
  );

  // ==================== STYLES ====================
  const styles = {
    page: {
      maxWidth: '1200px',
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
      transition: 'background-color 0.15s ease',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-start'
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

    totalsLabel: {
      color: '#6c757d',
      fontWeight: '500'
    } as React.CSSProperties,

    totalsValue: {
      color: '#212529',
      fontWeight: '700',
      fontSize: '17px'
    } as React.CSSProperties,

    grandTotalRow: {
      display: 'flex',
      justifyContent: 'space-between',
      paddingTop: '20px',
      marginTop: '12px',
      fontSize: '22px',
      borderTop: '3px solid #0d6efd'
    } as React.CSSProperties,

    grandTotalLabel: {
      fontWeight: '700',
      color: '#212529'
    } as React.CSSProperties,

    grandTotalValue: {
      fontWeight: '800',
      color: '#198754',
      fontSize: '26px'
    } as React.CSSProperties,

    spinner: {
      width: '20px',
      height: '20px',
      border: '3px solid rgba(13, 110, 253, 0.2)',
      borderTopColor: '#0d6efd',
      borderRadius: '50%',
      animation: 'spin 0.8s linear infinite'
    } as React.CSSProperties,

    searchIconContainer: {
      position: 'absolute',
      right: '16px',
      top: '50%',
      transform: 'translateY(-50%)',
      display: 'flex',
      alignItems: 'center',
      gap: '8px'
    } as React.CSSProperties,

    skeletonContainer: {
      padding: '8px'
    } as React.CSSProperties,

    skeletonBox: {
      height: '14px',
      backgroundColor: '#e5e7eb',
      borderRadius: '6px'
    } as React.CSSProperties,

    emptyState: {
      padding: '48px 24px',
      textAlign: 'center',
      color: '#6c757d'
    } as React.CSSProperties,

    emptyIcon: {
      fontSize: '48px',
      marginBottom: '12px'
    } as React.CSSProperties
  };

  // ==================== LOADING STATE ====================
  if (loadingOrder) {
    return (
      <div style={styles.page}>
        <div style={{ textAlign: 'center', padding: '100px 24px' }}>
          <div style={styles.spinner}></div>
          <p style={{ marginTop: '20px', fontSize: '18px', color: '#6c757d' }}>
            Sipariş bilgileri yükleniyor...
          </p>
        </div>
      </div>
    );
  }

  // ==================== RENDER ====================
  return (
    <div style={styles.page}>
      <style>
        {`
          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          
          @keyframes shimmer {
            0% { background-position: -1000px 0; }
            100% { background-position: 1000px 0; }
          }
          
          .shimmer {
            background: linear-gradient(90deg, #e5e7eb 0%, #f3f4f6 50%, #e5e7eb 100%);
            background-size: 1000px 100%;
            animation: shimmer 2s infinite;
          }
          
          .dropdown-item:hover {
            background-color: #f8f9fa;
          }
        `}
      </style>

      {/* HEADER */}
      <div style={styles.header}>
        <h1 style={styles.title}>
          {isEditMode ? '📝 Sipariş Düzenle' : '➕ Yeni Sipariş Oluştur'}
        </h1>
        <button
          onClick={() => navigate('/orders')}
          style={{ ...styles.btn, backgroundColor: '#6c757d', color: 'white' }}
        >
          ← Sipariş Listesi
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
          ✓ Sipariş başarıyla {isEditMode ? 'güncellendi' : 'oluşturuldu'}!
        </div>
      )}

      {/* 1. MÜŞTERİ VE TEMEL BİLGİLER */}
      <div style={styles.card}>
        <h3 style={styles.sectionTitle}>1. Sipariş Detayları</h3>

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
              {/*       <option value="2">➖ Hariç (KDV %20)</option> */}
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
            <label style={styles.label}>Sipariş Tarihi *</label>
            <input
              type="date"
              value={orderDate}
              onChange={(e) => setOrderDate(e.target.value)}
              style={styles.input}
            />
          </div>

          <div>
            <label style={styles.label}>Teslim Tarihi</label>
            <input
              type="date"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
              style={styles.input}
            />
          </div>
        </div>
      </div>

      {/* 2. SEVKİYAT */}
      <div style={styles.card}>
        <h3 style={styles.sectionTitle}>2. Sevkiyat Bilgileri</h3>

        <div style={styles.grid2}>
          <div>
            <label style={styles.label}>Teslimat Yöntemi *</label>
            <select
              value={shipmentMethod}
              onChange={(e) => setShipmentMethod(e.target.value)}
              style={styles.select}
            >
              <option value="1">🚶 Anında Teslim</option>
              <option value="2">📦 Kargo</option>
              <option value="3">🚚 Teslimatçı</option>
            </select>
          </div>

          {shipmentMethod === '2' && (
            <div>
              <label style={styles.label}>Kargo Firması *</label>
              <select
                value={deliveryCompanyCode}
                onChange={(e) => setDeliveryCompanyCode(e.target.value)}
                style={styles.select}
              >
                <option value="">Seçiniz</option>
                <option value="ARAS">Aras Kargo</option>
                <option value="MNG">MNG Kargo</option>
                <option value="YURTICI">Yurtiçi Kargo</option>
                <option value="PTT">PTT Kargo</option>
              </select>
            </div>
          )}

          {shipmentMethod === '3' && (
            <div>
              <label style={styles.label}>Teslimatçı *</label>
              <select
                value={deliveryCompanyCode}
                onChange={(e) => setDeliveryCompanyCode(e.target.value)}
                style={styles.select}
              >
                <option value="">Seçiniz</option>
                <option value="TEST1">Test Teslimatçı 1</option>
                <option value="TEST2">Test Teslimatçı 2</option>
                <option value="TEST3">Test Teslimatçı 3</option>
              </select>
            </div>
          )}
        </div>

        <div style={{ marginTop: '20px' }}>
          <label style={styles.label}>Sipariş Notu</label>
          <textarea
            value={orderNote}
            onChange={(e) => setOrderNote(e.target.value)}
            style={{
              ...styles.input,
              minHeight: '100px',
              resize: 'vertical',
              fontFamily: 'inherit'
            }}
            placeholder="İsteğe bağlı notlar..."
          />
        </div>
      </div>

      {/* 3. ÜRÜN EKLEME */}
      <div style={styles.card}>
        <h3 style={styles.sectionTitle}>3. Ürün Ekle</h3>

        {/* Barkod */}
        <div style={{ marginBottom: '20px' }}>
          <label style={styles.label}>🔖 Barkod ile Ekle</label>
          <div style={{ position: 'relative' }}>
            <input
              type="text"
              placeholder="Barkodu okutun veya girip Enter'a basın..."
              value={barcodeSearch}
              onChange={(e) => setBarcodeSearch(e.target.value)}
              onKeyPress={handleBarcodeKeyPress}
              style={styles.input}
              disabled={loadingProducts}
            />
            {loadingProducts && (
              <div style={styles.searchIconContainer}>
                <div style={styles.spinner}></div>
              </div>
            )}
          </div>
        </div>

        {/* Ürün Ara */}
        <div>
          <label style={styles.label}>🔍 Ürün Adı/Kodu ile Ara</label>
          <div ref={productDropdownRef} style={{ position: 'relative' }}>
            <input
              type="text"
              placeholder="Ürün ara (min 3 karakter)..."
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              style={{
                ...styles.input,
                ...(showProductDropdown && productSearch.length >= 3 ? styles.inputFocused : {})
              }}
              disabled={loadingProducts}
            />

            {/* Loading Spinner */}
            {loadingProducts && (
              <div style={styles.searchIconContainer}>
                <div style={styles.spinner}></div>
                <span style={{ fontSize: '14px', color: '#0d6efd', fontWeight: '500' }}>
                  Aranıyor...
                </span>
              </div>
            )}

            {/* Dropdown */}
            {showProductDropdown && productSearch.length >= 3 && (
              <div style={styles.dropdown}>
                {loadingProducts ? (
                  <ProductSkeletonLoader />
                ) : productSuggestions.length === 0 ? (
                  <div style={styles.emptyState}>
                    <div style={styles.emptyIcon}>😕</div>
                    <div style={{ fontSize: '16px', fontWeight: '500' }}>
                      Ürün bulunamadı
                    </div>
                  </div>
                ) : (
                  productSuggestions.map((product, idx) => (
                    <div
                      key={`${product.itemCode}-${product.barcode}-${idx}`}
                      onClick={() => addProduct(product)}
                      style={styles.dropdownItem}
                      className="dropdown-item"
                    >
                      <div style={{ flex: 1 }}>
                        <div style={{
                          fontWeight: '700',
                          color: '#0d6efd',
                          fontSize: '15px',
                          marginBottom: '6px'
                        }}>
                          {product.itemCode}
                        </div>
                        <div style={{
                          fontSize: '14px',
                          color: '#495057',
                          marginBottom: '8px',
                          fontWeight: '500'
                        }}>
                          {product.itemDescription}
                        </div>
                        <div style={{
                          fontSize: '13px',
                          color: '#6c757d',
                          display: 'flex',
                          gap: '16px',
                          flexWrap: 'wrap'
                        }}>
                          {product.colorDescription && (
                            <span>🎨 {product.colorDescription}</span>
                          )}
                          {product.itemDim1Code && (
                            <span>📏 {product.itemDim1Code}</span>
                          )}
                          <span>📦 Stok: {product.inventoryQty1}</span>
                          <span>🏷️ {product.barcode}</span>
                        </div>
                      </div>

                      <div style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'flex-end',
                        gap: '8px'
                      }}>
                        <div style={{
                          fontSize: '18px',
                          fontWeight: '700',
                          color: '#198754'
                        }}>
                          {product.docCurrencyCode} {formatPrice(product.salePrice)}
                        </div>
                        <div style={{
                          fontSize: '11px',
                          fontWeight: '600',
                          padding: '4px 10px',
                          borderRadius: '6px',
                          backgroundColor: getStockStatus(product.inventoryQty1).bg,
                          color: getStockStatus(product.inventoryQty1).color
                        }}>
                          {getStockStatus(product.inventoryQty1).text}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4. ÜRÜN LİSTESİ */}
      {orderLines.length > 0 && (
        <div style={styles.card}>
          <h3 style={styles.sectionTitle}>
            📋 Sipariş Satırları ({orderLines.length})
          </h3>

          <div style={{ overflowX: 'auto' }}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Ürün</th>
                  <th style={styles.th} align="right">Miktar</th>
                  <th style={styles.th} align="right">Birim Fiyat</th>
                  <th style={styles.th} align="right">İsk %</th>
                  <th style={styles.th} align="right">KDV %</th>
                  <th style={styles.th} align="right">Toplam</th>
                  <th style={styles.th}></th>
                </tr>
              </thead>
              <tbody>
                {orderLines.map(line => (
                  <tr key={line.id}>
                    <td style={styles.td}>
                      <div style={{
                        fontWeight: '700',
                        fontSize: '14px',
                        color: '#212529',
                        marginBottom: '4px'
                      }}>
                        {line.itemCode}
                      </div>
                      <div style={{ fontSize: '13px', color: '#6c757d' }}>
                        {line.itemDescription}
                      </div>
                      {(line.colorDescription || line.itemDim1Code) && (
                        <div style={{
                          fontSize: '12px',
                          color: '#6c757d',
                          marginTop: '4px'
                        }}>
                          {line.colorDescription && `🎨 ${line.colorDescription}`}
                          {line.colorDescription && line.itemDim1Code && ' • '}
                          {line.itemDim1Code && `📏 ${line.itemDim1Code}`}
                        </div>
                      )}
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
              <span style={styles.totalsLabel}>Brüt Tutar:</span>
              <span style={styles.totalsValue}>
                {formatPrice(grossAmount)} {currencyCode}
              </span>
            </div>
            <div style={styles.totalsRow}>
              <span style={styles.totalsLabel}>Toplam İskonto:</span>
              <span style={styles.totalsValue}>
                -{formatPrice(grossAmount - netAmount)} {currencyCode}
              </span>
            </div>
            <div style={styles.totalsRow}>
              <span style={styles.totalsLabel}>Ara Toplam:</span>
              <span style={styles.totalsValue}>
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
              <span style={styles.totalsLabel}>
                KDV Tutarı ({TAX_RATES[taxTypeCode] || 0}%):
              </span>
              <span style={styles.totalsValue}>
                {formatPrice(vatAmount)} {currencyCode}
              </span>
            </div>
            <div style={styles.grandTotalRow}>
              <span style={styles.grandTotalLabel}>💰 GENEL TOPLAM:</span>
              <span style={styles.grandTotalValue}>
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
          {orderLines.length > 0 && (
            <>
              <strong>{orderLines.length}</strong> ürün •
              <strong> {formatPrice(totalAmount)} {currencyCode}</strong>
            </>
          )}
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            onClick={() => navigate('/orders')}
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
              '✓ Siparişi Kaydet'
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
          <div>Contract ID: {contractId || '✗ Not set'}</div>
          <div>Contract Number: {contractNumber || '✗ Not set'}</div>
          <div>Tax Type: {taxTypeCode} ({TAX_RATES[taxTypeCode] || 0}% KDV)</div>
          <div>Lines: {orderLines.length}</div>
          <div>Can Submit: {canSubmit ? '✓ YES' : '✗ NO'}</div>
          <div>Loading Products: {loadingProducts.toString()}</div>
          <div>Total: {formatPrice(totalAmount)} {currencyCode}</div>
        </div>
      )}
    </div>
  );
};

export default OrderCreatePage;