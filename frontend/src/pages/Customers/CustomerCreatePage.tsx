// Dosya: src/pages/CustomerCreatePage.tsx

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

const api = axios.create({
    baseURL: 'http://localhost:8080',
    withCredentials: true,
});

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
}

export default function CustomerFormPage() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const isEditMode = Boolean(id);

    // 1) initialForm sabiti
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
        communications: [{ commAddress: '', communicationType: CommunicationType.OzelMobilTelefonu }],
        addresses: [{ address: '', addressTypeCode: '2', cityCode: '' }],
    };

    // 2) useState başlangıcı initialForm ile
    const [formData, setFormData] = useState<CustomerFormData>(initialForm);
    const [loading, setLoading] = useState(false);
    const [pageLoading, setPageLoading] = useState(isEditMode);
    const [error, setError] = useState<string | null>(null);

    const isRetail = formData.customerType === CustomerType.PerakendeMusteri;

    // 3) Create sayfasına geçince formu resetle
    useEffect(() => {
        if (!isEditMode) {
            setFormData(initialForm);
            setError(null);
            setPageLoading(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isEditMode, id]);

    // Edit modunda müşteri verisini çek
    useEffect(() => {
        if (!isEditMode || !id) return;

        setError(null);
        setPageLoading(true);

        api.get(`/api/customers/${id}`)
            .then((response) => {
                // Burada backend'in döndürdüğü CustomerDetailDto alan adları camelCase olmalı:
                // {
                //   id, currAccCode, currAccDescription, customerType, firstName, lastName,
                //   email, identityNum, taxOffice, taxNumber, mersisNum, creditLimit,
                //   communications: [{ commAddress, communicationType }],
                //   addresses: [{ address, addressTypeCode, cityCode, countryCode, stateCode, districtCode }]
                // }
                const c = response.data as Partial<CustomerFormData> & {
                    customerType?: number;
                    creditLimit?: number;
                    communications?: FormCommunication[];
                    addresses?: FormAddress[];
                };

                setFormData(prev => ({
                    currAccDescription: c.currAccDescription ?? '',
                    customerType: typeof c.customerType === 'number' ? c.customerType : prev.customerType,
                    firstName: c.firstName ?? '',
                    lastName: c.lastName ?? '',
                    identityNum: c.identityNum ?? '',
                    taxOffice: c.taxOffice ?? '',
                    taxNumber: c.taxNumber ?? '',
                    mersisNum: c.mersisNum ?? '',
                    creditLimit: typeof c.creditLimit === 'number' ? c.creditLimit : 0,
                    communications: (c.communications && c.communications.length > 0)
                        ? c.communications
                        : [{ commAddress: '', communicationType: CommunicationType.OzelMobilTelefonu }],
                    addresses: (c.addresses && c.addresses.length > 0)
                        ? c.addresses
                        : [{ address: '', addressTypeCode: '2', cityCode: '' }],
                }));
            })
            .catch(() => setError('Müşteri bilgileri yüklenemedi.'))
            .finally(() => setPageLoading(false));
    }, [id, isEditMode]);

    // TextField değişiklikleri
    const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = event.target;

        if (name === 'creditLimit') {
            setFormData(prev => ({ ...prev, creditLimit: Number(value) || 0 }));
            return;
        }

        setFormData(prev => ({ ...prev, [name]: value }));
    };

    // Select değişiklikleri
    const handleSelectChange = (event: SelectChangeEvent<string | number>) => {
        const { name, value } = event.target;

        if (name === 'customerType') {
            const num = typeof value === 'string' ? parseInt(value, 10) : Number(value);
            setFormData(prev => ({ ...prev, customerType: Number.isNaN(num) ? prev.customerType : num }));
            return;
        }

        setFormData(prev => ({ ...prev, [name as string]: value }));
    };

    // İletişim alanları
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
        setFormData(prev => ({
            ...prev,
            communications: prev.communications.filter((_, i) => i !== index),
        }));
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setLoading(true);
        setError(null);

        try {
            if (isEditMode && id) {
                await api.put(`/api/customers/${id}`, { id, ...formData });
            } else {
                await api.post('/api/customers', formData);
            }
            navigate('/customers');
        } catch (err: any) {
            const errorMsg = err?.response?.data?.title || 'Müşteri kaydedilirken bir hata oluştu.';
            setError(errorMsg);
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    if (pageLoading) {
        return (
            <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '40vh' }}>
                <CircularProgress />
            </Box>
        );
    }

    return (
        <Container maxWidth="md">
            <Paper sx={{ p: 3, mt: 4 }}>
                <Typography variant="h4" component="h1" gutterBottom>
                    {isEditMode ? 'Müşteri Düzenle' : 'Yeni Müşteri Oluştur'}
                </Typography>

                <Box component="form" onSubmit={handleSubmit} noValidate>
                    <FormControl fullWidth margin="normal">
                        <InputLabel id="customerTypeLabel">Müşteri Tipi</InputLabel>
                        <Select
                            labelId="customerTypeLabel"
                            name="customerType"
                            value={formData.customerType}
                            label="Müşteri Tipi"
                            onChange={handleSelectChange}
                        >
                            <MenuItem value={CustomerType.ToptanMusteri}>Toptan Müşteri</MenuItem>
                            <MenuItem value={CustomerType.PerakendeMusteri}>Perakende Müşteri</MenuItem>
                            <MenuItem value={CustomerType.Bayi}>Bayi</MenuItem>
                        </Select>
                    </FormControl>

                    {isRetail ? (
                        <>
                            <TextField
                                name="firstName"
                                label="Ad"
                                value={formData.firstName}
                                onChange={handleInputChange}
                                margin="normal"
                                fullWidth
                                required
                            />
                            <TextField
                                name="lastName"
                                label="Soyad"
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
                            label="Firma Unvanı"
                            value={formData.currAccDescription}
                            onChange={handleInputChange}
                            margin="normal"
                            fullWidth
                            required
                        />
                    )}

                    <TextField name="identityNum" label="TC Kimlik No" value={formData.identityNum} onChange={handleInputChange} margin="normal" fullWidth />
                    <TextField name="taxOffice" label="Vergi Dairesi" value={formData.taxOffice} onChange={handleInputChange} margin="normal" fullWidth />
                    <TextField name="taxNumber" label="Vergi Numarası" value={formData.taxNumber} onChange={handleInputChange} margin="normal" fullWidth />
                    <TextField name="mersisNum" label="Mersis Numarası" value={formData.mersisNum} onChange={handleInputChange} margin="normal" fullWidth />
                    <TextField name="creditLimit" label="Kredi Limiti" type="number" value={formData.creditLimit} onChange={handleInputChange} margin="normal" fullWidth />

                    <Typography variant="h6" sx={{ mt: 3, mb: 1 }}>İletişim Bilgileri</Typography>

                    {formData.communications.map((comm, index) => (
                        <Stack direction="row" spacing={2} key={index} sx={{ mb: 2 }} alignItems="center">
                            <FormControl sx={{ minWidth: 150 }}>
                                <InputLabel id={`commTypeLabel-${index}`}>Tipi</InputLabel>
                                <Select
                                    labelId={`commTypeLabel-${index}`}
                                    value={comm.communicationType}
                                    label="Tipi"
                                    onChange={(e: SelectChangeEvent<number | string>) => {
                                        const v = typeof e.target.value === 'string' ? parseInt(e.target.value, 10) : Number(e.target.value);
                                        handleCommunicationChange(index, 'communicationType', v);
                                    }}
                                >
                                    <MenuItem value={CommunicationType.EPosta}>E-Posta</MenuItem>
                                    <MenuItem value={CommunicationType.OzelMobilTelefonu}>Mobil Telefon</MenuItem>
                                    <MenuItem value={CommunicationType.Telefon}>Telefon</MenuItem>
                                </Select>
                            </FormControl>

                            <TextField
                                label="Değer"
                                value={comm.commAddress}
                                onChange={(e) => handleCommunicationChange(index, 'commAddress', e.target.value)}
                                fullWidth
                                required
                            />

                            <IconButton onClick={() => handleRemoveCommunication(index)} color="error">
                                <RemoveCircleOutlineIcon />
                            </IconButton>
                        </Stack>
                    ))}

                    <Button startIcon={<AddCircleOutlineIcon />} onClick={handleAddCommunication}>
                        İletişim Ekle
                    </Button>

                    {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}

                    <Box sx={{ mt: 3 }}>
                        <Button type="submit" variant="contained" disabled={loading}>
                            {loading ? <CircularProgress size={24} /> : 'Kaydet'}
                        </Button>
                    </Box>
                </Box>
            </Paper>
        </Container>
    );
}
