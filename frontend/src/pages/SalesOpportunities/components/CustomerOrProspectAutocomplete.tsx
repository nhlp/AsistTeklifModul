// Satış Fırsatı formunda "Müşteri Adı" seçimi — serbest metin değil, sistemde kayıtlı
// Müşteri (Güncel Müşteri fırsatları için) ya da Müşteri Adayı (Müşteri Adayı fırsatları için)
// listesinden arama/seçim yapılır. Eşleşen kayıt yoksa, aynı isimle yeni bir Müşteri/Müşteri Adayı
// kaydı da buradan (aramanın altındaki "+ Yeni oluştur" seçeneğiyle) hızlıca oluşturulabilir.
import { useEffect, useMemo, useState } from 'react';
import { Autocomplete, TextField, CircularProgress, Alert } from '@mui/material';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import api from '../../../api/apiClient';
import { leadApi } from '../../../api/leadApi';
import { SalesOpportunityCategory } from '../../../api/salesOpportunityApi';

export interface CustomerOption {
    id: string;
    name: string;
    code?: string | null; // CurrAccCode ya da ProspectCode — sadece bilgilendirme amaçlı
}

const CREATE_NEW_ID = '__create_new__';

const normalizeTr = (s: string) => s
    .toLocaleLowerCase('tr-TR')
    .replace(/İ/g, 'i').replace(/ı/g, 'i').replace(/ü/g, 'u')
    .replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ç/g, 'c');

// Hızlı oluşturmada "Güncel Müşteri" için varsayılan müşteri tipi (Nebim CurrAccTypeCode: Toptan Müşteri).
// Gerektiğinde Müşteri Düzenle ekranından değiştirilebilir/tamamlanabilir.
const DEFAULT_NEW_CUSTOMER_TYPE = 3;

interface Props {
    category: number;
    value: CustomerOption | null;
    onChange: (value: CustomerOption | null) => void;
    error?: boolean;
    helperText?: string;
    disabled?: boolean;
    // Eşleşmeyen (import'tan gelen, sisteme bağlanmamış) bir kayıt düzenlenirken alanı boş
    // bırakmamak için Excel'deki/eski ismi arama kutusuna başlangıçta yazdırır.
    initialSearchText?: string;
}

export default function CustomerOrProspectAutocomplete({
    category, value, onChange, error, helperText, disabled, initialSearchText
}: Props) {
    const [inputValue, setInputValue] = useState(value ? '' : (initialSearchText || ''));
    const [customerOptions, setCustomerOptions] = useState<CustomerOption[]>([]);
    const [leadOptions, setLeadOptions] = useState<CustomerOption[] | null>(null); // null = henüz çekilmedi
    const [loading, setLoading] = useState(false);
    const [creating, setCreating] = useState(false);
    const [createError, setCreateError] = useState<string | null>(null);

    const isProspectMode = category === SalesOpportunityCategory.MusteriAdayi;

    // Güncel Müşteri: sunucudan arama metnine göre canlı arama (mevcut /api/CustomerSearch/hybrid)
    useEffect(() => {
        if (isProspectMode) return;
        if (inputValue.trim().length < 2) {
            setCustomerOptions([]);
            return;
        }
        let cancelled = false;
        setLoading(true);
        const timeoutId = setTimeout(async () => {
            try {
                const res = await api.get('/api/CustomerSearch/hybrid', { params: { search: inputValue, take: 20 } });
                if (cancelled) return;
                const options: CustomerOption[] = (res.data?.customers || []).map((c: any) => ({
                    id: c.id, name: c.currAccDescription, code: c.currAccCode,
                }));
                setCustomerOptions(options);
            } catch {
                if (!cancelled) setCustomerOptions([]);
            } finally {
                if (!cancelled) setLoading(false);
            }
        }, 300);
        return () => { cancelled = true; clearTimeout(timeoutId); };
    }, [inputValue, isProspectMode]);

    // Müşteri Adayı: /api/leads arama metni parametresi desteklemediğinden tüm liste bir kez
    // çekilip istemci tarafında filtrelenir (Aday Listesi ekranındaki arama deseniyle tutarlı).
    useEffect(() => {
        if (!isProspectMode || leadOptions !== null) return;
        setLoading(true);
        leadApi.list()
            .then(leads => setLeadOptions(leads.map(l => ({ id: l.id, name: l.currAccDescription, code: l.prospectCode }))))
            .catch(() => setLeadOptions([]))
            .finally(() => setLoading(false));
    }, [isProspectMode, leadOptions]);

    const filteredLeadOptions = useMemo(() => {
        if (!isProspectMode || !leadOptions) return [];
        const term = normalizeTr(inputValue.trim());
        if (!term) return leadOptions.slice(0, 20);
        return leadOptions.filter(o => normalizeTr(o.name).includes(term)).slice(0, 20);
    }, [isProspectMode, leadOptions, inputValue]);

    const baseOptions = isProspectMode ? filteredLeadOptions : customerOptions;

    // Yazılan isimle birebir eşleşen bir kayıt yoksa, listenin sonuna "+ Yeni oluştur" seçeneği eklenir.
    const trimmedInput = inputValue.trim();
    const hasExactMatch = trimmedInput.length > 0 &&
        baseOptions.some(o => normalizeTr(o.name) === normalizeTr(trimmedInput));
    const showCreateOption = trimmedInput.length > 1 && !hasExactMatch;
    const options: CustomerOption[] = showCreateOption
        ? [...baseOptions, { id: CREATE_NEW_ID, name: trimmedInput }]
        : baseOptions;

    const createProspect = async (name: string): Promise<CustomerOption> => {
        const created = await leadApi.create({ currAccDescription: name, addresses: [], contacts: [], communications: [] });
        const option: CustomerOption = { id: created.id, name: created.currAccDescription, code: created.prospectCode };
        setLeadOptions(prev => prev ? [option, ...prev] : [option]);
        return option;
    };

    const createCustomer = async (name: string): Promise<CustomerOption> => {
        const res = await api.post('/api/customers', {
            currAccDescription: name,
            customerType: DEFAULT_NEW_CUSTOMER_TYPE,
            firstName: null, lastName: null, identityNum: null, taxOffice: null, taxNumber: null, mersisNum: null,
            creditLimit: 0, isProspect: false, addresses: [], communications: [], contacts: []
        });
        const c = res.data;
        const option: CustomerOption = { id: c.id, name: c.currAccDescription, code: c.currAccCode };
        setCustomerOptions(prev => [option, ...prev]);
        return option;
    };

    const handleChange = async (newValue: CustomerOption | null) => {
        if (!newValue) { onChange(null); return; }
        if (newValue.id !== CREATE_NEW_ID) { onChange(newValue); return; }

        setCreating(true);
        setCreateError(null);
        try {
            const created = isProspectMode ? await createProspect(newValue.name) : await createCustomer(newValue.name);
            onChange(created);
        } catch (err: any) {
            setCreateError(err?.response?.data?.message || 'Yeni kayıt oluşturulamadı.');
        } finally {
            setCreating(false);
        }
    };

    return (
        <>
            <Autocomplete
                options={options}
                loading={loading || creating}
                value={value}
                onChange={(_, newValue) => handleChange(newValue)}
                inputValue={inputValue}
                onInputChange={(_, newInputValue) => setInputValue(newInputValue)}
                getOptionLabel={(option) => option.name}
                isOptionEqualToValue={(option, val) => option.id === val?.id}
                disabled={disabled || creating}
                fullWidth
                renderInput={(params) => (
                    <TextField
                        {...params}
                        label={isProspectMode ? 'Müşteri Adayı' : 'Müşteri'}
                        error={error}
                        helperText={creating ? 'Kayıt oluşturuluyor...' : helperText}
                        margin="normal"
                        InputProps={{
                            ...params.InputProps,
                            endAdornment: (
                                <>
                                    {(loading || creating) ? <CircularProgress color="inherit" size={20} /> : null}
                                    {params.InputProps.endAdornment}
                                </>
                            ),
                        }}
                    />
                )}
                renderOption={(props, option) => (
                    option.id === CREATE_NEW_ID ? (
                        <li {...props} key={option.id}>
                            <AddCircleOutlineIcon fontSize="small" sx={{ mr: 1, color: 'primary.main' }} />
                            "{option.name}" adında yeni {isProspectMode ? 'müşteri adayı' : 'müşteri'} oluştur
                        </li>
                    ) : (
                        <li {...props} key={option.id}>
                            {option.name}{option.code ? ` — ${option.code}` : ''}
                        </li>
                    )
                )}
                noOptionsText={
                    isProspectMode
                        ? 'Müşteri adayı bulunamadı'
                        : (inputValue.trim().length < 2 ? 'En az 2 karakter girin' : 'Sonuç bulunamadı')
                }
            />
            {createError && <Alert severity="error" sx={{ mt: -1, mb: 1 }} onClose={() => setCreateError(null)}>{createError}</Alert>}
        </>
    );
}
