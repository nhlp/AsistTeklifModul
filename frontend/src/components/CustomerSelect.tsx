import React, { useState, useEffect, useRef } from 'react';
import api from '../api/apiClient'; // Yolunu projene göre ayarla
// import './OrderCreatePage.css'; // CSS'leri ortak bir dosyaya alman iyi olur

export interface Customer {
  id: string;
  currAccCode?: string;
  currAccDescription: string;
  customerType: number;
  creditLimit: number;
  isProspect?: boolean;
  prospectCode?: string;
}

interface CustomerSelectProps {
  onCustomerSelect: (customer: Customer) => void;
  initialCustomer?: Customer | null;
}

const CustomerSelect: React.FC<CustomerSelectProps> = ({ onCustomerSelect, initialCustomer }) => {
  const [search, setSearch] = useState('');
  const [suggestions, setSuggestions] = useState<Customer[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Customer | null>(initialCustomer || null);

  const timeoutRef = useRef<number | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Dışarı tıklandığında dropdown kapatma
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Arama Mantığı (Debounce)
  useEffect(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    if (search.length < 3) {
      setSuggestions([]);
      setShowDropdown(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    timeoutRef.current = window.setTimeout(async () => {
      try {
        const res = await api.get('/api/CustomerSearch/hybrid', {
          params: { search }
        });

        const customers = (res.data.customers || []).map((c: any) => ({
          id: c.currAccCode || c.id,
          currAccCode: c.currAccCode,
          currAccDescription: c.currAccDescription,
          creditLimit: c.creditLimit || 0,
          customerType: c.customerType || 0,
          isProspect: c.isProspect,
          prospectCode: c.prospectCode
        }));

        setSuggestions(customers);
        setShowDropdown(customers.length > 0);
      } catch (err) {
        console.error("Müşteri arama hatası:", err);
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 500);
  }, [search]);

  const handleSelect = (customer: Customer) => {
    setSelected(customer);
    setSearch('');
    setShowDropdown(false);
    onCustomerSelect(customer); // Seçilen müşteriyi üst bileşene gönder
  };

  const handleClear = () => {
    setSelected(null);
    setSearch('');
    // Boş müşteri objesi veya null göndererek seçimi sıfırla
    // onCustomerSelect(null); // Eğer tip izin veriyorsa
  };

  // Eğer müşteri seçiliyse kart görünümü
  if (selected) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '12px 16px',
        backgroundColor: '#f0f9ff',
        border: '2px solid #0ea5e9',
        borderRadius: '10px',
      }}>
        <div style={{
          width: '40px',
          height: '40px',
          borderRadius: '50%',
          backgroundColor: '#0ea5e9',
          color: 'white',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: '700',
          fontSize: '18px',
          flexShrink: 0,
        }}>
          {selected.currAccDescription.charAt(0)}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: '600', fontSize: '15px', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {selected.currAccDescription}
          </div>
          <div style={{ fontSize: '13px', color: '#64748b' }}>📋 {selected.currAccCode}</div>
        </div>
        <button
          onClick={handleClear}
          style={{
            padding: '6px 12px',
            border: '1px solid #cbd5e1',
            borderRadius: '6px',
            backgroundColor: 'white',
            cursor: 'pointer',
            fontSize: '13px',
            flexShrink: 0,
          }}
        >
          🔄 Değiştir
        </button>
      </div>
    );
  }

  // Seçili değilse arama inputu
  return (
    <div style={{ position: 'relative', marginBottom: '4px' }} ref={dropdownRef}>
      <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', marginBottom: '8px', color: '#64748b' }}>
        Müşteri Arama
      </label>
      <div style={{ position: 'relative' }}>
        <input
          type="text"
          style={{
            width: '100%',
            padding: '12px 14px',
            fontSize: '15px',
            border: '2px solid #e5e7eb',
            borderRadius: '8px',
            outline: 'none',
            boxSizing: 'border-box',
          }}
          placeholder="🔍 Müşteri Kodu veya Adı..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {loading && (
          <div style={{
            position: 'absolute',
            right: '12px',
            top: '50%',
            transform: 'translateY(-50%)',
            width: '18px',
            height: '18px',
            border: '3px solid #e5e7eb',
            borderTopColor: '#0ea5e9',
            borderRadius: '50%',
            animation: 'spin 0.7s linear infinite',
          }} />
        )}
      </div>

      {showDropdown && suggestions.length > 0 && (
        <div style={{
          position: 'absolute',
          top: '100%',
          left: 0,
          right: 0,
          marginTop: '4px',
          backgroundColor: 'white',
          border: '1px solid #e5e7eb',
          borderRadius: '8px',
          boxShadow: '0 10px 40px rgba(0,0,0,0.15)',
          maxHeight: '300px',
          overflowY: 'auto',
          zIndex: 9999,
        }}>
          {suggestions.map(c => (
            <div
              key={c.id}
              onClick={() => handleSelect(c)}
              style={{
                padding: '12px 16px',
                borderBottom: '1px solid #f3f4f6',
                cursor: 'pointer',
              }}
              onMouseEnter={e => (e.currentTarget.style.backgroundColor = '#f0f9ff')}
              onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}
            >
              <div style={{ fontWeight: '600', fontSize: '14px', color: '#0f172a' }}>{c.currAccCode || c.id}</div>
              <div style={{ fontSize: '13px', color: '#64748b' }}>{c.currAccDescription}</div>
              {c.creditLimit > 0 && (
                <div style={{ fontSize: '12px', color: '#0ea5e9', marginTop: '2px' }}>
                  💳 Limit: {new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2 }).format(c.creditLimit)}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CustomerSelect;