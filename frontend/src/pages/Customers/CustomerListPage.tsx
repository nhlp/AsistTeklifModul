// Dosya: src/pages/CustomersListPage.tsx

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box, Typography, CircularProgress, Paper, Alert, Table, TableContainer,
    TableHead, TableBody, TableRow, TableCell, IconButton, Button
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import axios from 'axios';

// ... arayüzler ve api nesnesi aynı ...
interface CustomerCommunication {
    communicationType: number;
    commAddress: string;
}

interface Customer {
    id: string;
    currAccCode: string | null;
    currAccDescription: string;
    customerType: number;
    firstName: string | null;
    lastName: string | null;
    communications: CustomerCommunication[];
}

const api = axios.create({
    baseURL: 'http://localhost:8080',
    withCredentials: true,
});

const getCustomerTypeName = (typeCode: number) => {
    switch (typeCode) {
        case 0: return 'Toptan Müşteri';
        case 1: return 'Bayi';
        case 100: return 'Perakende Müşteri';
        default: return 'Bilinmeyen';
    }
};

export default function CustomersPage() {
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const navigate = useNavigate();

    const fetchCustomers = async () => {
        try {
            setLoading(true);
            const response = await api.get<Customer[]>('/api/customers');
            setCustomers(response.data);
        } catch (err) {
            setError('Müşteriler yüklenemedi.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCustomers();
    }, []);

    // YENİ: handleEdit ve handleDelete fonksiyonları eklendi
    const handleEdit = (id: string) => {
        navigate(`/customers/edit/${id}`);
    };

    const handleDelete = async (id: string) => {
        if (window.confirm('Bu müşteriyi silmek istediğinizden emin misiniz?')) {
            try {
                await api.delete(`/api/customers/${id}`);
                // Silme işleminden sonra listeyi yenile
                setCustomers(prevCustomers => prevCustomers.filter(c => c.id !== id));
            } catch (err) {
                setError('Müşteri silinirken bir hata oluştu.');
            }
        }
    };

    const getEmail = (communications: CustomerCommunication[]) => {
        return communications.find(c => c.communicationType === 3)?.commAddress || '-';
    };

    if (loading) return <CircularProgress />;

    return (
        <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h4" component="h1">Müşteri Listesi</Typography>
                <Button variant="contained" startIcon={<AddIcon />} onClick={() => navigate('/customers/create')}>Yeni Müşteri Ekle</Button>
            </Box>

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

            <TableContainer component={Paper}>
                <Table>
                    <TableHead>
                        <TableRow>
                            <TableCell>Nebim Kodu</TableCell>
                            <TableCell>Firma / Müşteri Adı</TableCell>
                            <TableCell>Müşteri Tipi</TableCell>
                            <TableCell>Email</TableCell>
                            <TableCell align="right">İşlemler</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {customers.map((customer) => (
                            <TableRow key={customer.id}>
                                <TableCell>{customer.currAccCode || 'Bekleniyor'}</TableCell>
                                <TableCell>{customer.customerType === 100 ? `${customer.firstName} ${customer.lastName}` : customer.currAccDescription}</TableCell>
                                <TableCell>{getCustomerTypeName(customer.customerType)}</TableCell>
                                <TableCell>{getEmail(customer.communications)}</TableCell>
                                <TableCell align="right">
                                    {/* DÜZELTME: onClick olayları butonlara eklendi */}
                                    <IconButton onClick={() => handleEdit(customer.id)} color="primary"><EditIcon /></IconButton>
                                    <IconButton onClick={() => handleDelete(customer.id)} color="error"><DeleteIcon /></IconButton>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
        </Box>
    );
}