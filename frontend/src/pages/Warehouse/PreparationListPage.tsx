
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box, Typography, Paper, Table, TableContainer, TableHead, TableBody,
    TableRow, TableCell, Button, Chip, CircularProgress, Alert
} from '@mui/material';
import { PlayArrow, Visibility } from '@mui/icons-material';
import api from '../../api/apiClient';
import { formatDateTimeShort } from '../../utils/dateUtils';

interface Order {
    id: string;
    orderNumber: string;
    customerName: string;
    orderDate: string;
    status: number;
    lineCount: number;
}

export default function PreparationListPage() {
    const navigate = useNavigate();
    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        loadOrders();
    }, []);

    const loadOrders = async () => {
        try {
            setLoading(true);
            // Depo personelinin görmesi gerekenler: Sadece Approved(2) ve Processing(3)
            // Gerçek senaryoda backend'e özel bir filtre parametresi gönderebiliriz.
            // Şimdilik search ile çekip client-side filtreleyelim veya status parametresini kullanalım.
            // Backend status=all desteklemiyorsa tek tek çekmek gerekebilir ama search endpoint'imiz status alabiliyor.
            // Ancak SearchOrdersAsync tek bir status alıyor. (Enum int).
            // Bu yüzden "Onaylandı" olanları çekelim, depo onlarla başlar.

            const response = await api.get('/api/Orders/search', {
                params: { status: 2, take: 50 } // Status 2: Approved
            });

            // Ayrıca Status 3 (Processing) olanları da çekmek isteyebiliriz.
            const responseProc = await api.get('/api/Orders/search', {
                params: { status: 3, take: 50 }
            });

            const allOrders = [...response.data.orders, ...responseProc.data.orders];
            // Tekrar edenleri temizle (eğer çakışma olursa)
            const uniqueOrders = Array.from(new Set(allOrders.map(a => a.id)))
                .map(id => allOrders.find(a => a.id === id)!);

            // Tarihe göre sırala (Eskiden yeniye - FIFO)
            uniqueOrders.sort((a, b) => new Date(a.orderDate).getTime() - new Date(b.orderDate).getTime());

            setOrders(uniqueOrders);

        } catch (err: any) {
            setError('İş listesi yüklenemedi: ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    const getStatusLabel = (status: number) => {
        if (status === 2) return <Chip label="Onaylandı / Hazırlık Bekliyor" color="warning" icon={<PlayArrow />} />;
        if (status === 3) return <Chip label="İşleniyor" color="info" />;
        return <Chip label="Diğer" />;
    };

    if (loading) return <Box p={3}><CircularProgress /></Box>;

    return (
        <Box p={3}>
            <Typography variant="h5" gutterBottom fontWeight="bold">
                Depo İş Listesi (Hazırlanacaklar)
            </Typography>

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

            <TableContainer component={Paper}>
                <Table>
                    <TableHead>
                        <TableRow sx={{ backgroundColor: '#f5f5f5' }}>
                            <TableCell><strong>Sipariş No</strong></TableCell>
                            <TableCell><strong>Müşteri</strong></TableCell>
                            <TableCell><strong>Tarih</strong></TableCell>
                            <TableCell><strong>Satır Sayısı</strong></TableCell>
                            <TableCell><strong>Durum</strong></TableCell>
                            <TableCell align="right"><strong>İşlem</strong></TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {orders.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={6} align="center" sx={{ py: 3 }}>
                                    <Typography color="text.secondary">Hazırlanacak aktif sipariş bulunmuyor.</Typography>
                                </TableCell>
                            </TableRow>
                        ) : (
                            orders.map((row) => (
                                <TableRow key={row.id} hover>
                                    <TableCell>{row.orderNumber || '---'}</TableCell>
                                    <TableCell>{row.customerName}</TableCell>
                                    <TableCell>{formatDateTimeShort(row.orderDate)}</TableCell>
                                    <TableCell>{row.lineCount}</TableCell>
                                    <TableCell>{getStatusLabel(row.status)}</TableCell>
                                    <TableCell align="right">
                                        <Button
                                            variant="contained"
                                            size="small"
                                            onClick={() => navigate(`/warehouse/prep/${row.id}`)}
                                            endIcon={<PlayArrow />}
                                        >
                                            Başla / Devam Et
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </TableContainer>
        </Box>
    );
}
