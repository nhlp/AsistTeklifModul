import { useState, useEffect, FormEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    Box, Typography, TextField, Button, CircularProgress,
    Paper, Alert, Container, IconButton, Stack, Select, MenuItem,
    InputLabel, FormControl, Card, CardContent, Grid, Divider, useTheme, useMediaQuery
} from '@mui/material';
import { SelectChangeEvent } from '@mui/material/Select';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import ContactMailIcon from '@mui/icons-material/ContactMail';
import PeopleIcon from '@mui/icons-material/People';
import SaveIcon from '@mui/icons-material/Save';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import api from '../../api/apiClient';
import TaxOfficeAutocomplete from '../../components/TaxOfficeAutocomplete';

// --- Prop ve Interface Tanımları (Aynen korundu) ---
interface CustomerFormPageProps {
    isProspectCreateMode?: boolean;
}

const CustomerType = {
    Tedarikci: 1,
    MusteriAdayi: 2,
    ToptanMusteri: 3,
    PerakendeMusteri: 4,
    Magaza: 5,
} as const;

const CommunicationType = {
    Telefon: 1, Fax: 2, EPosta: 3, EvTelefonu: 4, IsTelefonu: 5, IsMobilTelefonu: 6, OzelMobilTelefonu: 7,
} as const;

const AddressType = {
    EvAdresi: '1', IsAdresi: '2', MerkezOfis: '3',
} as const;

const CustomerTypeLabels = {
    [CustomerType.Tedarikci]: 'Tedarikçi',
    [CustomerType.MusteriAdayi]: 'Müşteri Adayı',
    [CustomerType.ToptanMusteri]: 'Toptan Müşteri',
    [CustomerType.PerakendeMusteri]: 'Perakende Müşteri',
    [CustomerType.Magaza]: 'Mağaza',
} as const;

const AddressTypeLabels = {
    [AddressType.EvAdresi]: 'Fatura Adresi',
    [AddressType.IsAdresi]: 'Şube Adresi',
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

interface FormCommunication {
    commAddress: string;
    communicationType: number;
}

interface FormContact {
    name: string;
    role: string;
    phone: string;
    email: string;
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
    surum: string;
    communications: FormCommunication[];
    addresses: FormAddress[];
    contacts: FormContact[];
    isProspect: boolean;
}

export default function CustomerFormPage({ isProspectCreateMode = false }: CustomerFormPageProps) {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const theme = useTheme();
    // Mobilde miyiz kontrolü
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));

    const isEditMode = Boolean(id);

    const initialForm: CustomerFormData = {
        currAccDescription: '',
        customerType: CustomerType.ToptanMusteri, // varsayılan: Toptan Müşteri (3)
        firstName: '',
        lastName: '',
        identityNum: '',
        taxOffice: '',
        taxNumber: '',
        mersisNum: '',
        creditLimit: 0,
        surum: '',
        communications: [
            { commAddress: '', communicationType: CommunicationType.OzelMobilTelefonu },
            { commAddress: '', communicationType: CommunicationType.EPosta },
        ],
        addresses: [{ address: '', addressTypeCode: AddressType.IsAdresi, cityCode: '' }],
        contacts: [],
        isProspect: isProspectCreateMode,
    };

    const [formData, setFormData] = useState<CustomerFormData>(initialForm);
    const [loading, setLoading] = useState(false);
    const [pageLoading, setPageLoading] = useState(isEditMode);
    const [error, setError] = useState<string | null>(null);

    const isProspect = isEditMode ? formData.isProspect : isProspectCreateMode;

    const pageTitle = isEditMode
        ? (isProspect ? 'Müşteri Adayı Düzenle' : 'Müşteri Düzenle')
        : (isProspect ? 'Yeni Müşteri Adayı' : 'Yeni Müşteri');

    const submitButtonText = isEditMode ? 'Güncelle' : 'Kaydet';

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
            try {
                const response = await api.get(`/api/customers/${id}`);
                const customer = response.data;
                setFormData({
                    currAccDescription: customer.currAccDescription || '',
                    customerType: (typeof customer.customerType === 'string' ? CustomerType[customer.customerType as keyof typeof CustomerType] : customer.customerType) ?? CustomerType.ToptanMusteri,
                    firstName: customer.firstName || '',
                    lastName: customer.lastName || '',
                    identityNum: customer.identityNum || '',
                    taxOffice: customer.taxOffice || '',
                    taxNumber: customer.taxNumber || '',
                    mersisNum: customer.mersisNum || '',
                    creditLimit: customer.creditLimit || 0,
                    surum: customer.surum || '',
                    isProspect: customer.isProspect || false,
                    communications: customer.communications?.length > 0 ? customer.communications.map((c: any) => ({
                        ...c,
                        communicationType: (typeof c.communicationType === 'string' ? CommunicationType[c.communicationType as keyof typeof CommunicationType] : c.communicationType) ?? CommunicationType.EPosta
                    })) : [{ commAddress: '', communicationType: CommunicationType.EPosta }],
                    addresses: customer.addresses?.length > 0 ? customer.addresses : [{ address: '', addressTypeCode: AddressType.IsAdresi, cityCode: '' }],
                    contacts: customer.contacts?.map((c: any) => ({
                        name: c.name || '',
                        role: c.role || '',
                        phone: c.phone || '',
                        email: c.email || '',
                    })) || [],
                });
            } catch (err: any) {
                setError('Müşteri bilgileri yüklenemedi.');
            } finally {
                setPageLoading(false);
            }
        };
        fetchCustomer();
    }, [id, isEditMode]);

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

    // --- İletişim Fonksiyonları ---
    const handleCommunicationChange = (index: number, field: keyof FormCommunication, value: string | number) => {
        const updated = [...formData.communications];
        updated[index] = { ...updated[index], [field]: value };
        setFormData(prev => ({ ...prev, communications: updated }));
    };
    const handleAddCommunication = () => {
        setFormData(prev => ({ ...prev, communications: [...prev.communications, { commAddress: '', communicationType: CommunicationType.OzelMobilTelefonu }] }));
    };
    const handleRemoveCommunication = (index: number) => {
        if (formData.communications.length > 1) {
            setFormData(prev => ({ ...prev, communications: prev.communications.filter((_, i) => i !== index) }));
        }
    };

    // --- İletişim Kişisi Fonksiyonları ---
    const handleContactChange = (index: number, field: keyof FormContact, value: string) => {
        const updated = [...formData.contacts];
        updated[index] = { ...updated[index], [field]: value };
        setFormData(prev => ({ ...prev, contacts: updated }));
    };
    const handleAddContact = () => {
        setFormData(prev => ({ ...prev, contacts: [...prev.contacts, { name: '', role: '', phone: '', email: '' }] }));
    };
    const handleRemoveContact = (index: number) => {
        setFormData(prev => ({ ...prev, contacts: prev.contacts.filter((_, i) => i !== index) }));
    };

    // --- Adres Fonksiyonları ---
    const handleAddressChange = (index: number, field: keyof FormAddress, value: string) => {
        const updated = [...formData.addresses];
        updated[index] = { ...updated[index], [field]: value };
        setFormData(prev => ({ ...prev, addresses: updated }));
    };
    const handleAddAddress = () => {
        setFormData(prev => ({
            ...prev,
            addresses: [...prev.addresses, { address: '', addressTypeCode: AddressType.IsAdresi, cityCode: '', countryCode: 'TR' }]
        }));
    };
    const handleRemoveAddress = (index: number) => {
        if (formData.addresses.length > 1) {
            setFormData(prev => ({ ...prev, addresses: prev.addresses.filter((_, i) => i !== index) }));
        }
    };

    const validateForm = () => {
        if (formData.customerType !== CustomerType.PerakendeMusteri && !formData.currAccDescription.trim()) {
            setError('Firma unvanı zorunludur.');
            return false;
        }
        if (formData.customerType === CustomerType.PerakendeMusteri) {
            if (!formData.firstName.trim()) { setError('Ad zorunludur.'); return false; }
            if (!formData.lastName.trim()) { setError('Soyad zorunludur.'); return false; }
        }
        const hasValidCommunication = formData.communications.some(c => c.commAddress.trim());
        if (!hasValidCommunication) { setError('En az bir iletişim bilgisi girilmelidir.'); return false; }
        const hasValidAddress = formData.addresses.some(a => a.address.trim());
        if (!hasValidAddress) { setError('En az bir adres bilgisi girilmelidir.'); return false; }
        setError(null);
        return true;
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!validateForm()) return;
        setLoading(true);
        setError(null);
        try {
            const payload = {
                ...formData,
                addresses: formData.addresses.filter(addr => addr.address.trim()).map(addr => ({ ...addr, address: addr.address.trim() })),
                communications: formData.communications.filter(comm => comm.commAddress.trim()).map(comm => ({ ...comm, commAddress: comm.commAddress.trim() })),
                contacts: formData.contacts.filter(c => c.name.trim() || c.phone.trim() || c.email.trim()),
            };

            // Perakende Müşteri için Unvan oluştur (Backend de yapıyor ama garanti olsun)
            if (payload.customerType === CustomerType.PerakendeMusteri) {
                payload.currAccDescription = `${payload.firstName} ${payload.lastName}`.trim();
            }

            let createdCustomerId: string | null = null;
            if (isEditMode && id) {
                await api.post(`/api/customers/update/${id}`, { id, ...payload });
            } else {
                const response = await api.post('/api/customers', payload);
                createdCustomerId = response.data.id;
            }

            if (createdCustomerId && !formData.isProspect) {
                navigate('/customers', { state: { newCustomerId: createdCustomerId, customerName: formData.currAccDescription } });
            } else {
                navigate('/customers');
            }
        } catch (err: any) {
            let errorMsg = 'Hata oluştu.';
            if (err.response?.data?.errors) {
                const errors = Object.values(err.response.data.errors).flat();
                errorMsg = (errors as string[]).join(', ');
            } else if (err.response?.data?.message) errorMsg = err.response.data.message;
            setError(errorMsg);
        } finally {
            setLoading(false);
        }
    };

    if (pageLoading) return <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '40vh' }}><CircularProgress /></Box>;

    return (
        <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
            {/* Header */}
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                <IconButton onClick={() => navigate(-1)} sx={{ mr: 2 }}>
                    <ArrowBackIcon />
                </IconButton>
                <Typography variant="h4" fontWeight="bold">
                    {pageTitle}
                </Typography>
            </Box>

            {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}

            <Box component="form" onSubmit={handleSubmit} noValidate>
                <Grid container spacing={3}>
                    {/* SOL KOLON: Temel Bilgiler */}
                    <Grid item xs={12} md={5}>
                        <Card elevation={2} sx={{ height: '100%', borderRadius: 3 }}>
                            <CardContent>
                                <Typography variant="h6" gutterBottom color="primary" sx={{ mb: 2 }}>
                                    Temel Bilgiler
                                </Typography>
                                <Stack spacing={2}>
                                    <FormControl fullWidth>
                                        <InputLabel id="customerTypeLabel">Müşteri Tipi</InputLabel>
                                        <Select
                                            labelId="customerTypeLabel"
                                            name="customerType"
                                            value={formData.customerType}
                                            label="Müşteri Tipi"
                                            onChange={handleSelectChange}
                                        >
                                            {Object.entries(CustomerTypeLabels)
                                                .map(([value, label]) => (
                                                    <MenuItem key={value} value={Number(value)}>{label}</MenuItem>
                                                ))}
                                        </Select>
                                    </FormControl>


                                    {formData.customerType === CustomerType.PerakendeMusteri ? (
                                        <Grid container spacing={2}>
                                            <Grid item xs={6}>
                                                <TextField
                                                    name="firstName"
                                                    label="Ad"
                                                    value={formData.firstName}
                                                    onChange={handleInputChange}
                                                    fullWidth required
                                                />
                                            </Grid>
                                            <Grid item xs={6}>
                                                <TextField
                                                    name="lastName"
                                                    label="Soyad"
                                                    value={formData.lastName}
                                                    onChange={handleInputChange}
                                                    fullWidth required
                                                />
                                            </Grid>
                                        </Grid>
                                    ) : (
                                        <TextField
                                            name="currAccDescription"
                                            label="Firma Unvanı"
                                            value={formData.currAccDescription}
                                            onChange={handleInputChange}
                                            fullWidth required
                                            multiline maxRows={2}
                                        />
                                    )}

                                    <TextField
                                        name="surum"
                                        label="Sürüm"
                                        value={formData.surum}
                                        onChange={handleInputChange}
                                        fullWidth
                                        inputProps={{ maxLength: 100 }}
                                    />


                                    {!isProspect && (
                                        <>
                                            <Divider sx={{ my: 1 }}>Vergi Bilgileri</Divider>
                                            <TaxOfficeAutocomplete
                                                value={formData.taxOffice}
                                                onChange={handleTaxOfficeChange}
                                                disabled={loading}
                                            />
                                            <Grid container spacing={2}>
                                                <Grid item xs={5}>
                                                    <TextField
                                                        name="taxNumber" label="Vergi No"
                                                        value={formData.taxNumber} onChange={handleInputChange}
                                                        fullWidth inputProps={{ maxLength: 11 }}
                                                    />
                                                </Grid>
                                                <Grid item xs={6}>
                                                    <TextField
                                                        name="mersisNum" label="Mersis No"
                                                        value={formData.mersisNum} onChange={handleInputChange}
                                                        fullWidth inputProps={{ maxLength: 20 }}
                                                    />
                                                </Grid>
                                            </Grid>
                                        </>
                                    )}

                                    <Divider sx={{ my: 1 }}>Finansal</Divider>
                                    <TextField
                                        name="creditLimit"
                                        label="Kredi Limiti (₺)"
                                        type="number"
                                        value={formData.creditLimit}
                                        onChange={handleInputChange}
                                        fullWidth
                                        InputProps={{ inputProps: { min: 0 } }}
                                    />
                                </Stack>
                            </CardContent>
                        </Card>
                    </Grid>

                    {/* SAĞ KOLON: İletişim ve Adres */}
                    <Grid item xs={12} md={7}>
                        <Stack spacing={3}>
                            {/* İletişim Kartı */}
                            <Card elevation={2} sx={{ borderRadius: 3 }}>
                                <CardContent>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                        <Stack direction="row" alignItems="center" spacing={1}>
                                            <ContactMailIcon color="primary" />
                                            <Typography variant="h6">İletişim</Typography>
                                        </Stack>
                                        <Button startIcon={<AddCircleOutlineIcon />} onClick={handleAddCommunication} size="small">
                                            Ekle
                                        </Button>
                                    </Box>

                                    {formData.communications.map((comm, index) => (
                                        <Box key={index} sx={{ mb: 2, p: 2, bgcolor: 'background.default', borderRadius: 2 }}>
                                            <Grid container spacing={2} alignItems="center">
                                                <Grid item xs={12} sm={4}>
                                                    <FormControl fullWidth size="small">
                                                        <InputLabel>Tip</InputLabel>
                                                        <Select
                                                            value={comm.communicationType}
                                                            label="Tip"
                                                            onChange={(e) => handleCommunicationChange(index, 'communicationType', Number(e.target.value))}
                                                        >
                                                            {Object.entries(CommunicationTypeLabels).map(([value, label]) => (
                                                                <MenuItem key={value} value={Number(value)}>{label}</MenuItem>
                                                            ))}
                                                        </Select>
                                                    </FormControl>
                                                </Grid>
                                                <Grid item xs={10} sm={7}>
                                                    <TextField
                                                        label="Adres / Numara"
                                                        value={comm.commAddress}
                                                        onChange={(e) => handleCommunicationChange(index, 'commAddress', e.target.value)}
                                                        fullWidth size="small"
                                                        placeholder={comm.communicationType === CommunicationType.EPosta ? "email@ornek.com" : "555 123 45 67"}
                                                    />
                                                </Grid>
                                                <Grid item xs={2} sm={1}>
                                                    {formData.communications.length > 1 && (
                                                        <IconButton onClick={() => handleRemoveCommunication(index)} color="error" size="small">
                                                            <RemoveCircleOutlineIcon />
                                                        </IconButton>
                                                    )}
                                                </Grid>
                                            </Grid>
                                        </Box>
                                    ))}
                                </CardContent>
                            </Card>

                            {/* İletişim Kişileri Kartı */}
                            <Card elevation={2} sx={{ borderRadius: 3 }}>
                                <CardContent>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                        <Stack direction="row" alignItems="center" spacing={1}>
                                            <PeopleIcon color="primary" />
                                            <Typography variant="h6">İletişim Kişileri</Typography>
                                        </Stack>
                                        <Button startIcon={<AddCircleOutlineIcon />} onClick={handleAddContact} size="small">
                                            Kişi Ekle
                                        </Button>
                                    </Box>

                                    {formData.contacts.length === 0 && (
                                        <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                                            Henüz iletişim kişisi eklenmedi.
                                        </Typography>
                                    )}

                                    {formData.contacts.map((contact, index) => (
                                        <Box key={index} sx={{ mb: 2, p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
                                            <Grid container spacing={2}>
                                                <Grid item xs={12} sm={6}>
                                                    <TextField
                                                        label="Ad Soyad"
                                                        value={contact.name}
                                                        onChange={(e) => handleContactChange(index, 'name', e.target.value)}
                                                        fullWidth size="small"
                                                        placeholder="Ahmet Yılmaz"
                                                    />
                                                </Grid>
                                                <Grid item xs={12} sm={6}>
                                                    <TextField
                                                        label="Görevi / Ünvanı"
                                                        value={contact.role}
                                                        onChange={(e) => handleContactChange(index, 'role', e.target.value)}
                                                        fullWidth size="small"
                                                        placeholder="Satın Alma Müdürü"
                                                    />
                                                </Grid>
                                                <Grid item xs={12} sm={6}>
                                                    <TextField
                                                        label="Telefon"
                                                        value={contact.phone}
                                                        onChange={(e) => handleContactChange(index, 'phone', e.target.value)}
                                                        fullWidth size="small"
                                                        placeholder="555 123 45 67"
                                                    />
                                                </Grid>
                                                <Grid item xs={12} sm={6}>
                                                    <TextField
                                                        label="E-Posta"
                                                        value={contact.email}
                                                        onChange={(e) => handleContactChange(index, 'email', e.target.value)}
                                                        fullWidth size="small"
                                                        placeholder="ahmet@firma.com"
                                                        type="email"
                                                    />
                                                </Grid>
                                                <Grid item xs={12} sx={{ textAlign: 'right' }}>
                                                    <Button
                                                        startIcon={<RemoveCircleOutlineIcon />}
                                                        onClick={() => handleRemoveContact(index)}
                                                        color="error" size="small"
                                                    >
                                                        Kişiyi Sil
                                                    </Button>
                                                </Grid>
                                            </Grid>
                                        </Box>
                                    ))}
                                </CardContent>
                            </Card>

                            {/* Adres Kartı */}
                            <Card elevation={2} sx={{ borderRadius: 3 }}>
                                <CardContent>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                        <Stack direction="row" alignItems="center" spacing={1}>
                                            <LocationOnIcon color="primary" />
                                            <Typography variant="h6">Adresler</Typography>
                                        </Stack>
                                        <Button startIcon={<AddCircleOutlineIcon />} onClick={handleAddAddress} size="small">
                                            Ekle
                                        </Button>
                                    </Box>

                                    {formData.addresses.map((address, index) => (
                                        <Box key={index} sx={{ mb: 2, p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
                                            <Grid container spacing={2}>
                                                <Grid item xs={12} sm={6}>
                                                    <FormControl fullWidth size="small">
                                                        <InputLabel>Adres Tipi</InputLabel>
                                                        <Select
                                                            value={address.addressTypeCode}
                                                            label="Adres Tipi"
                                                            onChange={(e) => handleAddressChange(index, 'addressTypeCode', e.target.value)}
                                                        >
                                                            {Object.entries(AddressTypeLabels).map(([value, label]) => (
                                                                <MenuItem key={value} value={value}>{label}</MenuItem>
                                                            ))}
                                                        </Select>
                                                    </FormControl>
                                                </Grid>
                                                <Grid item xs={12} sm={6}>
                                                    <TextField
                                                        label="Şehir"
                                                        value={address.cityCode}
                                                        onChange={(e) => handleAddressChange(index, 'cityCode', e.target.value)}
                                                        fullWidth size="small"
                                                    />
                                                </Grid>
                                                <Grid item xs={12}>
                                                    <TextField
                                                        label="Açık Adres"
                                                        value={address.address}
                                                        onChange={(e) => handleAddressChange(index, 'address', e.target.value)}
                                                        fullWidth multiline rows={2} size="small"
                                                    />
                                                </Grid>
                                                {formData.addresses.length > 1 && (
                                                    <Grid item xs={12} sx={{ textAlign: 'right' }}>
                                                        <Button
                                                            startIcon={<RemoveCircleOutlineIcon />}
                                                            onClick={() => handleRemoveAddress(index)}
                                                            color="error" size="small"
                                                        >
                                                            Adresi Sil
                                                        </Button>
                                                    </Grid>
                                                )}
                                            </Grid>
                                        </Box>
                                    ))}
                                </CardContent>
                            </Card>
                        </Stack>
                    </Grid>

                    {/* Footer Actions */}
                    <Grid item xs={12}>
                        <Paper sx={{ p: 2, position: 'sticky', bottom: 0, zIndex: 10, display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
                            <Button variant="outlined" onClick={() => navigate('/customers')} disabled={loading} size="large">
                                İptal
                            </Button>
                            <Button type="submit" variant="contained" disabled={loading} size="large" startIcon={loading ? <CircularProgress size={20} /> : <SaveIcon />}>
                                {submitButtonText}
                            </Button>
                        </Paper>
                    </Grid>
                </Grid>
            </Box >
        </Container >
    );
}