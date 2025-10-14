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
  inventoryQty1: number;
  salePrice: number;
  docCurrencyCode: string;
}

interface ProductDetail {
  itemCode: string;
  itemDescription: string;
  colorCode: string;
  colorDescription: string;
  itemDim1Code: string;
  itemDim2Code: string;
  barcode: string;
  
  // Stok
  inventoryQty1: number;
  availableInventoryQty1: number;
  remaningOrderQty: number;
  
  // Fiyat
  price: number;
  priceVI: number;
  priceTekil: number;
  minPriceVI: number;
  purchasePrice: number;
  kdv: number;
  vatRate: number;
  
  // Para birimi
  docCurrencyCode: string;
  saleCurrencyCode: string;
  pricegroupCode: string;
  
  // Lot
  lotQty1: number;
  lotIcerigi: string;
  
  // Diğer
  photo: string;
}

const ProductSearchPage: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [suggestions, setSuggestions] = useState<ProductSearchItem[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ProductDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const searchTimeoutRef = useRef<number | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const isProgrammaticChange = useRef(false);

  useEffect(() => {
    if (isProgrammaticChange.current) {
      isProgrammaticChange.current = false;
      return;
    }

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    if (searchTerm.length < 3) {
      setSuggestions([]);
      setShowDropdown(false);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    searchTimeoutRef.current = window.setTimeout(() => {
      searchProducts(searchTerm);
    }, 500);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchTerm]);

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
      const response = await api.get('/api/Products/search-sp-v2', {
        params: {
          searchTerm: term,
          customerCode: '',
          currencyCode: 'EUR',
          maxResults: 50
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

  // ✅ ÜRÜN DETAY ÇEKME
  const fetchProductDetail = async (product: ProductSearchItem) => {
    setLoadingDetail(true);
    
    try {
      const response = await api.get('/api/Products/detail', {
        params: {
          barcode: product.barcode,
          itemCode: product.itemCode,
          colorCode: product.colorCode || '',
          itemDim1Code: product.itemDim1Code || '',
          itemDim2Code: product.itemDim2Code || '',
          customerCode: '',
          currencyCode: 'EUR',
          taxTypeCode: '4',
          userCode: 'admin'
        }
      });

      setSelectedProduct(response.data);
    } catch (err: any) {
      console.error('Error fetching product detail:', err);
      setError('Ürün detayı yüklenemedi');
    } finally {
      setLoadingDetail(false);
    }
  };

  // ✅ ÜRÜN SEÇİMİ - Detay çek
  const handleProductSelect = async (product: ProductSearchItem) => {
    isProgrammaticChange.current = true;
    setShowDropdown(false);
    setSuggestions([]);
    setSearchTerm(product.itemCode);
    
    // Detaylı bilgileri çek
    await fetchProductDetail(product);
  };

  const handleClearSelection = () => {
    setSelectedProduct(null);
    setSearchTerm('');
    setSuggestions([]);
    setShowDropdown(false);
  };

  const handleSearchInputChange = (value: string) => {
    if (selectedProduct) {
      setSelectedProduct(null);
    }
    setSearchTerm(value);
  };

  const getStockStatus = (stock: number) => {
    if (stock > 10) return { 
      text: 'Stokta Var', 
      icon: '✓', 
      color: '#2e7d32', 
      bg: '#e8f5e9' 
    };
    if (stock > 0) return { 
      text: 'Az Stok', 
      icon: '!', 
      color: '#ef6c00', 
      bg: '#fff3e0' 
    };
    return { 
      text: 'Stokta Yok', 
      icon: '✕', 
      color: '#c62828', 
      bg: '#ffebee' 
    };
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(price);
  };

  const SkeletonLoader = () => (
    <div style={styles.skeletonContainer}>
      {[1, 2, 3, 4, 5].map(i => (
        <div key={i} style={styles.skeletonItem}>
          <div style={styles.skeletonHeader}>
            <div style={{...styles.skeletonBox, width: '30%'}} className="shimmer"></div>
            <div style={{...styles.skeletonBox, width: '15%', height: '24px'}} className="shimmer"></div>
          </div>
          <div style={{...styles.skeletonBox, width: '70%', marginBottom: '8px'}} className="shimmer"></div>
          <div style={{...styles.skeletonBox, width: '50%'}} className="shimmer"></div>
        </div>
      ))}
    </div>
  );

  // ✅ DETAY KART SKELETON
  const DetailSkeleton = () => (
    <div style={styles.detailCard}>
      <div style={styles.detailHeader}>
        <div style={{...styles.skeletonBox, width: '40%', height: '32px', marginBottom: '12px'}} className="shimmer"></div>
        <div style={{...styles.skeletonBox, width: '60%', height: '20px'}} className="shimmer"></div>
      </div>
      <div style={styles.detailBody}>
        <div style={styles.detailGrid}>
          {[1,2,3,4,5,6].map(i => (
            <div key={i} style={styles.detailItem}>
              <div style={{...styles.skeletonBox, width: '40%', height: '12px', marginBottom: '8px'}} className="shimmer"></div>
              <div style={{...styles.skeletonBox, width: '60%', height: '16px'}} className="shimmer"></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const styles = {
    container: {
      maxWidth: '1200px',
      margin: '0 auto',
      padding: '32px 24px',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      minHeight: '100vh',
      backgroundColor: '#fafafa'
    } as React.CSSProperties,

    header: {
      marginBottom: '32px',
      textAlign: 'center'
    } as React.CSSProperties,

    title: {
      fontSize: '32px',
      fontWeight: '700',
      color: '#1a1a1a',
      marginBottom: '8px',
      letterSpacing: '-0.5px'
    } as React.CSSProperties,

    subtitle: {
      fontSize: '15px',
      color: '#666',
      fontWeight: '400'
    } as React.CSSProperties,

    searchSection: {
      backgroundColor: 'white',
      borderRadius: '16px',
      padding: '24px',
      boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
      marginBottom: selectedProduct ? '24px' : '0'
    } as React.CSSProperties,

    searchWrapper: {
      position: 'relative',
      maxWidth: '800px',
      margin: '0 auto'
    } as React.CSSProperties,

    searchBox: {
      position: 'relative'
    } as React.CSSProperties,

    input: {
      width: '100%',
      padding: '18px 60px 18px 24px',
      fontSize: '16px',
      border: '2px solid #e5e7eb',
      borderRadius: '12px',
      outline: 'none',
      transition: 'all 0.2s ease',
      boxSizing: 'border-box',
      backgroundColor: '#ffffff',
      color: '#1a1a1a'
    } as React.CSSProperties,

    inputFocused: {
      borderColor: '#3b82f6',
      boxShadow: '0 0 0 4px rgba(59, 130, 246, 0.1)'
    } as React.CSSProperties,

    searchIconContainer: {
      position: 'absolute',
      right: '20px',
      top: '50%',
      transform: 'translateY(-50%)',
      display: 'flex',
      alignItems: 'center',
      gap: '8px'
    } as React.CSSProperties,

    spinner: {
      width: '20px',
      height: '20px',
      border: '3px solid rgba(59, 130, 246, 0.2)',
      borderTopColor: '#3b82f6',
      borderRadius: '50%',
      animation: 'spin 0.8s linear infinite'
    } as React.CSSProperties,

    progressBar: {
      position: 'absolute',
      bottom: '-2px',
      left: 0,
      right: 0,
      height: '2px',
      backgroundColor: 'rgba(59, 130, 246, 0.2)',
      borderRadius: '0 0 12px 12px',
      overflow: 'hidden'
    } as React.CSSProperties,

    progressBarFill: {
      height: '100%',
      width: '30%',
      backgroundColor: '#3b82f6',
      animation: 'progress 1.5s ease-in-out infinite'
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
      boxShadow: '0 10px 40px rgba(0,0,0,0.1)',
      maxHeight: '480px',
      overflowY: 'auto',
      zIndex: 1000
    } as React.CSSProperties,

    dropdownItem: {
      padding: '16px 20px',
      cursor: 'pointer',
      borderBottom: '1px solid #f3f4f6',
      transition: 'all 0.15s ease',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-start'
    } as React.CSSProperties,

    dropdownItemLeft: {
      flex: 1
    } as React.CSSProperties,

    dropdownItemRight: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-end',
      gap: '4px'
    } as React.CSSProperties,

    itemCode: {
      fontSize: '15px',
      fontWeight: '700',
      color: '#3b82f6',
      marginBottom: '6px'
    } as React.CSSProperties,

    itemDesc: {
      fontSize: '14px',
      color: '#374151',
      marginBottom: '8px',
      fontWeight: '500'
    } as React.CSSProperties,

    itemMeta: {
      fontSize: '13px',
      color: '#6b7280',
      display: 'flex',
      gap: '12px',
      flexWrap: 'wrap'
    } as React.CSSProperties,

    metaItem: {
      display: 'flex',
      alignItems: 'center',
      gap: '4px'
    } as React.CSSProperties,

    priceTag: {
      fontSize: '18px',
      fontWeight: '700',
      color: '#059669',
      whiteSpace: 'nowrap'
    } as React.CSSProperties,

    stockBadgeSmall: {
      fontSize: '11px',
      fontWeight: '600',
      padding: '4px 10px',
      borderRadius: '6px',
      whiteSpace: 'nowrap'
    } as React.CSSProperties,

    emptyState: {
      padding: '48px 24px',
      textAlign: 'center'
    } as React.CSSProperties,

    emptyIcon: {
      fontSize: '48px',
      marginBottom: '16px'
    } as React.CSSProperties,

    emptyText: {
      fontSize: '16px',
      color: '#6b7280',
      fontWeight: '500'
    } as React.CSSProperties,

    skeletonContainer: {
      padding: '8px'
    } as React.CSSProperties,

    skeletonItem: {
      padding: '16px 20px',
      borderBottom: '1px solid #f3f4f6'
    } as React.CSSProperties,

    skeletonHeader: {
      display: 'flex',
      justifyContent: 'space-between',
      marginBottom: '12px'
    } as React.CSSProperties,

    skeletonBox: {
      height: '14px',
      backgroundColor: '#e5e7eb',
      borderRadius: '6px'
    } as React.CSSProperties,

    // ✅ DETAY KART
    detailCard: {
      backgroundColor: 'white',
      borderRadius: '16px',
      overflow: 'hidden',
      boxShadow: '0 4px 12px rgba(0,0,0,0.08)'
    } as React.CSSProperties,

    detailHeader: {
      background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
      padding: '32px',
      color: 'white',
      position: 'relative'
    } as React.CSSProperties,

    productImageSection: {
      display: 'flex',
      gap: '24px',
      alignItems: 'flex-start'
    } as React.CSSProperties,

    productImage: {
      width: '120px',
      height: '120px',
      borderRadius: '12px',
      objectFit: 'cover',
      border: '3px solid rgba(255,255,255,0.3)',
      backgroundColor: 'rgba(255,255,255,0.1)'
    } as React.CSSProperties,

    productImagePlaceholder: {
      width: '120px',
      height: '120px',
      borderRadius: '12px',
      border: '3px solid rgba(255,255,255,0.3)',
      backgroundColor: 'rgba(255,255,255,0.1)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: '48px'
    } as React.CSSProperties,

    productInfo: {
      flex: 1
    } as React.CSSProperties,

    productCode: {
      fontSize: '28px',
      fontWeight: '700',
      marginBottom: '8px',
      letterSpacing: '-0.5px'
    } as React.CSSProperties,

    productTitle: {
      fontSize: '18px',
      fontWeight: '500',
      opacity: 0.95,
      lineHeight: '1.5',
      marginBottom: '16px'
    } as React.CSSProperties,

    productBadges: {
      display: 'flex',
      gap: '8px',
      flexWrap: 'wrap'
    } as React.CSSProperties,

    badge: {
      padding: '6px 12px',
      borderRadius: '6px',
      fontSize: '12px',
      fontWeight: '600',
      backgroundColor: 'rgba(255,255,255,0.2)',
      backdropFilter: 'blur(10px)'
    } as React.CSSProperties,

    closeButton: {
      position: 'absolute',
      top: '24px',
      right: '24px',
      padding: '10px 20px',
      backgroundColor: 'rgba(255, 255, 255, 0.2)',
      border: 'none',
      borderRadius: '8px',
      cursor: 'pointer',
      fontSize: '14px',
      fontWeight: '600',
      color: 'white',
      transition: 'all 0.2s',
      backdropFilter: 'blur(10px)'
    } as React.CSSProperties,

    detailBody: {
      padding: '32px'
    } as React.CSSProperties,

    detailSection: {
      marginBottom: '32px'
    } as React.CSSProperties,

    sectionTitle: {
      fontSize: '14px',
      fontWeight: '700',
      color: '#6b7280',
      textTransform: 'uppercase',
      letterSpacing: '0.5px',
      marginBottom: '16px',
      display: 'flex',
      alignItems: 'center',
      gap: '8px'
    } as React.CSSProperties,

    detailGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
      gap: '16px'
    } as React.CSSProperties,

    detailItem: {
      padding: '16px',
      backgroundColor: '#f9fafb',
      borderRadius: '12px',
      border: '1px solid #e5e7eb'
    } as React.CSSProperties,

    detailLabel: {
      fontSize: '12px',
      fontWeight: '600',
      color: '#6b7280',
      marginBottom: '6px',
      textTransform: 'uppercase',
      letterSpacing: '0.3px'
    } as React.CSSProperties,

    detailValue: {
      fontSize: '16px',
      fontWeight: '600',
      color: '#1f2937'
    } as React.CSSProperties,

    priceSection: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
      gap: '16px',
      padding: '24px',
      background: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)',
      borderRadius: '12px'
    } as React.CSSProperties,

    priceBox: {
      padding: '20px',
      backgroundColor: 'white',
      borderRadius: '10px',
      border: '2px solid #059669'
    } as React.CSSProperties,

    priceLabelLarge: {
      fontSize: '12px',
      color: '#065f46',
      fontWeight: '700',
      marginBottom: '8px',
      textTransform: 'uppercase',
      letterSpacing: '0.5px'
    } as React.CSSProperties,

    priceValueLarge: {
      fontSize: '28px',
      fontWeight: '800',
      color: '#059669',
      letterSpacing: '-0.5px'
    } as React.CSSProperties,

    stockSection: {
      display: 'grid',
      gridTemplateColumns: 'repeat(3, 1fr)',
      gap: '16px',
      marginTop: '24px'
    } as React.CSSProperties,

    stockCard: {
      padding: '20px',
      borderRadius: '12px',
      textAlign: 'center'
    } as React.CSSProperties,

    stockLabel: {
      fontSize: '12px',
      fontWeight: '600',
      marginBottom: '8px',
      opacity: 0.8
    } as React.CSSProperties,

    stockValue: {
      fontSize: '32px',
      fontWeight: '700'
    } as React.CSSProperties,

    lotSection: {
      padding: '20px',
      backgroundColor: '#fef3c7',
      borderRadius: '12px',
      border: '2px dashed #f59e0b'
    } as React.CSSProperties,

    lotTitle: {
      fontSize: '14px',
      fontWeight: '700',
      color: '#92400e',
      marginBottom: '12px',
      display: 'flex',
      alignItems: 'center',
      gap: '8px'
    } as React.CSSProperties,

    lotContent: {
      fontSize: '16px',
      color: '#78350f',
      fontWeight: '600',
      lineHeight: '1.8'
    } as React.CSSProperties
  };

  return (
    <div style={styles.container}>
      <style>
        {`
          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          
          @keyframes progress {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(400%); }
          }
          
          @keyframes shimmer {
            0% { background-position: -1000px 0; }
            100% { background-position: 1000px 0; }
          }
          
          .shimmer {
            background: linear-gradient(
              90deg,
              #e5e7eb 0%,
              #f3f4f6 50%,
              #e5e7eb 100%
            );
            background-size: 1000px 100%;
            animation: shimmer 2s infinite;
          }
          
          .dropdown-item:hover {
            background-color: #f9fafb;
          }
            .dropdown-item:last-child {
            border-bottom: none;
          }
          
          .close-btn:hover {
            background-color: rgba(255, 255, 255, 0.3) !important;
          }

          /* Custom Scrollbar */
          ::-webkit-scrollbar {
            width: 8px;
          }
          
          ::-webkit-scrollbar-track {
            background: #f1f1f1;
            border-radius: 10px;
          }
          
          ::-webkit-scrollbar-thumb {
            background: #cbd5e1;
            border-radius: 10px;
          }
          
          ::-webkit-scrollbar-thumb:hover {
            background: #94a3b8;
          }
        `}
      </style>

      {/* Header */}
      <div style={styles.header}>
        <h1 style={styles.title}>🔍 Ürün Arama</h1>
        <p style={styles.subtitle}>
          Ürün kodu, açıklama veya barkod ile arama yapın
        </p>
      </div>

      {/* Search Section */}
      <div style={styles.searchSection}>
        <div style={styles.searchWrapper} ref={dropdownRef}>
          <div style={styles.searchBox}>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => handleSearchInputChange(e.target.value)}
              placeholder="Ürün kodu, adı veya barkod giriniz (min. 3 karakter)..."
              style={{
                ...styles.input,
                ...(loading || searchTerm.length >= 3 ? styles.inputFocused : {})
              }}
              autoFocus
            />
            
            <div style={styles.searchIconContainer}>
              {loading && <div style={styles.spinner}></div>}
              <span style={{ fontSize: '20px', color: loading ? '#3b82f6' : '#9ca3af' }}>
                {loading ? '' : '🔍'}
              </span>
            </div>

            {loading && (
              <div style={styles.progressBar}>
                <div style={styles.progressBarFill}></div>
              </div>
            )}
          </div>

          {/* Dropdown */}
          {showDropdown && searchTerm.length >= 3 && (
            <div style={styles.dropdown}>
              {loading ? (
                <SkeletonLoader />
              ) : error ? (
                <div style={styles.emptyState}>
                  <div style={styles.emptyIcon}>😕</div>
                  <div style={styles.emptyText}>{error}</div>
                </div>
              ) : suggestions.length === 0 ? (
                <div style={styles.emptyState}>
                  <div style={styles.emptyIcon}>🔍</div>
                  <div style={styles.emptyText}>Sonuç bulunamadı</div>
                </div>
              ) : (
                suggestions.map((product, index) => (
                  <div
                    key={`${product.itemCode}-${product.barcode}-${index}`}
                    style={styles.dropdownItem}
                    className="dropdown-item"
                    onClick={() => handleProductSelect(product)}
                  >
                    <div style={styles.dropdownItemLeft}>
                      <div style={styles.itemCode}>{product.itemCode}</div>
                      <div style={styles.itemDesc}>{product.itemDescription}</div>
                      <div style={styles.itemMeta}>
                        {product.colorDescription && (
                          <span style={styles.metaItem}>
                            🎨 {product.colorDescription}
                          </span>
                        )}
                        {product.itemDim1Code && (
                          <span style={styles.metaItem}>
                            📏 {product.itemDim1Code}
                          </span>
                        )}
                        <span style={styles.metaItem}>
                          📦 Stok: {product.inventoryQty1}
                        </span>
                        <span style={styles.metaItem}>
                          🏷️ {product.barcode}
                        </span>
                      </div>
                    </div>
                    
                    <div style={styles.dropdownItemRight}>
                      {product.salePrice > 0 && (
                        <div style={styles.priceTag}>
                          € {formatPrice(product.salePrice)}
                        </div>
                      )}
                      <div style={{
                        ...styles.stockBadgeSmall,
                        backgroundColor: getStockStatus(product.inventoryQty1).bg,
                        color: getStockStatus(product.inventoryQty1).color
                      }}>
                        {getStockStatus(product.inventoryQty1).icon} {getStockStatus(product.inventoryQty1).text}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* ✅ LOADING SKELETON (Detay yüklenirken) */}
      {loadingDetail && <DetailSkeleton />}

      {/* ✅ SELECTED PRODUCT DETAIL */}
      {!loadingDetail && selectedProduct && (
        <div style={styles.detailCard}>
          {/* Header with Image */}
          <div style={styles.detailHeader}>
            <button
              onClick={handleClearSelection}
              style={styles.closeButton}
              className="close-btn"
            >
              ✕ Kapat
            </button>

            <div style={styles.productImageSection}>
              {selectedProduct.photo ? (
                <img 
                  src={selectedProduct.photo} 
                  alt={selectedProduct.itemDescription}
                  style={styles.productImage}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              ) : (
                <div style={styles.productImagePlaceholder}>
                  📦
                </div>
              )}

              <div style={styles.productInfo}>
                <div style={styles.productCode}>{selectedProduct.itemCode}</div>
                <div style={styles.productTitle}>{selectedProduct.itemDescription}</div>
                
                <div style={styles.productBadges}>
                  {selectedProduct.colorDescription && (
                    <div style={styles.badge}>
                      🎨 {selectedProduct.colorDescription}
                    </div>
                  )}
                  {selectedProduct.itemDim1Code && (
                    <div style={styles.badge}>
                      📏 {selectedProduct.itemDim1Code}
                    </div>
                  )}
                  {selectedProduct.barcode && (
                    <div style={styles.badge}>
                      🏷️ {selectedProduct.barcode}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Body */}
          <div style={styles.detailBody}>
            {/* ✅ STOK BİLGİLERİ */}
            <div style={styles.detailSection}>
              <div style={styles.sectionTitle}>
                📊 STOK BİLGİLERİ
              </div>
              <div style={styles.stockSection}>
                <div style={{
                  ...styles.stockCard,
                  backgroundColor: '#e8f5e9',
                  border: '2px solid #2e7d32'
                }}>
                  <div style={{...styles.stockLabel, color: '#2e7d32'}}>
                    Toplam Stok
                  </div>
                  <div style={{...styles.stockValue, color: '#2e7d32'}}>
                    {selectedProduct.inventoryQty1}
                  </div>
                </div>

                <div style={{
                  ...styles.stockCard,
                  backgroundColor: '#e3f2fd',
                  border: '2px solid #1976d2'
                }}>
                  <div style={{...styles.stockLabel, color: '#1565c0'}}>
                    Kullanılabilir
                  </div>
                  <div style={{...styles.stockValue, color: '#1565c0'}}>
                    {selectedProduct.availableInventoryQty1}
                  </div>
                </div>

                <div style={{
                  ...styles.stockCard,
                  backgroundColor: '#fff3e0',
                  border: '2px solid #f57c00'
                }}>
                  <div style={{...styles.stockLabel, color: '#e65100'}}>
                    Açık Sipariş
                  </div>
                  <div style={{...styles.stockValue, color: '#e65100'}}>
                    {selectedProduct.remaningOrderQty}
                  </div>
                </div>
              </div>
            </div>

            {/* ✅ ÜRÜN BİLGİLERİ */}
            <div style={styles.detailSection}>
              <div style={styles.sectionTitle}>
                📦 ÜRÜN BİLGİLERİ
              </div>
              <div style={styles.detailGrid}>
                <div style={styles.detailItem}>
                  <div style={styles.detailLabel}>Ürün Kodu</div>
                  <div style={styles.detailValue}>{selectedProduct.itemCode}</div>
                </div>
                
                <div style={styles.detailItem}>
                  <div style={styles.detailLabel}>Barkod</div>
                  <div style={styles.detailValue}>{selectedProduct.barcode}</div>
                </div>

                {selectedProduct.colorCode && (
                  <div style={styles.detailItem}>
                    <div style={styles.detailLabel}>Renk Kodu</div>
                    <div style={styles.detailValue}>{selectedProduct.colorCode}</div>
                  </div>
                )}

                {selectedProduct.colorDescription && (
                  <div style={styles.detailItem}>
                    <div style={styles.detailLabel}>Renk</div>
                    <div style={styles.detailValue}>{selectedProduct.colorDescription}</div>
                  </div>
                )}

                {selectedProduct.itemDim1Code && (
                  <div style={styles.detailItem}>
                    <div style={styles.detailLabel}>Beden</div>
                    <div style={styles.detailValue}>{selectedProduct.itemDim1Code}</div>
                  </div>
                )}

                {selectedProduct.itemDim2Code && (
                  <div style={styles.detailItem}>
                    <div style={styles.detailLabel}>Boy</div>
                    <div style={styles.detailValue}>{selectedProduct.itemDim2Code}</div>
                  </div>
                )}

                <div style={styles.detailItem}>
                  <div style={styles.detailLabel}>KDV Oranı</div>
                  <div style={styles.detailValue}>%{selectedProduct.vatRate}</div>
                </div>

                <div style={styles.detailItem}>
                  <div style={styles.detailLabel}>Fiyat Grubu</div>
                  <div style={styles.detailValue}>{selectedProduct.pricegroupCode || '-'}</div>
                </div>
              </div>
            </div>

            {/* ✅ FİYAT BİLGİLERİ */}
            <div style={styles.detailSection}>
              <div style={styles.sectionTitle}>
                💰 FİYAT BİLGİLERİ
              </div>
              <div style={styles.priceSection}>
                <div style={styles.priceBox}>
                  <div style={styles.priceLabelLarge}>KDV Hariç Fiyat</div>
                  <div style={styles.priceValueLarge}>
                    € {formatPrice(selectedProduct.price)}
                  </div>
                </div>

                <div style={{...styles.priceBox, borderColor: '#059669'}}>
                  <div style={styles.priceLabelLarge}>KDV Dahil Fiyat</div>
                  <div style={styles.priceValueLarge}>
                    € {formatPrice(selectedProduct.priceVI)}
                  </div>
                </div>

                <div style={styles.priceBox}>
                  <div style={styles.priceLabelLarge}>KDV Tutarı</div>
                  <div style={styles.priceValueLarge}>
                    € {formatPrice(selectedProduct.kdv)}
                  </div>
                </div>

                {selectedProduct.minPriceVI > 0 && (
                  <div style={{...styles.priceBox, borderColor: '#dc2626'}}>
                    <div style={{...styles.priceLabelLarge, color: '#991b1b'}}>
                      Min. Satış Fiyatı
                    </div>
                    <div style={{...styles.priceValueLarge, color: '#dc2626'}}>
                      € {formatPrice(selectedProduct.minPriceVI)}
                    </div>
                  </div>
                )}

                {selectedProduct.purchasePrice > 0 && (
                  <div style={{...styles.priceBox, borderColor: '#7c3aed'}}>
                    <div style={{...styles.priceLabelLarge, color: '#5b21b6'}}>
                      Alış Fiyatı
                    </div>
                    <div style={{...styles.priceValueLarge, color: '#7c3aed'}}>
                      € {formatPrice(selectedProduct.purchasePrice)}
                    </div>
                  </div>
                )}

                {selectedProduct.priceTekil > 0 && selectedProduct.lotQty1 > 1 && (
                  <div style={{...styles.priceBox, borderColor: '#0891b2'}}>
                    <div style={{...styles.priceLabelLarge, color: '#0e7490'}}>
                      Tekil Fiyat
                    </div>
                    <div style={{...styles.priceValueLarge, color: '#0891b2'}}>
                      € {formatPrice(selectedProduct.priceTekil)}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* ✅ LOT BİLGİLERİ (Eğer varsa) */}
            {selectedProduct.lotQty1 > 1 && (
              <div style={styles.detailSection}>
                <div style={styles.sectionTitle}>
                  📋 LOT BİLGİLERİ
                </div>
                <div style={styles.lotSection}>
                  <div style={styles.lotTitle}>
                    📦 Lot Miktarı: {selectedProduct.lotQty1} Adet
                  </div>
                  {selectedProduct.lotIcerigi && (
                    <div style={styles.lotContent}>
                      🔢 İçerik: {selectedProduct.lotIcerigi}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ✅ PARA BİRİMİ BİLGİSİ */}
            <div style={styles.detailSection}>
              <div style={styles.sectionTitle}>
                💱 PARA BİRİMİ
              </div>
              <div style={styles.detailGrid}>
                <div style={styles.detailItem}>
                  <div style={styles.detailLabel}>Döküman Para Birimi</div>
                  <div style={styles.detailValue}>{selectedProduct.docCurrencyCode}</div>
                </div>
                <div style={styles.detailItem}>
                  <div style={styles.detailLabel}>Satış Para Birimi</div>
                  <div style={styles.detailValue}>{selectedProduct.saleCurrencyCode}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductSearchPage;