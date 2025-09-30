// src/pages/CustomersFormPage.tsx - Mevcut backend yapısıyla uyumlu
import { useState, useEffect, FormEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    Box, Typography, TextField, Button, CircularProgress,
    Paper, Alert, Container, IconButton, Stack, Select, MenuItem, 
    InputLabel, FormControl, Card, CardContent
} from '@mui/material';
import { SelectChangeEvent } from '@mui/material/Select';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import ContactMailIcon from '@mui/icons-material/ContactMail';
import api from '../../api/apiClient';
import TaxOfficeAutocomplete from '../../components/TaxOfficeAutocomplete';

// --- Prop Tipi Tanımı ---
interface CustomerFormPageProps {
    isProspectCreateMode?: boolean;
}

// --- Sabitler (Backend enum'larla aynı) ---
const CustomerType = {
    ToptanMusteri: 0,
    Bayi: 1,
    KonsinyeBayi: 2,
    YurtDisiMusteri: 3,
    YurtDisiBayi: 4,
    PerakendeMusteri: 100,
} as const;

const CommunicationType = {
    Telefon: 1,
    Fax: 2,
    EPosta: 3,
    EvTelefonu: 4,
    IsTelefonu: 5,
    IsMobilTelefonu: 6,
    OzelMobilTelefonu: 7,
} as const;

// Adres Tipi (Backend'deki string formatına uygun)
const AddressType = {
    EvAdresi: '1',
    IsAdresi: '2',
    MerkezOfis: '3',
} as const;

// Kullanıcı dostu etiketler
const CustomerTypeLabels = {
    [CustomerType.ToptanMusteri]: 'Toptan Müşteri (Firma)',
    [CustomerType.Bayi]: 'Bayi',
    [CustomerType.KonsinyeBayi]: 'Konsinye Bayi',
    [CustomerType.YurtDisiMusteri]: 'Yurt Dışı Müşteri',
    [CustomerType.YurtDisiBayi]: 'Yurt Dışı Bayi',
    [CustomerType.PerakendeMusteri]: 'Perakende Müşteri (Gerçek Kişi)',
} as const;

const AddressTypeLabels = {
    [AddressType.EvAdresi]: 'Ev Adresi',
    [AddressType.IsAdresi]: 'İş Adresi',
    [AddressType.MerkezOfis]: 'Merkez Ofis',
} as const;

const CommunicationTypeLabels = {
    [CommunicationType.Telefon]: 'Sabit Telefon',
    [CommunicationType.Fax]: 'Faks',
    [CommunicationType.EPosta]: 'E-Posta',
    [CommunicationType.EvTelefonu]: 'Ev Telefonu',
    [CommunicationType.IsTelefonu]: 'İş Telefonu',
    [CommunicationType.IsMobilTelefonu]: 'İş Mobil Telefonu',
    [CommunicationType.OzelMobilTelefonu]: 'Özel Mobil Telefonu',
} as const;

// --- DTO Arayüzleri (Backend ile aynı) ---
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
        addresses: [{ address: '', addressTypeCode: AddressType.IsAdresi, cityCode: '' }],
        isProspect: isProspectCreateMode,
    };

    // --- State Tanımlamaları ---
    const [formData, setFormData] = useState<CustomerFormData>(initialForm);
    const [loading, setLoading] = useState(false);
    const [pageLoading, setPageLoading] = useState(isEditMode);
    const [error, setError] = useState<string | null>(null);

    // --- State'ten Türetilen Değişkenler ---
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
    }, [isEditMode, id, isProspectCreateMode]);

    useEffect(() => {
        if (!isEditMode || !id) return;

        const fetchCustomer = async () => {
            setPageLoading(true);
            setError(null);
            try {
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
                    isProspect: customer.isProspect || false,
                    communications: customer.communications?.length > 0
                        ? customer.communications
                        : [{ commAddress: '', communicationType: CommunicationType.EPosta }],
                    addresses: customer.addresses?.length > 0
                        ? customer.addresses
                        : [{ address: '', addressTypeCode: AddressType.IsAdresi, cityCode: '' }],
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

    const handleTaxOfficeChange = (value: string) => {
        setFormData(prev => ({ ...prev, taxOffice: value }));
    };

    // İletişim işleme fonksiyonları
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
                { commAddress: '', communicationType: CommunicationType.OzelMobilTelefonu },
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

    // Adres işleme fonksiyonları
    const handleAddressChange = (index: number, field: keyof FormAddress, value: string) => {
        const updated = [...formData.addresses];
        updated[index] = { ...updated[index], [field]: value };
        setFormData(prev => ({ ...prev, addresses: updated }));
    };

    const handleAddAddress = () => {
        setFormData(prev => ({
            ...prev,
            addresses: [
                ...prev.addresses,
                { 
                    address: '', 
                    addressTypeCode: AddressType.IsAdresi, 
                    cityCode: '', 
                    countryCode: 'TR',
                    stateCode: '',
                    districtCode: ''
                },
            ]
        }));
    };

    const handleRemoveAddress = (index: number) => {
        if (formData.addresses.length > 1) {
            setFormData(prev => ({
                ...prev,
                addresses: prev.addresses.filter((_, i) => i !== index),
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

        const hasValidAddress = formData.addresses.some(a => a.address.trim());
        if (!hasValidAddress) {
            setError('En az bir adres bilgisi girilmelidir.');
            return false;
        }
        
        setError(null);
        return true;
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!validateForm()) return;

        setLoading(true);
        setError(null);

        try {
            // Backend'e uygun payload hazırla
            const payload = {
                ...formData,
                // Boş olan adres ve iletişim alanlarını filtrele
                addresses: formData.addresses
                    .filter(addr => addr.address.trim())
                    .map(addr => ({
                        address: addr.address.trim(),
                        addressTypeCode: addr.addressTypeCode || '2',
                        cityCode: addr.cityCode?.trim() || '',
                        countryCode: addr.countryCode || 'TR',
                        stateCode: addr.stateCode?.trim(),
                        districtCode: addr.districtCode?.trim()
                    })),
                communications: formData.communications
                    .filter(comm => comm.commAddress.trim())
                    .map(comm => ({
                        commAddress: comm.commAddress.trim(),
                        communicationType: comm.communicationType
                    })),
            };

            console.log('Gönderilen payload:', JSON.stringify(payload, null, 2)); // Debug için


        let createdCustomerId: string | null = null;

        if (isEditMode && id) {
            await api.post(`/api/customers/update/${id}`, { id, ...payload });
        } else {
            // YENİ MÜŞTERŞ OLUŞTURULDU
            const response = await api.post('/api/customers', payload);
            createdCustomerId = response.data.id;
        }

        // Eğer yeni müşteri oluşturulduysa ve prospect değilse
        if (createdCustomerId && !formData.isProspect) {
            // Toast göster ve polling başlat (liste sayfasına yönlendirmeden önce)
            // Ama bu sayfada toast yok, o yüzden liste sayfasına state ile gönderelim
            navigate('/customers', { 
                state: { 
                    newCustomerId: createdCustomerId,
                    customerName: formData.customerType === 100 
                        ? `${formData.firstName} ${formData.lastName}`
                        : formData.currAccDescription
                }
            });
        } else {
            navigate('/customers');
        }
    } catch (err: any) {
        console.error('Submit hatası:', err);
        let errorMsg = 'Müşteri kaydedilirken bir hata oluştu.';
        if (err.response?.data?.errors) {
            const errors = Object.values(err.response.data.errors).flat();
            errorMsg = (errors as string[]).join(', ');
        } else if (err.response?.data?.message) {
            errorMsg = err.response.data.message;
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
                    {/* Temel Bilgiler */}
                    <Card sx={{ mb: 3 }}>
                        <CardContent>
                            <Typography variant="h6" gutterBottom>Temel Bilgiler</Typography>
                            
                            <FormControl fullWidth margin="normal">
                                <InputLabel id="customerTypeLabel">Müşteri Tipi*</InputLabel>
                                <Select
                                    labelId="customerTypeLabel"
                                    name="customerType"
                                    value={formData.customerType}
                                    label="Müşteri Tipi*"
                                    onChange={handleSelectChange}
                                >
                                    {Object.entries(CustomerTypeLabels).map(([value, label]) => (
                                        <MenuItem key={value} value={Number(value)}>
                                            {label}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>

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
                                    <TextField
                                        name="identityNum"
                                        label="TC Kimlik No"
                                        value={formData.identityNum}
                                        onChange={handleInputChange}
                                        margin="normal"
                                        fullWidth
                                        inputProps={{ maxLength: 11 }}
                                        helperText="11 haneli TC Kimlik numarası"
                                    />
                                </>
                            ) : (
                                <TextField 
                                    name="currAccDescription" 
                                    label="Firma Unvanı*" 
                                    value={formData.currAccDescription} 
                                    onChange={handleInputChange} 
                                    margin="normal" 
                                    fullWidth 
                                    required 
                                />
                            )}

                            {/* Vergi bilgileri sadece gerçek müşteriler ve prospect olmayanlar için */}
                            {!isProspect && !isRealPerson && (
                                <>
                                    <TaxOfficeAutocomplete
                                        value={formData.taxOffice}
                                        onChange={handleTaxOfficeChange}
                                        disabled={loading}
                                    />
                                    <TextField 
                                        name="taxNumber" 
                                        label="Vergi Numarası" 
                                        value={formData.taxNumber} 
                                        onChange={handleInputChange} 
                                        margin="normal" 
                                        fullWidth 
                                        inputProps={{ maxLength: 20 }}
                                    />
                                    <TextField 
                                        name="mersisNum" 
                                        label="Mersis Numarası" 
                                        value={formData.mersisNum} 
                                        onChange={handleInputChange} 
                                        margin="normal" 
                                        fullWidth 
                                        inputProps={{ maxLength: 20 }}
                                    />
                                </>
                            )}
                            
                            <TextField 
                                name="creditLimit" 
                                label="Kredi Limiti (₺)" 
                                type="number" 
                                value={formData.creditLimit} 
                                onChange={handleInputChange} 
                                margin="normal" 
                                fullWidth 
                                inputProps={{ min: 0, step: 0.01 }}
                                helperText="Müşterinin kredi kullanım limiti"
                            />
                        </CardContent>
                    </Card>

                    {/* İletişim Bilgileri */}
                    <Card sx={{ mb: 3 }}>
                        <CardContent>
                            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
                                <ContactMailIcon color="primary" />
                                <Typography variant="h6">İletişim Bilgileri</Typography>
                            </Stack>
                            
                            {formData.communications.map((comm, index) => (
                                <Stack direction="row" spacing={2} key={index} sx={{ mb: 2 }} alignItems="center">
                                    <FormControl sx={{ minWidth: 180 }}>
                                        <InputLabel>İletişim Tipi</InputLabel>
                                        <Select
                                            value={comm.communicationType}
                                            label="İletişim Tipi"
                                            onChange={(e) => handleCommunicationChange(index, 'communicationType', Number(e.target.value))}
                                        >
                                            {Object.entries(CommunicationTypeLabels).map(([value, label]) => (
                                                <MenuItem key={value} value={Number(value)}>
                                                    {label}
                                                </MenuItem>
                                            ))}
                                        </Select>
                                    </FormControl>
                                    <TextField
                                        label="İletişim Adresi"
                                        value={comm.commAddress}
                                        onChange={(e) => handleCommunicationChange(index, 'commAddress', e.target.value)}
                                        fullWidth
                                        required
                                        type={comm.communicationType === CommunicationType.EPosta ? "email" : "tel"}
                                        placeholder={
                                            comm.communicationType === CommunicationType.EPosta 
                                                ? "ornek@email.com" 
                                                : "+90 555 123 45 67"
                                        }
                                        inputProps={{ maxLength: 100 }}
                                    />
                                    {formData.communications.length > 1 && (
                                        <IconButton 
                                            onClick={() => handleRemoveCommunication(index)} 
                                            color="error"
                                            title="İletişimi Sil"
                                        >
                                            <RemoveCircleOutlineIcon />
                                        </IconButton>
                                    )}
                                </Stack>
                            ))}
                            <Button 
                                startIcon={<AddCircleOutlineIcon />} 
                                onClick={handleAddCommunication} 
                                sx={{ mb: 2 }}
                                variant="outlined"
                                size="small"
                            >
                                İletişim Ekle
                            </Button>
                        </CardContent>
                    </Card>

                    {/* Adres Bilgileri */}
                    <Card sx={{ mb: 3 }}>
                        <CardContent>
                            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
                                <LocationOnIcon color="primary" />
                                <Typography variant="h6">Adres Bilgileri</Typography>
                            </Stack>
                            
                            {formData.addresses.map((address, index) => (
                                <Box key={index} sx={{ mb: 3, p: 2, border: 1, borderColor: 'grey.300', borderRadius: 1 }}>
                                    <Stack direction="row" spacing={2} sx={{ mb: 2 }} alignItems="center">
                                        <FormControl sx={{ minWidth: 150 }}>
                                            <InputLabel>Adres Tipi</InputLabel>
                                            <Select
                                                value={address.addressTypeCode}
                                                label="Adres Tipi"
                                                onChange={(e) => handleAddressChange(index, 'addressTypeCode', e.target.value as string)}
                                            >
                                                {Object.entries(AddressTypeLabels).map(([value, label]) => (
                                                    <MenuItem key={value} value={value}>
                                                        {label}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        </FormControl>
                                        
                                        <TextField
                                            label="Şehir"
                                            value={address.cityCode}
                                            onChange={(e) => handleAddressChange(index, 'cityCode', e.target.value)}
                                            sx={{ minWidth: 120 }}
                                            placeholder="İstanbul, Ankara..."
                                        />

                                        {formData.addresses.length > 1 && (
                                            <IconButton 
                                                onClick={() => handleRemoveAddress(index)} 
                                                color="error"
                                                title="Adresi Sil"
                                            >
                                                <RemoveCircleOutlineIcon />
                                            </IconButton>
                                        )}
                                    </Stack>
                                    
                                    <TextField
                                        label={`Detaylı Adres (${AddressTypeLabels[address.addressTypeCode as keyof typeof AddressTypeLabels]})`}
                                        value={address.address}
                                        onChange={(e) => handleAddressChange(index, 'address', e.target.value)}
                                        fullWidth
                                        multiline
                                        rows={2}
                                        required
                                        placeholder="Mahalle, sokak, kapı numarası vb. detaylı adres bilgisi..."
                                        inputProps={{ maxLength: 200 }}
                                    />
                                </Box>
                            ))}
                            
                            <Button 
                                startIcon={<AddCircleOutlineIcon />} 
                                onClick={handleAddAddress} 
                                sx={{ mb: 2 }}
                                variant="outlined"
                                size="small"
                            >
                                Adres Ekle
                            </Button>
                        </CardContent>
                    </Card>

                    {error && (
                        <Alert severity="error" sx={{ mt: 2, mb: 2 }}>
                            {error}
                        </Alert>
                    )}

                    <Box sx={{ mt: 3, display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
                        <Button 
                            variant="outlined" 
                            onClick={() => navigate('/customers')} 
                            disabled={loading}
                            size="large"
                        >
                            İptal
                        </Button>
                        <Button 
                            type="submit" 
                            variant="contained" 
                            disabled={loading}
                            size="large"
                            sx={{ minWidth: 140 }}
                        >
                            {loading ? <CircularProgress size={24} color="inherit" /> : submitButtonText}
                        </Button>
                    </Box>
                </Box>
            </Paper>
        </Container>
    );
}