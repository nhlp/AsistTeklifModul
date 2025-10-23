// ===============================================================================
// DOSYA 1: src/components/ProductGroupSelector.tsx
// ===============================================================================
import React, { useState, useEffect } from 'react';
import { Autocomplete, TextField, CircularProgress } from '@mui/material';
import { itemAttributeApi, ItemAttributeDto } from '../api/itemAttributeApi';

interface ProductGroupSelectorProps {
  value: string;
  onChange: (code: string, description: string) => void;
  disabled?: boolean;
  error?: boolean;
  helperText?: string;
  required?: boolean;
}

const ProductGroupSelector: React.FC<ProductGroupSelectorProps> = ({
  value,
  onChange,
  disabled = false,
  error = false,
  helperText = '',
  required = false
}) => {
  const [options, setOptions] = useState<ItemAttributeDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    loadProductGroups();
  }, []);

  const loadProductGroups = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await itemAttributeApi.getProductGroups();
      setOptions(data);
    } catch (err: any) {
      console.error('Ürün grupları yüklenemedi:', err);
      setLoadError('Ürün grupları yüklenemedi');
    } finally {
      setLoading(false);
    }
  };

  const selectedOption = options.find(opt => opt.attributeCode === value) || null;

  return (
    <Autocomplete
      options={options}
      value={selectedOption}
      onChange={(_, newValue) => {
        if (newValue) {
          onChange(newValue.attributeCode, newValue.attributeDescription);
        } else {
          onChange('', '');
        }
      }}
      getOptionLabel={(option) => option.attributeDescription}
      loading={loading}
      disabled={disabled || loading}
      renderInput={(params) => (
        <TextField
          {...params}
          label={`Ürün Ana Grubu ${required ? '*' : ''}`}
          error={error || !!loadError}
          helperText={loadError || helperText}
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
      isOptionEqualToValue={(option, value) => option.attributeCode === value.attributeCode}
    />
  );
};

export default ProductGroupSelector;


