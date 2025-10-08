// pages/Orders/OrderListPage.tsx
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box, Typography, CircularProgress, Paper, Alert, Table, TableContainer,
    TableHead, TableBody, TableRow, TableCell, IconButton, Button, TextField,
    Pagination, InputAdornment, Chip, Menu, MenuItem, Dialog, DialogTitle,
    DialogContent, DialogActions, Divider, Tooltip, Stack, List, ListItem,
    ListItemText, FormControl, InputLabel, Select, Card, CardContent, Grid,
    Collapse, Badge, Checkbox, Snackbar
} from '@mui/material';
import {
    Edit as EditIcon, Delete as DeleteIcon, Add as AddIcon, Search as SearchIcon,
    FileDownload as ExportIcon, Print as PrintIcon, MoreVert as MoreIcon,
    Visibility as ViewIcon, Clear as ClearIcon, ExpandMore, ExpandLess,
    Refresh as RefreshIcon, Sort as SortIcon, ShoppingCart, LocalShipping as ShipIcon,
    CheckCircle as ApproveIcon, Cancel as RejectIcon, AttachMoney, Event,
    Assignment, Warning, Sync as SyncIcon, FilterList as FilterIcon,TableChart as TableIcon,
    Business,
} from '@mui/icons-material';
import api from '../../api/apiClient';

interface Order {
    id: string;
    orderNumber?: string;
    customerCode: string;
    customerName: string;
    orderDate: string;
    deliveryDate?: string;
    currencyCode: string;
    totalAmount: number;
    status: number;
    isSyncedWithNebim: boolean;
    lineCount: number;
    createdAt: string;
}

interface OrderDetail {
    id: string;
    orderNumber?: string;
    customerCode: string;
    customerName: string;
    orderDate: string;
    deliveryDate?: string;
    officeCode: string;
    warehouseCode: string;
    deliveryCompanyCode?: string;
    shipmentMethod: number;
    taxTypeCode: string;
    currencyCode: string;
    grossAmount: number;
    discountAmount: number;
    netAmount: number;
    vatAmount: number;
    totalAmount: number;
    description?: string;
    status: number;
    isSyncedWithNebim: boolean;
    approvedAt?: string;
    approvedBy?: string;
    rejectedAt?: string;
    rejectedBy?: string;
    rejectionReason?: string;
    createdAt: string;
    createdBy: string;
    orderLines: OrderLine[];
}

interface OrderLine {
    id: string;
    lineNumber: number;
    itemCode: string;
    itemDescription: string;
    colorCode?: string;
    itemDim1Code?: string;
    qty: number;
    unitPrice: number;
    discountRate: number;
    totalAmount: number;
}

// Utility Functions
const getStatusText = (status: number): string => {
    const statuses: Record<number, string> = {
        0: 'Taslak',
        1: 'Beklemede',
        2: 'Onaylandı',
        3: 'İşleniyor',
        4: 'Kargoya Verildi',
        5: 'Teslim Edildi',
        6: 'İptal',
        7: 'İade'
    };
    return statuses[status] || 'Bilinmeyen';
};

const getStatusColor = (status: number) => {
    const colors: Record<number, any> = {
        0: 'default',
        1: 'warning',
        2: 'success',
        3: 'info',
        4: 'primary',
        5: 'success',
        6: 'error',
        7: 'warning'
    };
    return colors[status] || 'default';
};

const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('tr-TR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
};

const exportToCSV = (orders: Order[], filename: string = 'siparisler.csv') => {
    const headers = ['Sipariş No', 'Müşteri Kodu', 'Müşteri Adı', 'Tarih', 'Tutar', 'Para Birimi', 'Durum', 'Nebim'];
    const csvContent = [
        headers.join(','),
        ...orders.map(order => [
            order.orderNumber || 'Bekliyor',
            order.customerCode,
            `"${order.customerName}"`,
            formatDate(order.orderDate),
            order.totalAmount.toFixed(2),
            order.currencyCode,
            getStatusText(order.status),
            order.isSyncedWithNebim ? 'Gönderildi' : 'Bekliyor'
        ].join(','))
    ].join('\n');

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
};

const printTable = (orders: Order[]) => {
    const printContent = `
        <html>
        <head>
            <title>Sipariş Listesi</title>
            <style>
                body { font-family: Arial, sans-serif; font-size: 12px; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th, td { border: 1px solid #ddd; padding: 6px; text-align: left; }
                th { background-color: #f5f5f5; font-weight: bold; }
                .header { text-align: center; margin-bottom: 20px; }
                .summary { background-color: #f9f9f9; padding: 10px; margin-bottom: 20px; }
            </style>
        </head>
        <body>
            <div class="header">
                <h1>Sipariş Listesi</h1>
                <p>Tarih: ${new Date().toLocaleDateString('tr-TR')}</p>
                <p>Toplam: ${orders.length} sipariş</p>
            </div>
            <div class="summary">
                <strong>Özet:</strong>
                Beklemede: ${orders.filter(o => o.status === 1).length}, 
                Onaylandı: ${orders.filter(o => o.status === 2).length}, 
                İşleniyor: ${orders.filter(o => o.status === 3).length},
                Nebim'e Gönderilmemiş: ${orders.filter(o => !o.isSyncedWithNebim && o.status === 2).length}
            </div>
            <table>
                <thead>
                    <tr>
                        <th>Sipariş No</th>
                        <th>Müşteri</th>
                        <th>Tarih</th>
                        <th>Tutar</th>
                        <th>Durum</th>
                        <th>Nebim</th>
                    </tr>
                </thead>
                <tbody>
                    ${orders.map(order => `
                        <tr>
                            <td>${order.orderNumber || 'Bekliyor'}</td>
                            <td>${order.customerCode} - ${order.customerName}</td>
                            <td>${formatDate(order.orderDate)}</td>
                            <td>${order.totalAmount.toFixed(2)} ${order.currencyCode}</td>
                            <td>${getStatusText(order.status)}</td>
                            <td>${order.isSyncedWithNebim ? 'Gönderildi' : 'Bekliyor'}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </body>
        </html>
    `;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
        printWindow.document.write(printContent);
        printWindow.document.close();
        printWindow.print();
    }
};

export default function OrderListPage() {
    const navigate = useNavigate();

    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Snackbar state
    const [snackbar, setSnackbar] = useState<{
        open: boolean;
        message: string;
        severity: 'success' | 'info' | 'warning' | 'error';
    }>({
        open: false,
        message: '',
        severity: 'info'
    });

    // Modal state
    const [viewModalOpen, setViewModalOpen] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState<OrderDetail | null>(null);
    const [modalLoading, setModalLoading] = useState(false);

    // Filter states
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState<number | 'all'>('all');
    const [syncFilter, setSyncFilter] = useState<'all' | 'synced' | 'unsynced'>('all');
    const [sortField, setSortField] = useState<'date' | 'amount' | 'status'>('date');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

    // UI states
    const [page, setPage] = useState(1);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);
    const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
    const [filtersExpanded, setFiltersExpanded] = useState(false);
    const [selectedRows, setSelectedRows] = useState<string[]>([]);

    // İstatistikler
    const stats = useMemo(() => {
        const total = orders.length;
        const draft = orders.filter(o => o.status === 0).length;
        const pending = orders.filter(o => o.status === 1).length;
        const approved = orders.filter(o => o.status === 2).length;
        const processing = orders.filter(o => o.status === 3).length;
        const shipped = orders.filter(o => o.status === 4).length;
        const unsyncedApproved = orders.filter(o => !o.isSyncedWithNebim && o.status === 2).length;

        return { total, draft, pending, approved, processing, shipped, unsyncedApproved };
    }, [orders]);

    useEffect(() => {
        loadOrders();
    }, []);

    const loadOrders = async () => {
        try {
            setLoading(true);
            setError(null);

            const response = await api.get('/api/Orders/search', {
                params: {
                    skip: 0,
                    take: 1000
                }
            });

            setOrders(response.data.orders || []);
        } catch (err: any) {
            console.error('API hatası:', err);
            setError(`Siparişler yüklenemedi: ${err.response?.data?.message || err.message}`);
        } finally {
            setLoading(false);
        }
    };

    const loadOrderDetail = async (orderId: string) => {
        setModalLoading(true);
        try {
            const response = await api.get(`/api/Orders/${orderId}`);
            setSelectedOrder(response.data);
            setViewModalOpen(true);
        } catch (err: any) {
            setSnackbar({
                open: true,
                message: 'Sipariş detayı yüklenemedi',
                severity: 'error'
            });
        } finally {
            setModalLoading(false);
        }
    };

    const handleApprove = async (orderId: string) => {
        try {
            await api.post('/api/Orders/change-status', {
                orderId,
                newStatus: 2,
                reason: null
            });

            setSnackbar({
                open: true,
                message: '✅ Sipariş onaylandı',
                severity: 'success'
            });

            loadOrders();
            if (selectedOrder?.id === orderId) {
                await loadOrderDetail(orderId);
            }
        } catch (err: any) {
            setSnackbar({
                open: true,
                message: 'Onaylama hatası: ' + (err.response?.data?.message || err.message),
                severity: 'error'
            });
        }
    };

    const handleReject = async (orderId: string) => {
        const reason = window.prompt('Red nedeni (zorunlu):');
        if (!reason || reason.trim() === '') {
            setSnackbar({
                open: true,
                message: 'Red nedeni girilmelidir',
                severity: 'warning'
            });
            return;
        }

        try {
            await api.post('/api/Orders/change-status', {
                orderId,
                newStatus: 6,
                reason: reason
            });

            setSnackbar({
                open: true,
                message: '✅ Sipariş reddedildi',
                severity: 'success'
            });

            loadOrders();
            setViewModalOpen(false);
        } catch (err: any) {
            setSnackbar({
                open: true,
                message: 'Red hatası: ' + (err.response?.data?.message || err.message),
                severity: 'error'
            });
        }
    };

    const handleDelete = async () => {
        if (!orderToDelete) return;

        try {
            await api.delete(`/api/Orders/${orderToDelete.id}`);
            
            setSnackbar({
                open: true,
                message: '✅ Sipariş silindi',
                severity: 'success'
            });

            setOrders(prev => prev.filter(o => o.id !== orderToDelete.id));
            setDeleteDialogOpen(false);
            setOrderToDelete(null);
        } catch (err: any) {
            setSnackbar({
                open: true,
                message: 'Silme hatası: ' + (err.response?.data?.message || err.message),
                severity: 'error'
            });
        }
    };

    const handleSyncToNebim = async (orderId: string) => {
        try {
            const response = await api.post(`/api/Orders/${orderId}/sync-to-nebim`);

            if (response.data.success) {
                setSnackbar({
                    open: true,
                    message: `✅ Sipariş Nebim'e gönderildi! Sipariş No: ${response.data.orderNumber}`,
                    severity: 'success'
                });
                loadOrders();
                setViewModalOpen(false);
            } else {
                setSnackbar({
                    open: true,
                    message: 'Nebim hatası: ' + response.data.message,
                    severity: 'error'
                });
            }
        } catch (err: any) {
            setSnackbar({
                open: true,
                message: 'Gönderme hatası: ' + (err.response?.data?.message || err.message),
                severity: 'error'
            });
        }
    };

    // Filtreleme ve sıralama
    const filteredAndSortedOrders = useMemo(() => {
        let filtered = orders.filter(order => {
            const matchesSearch = searchTerm === '' || 
                order.orderNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                order.customerCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
                order.customerName.toLowerCase().includes(searchTerm.toLowerCase());

            const matchesStatus = statusFilter === 'all' || order.status === statusFilter;

            const matchesSync = syncFilter === 'all' ||
                (syncFilter === 'synced' && order.isSyncedWithNebim) ||
                (syncFilter === 'unsynced' && !order.isSyncedWithNebim);

            return matchesSearch && matchesStatus && matchesSync;
        });

        filtered.sort((a, b) => {
            let comparison = 0;

            switch (sortField) {
                case 'date':
                    comparison = new Date(a.orderDate).getTime() - new Date(b.orderDate).getTime();
                    break;
                case 'amount':
                    comparison = a.totalAmount - b.totalAmount;
                    break;
                case 'status':
                    comparison = a.status - b.status;
                    break;
            }

            return sortOrder === 'asc' ? comparison : -comparison;
        });

        return filtered;
    }, [orders, searchTerm, statusFilter, syncFilter, sortField, sortOrder]);

    const paginatedOrders = useMemo(() => {
        const startIndex = (page - 1) * rowsPerPage;
        return filteredAndSortedOrders.slice(startIndex, startIndex + rowsPerPage);
    }, [filteredAndSortedOrders, page, rowsPerPage]);

    const totalPages = Math.ceil(filteredAndSortedOrders.length / rowsPerPage);

    const handleMenuClose = () => setMenuAnchor(null);

    const clearAllFilters = () => {
        setSearchTerm('');
        setStatusFilter('all');
        setSyncFilter('all');
        setSortField('date');
        setSortOrder('desc');
        setPage(1);
    };

    const handleSort = (field: 'date' | 'amount' | 'status') => {
        if (sortField === field) {
            setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
        } else {
            setSortField(field);
            setSortOrder('asc');
        }
    };

    const handleSelectRow = (orderId: string) => {
        setSelectedRows(prev =>
            prev.includes(orderId)
                ? prev.filter(id => id !== orderId)
                : [...prev, orderId]
        );
    };

    const handleSelectAll = () => {
        if (selectedRows.length === paginatedOrders.length) {
            setSelectedRows([]);
        } else {
            setSelectedRows(paginatedOrders.map(o => o.id));
        }
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
                <CircularProgress />
                <Typography sx={{ ml: 2 }}>Siparişler yükleniyor...</Typography>
            </Box>
        );
    }

    return (
        <Box sx={{ p: 3 }}>
            {/* Header */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                <Box>
                    <Typography variant="h4" component="h1" fontWeight="bold">
                        Sipariş Yönetimi
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        Toplam {stats.total} sipariş • {stats.approved} onaylandı • {stats.pending} beklemede
                    </Typography>
                </Box>
                <Stack direction="row" spacing={2}>
                    <Button
                        variant="outlined"
                        startIcon={<RefreshIcon />}
                        onClick={loadOrders}
                        disabled={loading}
                    >
                        Yenile
                    </Button>
                    <Button
                        variant="contained"
                        startIcon={<AddIcon />}
                        onClick={() => navigate('/orders/new')}
                        size="large"
                    >
                        Yeni Sipariş
                    </Button>

                    <IconButton
                        onClick={(e) => setMenuAnchor(e.currentTarget)}
                        sx={{ border: 1, borderColor: 'divider' }}
                    >
                        <MoreIcon />
                    </IconButton>

                    <Menu
                        anchorEl={menuAnchor}
                        open={Boolean(menuAnchor)}
                        onClose={handleMenuClose}
                    >
                        <MenuItem onClick={() => {
                            exportToCSV(filteredAndSortedOrders);
                            handleMenuClose();
                        }}>
                            <ExportIcon sx={{ mr: 1 }} />
                            Excel'e Aktar ({filteredAndSortedOrders.length})
                        </MenuItem>
                        <MenuItem onClick={() => {
                            printTable(filteredAndSortedOrders);
                            handleMenuClose();
                        }}>
                            <PrintIcon sx={{ mr: 1 }} />
                            Yazdır ({filteredAndSortedOrders.length})
                        </MenuItem>
                         {selectedRows.length > 0 && (
                            <MenuItem onClick={() => {
                                const selectedCustomers = orders.filter(c => selectedRows.includes(c.id));
                                exportToCSV(selectedCustomers, 'secili-siparisler.csv');
                                handleMenuClose();
                            }}>
                                <TableIcon sx={{ mr: 1 }} />
                                Seçilenleri Aktar ({selectedRows.length})
                            </MenuItem>
                        )}
                    </Menu>
                </Stack>
            </Box>

            {/* İstatistikler */}
            <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid item xs={6} sm={4} md={2}>
                    <Card>
                        <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
                            <Typography variant="h5" color="default" fontWeight="bold">
                                {stats.draft}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                Taslak
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={6} sm={4} md={2}>
                    <Card>
                        <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
                            <Typography variant="h5" color="warning.main" fontWeight="bold">
                                {stats.pending}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                Beklemede
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={6} sm={4} md={2}>
                    <Card>
                        <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
                            <Typography variant="h5" color="success.main" fontWeight="bold">
                                {stats.approved}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                Onaylandı
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={6} sm={4} md={2}>
                    <Card>
                        <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
                            <Typography variant="h5" color="info.main" fontWeight="bold">
                                {stats.processing}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                İşleniyor
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={6} sm={4} md={2}>
                    <Card>
                        <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
                            <Typography variant="h5" color="primary.main" fontWeight="bold">
                                {stats.shipped}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                Kargoda
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={6} sm={4} md={2}>
                    <Card>
                        <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
                            <Typography variant="h5" color="error.main" fontWeight="bold">
                                {stats.unsyncedApproved}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                Nebim Bekliyor
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            {/* Filtreler */}
            <Paper sx={{ p: 2, mb: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    <TextField
                        placeholder="Sipariş no, müşteri kodu veya adı..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon />
                                </InputAdornment>
                            ),
                            endAdornment: searchTerm && (
                                <InputAdornment position="end">
                                    <IconButton size="small" onClick={() => setSearchTerm('')}>
                                        <ClearIcon />
                                    </IconButton>
                                </InputAdornment>
                            ),
                        }}
                        sx={{ flexGrow: 1, mr: 2 }}
                    />

                    <Button
                        variant="outlined"
                        startIcon={<FilterIcon />}
                        endIcon={filtersExpanded ? <ExpandLess /> : <ExpandMore />}
                        onClick={() => setFiltersExpanded(!filtersExpanded)}
                        sx={{ mr: 1 }}
                    >
                        Filtreler
                        {(statusFilter !== 'all' || syncFilter !== 'all') && (
                            <Badge color="primary" variant="dot" sx={{ ml: 1 }} />
                        )}
                    </Button>

                    {(searchTerm || statusFilter !== 'all' || syncFilter !== 'all') && (
                        <Button
                            variant="outlined"
                            color="error"
                            size="small"
                            onClick={clearAllFilters}
                            startIcon={<ClearIcon />}
                        >
                            Temizle
                        </Button>
                    )}
                </Box>

                <Collapse in={filtersExpanded}>
                    <Divider sx={{ mb: 2 }} />
                    <Grid container spacing={2} alignItems="center">
                        <Grid item xs={12} sm={4}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Durum</InputLabel>
                                <Select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value as any)}
                                    label="Durum"
                                >
                                    <MenuItem value="all">Tüm Durumlar</MenuItem>
                                    <MenuItem value={0}>Taslak</MenuItem>
                                    <MenuItem value={1}>Beklemede</MenuItem>
                                    <MenuItem value={2}>Onaylandı</MenuItem>
                                    <MenuItem value={3}>İşleniyor</MenuItem>
                                    <MenuItem value={4}>Kargoya Verildi</MenuItem>
                                    <MenuItem value={5}>Teslim Edildi</MenuItem>
                                    <MenuItem value={6}>İptal</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>

                        <Grid item xs={12} sm={4}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Nebim Durumu</InputLabel>
                                <Select
                                    value={syncFilter}
                                    onChange={(e) => setSyncFilter(e.target.value as any)}
                                    label="Nebim Durumu"
                                >
                                    <MenuItem value="all">Tümü</MenuItem>
                                    <MenuItem value="synced">Gönderildi</MenuItem>
                                    <MenuItem value="unsynced">Gönderilmedi</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>

                        <Grid item xs={12} sm={4}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Sırala</InputLabel>
                                <Select
                                    value={`${sortField}_${sortOrder}`}
                                    onChange={(e) => {
                                        const [field, order] = e.target.value.split('_');
                                        setSortField(field as any);
                                        setSortOrder(order as any);
                                    }}
                                    label="Sırala"
                                >
                                    <MenuItem value="date_desc">En Yeni → En Eski</MenuItem>
                                    <MenuItem value="date_asc">En Eski → En Yeni</MenuItem>
                                    <MenuItem value="amount_desc">Tutara Göre (↓)</MenuItem>
                                    <MenuItem value="amount_asc">Tutara Göre (↑)</MenuItem>
                                    <MenuItem value="status_asc">Duruma Göre</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>
                    </Grid>
                </Collapse>

                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2 }}>
                    <Typography variant="body2" color="text.secondary">
                        {filteredAndSortedOrders.length} sipariş bulundu
                        {selectedRows.length > 0 && ` • ${selectedRows.length} seçili`}
                    </Typography>

                    <FormControl size="small" sx={{ minWidth: 120 }}>
                        <Select
                            value={rowsPerPage}
                            onChange={(e) => {
                                setRowsPerPage(Number(e.target.value));
                                setPage(1);
                            }}
                        >
                            <MenuItem value={10}>10 satır</MenuItem>
                            <MenuItem value={25}>25 satır</MenuItem>
                            <MenuItem value={50}>50 satır</MenuItem>
                            <MenuItem value={100}>100 satır</MenuItem>
                        </Select>
                    </FormControl>
                </Box>
            </Paper>

            {/* Error */}
            {error && (
                <Alert severity="error" sx={{ mb: 3 }}>
                    {error}
                    <Button size="small" onClick={loadOrders} sx={{ ml: 2 }}>
                        Tekrar Dene
                    </Button>
                </Alert>
            )}

            {/* Tablo */}
            {paginatedOrders.length === 0 && !error ? (
                <Paper sx={{ p: 6, textAlign: 'center' }}>
                    <Typography variant="h6" color="text.secondary" gutterBottom>
                        {searchTerm || statusFilter !== 'all' || syncFilter !== 'all'
                            ? 'Arama kriterlerinize uygun sipariş bulunamadı.'
                            : 'Henüz sipariş bulunmuyor.'}
                    </Typography>
                    {(!searchTerm && statusFilter === 'all' && syncFilter === 'all') && (
                        <Button
                            variant="contained"
                            startIcon={<AddIcon />}
                            onClick={() => navigate('/orders/new')}
                            sx={{ mt: 2 }}
                        >
                            İlk Siparişi Oluştur
                        </Button>
                    )}
                </Paper>
            ) : (
                <>
                    <TableContainer component={Paper}>
                        <Table>
                            <TableHead>
                                <TableRow sx={{ backgroundColor: 'grey.50' }}>
                                    <TableCell padding="checkbox">
                                        <Checkbox
                                            checked={selectedRows.length === paginatedOrders.length && paginatedOrders.length > 0}
                                            indeterminate={selectedRows.length > 0 && selectedRows.length < paginatedOrders.length}
                                            onChange={handleSelectAll}
                                        />
                                    </TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Sipariş No</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Müşteri</TableCell>
                                    <TableCell
                                        sx={{ fontWeight: 'bold', cursor: 'pointer' }}
                                        onClick={() => handleSort('date')}
                                    >
                                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                            Tarih
                                            <SortIcon sx={{ ml: 1, fontSize: 16 }} />
                                        </Box>
                                    </TableCell>
                                    <TableCell
                                        sx={{ fontWeight: 'bold', cursor: 'pointer' }}
                                        onClick={() => handleSort('amount')}
                                    >
                                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                            Tutar
                                            <SortIcon sx={{ ml: 1, fontSize: 16 }} />
                                        </Box>
                                    </TableCell>
                                    <TableCell
                                        sx={{ fontWeight: 'bold', cursor: 'pointer' }}
                                        onClick={() => handleSort('status')}
                                    >
                                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                            Durum
                                            <SortIcon sx={{ ml: 1, fontSize: 16 }} />
                                        </Box>
                                    </TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Nebim</TableCell>
                                    <TableCell align="right" sx={{ fontWeight: 'bold' }}>İşlemler</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {paginatedOrders.map((order) => (
                                    <TableRow
                                        key={order.id}
                                        hover
                                        selected={selectedRows.includes(order.id)}
                                        sx={{
                                            bgcolor: !order.isSyncedWithNebim && order.status === 2 ? 'warning.50' : 'inherit'
                                        }}
                                    >
                                        <TableCell padding="checkbox">
                                            <Checkbox
                                                checked={selectedRows.includes(order.id)}
                                                onChange={() => handleSelectRow(order.id)}
                                            />
                                        </TableCell>

                                        <TableCell>
                                            <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                                <Assignment sx={{ mr: 1, color: 'primary.main' }} />
                                                <Box>
                                                    <Typography variant="body2" fontWeight="bold" color="primary">
                                                        {order.orderNumber || 'Bekliyor'}
                                                    </Typography>
                                                    <Typography variant="caption" color="text.secondary">
                                                        {order.lineCount} ürün
                                                    </Typography>
                                                </Box>
                                            </Box>
                                        </TableCell>

                                        <TableCell>
                                            <Box>
                                                <Typography variant="body2" fontWeight="medium">
                                                    {order.customerCode}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">
                                                    {order.customerName}
                                                </Typography>
                                            </Box>
                                        </TableCell>

                                        <TableCell>
                                            <Stack spacing={0.5}>
                                                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                                    <Event sx={{ mr: 0.5, fontSize: 16, color: 'text.secondary' }} />
                                                    <Typography variant="body2">
                                                        {formatDate(order.orderDate)}
                                                    </Typography>
                                                </Box>
                                            </Stack>
                                        </TableCell>

                                        <TableCell>
                                            <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                        
                                                <Typography variant="body2" fontWeight="bold">
                                                    {order.totalAmount.toFixed(2)} {order.currencyCode}
                                                </Typography>
                                            </Box>
                                        </TableCell>

                                        <TableCell>
                                            <Chip
                                                label={getStatusText(order.status)}
                                                color={getStatusColor(order.status)}
                                                size="small"
                                            />
                                        </TableCell>

                                        <TableCell>
                                            {order.isSyncedWithNebim ? (
                                                <Chip
                                                    label="Gönderildi"
                                                    color="success"
                                                    size="small"
                                                    icon={<SyncIcon />}
                                                />
                                            ) : (
                                                <Chip
                                                    label="Bekliyor"
                                                    color="error"
                                                    size="small"
                                                    icon={<Warning />}
                                                    variant="outlined"
                                                />
                                            )}
                                        </TableCell>

                                        <TableCell align="right">
                                            <Stack direction="row" spacing={1} justifyContent="flex-end">
                                                <Tooltip title="Detay Görüntüle">
                                                    <IconButton
                                                        size="small"
                                                        color="info"
                                                        onClick={() => loadOrderDetail(order.id)}
                                                    >
                                                        <ViewIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>

                                                {(order.status === 0 || order.status === 1) && (
                                                    <Tooltip title="Düzenle">
                                                        <IconButton
                                                            size="small"
                                                            color="primary"
                                                            onClick={() => navigate(`/orders/edit/${order.id}`)}
                                                        >
                                                            <EditIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                )}

                                                {order.status === 2 && !order.isSyncedWithNebim && (
                                                    <Tooltip title="Nebim'e Gönder">
                                                        <IconButton
                                                            size="small"
                                                            color="success"
                                                            onClick={() => handleSyncToNebim(order.id)}
                                                        >
                                                            <Business fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                )}

                                                 <Tooltip title={
                                                                                                    !!order.orderNumber 
                                                                                                        ? "Nebim'de kayıtlı sipariş silinemez." 
                                                                                                        : "Siparişi Sil"
                                                                                                }>
                                                                                                    <span>
                                                                                                        <IconButton
                                                                                                            size="small"
                                                                                                            color="error"
                                                                                                            disabled={order.status===0} 
                                                                                                           onClick={() => {
                                                                setOrderToDelete(order);
                                                                setDeleteDialogOpen(true);
                                                            }}
                                                                                                        >
                                                                                                            <DeleteIcon fontSize="small" />
                                                                                                        </IconButton>
                                                                                                    </span>
                                                                                                </Tooltip>
                                            </Stack>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <Box sx={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            mt: 3
                        }}>
                            <Typography variant="body2" color="text.secondary">
                                Sayfa {page} / {totalPages} •
                                Gösterilen: {((page - 1) * rowsPerPage) + 1}-{Math.min(page * rowsPerPage, filteredAndSortedOrders.length)} / {filteredAndSortedOrders.length}
                            </Typography>

                            <Pagination
                                count={totalPages}
                                page={page}
                                onChange={(_, newPage) => setPage(newPage)}
                                color="primary"
                                size="large"
                                showFirstButton
                                showLastButton
                            />
                        </Box>
                    )}
                </>
            )}

            {/* Detay Modal */}
            <Dialog open={viewModalOpen} onClose={() => setViewModalOpen(false)} maxWidth="lg" fullWidth>
                <DialogTitle sx={{ pb: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Typography variant="h6">Sipariş Detayları</Typography>
                        {selectedOrder && (
                            <Chip
                                label={getStatusText(selectedOrder.status)}
                                color={getStatusColor(selectedOrder.status)}
                                size="small"
                            />
                        )}
                    </Box>
                </DialogTitle>
                <DialogContent dividers>
                    {modalLoading ? (
                        <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                            <CircularProgress />
                        </Box>
                    ) : selectedOrder && (
                        <Grid container spacing={3}>
                            {/* Temel Bilgiler */}
                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                                    Sipariş Bilgileri
                                </Typography>
                                <List dense>
                                    <ListItem>
                                        <ListItemText
                                            primary={selectedOrder.orderNumber || 'Sipariş No Yok'}
                                            secondary="Sipariş Numarası"
                                        />
                                    </ListItem>
                                    <ListItem>
                                        <ListItemText
                                            primary={`${selectedOrder.customerCode} - ${selectedOrder.customerName}`}
                                            secondary="Müşteri"
                                        />
                                    </ListItem>
                                    <ListItem>
                                        <ListItemText
                                            primary={formatDate(selectedOrder.orderDate)}
                                            secondary="Sipariş Tarihi"
                                        />
                                    </ListItem>
                                    <ListItem>
                                        <ListItemText
                                            primary={selectedOrder.currencyCode}
                                            secondary="Para Birimi"
                                        />
                                    </ListItem>
                                </List>
                            </Grid>

                            {/* Teslimat Bilgileri */}
                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                                    Teslimat Bilgileri
                                </Typography>
                                <List dense>
                                    <ListItem>
                                        <ListItemText
                                            primary={selectedOrder.warehouseCode}
                                            secondary="Depo"
                                        />
                                    </ListItem>
                                    {selectedOrder.deliveryDate && (
                                        <ListItem>
                                            <ListItemText
                                                primary={formatDate(selectedOrder.deliveryDate)}
                                                secondary="Teslim Tarihi"
                                            />
                                        </ListItem>
                                    )}
                                    {selectedOrder.deliveryCompanyCode && (
                                        <ListItem>
                                            <ListItemText
                                                primary={selectedOrder.deliveryCompanyCode}
                                                secondary="Kargo Firması"
                                            />
                                        </ListItem>
                                    )}
                                </List>
                            </Grid>

                            {/* Onay/Red Bilgileri */}
                            {(selectedOrder.approvedAt || selectedOrder.rejectedAt) && (
                                <Grid item xs={12}>
                                    <Alert
                                        severity={selectedOrder.approvedAt ? 'success' : 'error'}
                                        sx={{ mb: 2 }}
                                    >
                                        <Typography variant="subtitle2" fontWeight="bold" gutterBottom>
                                            {selectedOrder.approvedAt ? 'Onay Bilgileri' : 'Red Bilgileri'}
                                        </Typography>
                                        {selectedOrder.approvedAt && (
                                            <>
                                                <Typography variant="body2">
                                                    <strong>Onaylayan:</strong> {selectedOrder.approvedBy || 'Bilinmiyor'}
                                                </Typography>
                                                <Typography variant="body2">
                                                    <strong>Onay Tarihi:</strong> {formatDate(selectedOrder.approvedAt)}
                                                </Typography>
                                            </>
                                        )}
                                        {selectedOrder.rejectedAt && (
                                            <>
                                                <Typography variant="body2">
                                                    <strong>Reddeden:</strong> {selectedOrder.rejectedBy || 'Bilinmiyor'}
                                                </Typography>
                                                <Typography variant="body2">
                                                    <strong>Red Tarihi:</strong> {formatDate(selectedOrder.rejectedAt)}
                                                </Typography>
                                                {selectedOrder.rejectionReason && (
                                                    <Typography variant="body2" sx={{ mt: 1 }}>
                                                        <strong>Red Nedeni:</strong> {selectedOrder.rejectionReason}
                                                    </Typography>
                                                )}
                                            </>
                                        )}
                                    </Alert>
                                </Grid>
                            )}

                            {/* Sipariş Satırları */}
                            <Grid item xs={12}>
                                <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                                    Sipariş Satırları ({selectedOrder.orderLines.length})
                                </Typography>
                                <TableContainer component={Paper} variant="outlined">
                                    <Table size="small">
                                        <TableHead>
                                            <TableRow sx={{ backgroundColor: 'grey.50' }}>
                                                <TableCell sx={{ fontWeight: 'bold' }}>Ürün Kodu</TableCell>
                                                <TableCell sx={{ fontWeight: 'bold' }}>Açıklama</TableCell>
                                                <TableCell align="right" sx={{ fontWeight: 'bold' }}>Miktar</TableCell>
                                                <TableCell align="right" sx={{ fontWeight: 'bold' }}>Fiyat</TableCell>
                                                <TableCell align="right" sx={{ fontWeight: 'bold' }}>Toplam</TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {selectedOrder.orderLines.map((line) => (
                                                <TableRow key={line.id}>
                                                    <TableCell>
                                                        <Typography variant="body2" fontWeight="medium">
                                                            {line.itemCode}
                                                        </Typography>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Typography variant="body2">
                                                            {line.itemDescription}
                                                        </Typography>
                                                    </TableCell>
                                                    <TableCell align="right">{line.qty}</TableCell>
                                                    <TableCell align="right">
                                                        {line.unitPrice.toFixed(2)}
                                                    </TableCell>
                                                    <TableCell align="right">
                                                        <Typography variant="body2" fontWeight="bold">
                                                            {line.totalAmount.toFixed(2)}
                                                        </Typography>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </TableContainer>
                            </Grid>

                            {/* Tutarlar */}
                            <Grid item xs={12}>
                                <Paper variant="outlined" sx={{ p: 2, backgroundColor: 'grey.50' }}>
                                    <Stack spacing={1}>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <Typography variant="body2">Net Tutar:</Typography>
                                            <Typography variant="body2" fontWeight="bold">
                                                {selectedOrder.netAmount.toFixed(2)} {selectedOrder.currencyCode}
                                            </Typography>
                                        </Box>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <Typography variant="body2">KDV:</Typography>
                                            <Typography variant="body2" fontWeight="bold">
                                                {selectedOrder.vatAmount.toFixed(2)} {selectedOrder.currencyCode}
                                            </Typography>
                                        </Box>
                                        <Divider />
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <Typography variant="h6" fontWeight="bold">TOPLAM:</Typography>
                                            <Typography variant="h6" fontWeight="bold" color="success.main">
                                                {selectedOrder.totalAmount.toFixed(2)} {selectedOrder.currencyCode}
                                            </Typography>
                                        </Box>
                                    </Stack>
                                </Paper>
                            </Grid>
                        </Grid>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setViewModalOpen(false)}>
                        Kapat
                    </Button>

                    {selectedOrder && (selectedOrder.status === 0 || selectedOrder.status === 1) && (
                        <>
                            <Button
                                color="error"
                                startIcon={<DeleteIcon />}
                                onClick={() => {
                                    setOrderToDelete(selectedOrder as any);
                                    setDeleteDialogOpen(true);
                                    setViewModalOpen(false);
                                }}
                            >
                                Sil
                            </Button>
                            <Button
                                variant="outlined"
                                startIcon={<EditIcon />}
                                onClick={() => {
                                    navigate(`/orders/edit/${selectedOrder.id}`);
                                    setViewModalOpen(false);
                                }}
                            >
                                Düzenle
                            </Button>
                        </>
                    )}

                    {selectedOrder && selectedOrder.status === 1 && (
                        <>
                            <Button
                                color="error"
                                variant="outlined"
                                startIcon={<RejectIcon />}
                                onClick={() => handleReject(selectedOrder.id)}
                            >
                                Reddet
                            </Button>
                            <Button
                                color="success"
                                variant="contained"
                                startIcon={<ApproveIcon />}
                                onClick={() => handleApprove(selectedOrder.id)}
                            >
                                Onayla
                            </Button>
                        </>
                    )}

                    {selectedOrder && selectedOrder.status === 2 && !selectedOrder.isSyncedWithNebim && (
                        <Button
                            variant="contained"
                            color="primary"
                            startIcon={<ShipIcon />}
                            onClick={() => handleSyncToNebim(selectedOrder.id)}
                        >
                            Nebim'e Gönder
                        </Button>
                    )}
                </DialogActions>
            </Dialog>

            {/* Silme Onay Dialogu */}
            <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle color="error.main">
                    Siparişi Sil
                </DialogTitle>
                <DialogContent>
                    {orderToDelete && (
                        <Box>
                            <Alert severity="warning" sx={{ mb: 2 }}>
                                Bu işlem geri alınamaz!
                            </Alert>

                            <Typography variant="body1" gutterBottom>
                                <strong>{orderToDelete.orderNumber || 'Sipariş'}</strong> silinecek. Emin misiniz?
                            </Typography>

                            <Box sx={{ mt: 2, p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
                                <Typography variant="body2" color="text.secondary" gutterBottom>
                                    <strong>Sipariş Detayları:</strong>
                                </Typography>
                                <Typography variant="body2">
                                    • Müşteri: {orderToDelete.customerName}
                                </Typography>
                                <Typography variant="body2">
                                    • Tutar: {orderToDelete.totalAmount.toFixed(2)} {orderToDelete.currencyCode}
                                </Typography>
                                <Typography variant="body2">
                                    • Tarih: {formatDate(orderToDelete.orderDate)}
                                </Typography>
                            </Box>
                        </Box>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeleteDialogOpen(false)} size="large">
                        İptal Et
                    </Button>
                    <Button
                        onClick={handleDelete}
                        color="error"
                        variant="contained"
                        size="large"
                        startIcon={<DeleteIcon />}
                    >
                        Evet, Sil
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Snackbar */}
            <Snackbar
                open={snackbar.open}
                autoHideDuration={6000}
                onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert
                    onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}
                    severity={snackbar.severity}
                    sx={{ width: '100%' }}
                    variant="filled"
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
}