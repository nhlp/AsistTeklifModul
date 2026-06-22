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
            if (inputValue.length < 3) {
                setOptions([]);
                return;
            }

            setLoading(true);
            try {
                // Backend'den anlık arama yapıyoruz
                const response = await api.get<TaxOffice[]>(`/api/TaxOffices?searchTerm=${encodeURIComponent(inputValue)}`);
                setOptions(response.data);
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
                    // Seçili vergi dairesini bulmak için de aynı endpoint'i kullanabiliriz veya detay endpoint'i eklenebilir
                    // Şimdilik searchTerm olarak direkt kodu göndererek bulmaya çalışalım (backend destekliyorsa)
                    // Veya mevcut listede yoksa bile seçimli kalsın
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
                inputValue.length < 3 
                    ? "En az 3 karakter girin" 
                    : "Sonuç bulunamadı"
            }
        />
    );
}