// Dosya yolu: src/pages/Customers/CustomerCreatePage.tsx (veya benzeri bir yol)

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Container, Typography, TextField, Button, Box, CircularProgress, Alert
} from '@mui/material';
import { createCustomer, CreateCustomerDto } from '../../api/apiClient'; // apiClient'den fonksiyonu import ediyoruz

export default function CustomerCreatePage() {
    const navigate = useNavigate(); // Başarılı kayıt sonrası yönlendirme için
    const [formData, setFormData] = useState<CreateCustomerDto>({
        companyName: '',
        contactPerson: '',
        email: '',
        phoneNumber: '',
        address: ''
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Formdaki input değiştikçe state'i güncelleyen fonksiyon
    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = event.target;
        setFormData(prevData => ({
            ...prevData,
            [name]: value
        }));
    };

    // Form gönderildiğinde çalışacak fonksiyon
    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault(); // Sayfanın yeniden yüklenmesini engelle
        if (!formData.companyName) {
            setError('Firma adı zorunludur.');
            return;
        }

        setLoading(true);
        setError(null);
        try {
            await createCustomer(formData); // API'ye yeni müşteri verisini gönder
            navigate('/customers'); // Başarılı olursa müşteri listesi sayfasına yönlendir
        } catch (err) {
            setError('Müşteri oluşturulurken bir hata oluştu.');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Container maxWidth="sm" sx={{ mt: 4 }}>
            <Typography variant="h4" component="h1" gutterBottom>
                Yeni Müşteri Ekle
            </Typography>
            <Box component="form" onSubmit={handleSubmit} noValidate>
                <TextField
                    margin="normal"
                    required
                    fullWidth
                    id="companyName"
                    label="Firma Adı"
                    name="companyName"
                    autoFocus
                    value={formData.companyName}
                    onChange={handleChange}
                />
                <TextField
                    margin="normal"
                    fullWidth
                    name="contactPerson"
                    label="Yetkili Kişi"
                    id="contactPerson"
                    value={formData.contactPerson}
                    onChange={handleChange}
                />
                <TextField
                    margin="normal"
                    fullWidth
                    name="email"
                    label="Email Adresi"
                    type="email"
                    id="email"
                    value={formData.email}
                    onChange={handleChange}
                />
                <TextField
                    margin="normal"
                    fullWidth
                    name="phoneNumber"
                    label="Telefon Numarası"
                    id="phoneNumber"
                    value={formData.phoneNumber}
                    onChange={handleChange}
                />
                <TextField
                    margin="normal"
                    fullWidth
                    name="address"
                    label="Adres"
                    id="address"
                    multiline
                    rows={3}
                    value={formData.address}
                    onChange={handleChange}
                />

                {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}

                <Button
                    type="submit"
                    fullWidth
                    variant="contained"
                    sx={{ mt: 3, mb: 2 }}
                    disabled={loading}
                >
                    {loading ? <CircularProgress size={24} /> : 'Müşteriyi Kaydet'}
                </Button>
            </Box>
        </Container>
    );
}