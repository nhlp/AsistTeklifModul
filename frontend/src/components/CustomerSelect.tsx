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
      <div className="customer-info-card">
        <div className="customer-avatar">{selected.currAccDescription.charAt(0)}</div>
        <div className="customer-details">
          <h3>{selected.currAccDescription}</h3>
          <p>📋 {selected.currAccCode}</p>
        </div>
        <button className="btn btn-secondary change-customer-btn" onClick={handleClear}>🔄 Değiştir</button>
      </div>
    );
  }

  // Seçili değilse arama inputu
  return (
    <div className="form-group" ref={dropdownRef}>
      <label className="form-label">Müşteri Arama</label>
      <div className="input-loading-wrapper">
        <input
          type="text"
          className="form-input"
          placeholder="🔍 Müşteri Kodu veya Adı..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {loading && <div className="spinner input-loading-icon"></div>}
      </div>

      {showDropdown && suggestions.length > 0 && (
        <div className="search-dropdown">
          {suggestions.map(c => (
            <div key={c.id} className="search-item" onClick={() => handleSelect(c)}>
              <div className="search-item-title">{c.currAccCode || c.id}</div>
              <div className="search-item-subtitle">{c.currAccDescription}</div>
              {c.creditLimit > 0 && (
                <div className="search-item-meta">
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