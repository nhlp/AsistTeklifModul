// ConvertProspectModal.tsx - KAPSAMLI VERSİYON

import { useState, FormEvent, useEffect } from 'react';
import {
    Dialog, DialogTitle, DialogContent, DialogActions,
    Button, TextField, Alert, CircularProgress, Box,
    Typography, Divider, Stack, Chip, Accordion,
    AccordionSummary, AccordionDetails, FormControlLabel,
    Checkbox, Grid
} from '@mui/material';
import { 
    Business, CheckCircle, Warning, ExpandMore, 
    LocationOn 
} from '@mui/icons-material';
import api from '../api/apiClient';
import TaxOfficeAutocomplete from './TaxOfficeAutocomplete';

interface AddressInfo {
    address: string;
    cityCode?: string;
    addressTypeCode?: string;
    countryCode?: string;
    stateCode?: string;
    districtCode?: string;
}

interface ConvertProspectModalProps {
    open: boolean;
    onClose: () => void;
    prospectId: string;
    prospectName: string;
    prospectCode?: string;
    existingAddresses?: AddressInfo[];  // undefined olabilir
    onSuccess: () => void;
}

interface ConvertFormData {
    taxOffice: string;
    taxNumber: string;
    mersisNum: string;
    creditLimit: number;
    // YENİ: Adres bilgileri
    useExistingAddress: boolean;
    newAddress: {
        address: string;
        cityCode: string;
        addressTypeCode: string;
    };
}

export default function ConvertProspectModal({
    open,
    onClose,
    prospectId,
    prospectName,
    prospectCode,
    existingAddresses = [],
    onSuccess
}: ConvertProspectModalProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    
    const hasExistingAddress = existingAddresses.length > 0 && 
                              existingAddresses.some(a => a.address?.trim());

    const [formData, setFormData] = useState<ConvertFormData>({
        taxOffice: '',
        taxNumber: '',
        mersisNum: '',
        creditLimit: 0,
        useExistingAddress: hasExistingAddress,
        newAddress: {
            address: '',
            cityCode: '',
            addressTypeCode: '2' // İş Adresi default
        }
    });

    // Modal açıldığında mevcut adres varsa otomatik seç
useEffect(() => {
    if (open) {
        const hasAddress = existingAddresses && 
                          existingAddresses.length > 0 && 
                          existingAddresses.some(a => a?.address?.trim());
        
        setFormData(prev => ({
            ...prev,
            useExistingAddress: hasAddress
        }));
    }
}, [open, existingAddresses]);

    const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = event.target;
        
        // Nested address alanları için
        if (name.startsWith('newAddress.')) {
            const field = name.split('.')[1];
            setFormData(prev => ({
                ...prev,
                newAddress: {
                    ...prev.newAddress,
                    [field]: value
                }
            }));
        } else {
            const newValue = name === 'creditLimit' ? (Number(value) || 0) : value;
            setFormData(prev => ({ ...prev, [name]: newValue }));
        }
    };

    const handleTaxOfficeChange = (value: string) => {
        setFormData(prev => ({ ...prev, taxOffice: value }));
    };

    const handleCheckboxChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        setFormData(prev => ({
            ...prev,
            useExistingAddress: event.target.checked
        }));
    };

    const validateForm = (): boolean => {
        if (!formData.taxOffice.trim()) {
            setError('Vergi dairesi zorunludur.');
            return false;
        }
        if (!formData.taxNumber.trim()) {
            setError('Vergi numarası zorunludur.');
            return false;
        }
        if (formData.taxNumber.length < 10) {
            setError('Vergi numarası en az 10 haneli olmalıdır.');
            return false;
        }

        // YENİ: Adres kontrolü
        if (!formData.useExistingAddress) {
            if (!formData.newAddress.address.trim()) {
                setError('Adres bilgisi zorunludur.');
                return false;
            }
            if (!formData.newAddress.cityCode.trim()) {
                setError('Şehir bilgisi zorunludur.');
                return false;
            }
        }

        setError(null);
        return true;
    };

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault();
        
        if (!validateForm()) return;

        setLoading(true);
        setError(null);

        try {
            const payload = {
                id: prospectId,
                taxOffice: formData.taxOffice.trim(),
                taxNumber: formData.taxNumber.trim(),
                mersisNum: formData.mersisNum.trim() || null,
                creditLimit: formData.creditLimit,
                // YENİ: Eğer yeni adres girilmişse ekle
                address: !formData.useExistingAddress ? {
                    address: formData.newAddress.address.trim(),
                    cityCode: formData.newAddress.cityCode.trim(),
                    addressTypeCode: formData.newAddress.addressTypeCode,
                    countryCode: 'TR'
                } : null
            };

            await api.post(`/api/customers/convert-to-customer/${prospectId}`, payload);

            onSuccess();
            onClose();
            
            // Reset form
            setFormData({
                taxOffice: '',
                taxNumber: '',
                mersisNum: '',
                creditLimit: 0,
                useExistingAddress: hasExistingAddress,
                newAddress: {
                    address: '',
                    cityCode: '',
                    addressTypeCode: '2'
                }
            });
        } catch (err: any) {
            console.error('Dönüştürme hatası:', err);
            let errorMsg = 'Müşteriye dönüştürülürken bir hata oluştu.';
            
            if (err.response?.data?.message) {
                errorMsg = err.response.data.message;
                if (err.response?.data?.detail) {
                    errorMsg += `\n\n${err.response.data.detail}`;
                }
            } else if (typeof err.response?.data === 'string') {
                errorMsg = err.response.data;
            } else if (err.response?.status === 400) {
                errorMsg = 'Eksik veya hatalı bilgi. Lütfen kontrol edin.';
            } else if (err.response?.status === 500) {
                errorMsg = 'Sunucu hatası. Nebim bağlantısını kontrol edin.';
            }
            
            setError(errorMsg);
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        if (!loading) {
            setError(null);
            onClose();
        }
    };

    return (
        <Dialog 
            open={open} 
            onClose={handleClose} 
            maxWidth="md" 
            fullWidth
            disableEscapeKeyDown={loading}
        >
            <DialogTitle>
                <Stack direction="row" alignItems="center" spacing={1}>
                    <Business color="primary" />
                    <Typography variant="h6">
                        Müşteri Adayını Müşteriye Dönüştür
                    </Typography>
                </Stack>
            </DialogTitle>

            <DialogContent dividers>
                <Alert severity="info" sx={{ mb: 3 }}>
                    <Typography variant="body2" gutterBottom>
                        <strong>{prospectName}</strong> adlı müşteri adayı Nebim V3'e gönderilecek.
                    </Typography>
                    {prospectCode && (
                        <Typography variant="caption" color="text.secondary">
                            Aday Kodu: {prospectCode}
                        </Typography>
                    )}
                </Alert>

                <Divider sx={{ mb: 3 }} />

                {/* Vergi Bilgileri */}
                <Box component="form" onSubmit={handleSubmit} noValidate>
                    <Typography variant="subtitle1" gutterBottom fontWeight="bold" color="primary">
                        1. Vergi Bilgileri
                    </Typography>

                    <TaxOfficeAutocomplete
                        value={formData.taxOffice}
                        onChange={handleTaxOfficeChange}
                        disabled={loading}
                        
                    />

                    <Grid container spacing={2}>
                        <Grid item xs={12} sm={6}>
                            <TextField
                                name="taxNumber"
                                label="Vergi Numarası *"
                                value={formData.taxNumber}
                                onChange={handleInputChange}
                                margin="normal"
                                fullWidth
                                required
                                disabled={loading}
                                inputProps={{ maxLength: 20 }}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <TextField
                                name="mersisNum"
                                label="Mersis Numarası"
                                value={formData.mersisNum}
                                onChange={handleInputChange}
                                margin="normal"
                                fullWidth
                                disabled={loading}
                                inputProps={{ maxLength: 20 }}
                            />
                        </Grid>
                    </Grid>

                    <TextField
                        name="creditLimit"
                        label="Kredi Limiti (₺)"
                        type="number"
                        value={formData.creditLimit}
                        onChange={handleInputChange}
                        margin="normal"
                        fullWidth
                        disabled={loading}
                        inputProps={{ min: 0, step: 0.01 }}
                    />

                    <Divider sx={{ my: 3 }} />

                    {/* Adres Bilgileri */}
                    <Typography variant="subtitle1" gutterBottom fontWeight="bold" color="primary">
                        <Stack direction="row" alignItems="center" spacing={1}>
                            <LocationOn />
                            <span>2. Adres Bilgileri</span>
                        </Stack>
                    </Typography>

                   {existingAddresses && existingAddresses.length > 0 && (
    <Box sx={{ mb: 2 }}>
        <FormControlLabel
            control={
                <Checkbox
                    checked={formData.useExistingAddress}
                    onChange={handleCheckboxChange}
                    disabled={loading}
                />
            }
            label={
                <Typography variant="body2">
                    Mevcut adresi kullan
                    {existingAddresses[0]?.address && (
                        <Typography variant="caption" display="block" color="text.secondary">
                            {existingAddresses[0].address.substring(0, 50)}
                            {existingAddresses[0].address.length > 50 ? '...' : ''}
                        </Typography>
                    )}
                </Typography>
            }
        />
    </Box>
)}
                    {(!hasExistingAddress || !formData.useExistingAddress) && (
                        <Box sx={{ p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
                            <TextField
                                name="newAddress.cityCode"
                                label="Şehir *"
                                value={formData.newAddress.cityCode}
                                onChange={handleInputChange}
                                margin="normal"
                                fullWidth
                                required
                                disabled={loading}
                                placeholder="İstanbul, Ankara, İzmir..."
                            />

                            <TextField
                                name="newAddress.address"
                                label="Detaylı Adres *"
                                value={formData.newAddress.address}
                                onChange={handleInputChange}
                                margin="normal"
                                fullWidth
                                required
                                disabled={loading}
                                multiline
                                rows={2}
                                placeholder="Mahalle, sokak, bina no, daire..."
                                inputProps={{ maxLength: 200 }}
                            />
                        </Box>
                    )}
                </Box>

                {error && (
                    <Alert severity="error" sx={{ mt: 3 }}>
                        {error}
                    </Alert>
                )}

                <Alert severity="warning" sx={{ mt: 3 }}>
                    <Typography variant="body2">
                        Bu işlem geri alınamaz! Müşteri Nebim V3'e kaydedilecektir.
                    </Typography>
                </Alert>
            </DialogContent>

            <DialogActions sx={{ px: 3, py: 2 }}>
                <Button 
                    onClick={handleClose} 
                    disabled={loading}
                    size="large"
                >
                    İptal
                </Button>
                <Button
                    onClick={handleSubmit}
                    variant="contained"
                    color="primary"
                    disabled={loading}
                    size="large"
                    startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <Business />}
                    sx={{ minWidth: 180 }}
                >
                    {loading ? 'Nebim\'e Gönderiliyor...' : 'Müşteriye Dönüştür'}
                </Button>
            </DialogActions>
        </Dialog>
    );
}