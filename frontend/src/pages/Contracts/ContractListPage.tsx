// ===============================================================================
// DOSYA 1: src/pages/Contracts/ContractListPage.tsx
// ===============================================================================

import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box, Typography, CircularProgress, Paper, Alert, Table, TableContainer,
    TableHead, TableBody, TableRow, TableCell, IconButton, Button, TextField,
    Pagination, InputAdornment, Chip, Menu, MenuItem, Dialog, DialogTitle,
    DialogContent, DialogActions, Divider, Tooltip, Stack, FormControl,
    InputLabel, Select, Card, CardContent, Grid, Collapse, Badge, Checkbox,
    Snackbar, LinearProgress
} from '@mui/material';
import {
    Delete as DeleteIcon, Search as SearchIcon,
    FileDownload as ExportIcon, Print as PrintIcon, MoreVert as MoreIcon,
    Visibility as ViewIcon, Clear as ClearIcon, ExpandMore, ExpandLess,
    Refresh as RefreshIcon, Email as EmailIcon, ShoppingCart,
    AttachMoney, FilterList as FilterIcon, Assignment, Event
} from '@mui/icons-material';
import { contractApi, ContractListItemDto, ContractDetailDto, ContractStatus, getContractStatusText, getContractStatusColor } from '../../api/contractApi';
import ContractStatusChip from '../../components/ContractStatusChip';
import ContractDetailModal from './components/ContractDetailModal';
import PaymentDocumentModal from './components/PaymentDocumentModal';
import { PermissionGuard } from '../../auth/PermissionGuard';

// Utility Functions
const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('tr-TR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
};

const formatPrice = (price: number) => {
    return new Intl.NumberFormat('tr-TR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(price);
};

const exportToCSV = (contracts: ContractListItemDto[], filename: string = 'sozlesmeler.csv') => {
    const headers = ['Sözleşme No', 'Teklif No', 'Müşteri Kodu', 'Müşteri Adı', 'Ürün Grubu', 'Model', 'Tarih', 'Tutar', 'Ödenen', 'Kalan', 'Para Birimi', 'Durum'];
    const csvContent = [
        headers.join(','),
        ...contracts.map(contract => [
            contract.contractNumber,
            contract.quoteNumber || '-',
            contract.customerCode,
            `"${contract.customerName}"`,
            formatDate(contract.contractDate),
            contract.totalAmount.toFixed(2),
            contract.paidAmount.toFixed(2),
            contract.remainingAmount.toFixed(2),
            contract.currencyCode,
            getContractStatusText(contract.status)
        ].join(','))
    ].join('\n');

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
};

const printTable = (contracts: ContractListItemDto[]) => {
    const printContent = `
        <html>
        <head>
            <title>Sözleşme Listesi</title>
            <style>
                body { font-family: Arial, sans-serif; font-size: 12px; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th, td { border: 1px solid #ddd; padding: 6px; text-align: left; }
                th { background-color: #f5f5f5; font-weight: bold; }
                .header { text-align: center; margin-bottom: 20px; }
            </style>
        </head>
        <body>
            <div class="header">
                <h1>Sözleşme Listesi</h1>
                <p>Tarih: ${new Date().toLocaleDateString('tr-TR')}</p>
                <p>Toplam: ${contracts.length} sözleşme</p>
            </div>
            <table>
                <thead>
                    <tr>
                        <th>Sözleşme No</th>
                        <th>Müşteri</th>
                        <th>Tarih</th>
                        <th>Tutar</th>
                        <th>Durum</th>
                    </tr>
                </thead>
                <tbody>
                    ${contracts.map(contract => `
                        <tr>
                            <td>${contract.contractNumber}</td>
                            <td>${contract.customerCode} - ${contract.customerName}</td>
                            <td>${formatDate(contract.contractDate)}</td>
                            <td>${contract.totalAmount.toFixed(2)} ${contract.currencyCode}</td>
                            <td>${getContractStatusText(contract.status)}</td>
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

export default function ContractListPage() {
    const navigate = useNavigate();

    const [contracts, setContracts] = useState<ContractListItemDto[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [snackbar, setSnackbar] = useState<{
        open: boolean;
        message: string;
        severity: 'success' | 'info' | 'warning' | 'error';
    }>({
        open: false,
        message: '',
        severity: 'info'
    });

    const [viewModalOpen, setViewModalOpen] = useState(false);
    const [selectedContract, setSelectedContract] = useState<ContractDetailDto | null>(null);
    const [modalLoading, setModalLoading] = useState(false);

    const [paymentModalOpen, setPaymentModalOpen] = useState(false);
    const [contractForPayment, setContractForPayment] = useState<ContractListItemDto | null>(null);

    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState<ContractStatus | 'all'>('all');
    const [paymentFilter, setPaymentFilter] = useState<'all' | 'paid' | 'unpaid'>('all');
    const [orderFilter, setOrderFilter] = useState<'all' | 'converted' | 'not_converted'>('all');
    const [sortField, setSortField] = useState<'date' | 'amount'>('date');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

    const [page, setPage] = useState(1);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [contractToDelete, setContractToDelete] = useState<ContractListItemDto | null>(null);
    const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
    const [filtersExpanded, setFiltersExpanded] = useState(false);
    const [selectedRows, setSelectedRows] = useState<string[]>([]);

    const stats = useMemo(() => {
        const total = contracts.length;
        const active = contracts.filter(c => c.status === ContractStatus.Active).length;
        const pending = contracts.filter(c => c.status === ContractStatus.Pending).length;
        const completed = contracts.filter(c => c.status === ContractStatus.Completed).length;
        const cancelled = contracts.filter(c => c.status === ContractStatus.Cancelled).length;
        const paymentEntered = contracts.filter(c => c.isPaymentDocumentEntered).length;
        const convertedToOrder = contracts.filter(c => c.isConvertedToOrder).length;

        return { total, active, pending, completed, cancelled, paymentEntered, convertedToOrder };
    }, [contracts]);

    useEffect(() => {
        loadContracts();
    }, []);

    const loadContracts = async () => {
        try {
            setLoading(true);
            setError(null);

            const response = await contractApi.search({
                skip: 0,
                take: 1000
            });

            setContracts(response.contracts || []);
        } catch (err: any) {
            console.error('API hatası:', err);
            setError(`Sözleşmeler yüklenemedi: ${err.response?.data?.message || err.message}`);
        } finally {
            setLoading(false);
        }
    };

    const loadContractDetail = async (contractId: string) => {
        setModalLoading(true);
        try {
            const response = await contractApi.getById(contractId);
            setSelectedContract(response);
            setViewModalOpen(true);
        } catch (err: any) {
            setSnackbar({
                open: true,
                message: 'Sözleşme detayı yüklenemedi',
                severity: 'error'
            });
        } finally {
            setModalLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!contractToDelete) return;

        try {
            await contractApi.delete(contractToDelete.id);

            setSnackbar({
                open: true,
                message: '✅ Sözleşme silindi',
                severity: 'success'
            });

            setContracts(prev => prev.filter(c => c.id !== contractToDelete.id));
            setDeleteDialogOpen(false);
            setContractToDelete(null);
        } catch (err: any) {
            setSnackbar({
                open: true,
                message: 'Silme hatası: ' + (err.response?.data?.message || err.message),
                severity: 'error'
            });
        }
    };

    const handleConvertToOrder = (contractId: string, contractNumber: string) => {
        navigate(`/orders/new?contractId=${contractId}&contractNumber=${contractNumber}`);
    };

    const filteredAndSortedContracts = useMemo(() => {
        let filtered = contracts.filter(contract => {
            const matchesSearch = searchTerm === '' ||
                contract.contractNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                contract.quoteNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                contract.customerCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
                contract.customerName.toLowerCase().includes(searchTerm.toLowerCase());

            const matchesStatus = statusFilter === 'all' || contract.status === statusFilter;

            const matchesPayment = paymentFilter === 'all' ||
                (paymentFilter === 'paid' && contract.isPaymentDocumentEntered) ||
                (paymentFilter === 'unpaid' && !contract.isPaymentDocumentEntered);

            const matchesOrder = orderFilter === 'all' ||
                (orderFilter === 'converted' && contract.isConvertedToOrder) ||
                (orderFilter === 'not_converted' && !contract.isConvertedToOrder);

            return matchesSearch && matchesStatus && matchesPayment && matchesOrder;
        });

        filtered.sort((a, b) => {
            let comparison = 0;

            switch (sortField) {
                case 'date':
                    comparison = new Date(a.contractDate).getTime() - new Date(b.contractDate).getTime();
                    break;
                case 'amount':
                    comparison = a.totalAmount - b.totalAmount;
                    break;
            }

            return sortOrder === 'asc' ? comparison : -comparison;
        });

        return filtered;
    }, [contracts, searchTerm, statusFilter, paymentFilter, orderFilter, sortField, sortOrder]);

    const paginatedContracts = useMemo(() => {
        const startIndex = (page - 1) * rowsPerPage;
        return filteredAndSortedContracts.slice(startIndex, startIndex + rowsPerPage);
    }, [filteredAndSortedContracts, page, rowsPerPage]);

    const totalPages = Math.ceil(filteredAndSortedContracts.length / rowsPerPage);

    const handleMenuClose = () => setMenuAnchor(null);

    const clearAllFilters = () => {
        setSearchTerm('');
        setStatusFilter('all');
        setPaymentFilter('all');
        setOrderFilter('all');
        setSortField('date');
        setSortOrder('desc');
        setPage(1);
    };

    const handleSelectRow = (contractId: string) => {
        setSelectedRows(prev =>
            prev.includes(contractId)
                ? prev.filter(id => id !== contractId)
                : [...prev, contractId]
        );
    };

    const handleSelectAll = () => {
        if (selectedRows.length === paginatedContracts.length) {
            setSelectedRows([]);
        } else {
            setSelectedRows(paginatedContracts.map(c => c.id));
        }
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
                <CircularProgress />
                <Typography sx={{ ml: 2 }}>Sözleşmeler yükleniyor...</Typography>
            </Box>
        );
    }

    return (
        <Box sx={{ p: 3 }}>
            {/* Header */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                <Box>
                    <Typography variant="h4" component="h1" fontWeight="bold">
                        Sözleşme Yönetimi
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        Toplam {stats.total} sözleşme • {stats.active} aktif • {stats.pending} ödeme bekliyor
                    </Typography>
                </Box>
                <Stack direction="row" spacing={2}>
                    <Button
                        variant="outlined"
                        startIcon={<RefreshIcon />}
                        onClick={loadContracts}
                        disabled={loading}
                    >
                        Yenile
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
                            exportToCSV(filteredAndSortedContracts);
                            handleMenuClose();
                        }}>
                            <ExportIcon sx={{ mr: 1 }} />
                            Excel'e Aktar ({filteredAndSortedContracts.length})
                        </MenuItem>
                        <MenuItem onClick={() => {
                            printTable(filteredAndSortedContracts);
                            handleMenuClose();
                        }}>
                            <PrintIcon sx={{ mr: 1 }} />
                            Yazdır ({filteredAndSortedContracts.length})
                        </MenuItem>
                    </Menu>
                </Stack>
            </Box>

            {/* İstatistikler */}
            <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid item xs={6} sm={4} md={2}>
                    <Card>
                        <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
                            <Typography variant="h5" color="warning.main" fontWeight="bold">
                                {stats.pending}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                Ödeme Bekliyor
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={6} sm={4} md={2}>
                    <Card>
                        <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
                            <Typography variant="h5" color="success.main" fontWeight="bold">
                                {stats.active}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                Aktif
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={6} sm={4} md={2}>
                    <Card>
                        <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
                            <Typography variant="h5" color="info.main" fontWeight="bold">
                                {stats.completed}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                Tamamlandı
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={6} sm={4} md={2}>
                    <Card>
                        <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
                            <Typography variant="h5" color="error.main" fontWeight="bold">
                                {stats.cancelled}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                İptal
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={6} sm={4} md={2}>
                    <Card>
                        <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
                            <Typography variant="h5" color="primary.main" fontWeight="bold">
                                {stats.paymentEntered}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                Ödeme Girildi
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={6} sm={4} md={2}>
                    <Card>
                        <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
                            <Typography variant="h5" color="default" fontWeight="bold">
                                {stats.convertedToOrder}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                Sipariş Oldu
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            {/* Filtreler */}
            <Paper sx={{ p: 2, mb: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    <TextField
                        placeholder="Sözleşme no, teklif no, müşteri..."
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
                        {(statusFilter !== 'all' || paymentFilter !== 'all' || orderFilter !== 'all') && (
                            <Badge color="primary" variant="dot" sx={{ ml: 1 }} />
                        )}
                    </Button>

                    {(searchTerm || statusFilter !== 'all' || paymentFilter !== 'all' || orderFilter !== 'all') && (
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
                        <Grid item xs={12} sm={3}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Durum</InputLabel>
                                <Select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value as any)}
                                    label="Durum"
                                >
                                    <MenuItem value="all">Tüm Durumlar</MenuItem>
                                    <MenuItem value={ContractStatus.Pending}>Ödeme Bekliyor</MenuItem>
                                    <MenuItem value={ContractStatus.Active}>Aktif</MenuItem>
                                    <MenuItem value={ContractStatus.Completed}>Tamamlandı</MenuItem>
                                    <MenuItem value={ContractStatus.Cancelled}>İptal</MenuItem>
                                    <MenuItem value={ContractStatus.Expired}>Süresi Doldu</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>

                        <Grid item xs={12} sm={3}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Ödeme Durumu</InputLabel>
                                <Select
                                    value={paymentFilter}
                                    onChange={(e) => setPaymentFilter(e.target.value as any)}
                                    label="Ödeme Durumu"
                                >
                                    <MenuItem value="all">Tümü</MenuItem>
                                    <MenuItem value="paid">Ödeme Girildi</MenuItem>
                                    <MenuItem value="unpaid">Ödeme Girilmedi</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>

                        <Grid item xs={12} sm={3}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Sipariş Durumu</InputLabel>
                                <Select
                                    value={orderFilter}
                                    onChange={(e) => setOrderFilter(e.target.value as any)}
                                    label="Sipariş Durumu"
                                >
                                    <MenuItem value="all">Tümü</MenuItem>
                                    <MenuItem value="converted">Siparişe Çevrildi</MenuItem>
                                    <MenuItem value="not_converted">Siparişe Çevrilmedi</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>

                        <Grid item xs={12} sm={3}>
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
                                </Select>
                            </FormControl>
                        </Grid>
                    </Grid>
                </Collapse>

                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2 }}>
                    <Typography variant="body2" color="text.secondary">
                        {filteredAndSortedContracts.length} sözleşme bulundu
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
                    <Button size="small" onClick={loadContracts} sx={{ ml: 2 }}>
                        Tekrar Dene
                    </Button>
                </Alert>
            )}

            {/* Tablo */}
            {paginatedContracts.length === 0 && !error ? (
                <Paper sx={{ p: 6, textAlign: 'center' }}>
                    <Typography variant="h6" color="text.secondary" gutterBottom>
                        {searchTerm || statusFilter !== 'all' || paymentFilter !== 'all'
                            ? 'Arama kriterlerinize uygun sözleşme bulunamadı.'
                            : 'Henüz sözleşme bulunmuyor.'}
                    </Typography>
                </Paper>
            ) : (
                <>
                    <TableContainer component={Paper}>
                        <Table>
                            <TableHead>
                                <TableRow sx={{

        backgroundColor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.05)' : theme.palette.grey[100]
    }}>
                                    <TableCell padding="checkbox">
                                        <Checkbox
                                            checked={selectedRows.length === paginatedContracts.length && paginatedContracts.length > 0}
                                            indeterminate={selectedRows.length > 0 && selectedRows.length < paginatedContracts.length}
                                            onChange={handleSelectAll}
                                        />
                                    </TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Sözleşme No</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Müşteri</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Tarih</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Tutar</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Ödeme Durumu</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Durum</TableCell>
                                    <TableCell align="right" sx={{ fontWeight: 'bold' }}>İşlemler</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {paginatedContracts.map((contract) => (
                                    <TableRow
                                        key={contract.id}
                                        hover
                                        selected={selectedRows.includes(contract.id)}
                                        sx={{
                                            bgcolor: contract.status === ContractStatus.Pending ? 'warning.50' : 'inherit'
                                        }}
                                    >
                                        <TableCell padding="checkbox">
                                            <Checkbox
                                                checked={selectedRows.includes(contract.id)}
                                                onChange={() => handleSelectRow(contract.id)}
                                            />
                                        </TableCell>

                                        <TableCell>
                                            <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                                <Assignment sx={{ mr: 1, color: 'primary.main' }} />
                                                <Box>
                                                    <Typography variant="body2" fontWeight="bold" color="primary">
                                                        {contract.contractNumber}
                                                    </Typography>
                                                    {contract.quoteNumber && (
                                                        <Typography variant="caption" color="text.secondary">
                                                            Teklif: {contract.quoteNumber}
                                                        </Typography>
                                                    )}
                                                </Box>
                                            </Box>
                                        </TableCell>

                                        <TableCell>
                                            <Box>
                                                <Typography variant="body2" fontWeight="medium">
                                                    {contract.customerCode}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">
                                                    {contract.customerName}
                                                </Typography>
                                            </Box>
                                        </TableCell>

                                        <TableCell>
                                            <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                                <Event sx={{ mr: 0.5, fontSize: 16, color: 'text.secondary' }} />
                                                <Typography variant="body2">
                                                    {formatDate(contract.contractDate)}
                                                </Typography>
                                            </Box>
                                        </TableCell>

                                        <TableCell>
                                            <Typography variant="body2" fontWeight="bold">
                                                {formatPrice(contract.totalAmount)} {contract.currencyCode}
                                            </Typography>
                                        </TableCell>
                                        <TableCell>
                                            {(() => {
                                                // 0'a bölünme hatasını (NaN) engellemek için kontrol
                                                const percentage = contract.totalAmount > 0
                                                    ? (contract.paidAmount / contract.totalAmount) * 100
                                                    : 0;
                                                return (
                                                    <Stack spacing={0.5} width="100%">
                                                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                                                            <Typography variant="caption">
                                                                {formatPrice(contract.paidAmount)} / {formatPrice(contract.totalAmount)}
                                                            </Typography>
                                                            <Typography variant="caption" fontWeight="bold">
                                                                %{percentage.toFixed(0)}
                                                            </Typography>
                                                        </Stack>
                                                        <LinearProgress
                                                            variant="determinate"
                                                            value={percentage}
                                                            color={percentage >= 100 ? 'success' : 'primary'}
                                                            sx={{ height: 6, borderRadius: 1 }}
                                                        />
                                                    </Stack>
                                                );
                                            })()}

                                        </TableCell>

                                        <TableCell>
                                            <ContractStatusChip status={contract.status} />
                                            {contract.isConvertedToOrder && (
                                                <Chip
                                                    label={`${contract.convertedOrderCount} Sipariş`}
                                                    color="info"
                                                    size="small"
                                                    icon={<ShoppingCart />}
                                                    sx={{ ml: 1 }}
                                                />
                                            )}
                                        </TableCell>

                                        <TableCell align="right">
                                            <Stack direction="row" spacing={1} justifyContent="flex-end">
                                                <Tooltip title="Detay Görüntüle">
                                                    <IconButton
                                                        size="small"
                                                        color="info"
                                                        onClick={() => loadContractDetail(contract.id)}
                                                    >
                                                        <ViewIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                                {(
                                                /*  FİNANS YETKİSİ: Ödeme Girişi */
                                                 <PermissionGuard permission="Permissions.Finance.EnterPayment">
                                                    <Tooltip title="Ödeme Evrakı Gir">
                                                        <IconButton
                                                            size="small"
                                                            color="success"
                                                            onClick={() => {
                                                                setContractForPayment(contract);
                                                                setPaymentModalOpen(true);
                                                            }}
                                                        >
                                                            <AttachMoney fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                    </PermissionGuard>
                                                )}
                                                {/* SATIŞ YETKİSİ: Siparişe Çevirme */}
                                                {contract.status === ContractStatus.Active && (
                                                    <PermissionGuard permission="Permissions.Orders.Create">
                                                    <Tooltip title="Siparişe Çevir">
                                                        <IconButton
                                                            size="small"
                                                            color="primary"
                                                            onClick={() => handleConvertToOrder(contract.id, contract.contractNumber)}
                                                        >
                                                            <ShoppingCart fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                    </PermissionGuard>
                                                )}
                                                {/* SİLME YETKİSİ */}
                                                {!contract.isConvertedToOrder && (
                                                    <PermissionGuard permission="Permissions.Contracts.Edit">
                                                    <Tooltip title="Sil">
                                                        <IconButton
                                                            size="small"
                                                            color="error"
                                                            onClick={() => {
                                                                setContractToDelete(contract);
                                                                setDeleteDialogOpen(true);
                                                            }}
                                                        >
                                                            <DeleteIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                    </PermissionGuard>
                                                )}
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
                                Gösterilen: {((page - 1) * rowsPerPage) + 1}-{Math.min(page * rowsPerPage, filteredAndSortedContracts.length)} / {filteredAndSortedContracts.length}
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

            {/* Detail Modal */}
            {selectedContract && (
                <ContractDetailModal
                    open={viewModalOpen}
                    onClose={() => setViewModalOpen(false)}
                    contract={selectedContract}
                    onRefresh={loadContracts}
                    onConvertToOrder={handleConvertToOrder}
                    onEnterPayment={(contractId) => {
                        const contract = contracts.find(c => c.id === contractId);
                        if (contract) {
                            setContractForPayment(contract);
                            setPaymentModalOpen(true);
                            setViewModalOpen(false);
                        }
                    }}
                />
            )}

            {/* Payment Modal */}
            {contractForPayment && (
                <PaymentDocumentModal
                    open={paymentModalOpen}
                    onClose={() => {
                        setPaymentModalOpen(false);
                        setContractForPayment(null);
                    }}
                    contract={contractForPayment}
                    onSuccess={() => {
                        loadContracts();
                        setPaymentModalOpen(false);
                        setContractForPayment(null);
                        setSnackbar({
                            open: true,
                            message: '✅ Ödeme evrakı başarıyla kaydedildi',
                            severity: 'success'
                        });
                    }}
                />
            )}

            {/* Silme Onay Dialogu */}
            <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle color="error.main">
                    Sözleşmeyi Sil
                </DialogTitle>
                <DialogContent>
                    {contractToDelete && (
                        <Box>
                            <Alert severity="warning" sx={{ mb: 2 }}>
                                Bu işlem geri alınamaz!
                            </Alert>

                            <Typography variant="body1" gutterBottom>
                                <strong>{contractToDelete.contractNumber}</strong> silinecek. Emin misiniz?
                            </Typography>

                            <Box sx={{ mt: 2, p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
                                <Typography variant="body2" color="text.secondary" gutterBottom>
                                    <strong>Sözleşme Detayları:</strong>
                                </Typography>
                                <Typography variant="body2">
                                    • Müşteri: {contractToDelete.customerName}
                                </Typography>
                                <Typography variant="body2">
                                    • Tutar: {formatPrice(contractToDelete.totalAmount)} {contractToDelete.currencyCode}
                                </Typography>
                                <Typography variant="body2">
                                    • Tarih: {formatDate(contractToDelete.contractDate)}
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

