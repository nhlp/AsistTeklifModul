// src/pages/Products/ProductSearchPage.tsx
import React, { useState, useEffect, useRef } from 'react';
import api from '../../api/apiClient';

interface ProductSearchItem {
  itemCode: string;
  itemDescription: string;
  colorCode?: string;
  colorDescription?: string;
  itemDim1Code?: string;
  itemDim2Code?: string;
  barcode: string;
  lotCode?: string;
  lotIcerigi?: string;
  inventoryQty1: number;
  qty1: number;
  salePrice: number;
  docCurrencyCode: string;
  displayName: string;
}

const ProductSearchPage: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [suggestions, setSuggestions] = useState<ProductSearchItem[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ProductSearchItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const searchTimeoutRef = useRef<number | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Debounced search - 3 harf ve üzeri her değişimde
  useEffect(() => {
    // Clear previous timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    // Reset if less than 3 chars
    if (searchTerm.length < 3) {
      setSuggestions([]);
      setShowDropdown(false);
      setError(null);
      return;
    }

    // Set new timeout - 500ms bekle
    searchTimeoutRef.current = window.setTimeout(() => {
      searchProducts(searchTerm);
    }, 500);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchTerm]);

  // Dropdown dışına tıklama
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchProducts = async (term: string) => {
    setLoading(true);
    setError(null);

    try {
      const response = await api.get('/api/Products/search-sp', {
        params: {
          searchTerm: term,
          customerCode: '',
          currencyCode: 'EUR'
        }
      });

      setSuggestions(response.data || []);
      setShowDropdown(true);

      if (response.data.length === 0) {
        setError('Sonuç bulunamadı');
      }
    } catch (err: any) {
      setError('Arama sırasında hata oluştu');
      setSuggestions([]);
      console.error('Search error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleProductSelect = (product: ProductSearchItem) => {
    setSelectedProduct(product);
    setShowDropdown(false);
    setSearchTerm(product.itemCode);
  };

  const handleClearSelection = () => {
    setSelectedProduct(null);
    setSearchTerm('');
    setSuggestions([]);
  };

  const getStockStatus = (stock: number) => {
    if (stock > 10) return { text: 'Stokta Var', color: '#2e7d32', bg: '#e8f5e9' };
    if (stock > 0) return { text: 'Az Stok', color: '#ef6c00', bg: '#fff3e0' };
    return { text: 'Stokta Yok', color: '#c62828', bg: '#ffebee' };
  };

  const styles = {
    container: {
      maxWidth: '1000px',
      margin: '0 auto',
      padding: '40px 20px',
      fontFamily: 'system-ui, sans-serif'
    } as React.CSSProperties,

    header: {
      marginBottom: '40px'
    } as React.CSSProperties,

    title: {
      fontSize: '28px',
      fontWeight: '700',
      color: '#1a1a1a',
      marginBottom: '8px'
    } as React.CSSProperties,

    subtitle: {
      fontSize: '14px',
      color: '#666',
      marginBottom: '24px'
    } as React.CSSProperties,

    searchWrapper: {
      position: 'relative',
      marginBottom: selectedProduct ? '24px' : '0'
    } as React.CSSProperties,

    searchBox: {
      position: 'relative'
    } as React.CSSProperties,

    input: {
      width: '100%',
      padding: '16px 50px 16px 20px',
      fontSize: '16px',
      border: '2px solid #e0e0e0',
      borderRadius: '12px',
      outline: 'none',
      transition: 'all 0.2s',
      boxSizing: 'border-box'
    } as React.CSSProperties,

    inputFocused: {
      borderColor: '#1976d2',
      boxShadow: '0 0 0 3px rgba(25, 118, 210, 0.1)'
    } as React.CSSProperties,

    searchIcon: {
      position: 'absolute',
      right: '16px',
      top: '50%',
      transform: 'translateY(-50%)',
      fontSize: '20px',
      color: loading ? '#1976d2' : '#999',
      pointerEvents: 'none'
    } as React.CSSProperties,

    spinner: {
      animation: 'spin 1s linear infinite'
    } as React.CSSProperties,

    dropdown: {
      position: 'absolute',
      top: '100%',
      left: 0,
      right: 0,
      marginTop: '4px',
      backgroundColor: 'white',
      border: '1px solid #e0e0e0',
      borderRadius: '12px',
      boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
      maxHeight: '400px',
      overflowY: 'auto',
      zIndex: 1000
    } as React.CSSProperties,

    dropdownItem: {
      padding: '12px 16px',
      cursor: 'pointer',
      borderBottom: '1px solid #f5f5f5',
      transition: 'background-color 0.2s'
    } as React.CSSProperties,

    dropdownItemHover: {
      backgroundColor: '#f8f9fa'
    } as React.CSSProperties,

    itemCode: {
      fontSize: '14px',
      fontWeight: '700',
      color: '#1976d2',
      marginBottom: '4px'
    } as React.CSSProperties,

    itemDesc: {
      fontSize: '13px',
      color: '#333',
      marginBottom: '4px'
    } as React.CSSProperties,

    itemMeta: {
      fontSize: '12px',
      color: '#999'
    } as React.CSSProperties,

    emptyState: {
      padding: '24px',
      textAlign: 'center',
      color: '#999',
      fontSize: '14px'
    } as React.CSSProperties,

    detailCard: {
      backgroundColor: 'white',
      border: '1px solid #e0e0e0',
      borderRadius: '16px',
      padding: '32px',
      boxShadow: '0 2px 12px rgba(0,0,0,0.08)'
    } as React.CSSProperties,

    detailHeader: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: '24px',
      paddingBottom: '24px',
      borderBottom: '2px solid #f0f0f0'
    } as React.CSSProperties,

    productTitle: {
      fontSize: '24px',
      fontWeight: '700',
      color: '#1976d2',
      marginBottom: '8px'
    } as React.CSSProperties,

    productDesc: {
      fontSize: '16px',
      color: '#333',
      lineHeight: '1.5'
    } as React.CSSProperties,

    closeButton: {
      padding: '8px 16px',
      backgroundColor: '#f5f5f5',
      border: 'none',
      borderRadius: '8px',
      cursor: 'pointer',
      fontSize: '14px',
      fontWeight: '600',
      color: '#666',
      transition: 'all 0.2s'
    } as React.CSSProperties,

    detailGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(2, 1fr)',
      gap: '16px',
      marginBottom: '24px'
    } as React.CSSProperties,

    detailRow: {
      padding: '12px',
      backgroundColor: '#f8f9fa',
      borderRadius: '8px'
    } as React.CSSProperties,

    detailLabel: {
      fontSize: '12px',
      color: '#666',
      marginBottom: '4px',
      fontWeight: '500'
    } as React.CSSProperties,

    detailValue: {
      fontSize: '16px',
      color: '#333',
      fontWeight: '600'
    } as React.CSSProperties,

    priceSection: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '24px',
      backgroundColor: '#f8f9fa',
      borderRadius: '12px',
      marginTop: '24px'
    } as React.CSSProperties,

    priceLabel: {
      fontSize: '14px',
      color: '#666'
    } as React.CSSProperties,

    priceValue: {
      fontSize: '32px',
      fontWeight: '700',
      color: '#2e7d32'
    } as React.CSSProperties,

    stockBadge: {
      display: 'inline-block',
      padding: '8px 16px',
      borderRadius: '8px',
      fontSize: '14px',
      fontWeight: '600'
    } as React.CSSProperties
  };

  return (
    <div style={styles.container}>
      <style>
        {`
          @keyframes spin {
            from { transform: translateY(-50%) rotate(0deg); }
            to { transform: translateY(-50%) rotate(360deg); }
          }
          
          input:focus {
            border-color: #1976d2 !important;
            box-shadow: 0 0 0 3px rgba(25, 118, 210, 0.1) !important;
          }
          
          .close-btn:hover {
            background-color: #e0e0e0 !important;
          }
        `}
      </style>

      {/* Header */}
      <div style={styles.header}>
        <h1 style={styles.title}>Ürün Arama</h1>
        <p style={styles.subtitle}>
          Ürün kodu veya adını yazarak arama yapın (minimum 3 karakter)
        </p>
      </div>

      {/* Search Box */}
      <div style={styles.searchWrapper} ref={dropdownRef}>
        <div style={styles.searchBox}>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Ürün kodu veya adı yazın..."
            style={styles.input}
            autoFocus
          />
          <span style={styles.searchIcon}>
            {loading ? (
              <span style={styles.spinner}>⟳</span>
            ) : (
              '🔍'
            )}
          </span>
        </div>

        {/* Dropdown */}
        {showDropdown && searchTerm.length >= 3 && (
          <div style={styles.dropdown}>
            {error ? (
              <div style={styles.emptyState}>{error}</div>
            ) : suggestions.length === 0 && !loading ? (
              <div style={styles.emptyState}>Sonuç bulunamadı</div>
            ) : (
              suggestions.map((product, index) => (
                <div
                  key={`${product.itemCode}-${product.barcode}-${index}`}
                  style={styles.dropdownItem}
                  onClick={() => handleProductSelect(product)}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#f8f9fa';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                >
                  <div style={styles.itemCode}>{product.itemCode}</div>
                  <div style={styles.itemDesc}>{product.itemDescription}</div>
                  <div style={styles.itemMeta}>
                    {product.colorDescription && `${product.colorDescription} • `}
                    {product.itemDim1Code && `${product.itemDim1Code} • `}
                    Stok: {product.inventoryQty1} • 
                    {product.salePrice > 0 ? ` ${product.salePrice.toFixed(2)} ${product.docCurrencyCode}` : ' Fiyat yok'}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Selected Product Detail */}
      {selectedProduct && (
        <div style={styles.detailCard}>
          <div style={styles.detailHeader}>
            <div>
              <div style={styles.productTitle}>{selectedProduct.itemCode}</div>
              <div style={styles.productDesc}>{selectedProduct.itemDescription}</div>
            </div>
            <button
              onClick={handleClearSelection}
              style={styles.closeButton}
              className="close-btn"
            >
              ✕ Kapat
            </button>
          </div>

          <div style={styles.detailGrid}>
            <div style={styles.detailRow}>
              <div style={styles.detailLabel}>Barkod</div>
              <div style={styles.detailValue}>{selectedProduct.barcode}</div>
            </div>

            {selectedProduct.colorDescription && (
              <div style={styles.detailRow}>
                <div style={styles.detailLabel}>Renk</div>
                <div style={styles.detailValue}>{selectedProduct.colorDescription}</div>
              </div>
            )}

            {selectedProduct.itemDim1Code && (
              <div style={styles.detailRow}>
                <div style={styles.detailLabel}>Beden</div>
                <div style={styles.detailValue}>{selectedProduct.itemDim1Code}</div>
              </div>
            )}

            <div style={styles.detailRow}>
              <div style={styles.detailLabel}>Stok Durumu</div>
              <div
                style={{
                  ...styles.stockBadge,
                  backgroundColor: getStockStatus(selectedProduct.inventoryQty1).bg,
                  color: getStockStatus(selectedProduct.inventoryQty1).color
                }}
              >
                {getStockStatus(selectedProduct.inventoryQty1).text} ({selectedProduct.inventoryQty1} Adet)
              </div>
            </div>
          </div>

          {selectedProduct.salePrice > 0 && (
            <div style={styles.priceSection}>
              <div style={styles.priceLabel}>Satış Fiyatı (KDV Dahil)</div>
              <div>
                <span style={styles.priceValue}>
                  {selectedProduct.salePrice.toFixed(2)}
                </span>
                <span style={{ fontSize: '18px', color: '#666', marginLeft: '8px' }}>
                  {selectedProduct.docCurrencyCode}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ProductSearchPage;