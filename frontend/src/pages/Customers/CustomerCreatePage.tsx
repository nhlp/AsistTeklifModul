import { useState, useEffect, FormEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    Box, Typography, TextField, Button, CircularProgress,
    Paper, Alert, Container
} from '@mui/material';
import axios from 'axios';

const api = axios.create({
    baseURL: 'http://localhost:8080',
    withCredentials: true,
});

interface CustomerFormData {
    companyName: string;
    contactPerson: string;
    email: string;
    phone: string;
}

export default function CustomerFormPage() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const isEditMode = Boolean(id);

    const [formData, setFormData] = useState<CustomerFormData>({
        companyName: '',
        contactPerson: '',
        email: '',
        phone: '',
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (isEditMode && id) {
            console.log('Edit mode detected, fetching customer with ID:', id); // Debug log
            setLoading(true);
            setError(null);

            api.get(`/api/customers/${id}`)
                .then(response => {
                    console.log('Customer data received:', response.data); // Debug log
                    const customer = response.data;

                    // Backend'den gelen field'ları frontend field'larına map et
                    setFormData({
                        companyName: customer.companyName || '',
                        contactPerson: customer.contactPerson || '',
                        email: customer.email || '',
                        phone: customer.phoneNumber || customer.phone || '', // Her iki field'ı da kontrol et
                    });
                })
                .catch((err) => {
                    console.error('Error fetching customer:', err); // Debug log
                    setError('Müşteri bilgileri yüklenemedi.');
                })
                .finally(() => setLoading(false));
        }
    }, [id, isEditMode]);

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = event.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setLoading(true);
        setError(null);

        // Frontend field'ları backend field'larına map et
        const backendData = {
            companyName: formData.companyName,
            contactPerson: formData.contactPerson || null,
            email: formData.email || null,
            phoneNumber: formData.phone || null, // phone -> phoneNumber
        };

        console.log('Submitting data:', backendData); // Debug log

        const apiCall = isEditMode
            ? api.put(`/api/customers/${id}`, { id, ...backendData })
            : api.post('/api/customers', backendData);

        try {
            await apiCall;
            navigate('/customers');
        } catch (err) {
            console.error('Error saving customer:', err); // Debug log
            setError('Müşteri kaydedilirken bir hata oluştu.');
        } finally {
            setLoading(false);
        }
    };

    if (loading && isEditMode) {
        return (
            <Container maxWidth="md">
                <Box display="flex" justifyContent="center" mt={4}>
                    <CircularProgress />
                </Box>
            </Container>
        );
    }

    return (
        <Container maxWidth="md">
            <Paper sx={{ p: 3 }}>
                <Typography variant="h4" component="h1" gutterBottom>
                    {isEditMode ? 'Müşteri Düzenle' : 'Yeni Müşteri Oluştur'}
                </Typography>


                <Box component="form" onSubmit={handleSubmit}>
                    <TextField
                        name="companyName"
                        label="Firma Adı"
                        value={formData.companyName}
                        onChange={handleChange}
                        margin="normal"
                        fullWidth
                        required
                    />
                    <TextField
                        name="contactPerson"
                        label="Yetkili Kişi"
                        value={formData.contactPerson}
                        onChange={handleChange}
                        margin="normal"
                        fullWidth
                    />
                    <TextField
                        name="email"
                        label="Email"
                        type="email"
                        value={formData.email}
                        onChange={handleChange}
                        margin="normal"
                        fullWidth
                    />
                    <TextField
                        name="phone"
                        label="Telefon"
                        value={formData.phone}
                        onChange={handleChange}
                        margin="normal"
                        fullWidth
                    />

                    {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}

                    <Box sx={{ mt: 3, display: 'flex', gap: 2 }}>
                        <Button
                            type="submit"
                            variant="contained"
                            disabled={loading}
                        >
                            {loading ? <CircularProgress size={24} /> : 'Kaydet'}
                        </Button>
                        <Button onClick={() => navigate('/customers')} variant="outlined">
                            İptal
                        </Button>
                    </Box>
                </Box>
            </Paper>
        </Container>
    );
}