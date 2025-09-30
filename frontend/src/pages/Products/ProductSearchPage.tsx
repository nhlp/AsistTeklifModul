// src/pages/Products/ProductSearchPage.tsx
import React, { useState, useEffect } from 'react';
import api from '../../api/apiClient';

// Types
interface ProductListItem {
  productCode: string;
  productDescription: string;
  brand?: string;
  category?: string;
  stockQuantity?: string;
  productTypeDescription?: string;
  isBlocked: boolean;
  hasVariants: boolean;
}

interface ProductSearchResponse {
  products: ProductListItem[];
  totalCount: number;
  skip: number;
  take: number;
  hasMore: boolean;
}

interface ProductAutocomplete {
  productCode: string;
  displayName: string;
  brand?: string;
  category?: string;
  hasVariants: boolean;
}

const ProductSearchPage: React.FC = () => {
  // States
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [autocompleteOptions, setAutocompleteOptions] = useState<ProductAutocomplete[]>([]);
  const [showAutocomplete, setShowAutocomplete] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
const [searchTimeout, setSearchTimeout] = useState<number | null>(null);

  const pageSize = 20;

  // Autocomplete arama (debounced)
  const handleAutocompleteSearch = async (term: string) => {
    if (term.length < 2) {
      setAutocompleteOptions([]);
      setShowAutocomplete(false);
      return;
    }

    try {
      const response = await api.get('/api/Products/autocomplete', {
        params: { searchTerm: term, maxResults: 10 }
      });
      setAutocompleteOptions(response.data || []);
      setShowAutocomplete(true);
    } catch (error) {
      console.error('Autocomplete failed:', error);
      setAutocompleteOptions([]);
      setShowAutocomplete(false);
    }
  };

  // Search input değişiklik handler
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchTerm(value);

    // Clear existing timeout
    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }

    // Set new debounced timeout
    const timeout = setTimeout(() => {
      handleAutocompleteSearch(value);
    }, 300);

    setSearchTimeout(timeout);
  };

  // Ana ürün arama fonksiyonu
  const searchProducts = async (page = 1, term = searchTerm) => {
    const trimmedTerm = term.trim();
    if (!trimmedTerm) {
      setProducts([]);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    setShowAutocomplete(false);

    try {
      const response = await api.get('/api/Products/search', {
        params: {
          searchTerm: trimmedTerm,
          skip: (page - 1) * pageSize,
          take: pageSize,
          excludeBlocked: true
        }
      });

      const data = response.data;
      setProducts(data.products || []);
      setCurrentPage(page);
      
      // Calculate total pages
      const estimatedTotal = data.skip + data.products.length + (data.hasMore ? pageSize : 0);
      setTotalPages(Math.ceil(estimatedTotal / pageSize));
      
    } catch (err: any) {
      const errorMessage = err.response?.data?.message || 'Arama sırasında hata oluştu.';
      setError(errorMessage);
      setProducts([]);
      setCurrentPage(1);
      setTotalPages(0);
      console.error('Product search error:', err);
    } finally {
      setLoading(false);
    }
  };

  // Autocomplete seçim handler
  const handleAutocompleteSelect = (option: ProductAutocomplete) => {
    setSearchTerm(option.productCode);
    setShowAutocomplete(false);
    searchProducts(1, option.productCode);
  };

  // Enter tuşu ile arama
  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      searchProducts(1);
    }
    if (e.key === 'Escape') {
      setShowAutocomplete(false);
    }
  };

  // Sayfa değiştirme
  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages && !loading) {
      searchProducts(page);
    }
  };

  // Temizlik işlemleri
  useEffect(() => {
    return () => {
      if (searchTimeout) {
        clearTimeout(searchTimeout);
      }
    };
  }, [searchTimeout]);

  // Autocomplete dışında tıklama
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('.search-container')) {
        setShowAutocomplete(false);
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  // Styles
  const styles = {
    container: {
      maxWidth: '1200px',
      margin: '0 auto',
      padding: '20px',
      fontFamily: 'system-ui, -apple-system, sans-serif'
    } as React.CSSProperties,

    header: {
      marginBottom: '32px'
    } as React.CSSProperties,

    title: {
      fontSize: '32px',
      fontWeight: '700',
      color: '#1a1a1a',
      margin: '0 0 24px 0'
    } as React.CSSProperties,

    searchContainer: {
      position: 'relative',
      marginBottom: '20px'
    } as React.CSSProperties,

    searchBox: {
      display: 'flex',
      gap: '12px',
      alignItems: 'stretch'
    } as React.CSSProperties,

    inputContainer: {
      flex: 1,
      position: 'relative'
    } as React.CSSProperties,

    input: {
      width: '100%',
      padding: '16px 20px',
      fontSize: '16px',
      border: '2px solid #e0e0e0',
      borderRadius: '12px',
      outline: 'none',
      transition: 'all 0.2s ease',
      fontFamily: 'inherit',
      backgroundColor: '#fff',
      boxSizing: 'border-box'
    } as React.CSSProperties,

    inputFocused: {
      borderColor: '#1976d2',
      boxShadow: '0 0 0 3px rgba(25, 118, 210, 0.1)'
    } as React.CSSProperties,

    searchButton: {
      padding: '16px 32px',
      fontSize: '16px',
      fontWeight: '600',
      backgroundColor: '#1976d2',
      color: 'white',
      border: 'none',
      borderRadius: '12px',
      cursor: 'pointer',
      transition: 'all 0.2s ease',
      minWidth: '120px',
      fontFamily: 'inherit'
    } as React.CSSProperties,

    searchButtonDisabled: {
      backgroundColor: '#ccc',
      cursor: 'not-allowed'
    } as React.CSSProperties,

    autocomplete: {
      position: 'absolute',
      top: '100%',
      left: 0,
      right: 0,
      backgroundColor: 'white',
      border: '1px solid #ddd',
      borderRadius: '12px',
      boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
      zIndex: 1000,
      maxHeight: '400px',
      overflowY: 'auto',
      marginTop: '4px'
    } as React.CSSProperties,

    autocompleteItem: {
      padding: '16px 20px',
      cursor: 'pointer',
      transition: 'background-color 0.2s',
      borderBottom: '1px solid #f5f5f5'
    } as React.CSSProperties,

    autocompleteItemHover: {
      backgroundColor: '#f8f9fa'
    } as React.CSSProperties,

    error: {
      backgroundColor: '#ffebee',
      color: '#c62828',
      padding: '16px 20px',
      borderRadius: '12px',
      marginBottom: '24px',
      border: '1px solid #ffcdd2',
      fontSize: '14px'
    } as React.CSSProperties,

    loading: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      padding: '80px 20px',
      color: '#666'
    } as React.CSSProperties,

    spinner: {
      width: '48px',
      height: '48px',
      border: '4px solid #f3f3f3',
      borderTop: '4px solid #1976d2',
      borderRadius: '50%',
      animation: 'spin 1s linear infinite',
      marginBottom: '16px'
    } as React.CSSProperties,

    resultsInfo: {
      fontSize: '14px',
      color: '#666',
      marginBottom: '24px'
    } as React.CSSProperties,

    grid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill, minmax(400px, 1fr))',
      gap: '24px',
      marginBottom: '40px'
    } as React.CSSProperties,

    card: {
      border: '1px solid #e0e0e0',
      borderRadius: '16px',
      padding: '24px',
      backgroundColor: 'white',
      boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
      transition: 'all 0.3s ease'
    } as React.CSSProperties,

    cardBlocked: {
      border: '2px dashed #f44336',
      backgroundColor: '#fafafa',
      opacity: 0.7
    } as React.CSSProperties,

    cardHeader: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: '16px'
    } as React.CSSProperties,

    productCode: {
      margin: 0,
      fontSize: '20px',
      fontWeight: '700',
      color: '#1976d2'
    } as React.CSSProperties,

    badge: {
      backgroundColor: '#e3f2fd',
      color: '#1976d2',
      fontSize: '12px',
      padding: '6px 12px',
      borderRadius: '6px',
      fontWeight: '600'
    } as React.CSSProperties,

    description: {
      margin: '0 0 16px 0',
      fontSize: '16px',
      lineHeight: '1.5',
      color: '#333',
      minHeight: '48px'
    } as React.CSSProperties,

    details: {
      fontSize: '14px',
      color: '#666',
      lineHeight: '1.6'
    } as React.CSSProperties,

    blockedBadge: {
      marginTop: '16px',
      backgroundColor: '#ffebee',
      color: '#c62828',
      padding: '10px 16px',
      borderRadius: '8px',
      fontSize: '12px',
      fontWeight: '700',
      textAlign: 'center'
    } as React.CSSProperties,

    pagination: {
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      gap: '16px',
      marginTop: '40px'
    } as React.CSSProperties,

    pageButton: {
      padding: '12px 24px',
      border: '1px solid #ddd',
      backgroundColor: 'white',
      cursor: 'pointer',
      borderRadius: '8px',
      fontSize: '14px',
      fontWeight: '600',
      transition: 'all 0.2s ease'
    } as React.CSSProperties,

    pageButtonDisabled: {
      backgroundColor: '#f5f5f5',
      cursor: 'not-allowed',
      opacity: 0.6
    } as React.CSSProperties,

    emptyState: {
      textAlign: 'center',
      padding: '80px 20px',
      color: '#666'
    } as React.CSSProperties
  };

  return (
    <div style={styles.container}>
      <style>
        {`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
          
          .search-container input:focus {
            border-color: #1976d2;
            box-shadow: 0 0 0 3px rgba(25, 118, 210, 0.1);
          }
          
          .search-button:hover:not(:disabled) {
            background-color: #1565c0;
            transform: translateY(-1px);
          }
          
          .product-card:hover {
            transform: translateY(-4px);
            box-shadow: 0 8px 32px rgba(0,0,0,0.15);
          }
          
          .page-button:hover:not(:disabled) {
            background-color: #f0f0f0;
            border-color: #1976d2;
          }
        `}
      </style>

      {/* Header */}
      <div style={styles.header}>
        <h1 style={styles.title}>Ürün Arama</h1>

        {/* Search Container */}
        <div style={styles.searchContainer} className="search-container">
          <div style={styles.searchBox}>
            <div style={styles.inputContainer}>
              <input
                type="text"
                value={searchTerm}
                onChange={handleSearchChange}
                onKeyDown={handleKeyPress}
                placeholder="Ürün kodu, ismi veya marka ile ara..."
                style={styles.input}
                className="search-input"
                onFocus={() => {
                  if (autocompleteOptions.length > 0) {
                    setShowAutocomplete(true);
                  }
                }}
              />

              {/* Autocomplete Dropdown */}
              {showAutocomplete && autocompleteOptions.length > 0 && (
                <div style={styles.autocomplete}>
                  {autocompleteOptions.map((option, index) => (
                    <div
                      key={option.productCode}
                      onClick={() => handleAutocompleteSelect(option)}
                      style={styles.autocompleteItem}
                      onMouseEnter={(e) => {
                        (e.target as HTMLElement).style.backgroundColor = '#f8f9fa';
                      }}
                      onMouseLeave={(e) => {
                        (e.target as HTMLElement).style.backgroundColor = 'transparent';
                      }}
                    >
                      <div style={{ fontWeight: '600', marginBottom: '4px', color: '#1976d2' }}>
                        {option.productCode}
                      </div>
                      <div style={{ fontSize: '14px', color: '#333', marginBottom: '2px' }}>
                        {option.displayName}
                      </div>
                      {(option.brand || option.category) && (
                        <div style={{ fontSize: '12px', color: '#999' }}>
                          {[option.brand, option.category].filter(Boolean).join(' • ')}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={() => searchProducts(1)}
              disabled={loading || !searchTerm.trim()}
              style={{
                ...styles.searchButton,
                ...(loading || !searchTerm.trim() ? styles.searchButtonDisabled : {}),
              }}
              className="search-button"
            >
              {loading ? 'Aranıyor...' : 'Ara'}
            </button>
          </div>
        </div>

        {/* Results Info */}
        {products.length > 0 && (
          <div style={styles.resultsInfo}>
            Sayfa {currentPage} / {totalPages} • {products.length} ürün gösteriliyor
          </div>
        )}
      </div>

      {/* Error Message */}
      {error && (
        <div style={styles.error}>
          ⚠️ {error}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div style={styles.loading}>
          <div style={styles.spinner} />
          <p style={{ fontSize: '16px', margin: 0 }}>Aranıyor...</p>
        </div>
      )}

      {/* Results Grid */}
      {products.length > 0 && !loading && (
        <div style={styles.grid}>
          {products.map((product, index) => (
            <div
              key={`${product.productCode}-${index}`}
              style={{
                ...styles.card,
                ...(product.isBlocked ? styles.cardBlocked : {})
              }}
              className="product-card"
            >
              {/* Product Header */}
              <div style={styles.cardHeader}>
                <h3 style={styles.productCode}>
                  {product.productCode}
                </h3>
                {product.hasVariants && (
                  <span style={styles.badge}>
                    Varyantlı
                  </span>
                )}
              </div>

              {/* Description */}
              <p style={styles.description}>
                {product.productDescription}
              </p>

              {/* Details */}
              <div style={styles.details}>
                {product.brand && (
                  <div style={{ marginBottom: '6px' }}>
                    <strong>Marka:</strong> {product.brand}
                  </div>
                )}
                {product.category && (
                  <div style={{ marginBottom: '6px' }}>
                    <strong>Kategori:</strong> {product.category}
                  </div>
                )}
                {product.stockQuantity && (
                  <div style={{ marginBottom: '6px' }}>
                    <strong>Stok:</strong> {product.stockQuantity} adet
                  </div>
                )}
                {product.productTypeDescription && (
                  <div style={{ marginBottom: '6px' }}>
                    <strong>Tip:</strong> {product.productTypeDescription}
                  </div>
                )}
              </div>

              {/* Blocked Badge */}
              {product.isBlocked && (
                <div style={styles.blockedBadge}>
                  ⚠️ BLOKE ÜRÜN
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && !loading && (
        <div style={styles.pagination}>
          <button
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage === 1}
            style={{
              ...styles.pageButton,
              ...(currentPage === 1 ? styles.pageButtonDisabled : {})
            }}
            className="page-button"
          >
            ← Önceki
          </button>

          <span style={{ fontSize: '16px', color: '#666', fontWeight: '600' }}>
            {currentPage} / {totalPages}
          </span>

          <button
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage >= totalPages}
            style={{
              ...styles.pageButton,
              ...(currentPage >= totalPages ? styles.pageButtonDisabled : {})
            }}
            className="page-button"
          >
            Sonraki →
          </button>
        </div>
      )}

      {/* Empty States */}
      {!loading && products.length === 0 && searchTerm && !error && (
        <div style={styles.emptyState}>
          <div style={{ fontSize: '64px', marginBottom: '24px' }}>🔍</div>
          <h3 style={{ fontSize: '24px', marginBottom: '12px', color: '#333' }}>
            Sonuç bulunamadı
          </h3>
          <p style={{ fontSize: '16px', lineHeight: '1.5' }}>
            "<strong>{searchTerm}</strong>" için arama sonucu bulunamadı.<br />
            Farklı anahtar kelimeler deneyebilirsiniz.
          </p>
        </div>
      )}

      {/* Initial Empty State (henüz arama yapılmadıysa) */}
      {!loading && products.length === 0 && !searchTerm && !error && (
        <div style={styles.emptyState}>
          <div style={{ fontSize: '64px', marginBottom: '24px' }}>📦</div>
          <h3 style={{ fontSize: '24px', marginBottom: '12px', color: '#333' }}>
            Ürün Aramaya Başlayın
          </h3>
          <p style={{ fontSize: '16px', lineHeight: '1.5' }}>
            Yukarıdaki arama çubuğunu kullanarak ürün kodu, adı veya marka ile arama yapabilirsiniz.
          </p>
        </div>
      )}

    </div>
  );
};

export default ProductSearchPage;