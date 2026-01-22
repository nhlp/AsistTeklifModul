import React, { useEffect, useState } from 'react';
import {
    Box, Paper, Typography, Table, TableBody, TableCell, TableContainer,
    TableHead, TableRow, IconButton, Button, Grid, Card, CardContent,
    Chip, useTheme, useMediaQuery, TextField, InputAdornment
} from '@mui/material';
import {
    Visibility as ViewIcon,
    Search as SearchIcon,
    LocalShipping as ShippingIcon,
    ShoppingCart as OrderIcon,
    Inventory as WholesaleIcon
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import api from '../../api/apiClient';
import { format } from 'date-fns';
import { tr } from 'date-fns/locale';

interface UnifiedWaybill {
    id: string;
    waybillNumber: string;
    customerCode: string;
    customerName: string;
    operationDate: string;
    shippingDate: string;
    warehouseCode: string;
    warehouseName: string;
    targetWarehouseCode: string;
    targetWarehouseName: string;
    description: string;
    createdAt: string;
    waybillType: 'ORDER_BASED' | 'WHOLESALE';
}

const AllWaybillsListPage: React.FC = () => {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

    const [waybills, setWaybills] = useState<UnifiedWaybill[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        loadWaybills();
    }, []);

    const loadWaybills = async () => {
        setLoading(true);
        try {
            const res = await api.get('/api/AllWaybills');
            setWaybills(res.data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const filteredWaybills = waybills.filter(w =>
        w.waybillNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        w.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        w.customerCode.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const handleView = (waybill: UnifiedWaybill) => {
        // Doğru sayfaya yönlendir
        if (waybill.waybillType === 'WHOLESALE') {
            navigate(`/waybills/wholesale/${waybill.id}`);
        } else {
            navigate(`/waybills/${waybill.id}`);
        }
    };

    // Tip badge'i için renk ve etiket
    const getTypeBadge = (type: string) => {
        if (type === 'WHOLESALE') {
            return {
                label: 'Toptan',
                color: '#9c27b0' as const, // Mor
                bgColor: '#f3e5f5' as const,
                icon: <WholesaleIcon fontSize="small" />
            };
        } else {
            return {
                label: 'Sipariş Bazlı',
                color: '#1976d2' as const, // Mavi
                bgColor: '#e3f2fd' as const,
                icon: <OrderIcon fontSize="small" />
            };
        }
    };

    // Satır rengi için
    const getRowColor = (type: string) => {
        if (type === 'WHOLESALE') {
            return '#fce4ec'; // Açık pembe/mor
        } else {
            return '#e8f4f8'; // Açık mavi
        }
    };

    return (
        <Box sx={{ p: isMobile ? 2 : 3 }}>
            {/* Header */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexDirection: isMobile ? 'column' : 'row', gap: 2 }}>
                <Typography variant="h5" fontWeight="bold" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <ShippingIcon color="primary" /> Tüm İrsaliyeler
                </Typography>

                <TextField
                    size="small"
                    placeholder="Ara (No, Müşteri...)"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    fullWidth={isMobile}
                    sx={{ minWidth: isMobile ? '100%' : '300px' }}
                    InputProps={{
                        startAdornment: <InputAdornment position="start"><SearchIcon color="action" /></InputAdornment>
                    }}
                />
            </Box>

            {/* İstatistikler */}
            <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid item xs={12} sm={6} md={3}>
                    <Card variant="outlined" sx={{ bgcolor: '#e3f2fd', borderColor: '#1976d2' }}>
                        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <OrderIcon color="primary" />
                                <Box>
                                    <Typography variant="caption" color="text.secondary">Sipariş Bazlı</Typography>
                                    <Typography variant="h6" fontWeight="bold">
                                        {waybills.filter(w => w.waybillType === 'ORDER_BASED').length}
                                    </Typography>
                                </Box>
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                    <Card variant="outlined" sx={{ bgcolor: '#f3e5f5', borderColor: '#9c27b0' }}>
                        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <WholesaleIcon sx={{ color: '#9c27b0' }} />
                                <Box>
                                    <Typography variant="caption" color="text.secondary">Toptan</Typography>
                                    <Typography variant="h6" fontWeight="bold">
                                        {waybills.filter(w => w.waybillType === 'WHOLESALE').length}
                                    </Typography>
                                </Box>
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={12} sm={12} md={6}>
                    <Card variant="outlined">
                        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                            <Typography variant="caption" color="text.secondary">Toplam İrsaliye</Typography>
                            <Typography variant="h6" fontWeight="bold">{waybills.length}</Typography>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            {/* List Content */}
            {loading ? (
                <Typography>Yükleniyor...</Typography>
            ) : filteredWaybills.length === 0 ? (
                <Paper sx={{ p: 4, textAlign: 'center' }}>
                    <Typography color="text.secondary">Kayıt bulunamadı.</Typography>
                </Paper>
            ) : isMobile ? (
                // Mobile Card View
                <Grid container spacing={2}>
                    {filteredWaybills.map(w => {
                        const badge = getTypeBadge(w.waybillType);
                        return (
                            <Grid item xs={12} key={w.id}>
                                <Card
                                    variant="outlined"
                                    onClick={() => handleView(w)}
                                    sx={{
                                        cursor: 'pointer',
                                        '&:active': { bgcolor: 'action.hover' },
                                        bgcolor: getRowColor(w.waybillType),
                                        borderLeft: `4px solid ${badge.color}`
                                    }}
                                >
                                    <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                                            <Typography variant="subtitle1" fontWeight="bold">{w.waybillNumber}</Typography>
                                            <Chip
                                                icon={badge.icon}
                                                label={badge.label}
                                                size="small"
                                                sx={{
                                                    bgcolor: badge.bgColor,
                                                    color: badge.color,
                                                    fontWeight: 'bold'
                                                }}
                                            />
                                        </Box>
                                        <Typography variant="body2" color="text.secondary" gutterBottom>
                                            {w.customerName}
                                        </Typography>
                                        <Typography variant="caption" display="block" color="text.secondary">
                                            Kod: {w.customerCode}
                                        </Typography>
                                        <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 1 }}>
                                            {format(new Date(w.operationDate), 'dd MMM yyyy HH:mm', { locale: tr })}
                                        </Typography>
                                        <Typography variant="caption" display="block" color="text.secondary">
                                            {w.warehouseName || w.warehouseCode} → {w.targetWarehouseName || w.targetWarehouseCode}
                                        </Typography>
                                    </CardContent>
                                </Card>
                            </Grid>
                        );
                    })}
                </Grid>
            ) : (
                // Desktop Table View
                <TableContainer component={Paper}>
                    <Table size="small">
                        <TableHead>
                            <TableRow sx={{ bgcolor: 'background.default' }}>
                                <TableCell>Tip</TableCell>
                                <TableCell>İrsaliye No</TableCell>
                                <TableCell>Müşteri</TableCell>
                                <TableCell>Tarih</TableCell>
                                <TableCell>Sevk Tarihi</TableCell>
                                <TableCell>Depo (Kaynak → Hedef)</TableCell>
                                <TableCell align="right">İşlemler</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {filteredWaybills.map(w => {
                                const badge = getTypeBadge(w.waybillType);
                                return (
                                    <TableRow
                                        key={w.id}
                                        hover
                                        sx={{
                                            bgcolor: getRowColor(w.waybillType),
                                            '&:hover': {
                                                bgcolor: w.waybillType === 'WHOLESALE' ? '#f8bbd0' : '#b3e5fc'
                                            }
                                        }}
                                    >
                                        <TableCell>
                                            <Chip
                                                icon={badge.icon}
                                                label={badge.label}
                                                size="small"
                                                sx={{
                                                    bgcolor: badge.bgColor,
                                                    color: badge.color,
                                                    fontWeight: 'bold',
                                                    fontSize: '0.75rem'
                                                }}
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <Typography variant="body2" fontWeight="bold">{w.waybillNumber}</Typography>
                                        </TableCell>
                                        <TableCell>
                                            <Box>
                                                <Typography variant="body2" fontWeight="medium">{w.customerName}</Typography>
                                                <Typography variant="caption" color="text.secondary">{w.customerCode}</Typography>
                                            </Box>
                                        </TableCell>
                                        <TableCell>
                                            {format(new Date(w.operationDate), 'dd.MM.yyyy HH:mm')}
                                        </TableCell>
                                        <TableCell>
                                            {format(new Date(w.shippingDate), 'dd.MM.yyyy HH:mm')}
                                        </TableCell>
                                        <TableCell>
                                            <Typography variant="body2">{w.warehouseName || w.warehouseCode}</Typography>
                                            <Typography variant="caption" color="text.secondary" >↓</Typography>
                                            <Typography variant="body2">{w.targetWarehouseName || w.targetWarehouseCode}</Typography>
                                        </TableCell>
                                        <TableCell align="right">
                                            <IconButton size="small" onClick={() => handleView(w)} color="primary">
                                                <ViewIcon />
                                            </IconButton>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}
        </Box>
    );
};

export default AllWaybillsListPage;
