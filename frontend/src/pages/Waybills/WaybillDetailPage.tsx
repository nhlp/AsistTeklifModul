import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    Box, Paper, Typography, Grid, Button, Divider, Chip,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    IconButton, Card, CardContent, CircularProgress, useTheme, useMediaQuery,
    Stack
} from '@mui/material';
import {
    ArrowBack as ArrowBackIcon,
    Inventory as InventoryIcon,
    Person as PersonIcon,
    LocationOn as LocationIcon,
    Event as EventIcon,
    Description as DescriptionIcon
} from '@mui/icons-material';
import api from '../../api/apiClient';
import { format } from 'date-fns';

interface WaybillDetail {
    id: string;
    waybillNumber: string;
    nebimHeaderId: string;
    customerCode: string;
    customer: {
        name: string;
    };
    operationDate: string;
    shippingDate: string;
    warehouseCode: string;
    warehouseName?: string;
    targetWarehouseCode: string;
    targetWarehouseName?: string;
    shippingPostalAddressId: string;
    shippingAddressText?: string;
    billingPostalAddressId: string;
    billingAddressText?: string;
    description: string;
    waybillLines: WaybillDetailLine[];
}

interface WaybillDetailLine {
    id: string;
    quantity: number;
    orderLine: {
        itemCode: string;
        itemDescription: string;
        order: {
            orderNumber: string;
        };
    };
}

const WaybillDetailPage: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

    const [waybill, setWaybill] = useState<WaybillDetail | null>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (id) loadWaybill(id);
    }, [id]);

    const loadWaybill = async (id: string) => {
        setLoading(true);
        try {
            const res = await api.get(`/api/Waybills/${id}`);
            setWaybill(res.data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    if (loading) return <Box sx={{ p: 4, display: 'flex', justifyContent: 'center' }}><CircularProgress /></Box>;
    if (!waybill) return <Box sx={{ p: 4, textAlign: 'center' }}><Typography>İrsaliye bulunamadı.</Typography></Box>;

    return (
        <Box sx={{ p: isMobile ? 2 : 3 }}>
            {/* Header / Nav */}
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/waybills/all')} sx={{ mr: 2 }}>
                    Geri
                </Button>
                <Typography variant="h5" fontWeight="bold">
                    İrsaliye Detayı
                </Typography>
            </Box>

            <Grid container spacing={3}>
                {/* Main Info Card */}
                <Grid item xs={12}>
                    <Card variant="outlined">
                        <CardContent>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2, flexDirection: isMobile ? 'column' : 'row' }}>
                                <Box>
                                    <Typography variant="h4" color="primary" fontWeight="bold">
                                        {waybill.waybillNumber}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary">
                                        Nebim Header ID: {waybill.nebimHeaderId}
                                    </Typography>
                                </Box>
                                <Box sx={{ mt: isMobile ? 2 : 0, textAlign: isMobile ? 'left' : 'right' }}>
                                    <Typography variant="subtitle1" fontWeight="bold">
                                        {format(new Date(waybill.operationDate), 'dd.MM.yyyy')}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary">İşlem Tarihi</Typography>
                                </Box>
                            </Box>

                            <Divider sx={{ my: 2 }} />

                            <Grid container spacing={2}>
                                <Grid item xs={12} md={6}>
                                    <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                                        <PersonIcon color="action" />
                                        <Box>
                                            <Typography variant="subtitle2" color="text.secondary">Müşteri</Typography>
                                            <Typography variant="body1" fontWeight="medium">{waybill.customer.name}</Typography>
                                            <Typography variant="body2" color="text.secondary">{waybill.customerCode}</Typography>
                                        </Box>
                                    </Box>
                                </Grid>
                                <Grid item xs={12} md={6}>
                                    <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                                        <InventoryIcon color="action" />
                                        <Box>
                                            <Typography variant="subtitle2" color="text.secondary">Depo Transferi</Typography>
                                            <Typography variant="body1">
                                                {waybill.warehouseName || waybill.warehouseCode} <span style={{ color: '#aaa', margin: '0 8px' }}>&rarr;</span> {waybill.targetWarehouseName || waybill.targetWarehouseCode}
                                            </Typography>
                                            {(waybill.warehouseName || waybill.targetWarehouseName) && (
                                                <Typography variant="caption" color="text.secondary">
                                                    ({waybill.warehouseCode} &rarr; {waybill.targetWarehouseCode})
                                                </Typography>
                                            )}
                                        </Box>
                                    </Box>
                                </Grid>

                                <Grid item xs={12}>
                                    <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', mt: 1 }}>
                                        <DescriptionIcon color="action" />
                                        <Box>
                                            <Typography variant="subtitle2" color="text.secondary">Açıklama</Typography>
                                            <Typography variant="body2">{waybill.description || '-'}</Typography>
                                        </Box>
                                    </Box>
                                </Grid>
                            </Grid>
                        </CardContent>
                    </Card>
                </Grid>

                {/* Address Info */}
                <Grid item xs={12}>
                    <Card variant="outlined">
                        <CardContent>
                            <Grid container spacing={2}>
                                <Grid item xs={12} md={6}>
                                    <Typography variant="subtitle2" color="text.secondary" gutterBottom>Sevk Adresi</Typography>
                                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                                        <LocationIcon fontSize="small" color="primary" sx={{ mt: 0.5 }} />
                                        <Box>
                                            <Typography variant="body2" sx={{ fontWeight: 'medium' }}>
                                                {waybill.shippingAddressText || "Adres metni bulunamadı"}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                                                ID: {waybill.shippingPostalAddressId}
                                            </Typography>
                                        </Box>
                                    </Box>
                                </Grid>
                                <Grid item xs={12} md={6}>
                                    <Typography variant="subtitle2" color="text.secondary" gutterBottom>Fatura Adresi</Typography>
                                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                                        <LocationIcon fontSize="small" color="secondary" sx={{ mt: 0.5 }} />
                                        <Box>
                                            <Typography variant="body2" sx={{ fontWeight: 'medium' }}>
                                                {waybill.billingAddressText || "Adres metni bulunamadı"}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                                                ID: {waybill.billingPostalAddressId}
                                            </Typography>
                                        </Box>
                                    </Box>
                                </Grid>
                            </Grid>
                        </CardContent>
                    </Card>
                </Grid>

                {/* Lines */}
                <Grid item xs={12}>
                    <Paper sx={{ p: 2 }}>
                        <Typography variant="h6" gutterBottom>Ürün Listesi ({waybill.waybillLines.length})</Typography>

                        {isMobile ? (
                            <Stack spacing={2}>
                                {waybill.waybillLines.map((line, i) => (
                                    <Card variant="outlined" key={i}>
                                        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                                                <Typography variant="subtitle2" fontWeight="bold">{line.orderLine.itemCode}</Typography>
                                                <Chip label={`${line.quantity} Adet`} size="small" color="primary" />
                                            </Box>
                                            <Typography variant="body2" color="text.secondary" gutterBottom>{line.orderLine.itemDescription}</Typography>
                                            <Divider sx={{ my: 1 }} />
                                            <Typography variant="caption" color="text.secondary">
                                                Sipariş No: {line.orderLine.order.orderNumber}
                                            </Typography>
                                        </CardContent>
                                    </Card>
                                ))}
                            </Stack>
                        ) : (
                            <TableContainer>
                                <Table size="small">
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>Sipariş No</TableCell>
                                            <TableCell>Ürün Kodu</TableCell>
                                            <TableCell>Açıklama</TableCell>
                                            <TableCell align="right">Miktar</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {waybill.waybillLines.map((line, i) => (
                                            <TableRow key={i}>
                                                <TableCell>{line.orderLine.order.orderNumber}</TableCell>
                                                <TableCell fontWeight="bold">{line.orderLine.itemCode}</TableCell>
                                                <TableCell>{line.orderLine.itemDescription}</TableCell>
                                                <TableCell align="right">
                                                    <Chip label={line.quantity} size="small" />
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        )}
                    </Paper>
                </Grid>
            </Grid>
        </Box>
    );
};

export default WaybillDetailPage;
