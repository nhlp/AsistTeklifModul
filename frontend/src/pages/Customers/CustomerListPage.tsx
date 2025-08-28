// Dosya Yolu: src/pages/Customers/CustomerListPage.tsx

import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { getCustomers, CustomerDto } from '../../api/apiClient'; // Merkezi istemciden import ediyoruz
import {
    Container, Typography, Button, Table, TableBody,
    TableCell, TableContainer, TableHead, TableRow, Paper, CircularProgress, Alert, Box
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';

export default function CustomerListPage() {
    const [customers, setCustomers] = useState<CustomerDto[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchCustomers = async () => {
            try {
                setLoading(true);
                const data = await getCustomers();
                setCustomers(data);
                setError(null);
            } catch (err) {
                setError('Müşteriler yüklenirken bir hata oluştu.');
                console.error(err);
            } finally {
                setLoading(false);
            }
        };

        fetchCustomers();
    }, []);

    if (loading) {
        return <Container sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}><CircularProgress /></Container>;
    }

    if (error) {
        return <Container><Alert severity="error">{error}</Alert></Container>;
    }

    return (
        <Container maxWidth="lg" sx={{ mt: 4 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h4" component="h1">
                    Müşteri Listesi
                </Typography>
                <Button variant="contained" startIcon={<AddIcon />} component={RouterLink} to="/customers/new">
                    Yeni Müşteri
                </Button>
            </Box>
            <TableContainer component={Paper}>
                <Table>
                    <TableHead>
                        <TableRow>
                            <TableCell>Firma Adı</TableCell>
                            <TableCell>Yetkili Kişi</TableCell>
                            <TableCell>Email</TableCell>
                            <TableCell>Telefon</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {customers.map((customer) => (
                            <TableRow key={customer.id} hover sx={{ '&:last-child td, &:last-child th': { border: 0 } }}>
                                <TableCell>{customer.companyName}</TableCell>
                                <TableCell>{customer.contactPerson || '-'}</TableCell>
                                <TableCell>{customer.email || '-'}</TableCell>
                                <TableCell>{customer.phoneNumber || '-'}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
        </Container>
    );
};