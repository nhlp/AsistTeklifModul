// src/pages/CustomerCreatePage.tsx
import { useState, useEffect, FormEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    Box, Typography, TextField, Button, CircularProgress,
    Paper, Alert, Container, IconButton, Stack, Select, MenuItem, InputLabel, FormControl
} from '@mui/material';
import { SelectChangeEvent } from '@mui/material/Select';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import axios from 'axios';

// Nebim enum uyumlu sabitler
const CustomerType = {
    ToptanMusteri: 0,
    Bayi: 1,
    PerakendeMusteri: 100,
} as const;

const CommunicationType = {
    Telefon: 1,
    EPosta: 3,
    OzelMobilTelefonu: 7,
} as const;

// ✅ Token ile API client
import api from '../../api/apiClient';

// Token interceptor
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('access_token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem('access_token');
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

interface FormCommunication {
    commAddress: string;
    communicationType: number;
}

interface FormAddress {
    address: string;
    addressTypeCode: string;
    cityCode: string;
    countryCode?: string;
    stateCode?: string;
    districtCode?: string;
}

// ✅ Backend DTO'ya uygun form yapısı
interface CustomerFormData {
    currAccDescription: string; // Firma unvanı
    customerType: number;
    firstName: string;
    lastName: string;
    identityNum: string; // TC Kimlik/PIB
    taxOffice: string;
    taxNumber: string;
    mersisNum: string;
    creditLimit: number;
    communications: FormCommunication[];
    addresses: FormAddress[];
}

export default function CustomerFormPage() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const isEditMode = Boolean(id);

    const initialForm: CustomerFormData = {
        currAccDescription: '',
        customerType: CustomerType.ToptanMusteri,
        firstName: '',
        lastName: '',
        identityNum: '',
        taxOffice: '',
        taxNumber: '',
        mersisNum: '',
        creditLimit: 0,
        communications: [{ commAddress: '', communicationType: CommunicationType.EPosta }],
        addresses: [{ address: '', addressTypeCode: '2', cityCode: '' }],
    };

    const [formData, setFormData] = useState<CustomerFormData>(initialForm);
    const [loading, setLoading] = useState(false);
    const [pageLoading, setPageLoading] = useState(isEditMode);
    const [error, setError] = useState<string | null>(null);

    const isRealPerson = formData.customerType === CustomerType.PerakendeMusteri;

    useEffect(() => {
        if (!isEditMode) {
            setFormData(initialForm);
            setError(null);
            setPageLoading(false);
        }
    }, [isEditMode, id]);

    // Edit modunda müşteri verisini çek
    useEffect(() => {
        if (!isEditMode || !id) return;

        const fetchCustomer = async () => {
            try {
                setError(null);
                setPageLoading(true);
                
                const response = await api.get(`/api/customers/${id}`);
                const customer = response.data;

                setFormData({
                    currAccDescription: customer.currAccDescription || '',
                    customerType: customer.customerType || CustomerType.ToptanMusteri,
                    firstName: customer.firstName || '',
                    lastName: customer.lastName || '',
                    identityNum: customer.identityNum || '',
                    taxOffice: customer.taxOffice || '',
                    taxNumber: customer.taxNumber || '',
                    mersisNum: customer.mersisNum || '',
                    creditLimit: customer.creditLimit || 0,
                    communications: customer.communications?.length > 0 
                        ? customer.communications 
                        : [{ commAddress: '', communicationType: CommunicationType.EPosta }],
                    addresses: customer.addresses?.length > 0 
                        ? customer.addresses 
                        : [{ address: '', addressTypeCode: '2', cityCode: '' }],
                });
            } catch (err: any) {
                console.error('Müşteri yükleme hatası:', err);
                setError('Müşteri bilgileri yüklenemedi.');
            } finally {
                setPageLoading(false);
            }
        };

        fetchCustomer();
    }, [id, isEditMode]);

    const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = event.target;

        if (name === 'creditLimit') {
            setFormData(prev => ({ ...prev, creditLimit: Number(value) || 0 }));
            return;
        }

        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSelectChange = (event: SelectChangeEvent<string | number>) => {
        const { name, value } = event.target;

        if (name === 'customerType') {
            const num = typeof value === 'string' ? parseInt(value, 10) : Number(value);
            setFormData(prev => ({ ...prev, customerType: Number.isNaN(num) ? prev.customerType : num }));
            return;
        }

        setFormData(prev => ({ ...prev, [name as string]: value }));
    };

    // İletişim işlemleri
    const handleCommunicationChange = (index: number, field: keyof FormCommunication, value: string | number) => {
        const updated = [...formData.communications];
        updated[index] = { ...updated[index], [field]: value };
        setFormData(prev => ({ ...prev, communications: updated }));
    };

    const handleAddCommunication = () => {
        setFormData(prev => ({
            ...prev,
            communications: [
                ...prev.communications,
                { commAddress: '', communicationType: CommunicationType.Telefon },
            ]
        }));
    };

    const handleRemoveCommunication = (index: number) => {
        if (formData.communications.length === 1) return;
        
        setFormData(prev => ({
            ...prev,
            communications: prev.communications.filter((_, i) => i !== index),
        }));
    };

    const validateForm = () => {
        // Firma/kişi adı kontrolü
        if (isRealPerson) {
            if (!formData.firstName.trim() || !formData.lastName.trim()) {
                setError('Gerçek kişi için ad ve soyad zorunludur.');
                return false;
            }
        } else {
            if (!formData.currAccDescription.trim()) {
                setError('Firma unvanı zorunludur.');
                return false;
            }
        }

        // En az bir iletişim bilgisi
        const hasValidCommunication = formData.communications.some(c => c.commAddress.trim());
        if (!hasValidCommunication) {
            setError('En az bir iletişim bilgisi girilmelidir.');
            return false;
        }

        return true;
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        
        if (!validateForm()) return;

        setLoading(true);
        setError(null);

        try {
            console.log('Form verisi gönderiliyor:', formData);

            if (isEditMode && id) {
                 await api.post(`/api/customers/update/${id}`, { id, ...formData });
            } else {
                const response = await api.post('/api/customers', formData);
                console.log('Müşteri oluşturuldu:', response.data);
            }
            
            navigate('/customers');
        } catch (err: any) {
            console.error('Submit hatası:', err);
            console.error('Backend yanıtı:', err.response?.data);
            
            let errorMsg = 'Müşteri kaydedilirken bir hata oluştu.';
            
            if (err.response?.status === 400) {
                // Validation hataları
                if (err.response.data?.errors) {
                    const errors = Object.values(err.response.data.errors).flat();
                    errorMsg = errors.join(', ');
                } else if (err.response.data?.title) {
                    errorMsg = err.response.data.title;
                }
            } else if (err.response?.status === 401) {
                errorMsg = 'Oturum süreniz dolmuş. Lütfen tekrar giriş yapın.';
            } else if (err.code === 'ERR_NETWORK') {
                errorMsg = 'Backend sunucusuna bağlanılamıyor.';
            }
            
            setError(errorMsg);
        } finally {
            setLoading(false);
        }
    };

    if (pageLoading) {
        return (
            <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '40vh' }}>
                <CircularProgress />
                <Typography sx={{ mt: 2 }}>Müşteri bilgileri yükleniyor...</Typography>
            </Box>
        );
    }

    return (
        <Container maxWidth="md">
            <Paper sx={{ p: 3, mt: 4 }}>
                <Typography variant="h4" component="h1" gutterBottom>
                    {isEditMode ? 'Müşteri Düzenle' : 'Yeni Müşteri'}
                </Typography>

                <Box component="form" onSubmit={handleSubmit} noValidate>
                    {/* Müşteri Tipi */}
                    <FormControl fullWidth margin="normal">
                        <InputLabel id="customerTypeLabel">Real Person (Person)*</InputLabel>
                        <Select
                            labelId="customerTypeLabel"
                            name="customerType"
                            value={formData.customerType}
                            label="Real Person (Person)*"
                            onChange={handleSelectChange}
                        >
                            <MenuItem value={CustomerType.ToptanMusteri}>Tüzel Kişi (Firma)</MenuItem>
                            <MenuItem value={CustomerType.PerakendeMusteri}>Gerçek Kişi (Birey)</MenuItem>
                            <MenuItem value={CustomerType.Bayi}>Bayi</MenuItem>
                        </Select>
                    </FormControl>

                    {/* Kişi adı veya Firma unvanı */}
                    {isRealPerson ? (
                        <>
                            <TextField
                                name="firstName"
                                label="Ad*"
                                value={formData.firstName}
                                onChange={handleInputChange}
                                margin="normal"
                                fullWidth
                                required
                            />
                            <TextField
                                name="lastName"
                                label="Soyad*"
                                value={formData.lastName}
                                onChange={handleInputChange}
                                margin="normal"
                                fullWidth
                                required
                            />
                        </>
                    ) : (
                        <TextField
                            name="currAccDescription"
                            label="Customer (Firma Unvanı)*"
                            value={formData.currAccDescription}
                            onChange={handleInputChange}
                            margin="normal"
                            fullWidth
                            required
                        />
                    )}

                    {/* Kimlik Bilgileri */}
                    <TextField 
                        name="identityNum" 
                        label="PIB (TC Kimlik No / Vergi No)"
                        value={formData.identityNum} 
                        onChange={handleInputChange} 
                        margin="normal" 
                        fullWidth 
                    />
                    
                    <TextField 
                        name="taxOffice" 
                        label="Vergi Dairesi"
                        value={formData.taxOffice} 
                        onChange={handleInputChange} 
                        margin="normal" 
                        fullWidth 
                    />
                    
                    <TextField 
                        name="taxNumber" 
                        label="Vergi Numarası"
                        value={formData.taxNumber} 
                        onChange={handleInputChange} 
                        margin="normal" 
                        fullWidth 
                    />

                    <TextField 
                        name="creditLimit" 
                        label="Kredi Limiti"
                        type="number" 
                        value={formData.creditLimit} 
                        onChange={handleInputChange} 
                        margin="normal" 
                        fullWidth 
                    />

                    {/* İletişim Bilgileri */}
                    <Typography variant="h6" sx={{ mt: 3, mb: 1 }}>İletişim Bilgileri</Typography>

                    {formData.communications.map((comm, index) => (
                        <Stack direction="row" spacing={2} key={index} sx={{ mb: 2 }} alignItems="center">
                            <FormControl sx={{ minWidth: 150 }}>
                                <InputLabel>Tipi</InputLabel>
                                <Select
                                    value={comm.communicationType}
                                    label="Tipi"
                                    onChange={(e: SelectChangeEvent<number | string>) => {
                                        const v = typeof e.target.value === 'string' ? parseInt(e.target.value, 10) : Number(e.target.value);
                                        handleCommunicationChange(index, 'communicationType', v);
                                    }}
                                >
                                    <MenuItem value={CommunicationType.EPosta}>E-Mail*</MenuItem>
                                    <MenuItem value={CommunicationType.OzelMobilTelefonu}>Phone*</MenuItem>
                                    <MenuItem value={CommunicationType.Telefon}>Telefon</MenuItem>
                                </Select>
                            </FormControl>

                            <TextField
                                label={comm.communicationType === CommunicationType.EPosta ? "E-Mail*" : "Phone*"}
                                value={comm.commAddress}
                                onChange={(e) => handleCommunicationChange(index, 'commAddress', e.target.value)}
                                fullWidth
                                required
                                type={comm.communicationType === CommunicationType.EPosta ? "email" : "tel"}
                            />

                            {formData.communications.length > 1 && (
                                <IconButton onClick={() => handleRemoveCommunication(index)} color="error">
                                    <RemoveCircleOutlineIcon />
                                </IconButton>
                            )}
                        </Stack>
                    ))}

                    <Button 
                        startIcon={<AddCircleOutlineIcon />} 
                        onClick={handleAddCommunication}
                        sx={{ mb: 2 }}
                    >
                        İletişim Ekle
                    </Button>

                    {/* Hata Mesajı */}
                    {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}

                    {/* Butonlar */}
                    <Box sx={{ mt: 3, display: 'flex', gap: 2 }}>
                        <Button 
                            type="submit" 
                            variant="contained" 
                            disabled={loading}
                        >
                            {loading ? <CircularProgress size={24} /> : (isEditMode ? 'Güncelle' : 'Kaydet')}
                        </Button>
                        
                        <Button 
                            variant="outlined" 
                            onClick={() => navigate('/customers')}
                            disabled={loading}
                        >
                            İptal
                        </Button>
                    </Box>
                </Box>
            </Paper>
        </Container>
    );
}