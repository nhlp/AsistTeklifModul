// ===============================================================================
// DOSYA 1: src/pages/Contracts/ContractListPage.tsx
// ===============================================================================

import { useState, useEffect, useMemo, ChangeEvent, MouseEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
    Box, Paper, Typography, CircularProgress, Alert,
    TableContainer, Table, TableHead, TableBody, TableRow, TableCell,
    IconButton, Button, TextField, Pagination, InputAdornment, Chip,
    Menu, MenuItem, Dialog, DialogTitle, DialogContent, DialogActions,
    Divider, Tooltip, Stack, FormControl, InputLabel, Select, Card,
    CardContent, Grid, Collapse, Badge, CardActions, Snackbar,
    LinearProgress, useTheme, useMediaQuery, SelectChangeEvent, Theme
} from '@mui/material';
import {
    Delete as DeleteIcon, Search as SearchIcon,
    FileDownload as ExportIcon, Print as PrintIcon, MoreVert as MoreIcon,
    Visibility as ViewIcon, Clear as ClearIcon, ExpandMore, ExpandLess,
    Refresh as RefreshIcon, ShoppingCart,
    AttachMoney, FilterList as FilterIcon, Assignment, Event
} from '@mui/icons-material';
import { useDebounce } from '../../hooks/useDebounce';
import { exportToCSV, printTable } from '../../utils/exportHelper';
import { contractApi, ContractListItemDto, ContractDetailDto, ContractStatus, getContractStatusText } from '../../api/contractApi';
import ContractStatusChip from '../../components/ContractStatusChip';
import ContractDetailModal from './components/ContractDetailModal';
import PaymentDocumentModal from './components/PaymentDocumentModal';
import { PermissionGuard } from '../../auth/PermissionGuard';

// Utility Functions
import { formatDateTimeShort } from '../../utils/dateUtils';

const formatPrice = (price: number) => {
    return new Intl.NumberFormat('tr-TR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(price);
};



// Column definitions
const getContractColumns = () => [
    { header: 'Sözleşme No', accessor: (c: ContractListItemDto) => c.contractNumber },
    { header: 'Müşteri Kodu', accessor: (c: ContractListItemDto) => c.customerCode },
    { header: 'Müşteri Adı', accessor: (c: ContractListItemDto) => c.customerName },
    { header: 'Tarih', accessor: (c: ContractListItemDto) => formatDateTimeShort(c.contractDate) },
    { header: 'Tutar', accessor: (c: ContractListItemDto) => `${formatPrice(c.totalAmount)} ${c.currencyCode}`, align: 'right' as const },
    { header: 'Kalan', accessor: (c: ContractListItemDto) => `${formatPrice(c.remainingAmount)} ${c.currencyCode}`, align: 'right' as const },
    { header: 'Durum', accessor: (c: ContractListItemDto) => getContractStatusText(c.status) }
];

export default function ContractListPage() {
    const navigate = useNavigate();
    const { id } = useParams<{ id?: string }>();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));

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

    const [paymentModalOpen, setPaymentModalOpen] = useState(false);
    const [contractForPayment, setContractForPayment] = useState<ContractListItemDto | null>(null);

    const [searchTerm, setSearchTerm] = useState('');
    const debouncedSearchTerm = useDebounce(searchTerm, 500);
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

    const stats = useMemo(() => {
        // const total = contracts.length;
        // const active = contracts.filter((c: ContractListItemDto) => c.status === ContractStatus.Active).length;
        // const pending = contracts.filter((c: ContractListItemDto) => c.status === ContractStatus.Pending).length;
        // const completed = contracts.filter((c: ContractListItemDto) => c.status === ContractStatus.Completed).length;
        // const cancelled = contracts.filter((c: ContractListItemDto) => c.status === ContractStatus.Cancelled).length;
        // const paymentEntered = contracts.filter((c: ContractListItemDto) => c.isPaymentDocumentEntered).length;
        // const convertedToOrder = contracts.filter((c: ContractListItemDto) => c.isConvertedToOrder).length;

        // return { total, active, pending, completed, cancelled, paymentEntered, convertedToOrder };
        return { total: 0, active: 0, pending: 0, completed: 0, cancelled: 0, paymentEntered: 0, convertedToOrder: 0 };
    }, [contracts]);

    // --- SERVER SIDE STATE ---
    const [totalCount, setTotalCount] = useState(0);

    // Etkili Filters (Arama ve filtreleme değiştiğinde sayfa 1'e dönmeli)
    useEffect(() => {
        setPage(1);
    }, [debouncedSearchTerm, statusFilter, paymentFilter, orderFilter, sortField, sortOrder]);

    // Veri Yükleme
    useEffect(() => {
        loadContracts();
    }, [page, rowsPerPage, debouncedSearchTerm, statusFilter, paymentFilter, orderFilter, sortField, sortOrder]);

    const loadContracts = async () => {
        try {
            setLoading(true);
            setError(null);

            const response = await contractApi.search({
                searchTerm: debouncedSearchTerm,
                status: statusFilter === 'all' ? undefined : statusFilter,
                isPaymentDocumentEntered: paymentFilter === 'all' ? undefined : (paymentFilter === 'paid' ? true : false),
                isConvertedToOrder: orderFilter === 'all' ? undefined : (orderFilter === 'converted' ? true : false),
                skip: (page - 1) * rowsPerPage,
                take: rowsPerPage
            });

            setContracts(response.contracts || []);
            setTotalCount(response.totalCount || 0);
        } catch (err: any) {
            console.error('API hatası:', err);
            setError(`Sözleşmeler yüklenemedi: ${err.response?.data?.message || err.message}`);
        } finally {
            setLoading(false);
        }
    };

    // URL'de ID varsa detayı aç
    useEffect(() => {
        if (id) {
            loadContractDetail(id);
        }
    }, [id]);

    const loadContractDetail = async (contractId: string) => {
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
            // Loading handled by viewModalOpen implicitly or similar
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

            if (contracts.length === 1 && page > 1) {
                setPage(prev => prev - 1);
            } else {
                loadContracts();
            }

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

    // Client-side filtering removed
    // Server-side data used directly
    const paginatedContracts = contracts;

    const totalPages = Math.ceil(totalCount / rowsPerPage);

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



    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
                <CircularProgress />
                <Typography sx={{ ml: 2 }}>Sözleşmeler yükleniyor...</Typography>
            </Box>
        );
    }

    return (
        <Box sx={{ p: 3, overflowX: 'hidden' }}>
            {/* Header */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                <Box>
                    <Typography variant="h4" component="h1" fontWeight="bold">
                        Sözleşme Yönetimi
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        Toplam {totalCount} sözleşme {/* • {stats.active} aktif • {stats.pending} ödeme bekliyor */}
                    </Typography>
                </Box>
                <Stack direction="row" spacing={2}>
                    {/* <Button
                        variant="outlined"
                        startIcon={<RefreshIcon />}
                        onClick={loadContracts}
                        disabled={loading}
                        sx={{ display: { xs: 'none', sm: 'flex' } }}
                    >
                        Yenile
                    </Button> */}

                    <Button
                        variant="outlined"
                        startIcon={<PrintIcon />}
                        onClick={() => printTable('Sözleşme Listesi', contracts, getContractColumns())}
                        sx={{ display: { xs: 'flex', sm: 'none' }, width: '100%' }}
                    >
                        Yazdır
                    </Button>

                    <IconButton
                        onClick={(e: MouseEvent<HTMLButtonElement>) => setMenuAnchor(e.currentTarget)}
                        sx={{ border: 1, borderColor: 'divider', display: { xs: 'none', sm: 'flex' } }}
                    >
                        <MoreIcon />
                    </IconButton>

                    <Menu
                        anchorEl={menuAnchor}
                        open={Boolean(menuAnchor)}
                        onClose={handleMenuClose}
                    >
                        <MenuItem onClick={() => {
                            exportToCSV(
                                contracts,
                                ['Sözleşme No', 'Müşteri Kodu', 'Müşteri Adı', 'Tarih', 'Tutar', 'Kalan', 'Durum'],
                                (c) => [
                                    c.contractNumber,
                                    c.customerCode,
                                    `"${c.customerName}"`,
                                    formatDateTimeShort(c.contractDate),
                                    c.totalAmount.toFixed(2),
                                    c.remainingAmount.toFixed(2),
                                    getContractStatusText(c.status)
                                ],
                                'sozlesmeler.csv'
                            );
                            handleMenuClose();
                        }}>
                            <ExportIcon sx={{ mr: 1 }} />
                            Excel'e Aktar (Bu Sayfa)
                        </MenuItem>
                        <MenuItem onClick={() => {
                            printTable('Sözleşme Listesi', contracts, getContractColumns());
                            handleMenuClose();
                        }}>
                            <PrintIcon sx={{ mr: 1 }} />
                            Yazdır (Bu Sayfa)
                        </MenuItem>
                    </Menu>
                </Stack>
            </Box>

            {/* İstatistikler */}
            {/* 
            <Grid container spacing={2} sx={{ mb: 3, display: { xs: 'none', md: 'flex' } }}>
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
            */}

            {/* Filtreler */}
            <Paper sx={{ p: 2, mb: 3 }}>
                <Grid container spacing={2} alignItems="center">
                    <Grid item xs={12} md={6}>
                        <TextField
                            placeholder="Sözleşme no, teklif no, müşteri..."
                            value={searchTerm}
                            onChange={(e: ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
                            fullWidth
                            size="small"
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
                        />
                    </Grid>

                    <Grid item xs={6} md={3}>
                        <Button
                            variant="outlined"
                            startIcon={<FilterIcon />}
                            endIcon={filtersExpanded ? <ExpandLess /> : <ExpandMore />}
                            onClick={() => setFiltersExpanded(!filtersExpanded)}
                            fullWidth
                        >
                            Filtreler
                            {(statusFilter !== 'all' || paymentFilter !== 'all' || orderFilter !== 'all') && (
                                <Badge color="primary" variant="dot" sx={{ ml: 1 }} />
                            )}
                        </Button>
                    </Grid>

                    {(searchTerm || statusFilter !== 'all' || paymentFilter !== 'all' || orderFilter !== 'all') && (
                        <Grid item xs={6} md={3}>
                            <Button
                                variant="outlined"
                                color="error"
                                size="small"
                                onClick={clearAllFilters}
                                startIcon={<ClearIcon />}
                                fullWidth
                            >
                                Temizle
                            </Button>
                        </Grid>
                    )}
                </Grid>

                <Collapse in={filtersExpanded}>
                    <Divider sx={{ mb: 2 }} />
                    <Grid container spacing={2} alignItems="center">
                        <Grid item xs={12} sm={3}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Durum</InputLabel>
                                <Select
                                    value={String(statusFilter)}
                                    onChange={(e: SelectChangeEvent) => setStatusFilter(e.target.value as any)}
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
                                    onChange={(e: SelectChangeEvent) => setPaymentFilter(e.target.value as any)}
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
                                    onChange={(e: SelectChangeEvent) => setOrderFilter(e.target.value as any)}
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
                                    onChange={(e: SelectChangeEvent) => {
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
                        {totalCount} sözleşme bulundu
                    </Typography>

                    <FormControl size="small" sx={{ minWidth: 120 }}>
                        <Select
                            value={rowsPerPage}
                            onChange={(e: SelectChangeEvent<number>) => {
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
                    {isMobile ? (
                        <Box>
                            {paginatedContracts.map((contract: ContractListItemDto) => (
                                <Card key={contract.id} sx={{ mb: 2 }}>
                                    <CardContent sx={{ pb: 1 }}>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                                            <Typography variant="h6" fontSize="1rem" fontWeight="bold">
                                                {contract.contractNumber}
                                            </Typography>
                                            <ContractStatusChip status={contract.status} />
                                        </Box>
                                        <Typography variant="body2" color="text.secondary" gutterBottom>
                                            {contract.customerName}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            {formatDateTimeShort(contract.contractDate)}
                                        </Typography>
                                        <Box sx={{ mt: 2, mb: 2 }}>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                                                <Typography variant="body2" fontWeight="bold">
                                                    {formatPrice(contract.totalAmount)} {contract.currencyCode}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">
                                                    {((contract.paidAmount / contract.totalAmount) * 100).toFixed(0)}% Ödendi
                                                </Typography>
                                            </Box>
                                            <LinearProgress
                                                variant="determinate"
                                                value={Math.min((contract.paidAmount / contract.totalAmount) * 100, 100)}
                                                sx={{ height: 6, borderRadius: 1 }}
                                            />
                                        </Box>
                                    </CardContent>
                                    <Divider />
                                    <CardActions sx={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                                        <IconButton size="small" color="info" onClick={() => loadContractDetail(contract.id)}>
                                            <ViewIcon />
                                        </IconButton>
                                        <PermissionGuard permission="Permissions.Finance.EnterPayment">
                                            <IconButton size="small" color="success" onClick={() => {
                                                setContractForPayment(contract);
                                                setPaymentModalOpen(true);
                                            }}>
                                                <AttachMoney />
                                            </IconButton>
                                        </PermissionGuard>
                                        {contract.status === ContractStatus.Active && (
                                            <PermissionGuard permission="Permissions.Orders.Create">
                                                <IconButton size="small" color="primary" onClick={() => handleConvertToOrder(contract.id, contract.contractNumber)}>
                                                    <ShoppingCart />
                                                </IconButton>
                                            </PermissionGuard>
                                        )}
                                        {!contract.isConvertedToOrder && (
                                            <PermissionGuard permission="Permissions.Contracts.Edit">
                                                <IconButton size="small" color="error" onClick={() => {
                                                    setContractToDelete(contract);
                                                    setDeleteDialogOpen(true);
                                                }}>
                                                    <DeleteIcon />
                                                </IconButton>
                                            </PermissionGuard>
                                        )}
                                    </CardActions>
                                </Card>
                            ))}
                        </Box>
                    ) : (
                        <TableContainer component={Paper}>
                            <Table>
                                <TableHead>
                                    <TableRow sx={{

                                        backgroundColor: (theme: Theme) => theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.05)' : theme.palette.grey[100]
                                    }}>
                                        <TableCell sx={{ fontWeight: 'bold', width: 50 }}>#</TableCell>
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
                                    {paginatedContracts.map((contract: ContractListItemDto) => (
                                        <TableRow
                                            key={contract.id}
                                            hover
                                            sx={{
                                                bgcolor: contract.status === ContractStatus.Pending ? 'warning.50' : 'inherit'
                                            }}
                                        >
                                            <TableCell>
                                                <Typography variant="body2" color="text.secondary">
                                                    {(page - 1) * rowsPerPage + paginatedContracts.indexOf(contract) + 1}
                                                </Typography>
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
                                                        {formatDateTimeShort(contract.contractDate)}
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
                    )}

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <Box sx={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            mt: 3
                        }}>
                            <Typography variant="body2" color="text.secondary">
                                Gösterilen: {((page - 1) * rowsPerPage) + 1}-{Math.min(page * rowsPerPage, totalCount)} / {totalCount}
                            </Typography>

                            <Pagination
                                count={totalPages}
                                page={page}
                                onChange={(_: ChangeEvent<unknown>, newPage: number) => setPage(newPage)}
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
                    onEnterPayment={(contractId: string) => {
                        const contract = contracts.find((c: ContractListItemDto) => c.id === contractId);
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
                onClose={() => setSnackbar((prev: any) => ({ ...prev, open: false }))}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert
                    onClose={() => setSnackbar((prev: any) => ({ ...prev, open: false }))}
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

