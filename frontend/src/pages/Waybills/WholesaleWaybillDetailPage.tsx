import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    Box, Paper, Typography, Grid, Divider, CircularProgress,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    IconButton, Chip, Button
} from '@mui/material';
import {
    ArrowBack as ArrowBackIcon,
    LocalShipping as ShippingIcon,
    Store as StoreIcon,
    Person as PersonIcon,
    CalendarMonth as DateIcon
} from '@mui/icons-material';
import api from '../../api/apiClient';
import { format } from 'date-fns';
import { tr } from 'date-fns/locale';

interface WholesaleLine {
    id: string;
    serialNumber: string;
    quantity: number;
    itemCode?: string;
    itemDescription?: string;
    barcode?: string;
    colorCode?: string;
    itemDim1Code?: string;
    unit?: string;
}

interface WholesaleWaybillDetail {
    id: string;
    waybillNumber: string;
    nebimHeaderId: string;
    customerName: string;
    customerCode: string;
    operationDate: string;
    shippingDate: string;
    warehouseCode: string;
    warehouseName: string;
    targetWarehouseCode: string;
    targetWarehouseName: string;
    description: string;
    wholesaleWaybillLines: WholesaleLine[];
}

const WholesaleWaybillDetailPage: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [detail, setDetail] = useState<WholesaleWaybillDetail | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        if (id) fetchDetail(id);
    }, [id]);

    const fetchDetail = async (waybillId: string) => {
        try {
            const res = await api.get(`/api/WholesaleWaybills/${waybillId}`);
            setDetail(res.data);
        } catch (err) {
            setError('İrsaliye detayı yüklenemedi.');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    if (loading) return <Box sx={{ p: 4, display: 'flex', justifyContent: 'center' }}><CircularProgress /></Box>;
    if (error) return <Box sx={{ p: 4 }}><Typography color="error">{error}</Typography></Box>;
    if (!detail) return <Box sx={{ p: 4 }}><Typography>Kayıt bulunamadı.</Typography></Box>;

    return (
        <Box sx={{ p: 3 }}>
            <Button
                startIcon={<ArrowBackIcon />}
                onClick={() => navigate('/waybills/all')}
                sx={{ mb: 2 }}
            >
                Listeye Dön
            </Button>

            <Paper sx={{ p: 3, mb: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Typography variant="h5" sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 'bold' }}>
                        <ShippingIcon color="primary" />
                        İrsaliye: {detail.waybillNumber}
                    </Typography>
                    <Chip label="Toptan İrsaliye" color="info" variant="outlined" />
                </Box>
                <Divider sx={{ mb: 2 }} />

                <Grid container spacing={3}>
                    <Grid item xs={12} md={4}>
                        <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                            <PersonIcon color="action" />
                            <Typography variant="subtitle2" color="text.secondary">Müşteri</Typography>
                        </Box>
                        <Typography variant="body1" fontWeight="medium">{detail.customerName}</Typography>
                        <Typography variant="caption" color="text.secondary">{detail.customerCode}</Typography>
                    </Grid>

                    <Grid item xs={12} md={4}>
                        <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                            <StoreIcon color="action" />
                            <Typography variant="subtitle2" color="text.secondary">Depolar</Typography>
                        </Box>
                        <Box>
                            <Typography variant="body2"><strong>Kaynak:</strong> {detail.warehouseName} ({detail.warehouseCode})</Typography>
                            <Typography variant="body2"><strong>Hedef:</strong> {detail.targetWarehouseName} ({detail.targetWarehouseCode})</Typography>
                        </Box>
                    </Grid>

                    <Grid item xs={12} md={4}>
                        <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                            <DateIcon color="action" />
                            <Typography variant="subtitle2" color="text.secondary">Tarihler</Typography>
                        </Box>
                        <Typography variant="body2">Op. Tarihi: {format(new Date(detail.operationDate), 'dd.MM.yyyy')}</Typography>
                        <Typography variant="body2">Sevk Tarihi: {format(new Date(detail.shippingDate), 'dd.MM.yyyy')}</Typography>
                    </Grid>
                </Grid>

                {detail.description && (
                    <Box sx={{ mt: 2, p: 1, bgcolor: 'action.hover', borderRadius: 1 }}>
                        <Typography variant="body2" color="text.secondary">Açıklama: {detail.description}</Typography>
                    </Box>
                )}
            </Paper>

            <Paper sx={{ p: 2 }}>
                <Typography variant="h6" gutterBottom>Ürün Listesi ({detail.wholesaleWaybillLines.length} kalem)</Typography>
                <TableContainer>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell width={50}>#</TableCell>
                                <TableCell>Ürün Kodu</TableCell>
                                <TableCell>Ürün Adı</TableCell>
                                <TableCell>Barkod / Seri No</TableCell>
                                <TableCell>Varyant</TableCell>
                                <TableCell align="right">Miktar</TableCell>
                                <TableCell align="center">Birim</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {detail.wholesaleWaybillLines.map((line, idx) => (
                                <TableRow key={line.id} hover>
                                    <TableCell>{idx + 1}</TableCell>
                                    <TableCell>
                                        <Typography variant="body2" fontWeight="medium">{line.itemCode || '-'}</Typography>
                                    </TableCell>
                                    <TableCell>{line.itemDescription || '-'}</TableCell>
                                    <TableCell>
                                        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                                            {line.barcode && <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>{line.barcode}</Typography>}
                                            {line.serialNumber && line.serialNumber !== line.barcode && (
                                                <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>S: {line.serialNumber}</Typography>
                                            )}
                                        </Box>
                                    </TableCell>
                                    <TableCell>
                                        {line.colorCode && <Chip label={line.colorCode} size="small" sx={{ mr: 0.5 }} />}
                                        {line.itemDim1Code && <Chip label={line.itemDim1Code} size="small" />}
                                    </TableCell>
                                    <TableCell align="right" title={String(line.quantity)}>{line.quantity}</TableCell>
                                    <TableCell align="center">{line.unit || 'Adet'}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            </Paper>
        </Box>
    );
};

export default WholesaleWaybillDetailPage;
