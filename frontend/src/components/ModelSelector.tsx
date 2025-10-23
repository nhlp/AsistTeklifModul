// ===============================================================================
// src/components/ModelSelector.tsx
// ===============================================================================

import React, { useState, useEffect } from 'react';
import { Autocomplete, TextField, CircularProgress } from '@mui/material';
import { itemAttributeApi, ItemAttributeDto } from '../api/itemAttributeApi';

interface ModelSelectorProps {
  value: string;
  onChange: (code: string, description: string) => void;
  disabled?: boolean;
  error?: boolean;
  helperText?: string;
  required?: boolean;
}

const ModelSelector: React.FC<ModelSelectorProps> = ({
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
    loadModels();
  }, []);

  const loadModels = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await itemAttributeApi.getModels();
      setOptions(data);
    } catch (err: any) {
      console.error('Modeller yüklenemedi:', err);
      setLoadError('Modeller yüklenemedi');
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
          label={`Model ${required ? '*' : ''}`}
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

export default ModelSelector;