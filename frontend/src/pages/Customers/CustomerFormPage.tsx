import { useState, useEffect, FormEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    Box, Typography, TextField, Button, CircularProgress,
    Paper, Alert, Container, IconButton, Stack, Select, MenuItem, InputLabel, FormControl
} from '@mui/material';
import { SelectChangeEvent } from '@mui/material/Select';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import api from '../../api/apiClient';

// --- Prop Tipi Tanımı ---
interface CustomerFormPageProps {
    isProspectCreateMode?: boolean;
}

// --- Sabitler ---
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

// --- DTO Arayüzleri ---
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

interface CustomerFormData {
    currAccDescription: string;
    customerType: number;
    firstName: string;
    lastName: string;
    identityNum: string;
    taxOffice: string;
    taxNumber: string;
    mersisNum: string;
    creditLimit: number;
    communications: FormCommunication[];
    addresses: FormAddress[];
    isProspect: boolean;
}

// --- Component ---
export default function CustomerFormPage({ isProspectCreateMode = false }: CustomerFormPageProps) {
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
        isProspect: isProspectCreateMode,
    };

    // --- State Tanımlamaları ---
    const [formData, setFormData] = useState<CustomerFormData>(initialForm);
    const [loading, setLoading] = useState(false);
    const [pageLoading, setPageLoading] = useState(isEditMode);
    const [error, setError] = useState<string | null>(null);

    // --- State'ten Türetilen Değişkenler (Doğru Sıra Burası) ---
    const isProspect = isEditMode ? formData.isProspect : isProspectCreateMode;
    const isRealPerson = formData.customerType === CustomerType.PerakendeMusteri;
    
    // Dinamik başlık ve buton metinleri
    const pageTitle = isEditMode
        ? (isProspect ? 'Müşteri Adayı Düzenle' : 'Müşteri Düzenle')
        : (isProspect ? 'Yeni Müşteri Adayı' : 'Yeni Müşteri');

    const submitButtonText = isEditMode ? 'Güncelle' : (isProspect ? 'Adayı Kaydet' : 'Müşteriyi Kaydet');


    // --- Effect'ler ---
    useEffect(() => {
        if (!isEditMode) {
            setFormData(initialForm);
            setError(null);
            setPageLoading(false);
        }
    }, [isEditMode, id, isProspectCreateMode]); // isProspectCreateMode'u dependency'e ekledik

    useEffect(() => {
        if (!isEditMode || !id) return;

        const fetchCustomer = async () => {
            setPageLoading(true);
            setError(null);
            try {
                const response = await api.get(`/api/customers/${id}`);
                const customer = response.data;

                // DÜZELTME: Gelen isProspect verisini state'e ekliyoruz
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
                    isProspect: customer.isProspect || false, // BU SATIR EKLENDİ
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


    // --- Handler Fonksiyonları ---
    const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = event.target;
        const newValue = name === 'creditLimit' ? (Number(value) || 0) : value;
        setFormData(prev => ({ ...prev, [name]: newValue }));
    };

    const handleSelectChange = (event: SelectChangeEvent<string | number>) => {
        const { name, value } = event.target;
        setFormData(prev => ({ ...prev, [name as string]: value }));
    };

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
        if (formData.communications.length > 1) {
            setFormData(prev => ({
                ...prev,
                communications: prev.communications.filter((_, i) => i !== index),
            }));
        }
    };

    const validateForm = () => {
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

        const hasValidCommunication = formData.communications.some(c => c.commAddress.trim());
        if (!hasValidCommunication) {
            setError('En az bir iletişim bilgisi (e-posta veya telefon) girilmelidir.');
            return false;
        }
        
        setError(null); // Doğrulama başarılıysa hatayı temizle
        return true;
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!validateForm()) return;

        setLoading(true);
        setError(null);

        try {
            if (isEditMode && id) {
                // DTO'da id yok, bu yüzden ayrı gönderiyoruz
                await api.post(`/api/customers/update/${id}`, { id, ...formData });
            } else {
                await api.post('/api/customers', formData);
            }
            navigate('/customers');
        } catch (err: any) {
            console.error('Submit hatası:', err);
            let errorMsg = 'Müşteri kaydedilirken bir hata oluştu.';
            if (err.response?.data?.errors) {
                const errors = Object.values(err.response.data.errors).flat();
                errorMsg = (errors as string[]).join(', ');
            } else if (err.response?.data?.message) {
                 errorMsg = err.response.data.message;
            } else if (err.response?.data?.title) {
                errorMsg = err.response.data.title;
            }
            setError(errorMsg);
        } finally {
            setLoading(false);
        }
    };


    // --- Render ---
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
            <Paper sx={{ p: 3, mt: 4, mb: 4 }}>
                <Typography variant="h4" component="h1" gutterBottom>
                    {pageTitle}
                </Typography>

                <Box component="form" onSubmit={handleSubmit} noValidate>
                    <FormControl fullWidth margin="normal">
                        <InputLabel id="customerTypeLabel">Müşteri Tipi*</InputLabel>
                        <Select
                            labelId="customerTypeLabel"
                            name="customerType"
                            value={formData.customerType}
                            label="Müşteri Tipi*"
                            onChange={handleSelectChange}
                        >
                            <MenuItem value={CustomerType.ToptanMusteri}>Tüzel Kişi (Firma)</MenuItem>
                            <MenuItem value={CustomerType.PerakendeMusteri}>Gerçek Kişi (Birey)</MenuItem>
                            <MenuItem value={CustomerType.Bayi}>Bayi</MenuItem>
                        </Select>
                    </FormControl>

                    {isRealPerson ? (
                        <>
                            <TextField name="firstName" label="Ad*" value={formData.firstName} onChange={handleInputChange} margin="normal" fullWidth required />
                            <TextField name="lastName" label="Soyad*" value={formData.lastName} onChange={handleInputChange} margin="normal" fullWidth required />
                        </>
                    ) : (
                        <TextField name="currAccDescription" label="Firma Unvanı*" value={formData.currAccDescription} onChange={handleInputChange} margin="normal" fullWidth required />
                    )}
                    
                    {/* Aday olmayanlar için bu alanlar daha önemli olabilir */}
                    <TextField name="identityNum" label={isRealPerson ? "TC Kimlik No" : "Vergi No"} value={formData.identityNum} onChange={handleInputChange} margin="normal" fullWidth />
                    
                    {/* Aday modunda bu alanları gizleyebilir veya zorunlu olmaktan çıkarabilirsin */}
                    {!isProspect && !isRealPerson && (
                         <>
                            <TextField name="taxOffice" label="Vergi Dairesi" value={formData.taxOffice} onChange={handleInputChange} margin="normal" fullWidth />
                            <TextField name="taxNumber" label="Vergi Numarası" value={formData.taxNumber} onChange={handleInputChange} margin="normal" fullWidth />
                         </>
                    )}
                    
                    <TextField name="creditLimit" label="Kredi Limiti" type="number" value={formData.creditLimit} onChange={handleInputChange} margin="normal" fullWidth />
                    
                    <Typography variant="h6" sx={{ mt: 3, mb: 1 }}>İletişim Bilgileri</Typography>
                    {formData.communications.map((comm, index) => (
                        <Stack direction="row" spacing={2} key={index} sx={{ mb: 2 }} alignItems="center">
                            <FormControl sx={{ minWidth: 150 }}>
                                <InputLabel>Tipi</InputLabel>
                                <Select
                                    value={comm.communicationType}
                                    label="Tipi"
                                    onChange={(e) => handleCommunicationChange(index, 'communicationType', Number(e.target.value))}
                                >
                                    <MenuItem value={CommunicationType.EPosta}>E-Posta</MenuItem>
                                    <MenuItem value={CommunicationType.OzelMobilTelefonu}>Cep Telefonu</MenuItem>
                                    <MenuItem value={CommunicationType.Telefon}>Sabit Telefon</MenuItem>
                                </Select>
                            </FormControl>
                            <TextField
                                label="İletişim Adresi (E-posta veya Telefon)"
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
                    <Button startIcon={<AddCircleOutlineIcon />} onClick={handleAddCommunication} sx={{ mb: 2 }}>
                        İletişim Ekle
                    </Button>

                    {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}

                    <Box sx={{ mt: 3, display: 'flex', gap: 2 }}>
                        <Button type="submit" variant="contained" disabled={loading}>
                            {loading ? <CircularProgress size={24} /> : submitButtonText}
                        </Button>
                        <Button variant="outlined" onClick={() => navigate('/customers')} disabled={loading}>
                            İptal
                        </Button>
                    </Box>
                </Box>
            </Paper>
        </Container>
    );
}