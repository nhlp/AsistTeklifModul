// src/components/TaxOfficeAutocomplete.tsx
import React, { useState, useEffect } from 'react';
import { Autocomplete, TextField, CircularProgress } from '@mui/material';
import api from '../api/apiClient';

interface TaxOffice {
    taxOfficeCode: string;
    taxOfficeDescription: string;
}

interface TaxOfficeAutocompleteProps {
    value: string;
    onChange: (value: string) => void;
    error?: boolean;
    helperText?: string;
    disabled?: boolean;
}

export default function TaxOfficeAutocomplete({ 
    value, 
    onChange, 
    error, 
    helperText, 
    disabled 
}: TaxOfficeAutocompleteProps) {
    const [options, setOptions] = useState<TaxOffice[]>([]);
    const [loading, setLoading] = useState(false);
    const [inputValue, setInputValue] = useState('');

    // Arama fonksiyonu - debounce için setTimeout kullanıyoruz
    useEffect(() => {
        const timeoutId = setTimeout(async () => {
            if (inputValue.length < 2) {
                setOptions([]);
                return;
            }

            setLoading(true);
            try {
                // Geçici olarak tüm listeyi çekip filtreliyoruz
                // Daha sonra backend'de search endpoint'i ekleyebilirsiniz
                const response = await api.get<TaxOffice[]>('/api/TaxOffices');
                const filtered = response.data.filter(office => 
                    office.taxOfficeDescription
                        .toLowerCase()
                        .includes(inputValue.toLowerCase())
                ).slice(0, 20); // Sadece ilk 20 sonuç
                
                setOptions(filtered);
            } catch (error) {
                console.error('Vergi dairesi arama hatası:', error);
                setOptions([]);
            } finally {
                setLoading(false);
            }
        }, 300); // 300ms debounce

        return () => clearTimeout(timeoutId);
    }, [inputValue]);

    // Seçili değer için vergi dairesi açıklamasını bul
    const selectedOption = options.find(option => option.taxOfficeCode === value) || null;

    // Eğer value var ama options'da yok ise (ilk yüklemede), tek başına çek
    useEffect(() => {
        if (value && !selectedOption && !loading) {
            const fetchSelectedOffice = async () => {
                try {
                    const response = await api.get<TaxOffice[]>('/api/TaxOffices');
                    const found = response.data.find(office => office.taxOfficeCode === value);
                    if (found) {
                        setOptions(prev => [found, ...prev.filter(o => o.taxOfficeCode !== found.taxOfficeCode)]);
                    }
                } catch (error) {
                    console.error('Seçili vergi dairesi yüklenemedi:', error);
                }
            };
            fetchSelectedOffice();
        }
    }, [value, selectedOption, loading]);

    return (
        <Autocomplete
            options={options}
            loading={loading}
            value={selectedOption}
            onChange={(_, newValue) => {
                onChange(newValue?.taxOfficeCode || '');
            }}
            inputValue={inputValue}
            onInputChange={(_, newInputValue) => {
                setInputValue(newInputValue);
            }}
            getOptionLabel={(option) => option.taxOfficeDescription}
            isOptionEqualToValue={(option, value) => option.taxOfficeCode === value?.taxOfficeCode}
            disabled={disabled}
            fullWidth
            renderInput={(params) => (
                <TextField
                    {...params}
                    label="Vergi Dairesi"
                    error={error}
                    helperText={helperText}
                    margin="normal"
                    InputProps={{
                        ...params.InputProps,
                        endAdornment: (
                            <>
                                {loading ? <CircularProgress color="inherit" size={20} /> : null}
                                {params.InputProps.endAdornment}
                            </>
                        ),
                    }}
                />
            )}
            renderOption={(props, option) => (
                <li {...props} key={option.taxOfficeCode}>
                    {option.taxOfficeDescription}
                </li>
            )}
            noOptionsText={
                inputValue.length < 2 
                    ? "En az 2 karakter girin" 
                    : "Sonuç bulunamadı"
            }
        />
    );
}