// src/pages/Quotes/QuoteListPage.tsx
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box, Typography, CircularProgress, Paper, Alert, Table, TableContainer,
    TableHead, TableBody, TableRow, TableCell, IconButton, Button, TextField,
    Pagination, InputAdornment, Chip, Menu, MenuItem, Dialog, DialogTitle,
    DialogContent, DialogActions, Divider, Tooltip, Stack, FormControl,
    InputLabel, Select, Card, CardContent, Grid, Collapse, Badge, CardActions,
    Snackbar, useTheme, useMediaQuery
} from '@mui/material';
import {
    Edit as EditIcon, Delete as DeleteIcon, Add as AddIcon, Search as SearchIcon,
    FileDownload as ExportIcon, Print as PrintIcon, MoreVert as MoreIcon,
    Visibility as ViewIcon, Clear as ClearIcon, ExpandMore, ExpandLess,
    Refresh as RefreshIcon, Description as ContractIcon, FilterList as FilterIcon,
    Assignment
} from '@mui/icons-material';
import { quoteApi, QuoteListItemDto, QuoteDetailDto, QuoteStatus, getQuoteStatusText } from '../../api/quoteApi';
import { contractApi } from '../../api/contractApi';
import QuoteStatusChip from '../../components/QuoteStatusChip';
import QuoteDetailModal from './components/QuoteDetailModal';
import SendEmailModal from './components/SendEmailModal';
import { PermissionGuard } from '../../auth/PermissionGuard';
import { useDebounce } from '../../hooks/useDebounce';
import { exportToCSV, printTable } from '../../utils/exportHelper';
// Utility Functions
import { formatDateTimeShort } from '../../utils/dateUtils';

// formatDateForAPI fonksiyonu
const formatDateForAPI = (dateString: string) => {
    if (!dateString) return '';
    return `${dateString}T12:00:00.000Z`;
};

const formatPrice = (price: number) => {
    return new Intl.NumberFormat('tr-TR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(price);
};



// Column definitions for export/print
const getQuoteColumns = () => [
    { header: 'Teklif No', accessor: (q: QuoteListItemDto) => q.quoteNumber },
    { header: 'Müşteri Kodu', accessor: (q: QuoteListItemDto) => q.customerCode },
    { header: 'Müşteri Adı', accessor: (q: QuoteListItemDto) => q.customerName },
    { header: 'Ürün Grubu', accessor: (q: QuoteListItemDto) => q.productGroupDescription },
    { header: 'Model', accessor: (q: QuoteListItemDto) => q.modelDescription },
    { header: 'Tarih', accessor: (q: QuoteListItemDto) => formatDateTimeShort(q.quoteDate) },
    { header: 'Tutar', accessor: (q: QuoteListItemDto) => formatPrice(q.totalAmount), align: 'right' as const },
    { header: 'Durum', accessor: (q: QuoteListItemDto) => getQuoteStatusText(q.status) }
];

export default function QuoteListPage() {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));

    const [quotes, setQuotes] = useState<QuoteListItemDto[]>([]);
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
    const [selectedQuote, setSelectedQuote] = useState<QuoteDetailDto | null>(null);


    // Convert modal state'leri
    const [convertModalOpen, setConvertModalOpen] = useState(false);
    const [quoteToConvert, setQuoteToConvert] = useState<string | null>(null);
    const [convertStartDate, setConvertStartDate] = useState('');
    const [convertEndDate, setConvertEndDate] = useState('');
    const [convertNotes, setConvertNotes] = useState('');

    //  Email modal state'leri
    const [emailModalOpen, setEmailModalOpen] = useState(false);
    const [quoteForEmail, setQuoteForEmail] = useState<QuoteDetailDto | null>(null);

    const [searchTerm, setSearchTerm] = useState('');
    const debouncedSearchTerm = useDebounce(searchTerm, 500); // 500ms debounce
    const [statusFilter, setStatusFilter] = useState<QuoteStatus | 'all'>('all');
    const [convertedFilter, setConvertedFilter] = useState<'all' | 'converted' | 'not_converted'>('all');
    const [sortField, setSortField] = useState<'date' | 'amount'>('date');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

    const [page, setPage] = useState(1);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [quoteToDelete, setQuoteToDelete] = useState<QuoteListItemDto | null>(null);
    const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
    const [filtersExpanded, setFiltersExpanded] = useState(false);

    const stats = useMemo(() => {
        // const total = quotes.length;
        // const draft = quotes.filter(q => q.status === QuoteStatus.Draft).length;
        // const pendingSalesManager = quotes.filter(q => q.status === QuoteStatus.PendingSalesManager).length;
        // const pendingOwner = quotes.filter(q => q.status === QuoteStatus.PendingOwner).length;
        // const approved = quotes.filter(q => q.status === QuoteStatus.Approved).length;
        // const rejected = quotes.filter(q => q.status === QuoteStatus.Rejected).length;
        // const converted = quotes.filter(q => q.isConvertedToContract).length;

        // return { total, draft, pendingSalesManager, pendingOwner, approved, rejected, converted };
        return { total: 0, draft: 0, pendingSalesManager: 0, pendingOwner: 0, approved: 0, rejected: 0, converted: 0 };
    }, [quotes]);

    // --- SERVER SIDE STATE ---
    const [totalCount, setTotalCount] = useState(0);

    // Etkili Filters (Arama ve filtreleme değiştiğinde sayfa 1'e dönmeli)
    useEffect(() => {
        setPage(1);
    }, [debouncedSearchTerm, statusFilter, convertedFilter, sortField, sortOrder]);

    // Veri Yükleme (Filtreler veya sayfa değiştiğinde çalışır)
    useEffect(() => {
        loadQuotes();
    }, [page, rowsPerPage, debouncedSearchTerm, statusFilter, convertedFilter, sortField, sortOrder]);


    const loadQuotes = async () => {
        try {
            setLoading(true);
            setError(null);

            const response = await quoteApi.search({
                searchTerm: debouncedSearchTerm,
                status: statusFilter === 'all' ? undefined : statusFilter,
                isConvertedToContract: convertedFilter === 'all' ? undefined : (convertedFilter === 'converted' ? true : false),
                // Sıralama backend'de şu an sabit (CreatedAt desc). İleride eklenebilir.
                skip: (page - 1) * rowsPerPage,
                take: rowsPerPage
            });

            setQuotes(response.quotes || []);
            setTotalCount(response.totalCount);
        } catch (err: any) {
            console.error('API hatası:', err);
            setError(`Teklifler yüklenemedi: ${err.response?.data?.message || err.message}`);
        } finally {
            setLoading(false);
        }
    };

    const loadQuoteDetail = async (quoteId: string) => {
        try {
            const response = await quoteApi.getById(quoteId);
            setSelectedQuote(response);
            setViewModalOpen(true);
            return response; // Veriyi döndür
        } catch (err: any) {
            setSnackbar({
                open: true,
                message: 'Teklif detayı yüklenemedi',
                severity: 'error'
            });
            return null;
        } finally {
        }
    };

    const handleDelete = async () => {
        if (!quoteToDelete) return;

        try {
            await quoteApi.delete(quoteToDelete.id);

            setSnackbar({
                open: true,
                message: '✅ Teklif silindi',
                severity: 'success'
            });

            // Silinen satır tek ise ve son sayfadaysak bir önceki sayfaya git
            if (quotes.length === 1 && page > 1) {
                setPage(prev => prev - 1);
            } else {
                loadQuotes();
            }

            setDeleteDialogOpen(false);
            setQuoteToDelete(null);
        } catch (err: any) {
            setSnackbar({
                open: true,
                message: 'Silme hatası: ' + (err.response?.data?.message || err.message),
                severity: 'error'
            });
        }
    };

    //  Sözleşmeye çevirme fonksiyonu
    const handleConvertToContract = async () => {
        if (!quoteToConvert) return;

        try {
            await contractApi.createFromQuote({
                quoteId: quoteToConvert,
                startDate: convertStartDate ? formatDateForAPI(convertStartDate) : undefined,
                endDate: convertEndDate ? formatDateForAPI(convertEndDate) : undefined,
                additionalNotes: convertNotes || undefined
            });

            setSnackbar({
                open: true,
                message: '✅ Sözleşme başarıyla oluşturuldu!',
                severity: 'success'
            });

            loadQuotes();
            setConvertModalOpen(false);
            setQuoteToConvert(null);
            setConvertStartDate('');
            setConvertEndDate('');
            setConvertNotes('');

            // Opsiyonel: Sözleşmeler sayfasına yönlendir
            // navigate('/contracts');
        } catch (err: any) {
            setSnackbar({
                open: true,
                message: 'Hata: ' + (err.response?.data?.message || err.message),
                severity: 'error'
            });
        }
    };

    // Server-side data is directly used
    const paginatedQuotes = quotes;

    // Total pages calculation
    const totalPages = Math.ceil(totalCount / rowsPerPage);

    const handleMenuClose = () => setMenuAnchor(null);

    const clearAllFilters = () => {
        setSearchTerm('');
        setStatusFilter('all');
        setConvertedFilter('all');
        setSortField('date');
        setSortOrder('desc');
        setPage(1);
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
                <CircularProgress />
                <Typography sx={{ ml: 2 }}>Teklifler yükleniyor...</Typography>
            </Box>
        );
    }

    return (
        <Box sx={{ p: { xs: 1, md: 3 }, overflowX: 'hidden' }}>
            {/* Header */}
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' }, mb: 3, gap: 2 }}>
                <Box>
                    <Typography variant="h4" component="h1" fontWeight="bold">
                        Teklif Yönetimi
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        Toplam {totalCount} teklif {/* • {stats.approved} onaylandı • {stats.converted} sözleşmeye çevrildi */}
                    </Typography>
                </Box>
                <Stack direction="row" spacing={2} sx={{ width: { xs: '100%', md: 'auto' }, justifyContent: 'flex-end' }}>
                    {/* <Button variant="outlined" startIcon={<RefreshIcon />} onClick={loadQuotes} sx={{ display: { xs: 'none', sm: 'flex' } }}>
                        Yenile
                    </Button> */}
                    <PermissionGuard permission="Permissions.Quotes.Create">
                        <Button
                            variant="contained"
                            startIcon={<AddIcon />}
                            onClick={() => navigate('/quotes/new')}
                            sx={{ display: { xs: 'none', sm: 'flex' } }}
                        >
                            Yeni Teklif
                        </Button>
                    </PermissionGuard>

                    <Button
                        variant="outlined"
                        startIcon={<PrintIcon />}
                        onClick={() => printTable('Teklif Listesi', quotes, getQuoteColumns())}
                        sx={{ display: { xs: 'flex', sm: 'none' }, width: '100%' }}
                    >
                        Yazdır
                    </Button>

                    <IconButton
                        onClick={(e) => setMenuAnchor(e.currentTarget)}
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
                                quotes,
                                ['Teklif No', 'Müşteri Kodu', 'Müşteri Adı', 'Ürün Grubu', 'Model', 'Tarih', 'Tutar', 'Durum'],
                                (q: QuoteListItemDto) => [
                                    q.quoteNumber,
                                    q.customerCode,
                                    `"${q.customerName}"`,
                                    `"${q.productGroupDescription}"`,
                                    `"${q.modelDescription}"`,
                                    formatDateTimeShort(q.quoteDate),
                                    q.totalAmount.toFixed(2),
                                    getQuoteStatusText(q.status)
                                ],
                                'teklifler.csv'
                            );
                            handleMenuClose();
                        }}>
                            <ExportIcon sx={{ mr: 1 }} />
                            Excel'e Aktar (Bu Sayfa)
                        </MenuItem>
                        <MenuItem onClick={() => {
                            printTable('Teklif Listesi', quotes, getQuoteColumns());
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
            <Box sx={{ overflowX: 'auto', pb: 1, mb: 2, display: { xs: 'none', md: 'block' } }}>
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
                                    {stats.pendingSalesManager}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                    Satış Müd. Onayı
                                </Typography>
                            </CardContent>
                        </Card>
                    </Grid>
                    <Grid item xs={6} sm={4} md={2}>
                        <Card>
                            <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
                                <Typography variant="h5" color="info.main" fontWeight="bold">
                                    {stats.pendingOwner}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                    Sahip Onayı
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
                                <Typography variant="h5" color="error.main" fontWeight="bold">
                                    {stats.rejected}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                    Reddedildi
                                </Typography>
                            </CardContent>
                        </Card>
                    </Grid>
                    <Grid item xs={6} sm={4} md={2}>
                        <Card>
                            <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
                                <Typography variant="h5" color="primary.main" fontWeight="bold">
                                    {stats.converted}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                    Sözleşme Oldu
                                </Typography>
                            </CardContent>
                        </Card>
                    </Grid>
                </Grid>
            </Box>
            */}
            {/* Filtreler */}
            <Paper sx={{ p: 2, mb: 3 }}>
                <Grid container spacing={2} alignItems="center">
                    <Grid item xs={12} md={6}>
                        <TextField
                            placeholder="Teklif no, müşteri kodu veya adı..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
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
                            sx={{ flexGrow: 1, mr: 2 }}
                        />
                    </Grid>
                    <Grid item xs={6} md={3}>
                        <Button
                            variant="outlined"
                            startIcon={<FilterIcon />}
                            endIcon={filtersExpanded ? <ExpandLess /> : <ExpandMore />}
                            onClick={() => setFiltersExpanded(!filtersExpanded)}
                            sx={{ mr: 1 }}
                        >
                            Filtreler
                            {(statusFilter !== 'all' || convertedFilter !== 'all') && (
                                <Badge color="primary" variant="dot" sx={{ ml: 1 }} />
                            )}
                        </Button>
                    </Grid>
                    {(searchTerm || statusFilter !== 'all' || convertedFilter !== 'all') && (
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


                </Grid>
                <Collapse in={filtersExpanded}>
                    <Divider sx={{ mb: 2 }} />
                    <Grid container spacing={2} sx={{ mt: 1 }}>
                        <Grid item xs={12} sm={4}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Durum</InputLabel>
                                <Select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value as any)}
                                    label="Durum"
                                >
                                    <MenuItem value="all">Tüm Durumlar</MenuItem>
                                    <MenuItem value={QuoteStatus.Draft}>Taslak</MenuItem>
                                    <MenuItem value={QuoteStatus.PendingSalesManager}>Satış Müdürü Onayı</MenuItem>
                                    <MenuItem value={QuoteStatus.PendingOwner}>İşletme Sahibi Onayı</MenuItem>
                                    <MenuItem value={QuoteStatus.Approved}>Onaylandı</MenuItem>
                                    <MenuItem value={QuoteStatus.Rejected}>Reddedildi</MenuItem>
                                    <MenuItem value={QuoteStatus.Cancelled}>İptal</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>

                        <Grid item xs={12} sm={4}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Sözleşme Durumu</InputLabel>
                                <Select
                                    value={convertedFilter}
                                    onChange={(e) => setConvertedFilter(e.target.value as any)}
                                    label="Sözleşme Durumu"
                                >
                                    <MenuItem value="all">Tümü</MenuItem>
                                    <MenuItem value="converted">Sözleşmeye Çevrildi</MenuItem>
                                    <MenuItem value="not_converted">Sözleşmeye Çevrilmedi</MenuItem>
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
                                </Select>
                            </FormControl>
                        </Grid>
                    </Grid>
                </Collapse>

                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2 }}>
                    <Typography variant="body2" color="text.secondary">
                        {totalCount} teklif bulundu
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
                    <Button size="small" onClick={loadQuotes} sx={{ ml: 2 }}>
                        Tekrar Dene
                    </Button>
                </Alert>
            )}

            {/* Tablo */}
            {paginatedQuotes.length === 0 && !error ? (
                <Paper sx={{ p: 6, textAlign: 'center' }}>
                    <Typography variant="h6" color="text.secondary" gutterBottom>
                        {searchTerm || statusFilter !== 'all' || convertedFilter !== 'all'
                            ? 'Arama kriterlerinize uygun teklif bulunamadı.'
                            : 'Henüz teklif bulunmuyor.'}
                    </Typography>
                    {(!searchTerm && statusFilter === 'all' && convertedFilter === 'all') && (
                        <Button
                            variant="contained"
                            startIcon={<AddIcon />}
                            onClick={() => navigate('/quotes/new')}
                            sx={{ mt: 2 }}
                        >
                            İlk Teklifi Oluştur
                        </Button>
                    )}
                </Paper>
            ) : (
                <>
                    {isMobile ? (
                        <Box>
                            {paginatedQuotes.map((quote) => (
                                <Card key={quote.id} sx={{ mb: 2 }}>
                                    <CardContent>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                                            <Typography variant="h6" fontSize="1rem" fontWeight="bold">
                                                {quote.quoteNumber}
                                            </Typography>
                                            <QuoteStatusChip status={quote.status} />
                                        </Box>
                                        <Typography variant="body2" color="text.secondary" gutterBottom>
                                            {quote.customerName}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary" gutterBottom>
                                            {formatDateTimeShort(quote.quoteDate)}
                                        </Typography>
                                        <Typography variant="body2" fontWeight="bold" sx={{ mt: 1 }}>
                                            {formatPrice(quote.totalAmount)}
                                        </Typography>
                                    </CardContent>
                                    <Divider />
                                    <CardActions sx={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                                        <IconButton size="small" color="info" onClick={() => loadQuoteDetail(quote.id)}>
                                            <ViewIcon />
                                        </IconButton>
                                        {(quote.status === QuoteStatus.Draft) && (
                                            <IconButton size="small" color="primary" onClick={() => navigate(`/quotes/edit/${quote.id}`)}>
                                                <EditIcon />
                                            </IconButton>
                                        )}
                                        {!quote.isConvertedToContract && (
                                            <IconButton size="small" color="error" onClick={() => {
                                                setQuoteToDelete(quote);
                                                setDeleteDialogOpen(true);
                                            }}>
                                                <DeleteIcon />
                                            </IconButton>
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

                                        backgroundColor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.05)' : theme.palette.grey[100]
                                    }}>
                                        <TableCell sx={{ fontWeight: 'bold', width: 50 }}>#</TableCell>
                                        <TableCell sx={{ fontWeight: 'bold' }}>Teklif No</TableCell>
                                        <TableCell sx={{ fontWeight: 'bold' }}>Müşteri</TableCell>

                                        <TableCell sx={{ fontWeight: 'bold' }}>Tarih</TableCell>
                                        <TableCell sx={{ fontWeight: 'bold' }}>Tutar</TableCell>
                                        <TableCell sx={{ fontWeight: 'bold' }}>Durum</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 'bold' }}>İşlemler</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {paginatedQuotes.map((quote) => (
                                        <TableRow
                                            key={quote.id}
                                            hover
                                        >
                                            <TableCell>
                                                <Typography variant="body2" color="text.secondary">
                                                    {(page - 1) * rowsPerPage + paginatedQuotes.indexOf(quote) + 1}
                                                </Typography>
                                            </TableCell>

                                            <TableCell>
                                                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                                    <Assignment sx={{ mr: 1, color: 'primary.main' }} />
                                                    <Box>
                                                        <Typography variant="body2" fontWeight="bold" color="primary">
                                                            {quote.quoteNumber}
                                                        </Typography>
                                                        <Typography variant="caption" color="text.secondary">
                                                            {quote.lineCount} ürün
                                                        </Typography>
                                                    </Box>
                                                </Box>
                                            </TableCell>

                                            <TableCell>
                                                <Box>
                                                    <Typography variant="body2" fontWeight="medium">
                                                        {quote.customerCode}
                                                    </Typography>
                                                    <Typography variant="caption" color="text.secondary">
                                                        {quote.customerName}
                                                    </Typography>
                                                </Box>
                                            </TableCell>


                                            <TableCell>
                                                <Typography variant="body2">
                                                    {formatDateTimeShort(quote.quoteDate)}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Typography variant="body2">
                                                    {formatPrice(quote.totalAmount)}
                                                </Typography>
                                            </TableCell>


                                            <TableCell>
                                                <QuoteStatusChip status={quote.status} />
                                                {quote.isConvertedToContract && (
                                                    <Chip
                                                        label="Sözleşme"
                                                        color="success"
                                                        size="small"
                                                        icon={<ContractIcon />}
                                                        sx={{ ml: 1, cursor: 'pointer' }}
                                                        clickable
                                                        onClick={(e) => {
                                                            e.stopPropagation(); // Satır tıklamasını engelle
                                                            if (quote.contractId) {
                                                                navigate(`/contracts/${quote.contractId}`);
                                                            }
                                                        }}
                                                    />
                                                )}
                                            </TableCell>

                                            <TableCell align="right">
                                                <Stack direction="row" spacing={1} justifyContent="flex-end">
                                                    <Tooltip title="Detay Görüntüle">
                                                        <IconButton
                                                            size="small"
                                                            color="info"
                                                            onClick={() => loadQuoteDetail(quote.id)}
                                                        >
                                                            <ViewIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>

                                                    {(quote.status === QuoteStatus.Draft) && (
                                                        <Tooltip title="Düzenle">
                                                            <IconButton
                                                                size="small"
                                                                color="primary"
                                                                onClick={() => navigate(`/quotes/edit/${quote.id}`)}
                                                            >
                                                                <EditIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    )}

                                                    {!quote.isConvertedToContract && (
                                                        <Tooltip title="Sil">
                                                            <IconButton
                                                                size="small"
                                                                color="error"
                                                                onClick={() => {
                                                                    setQuoteToDelete(quote);
                                                                    setDeleteDialogOpen(true);
                                                                }}
                                                            >
                                                                <DeleteIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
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
                        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>


                            <Pagination
                                count={totalPages}
                                page={page}
                                onChange={(_, p) => setPage(p)}
                                color="primary"
                                size={isMobile ? "small" : "large"}
                            />
                        </Box>
                    )}
                </>
            )}

            {/* Quote Detail Modal */}
            {
                selectedQuote && (
                    <QuoteDetailModal
                        open={viewModalOpen}
                        onClose={() => setViewModalOpen(false)}
                        quote={selectedQuote}
                        onRefresh={loadQuotes}
                        onConvertToContract={(quoteId: string) => {
                            setQuoteToConvert(quoteId);
                            setConvertModalOpen(true);
                        }}
                        onSendEmail={(quoteId: string) => {
                            // Mevcut selectedQuote zaten açık olan modalın verisi,
                            // ancak emin olmak için (veya list view'dan çağrılırsa diye) tekrar yüklüyoruz.
                            // State race condition'ı önlemek için dönen response'u kullanıyoruz.
                            loadQuoteDetail(quoteId).then((data) => {
                                if (data) {
                                    setQuoteForEmail(data);
                                    setEmailModalOpen(true);
                                }
                            });
                        }}
                    />
                )
            }

            {/*  Sözleşmeye Çevirme Modal */}
            <Dialog open={convertModalOpen} onClose={() => setConvertModalOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>
                    Sözleşmeye Çevir
                </DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ mt: 2 }}>
                        <Alert severity="info">
                            Teklif sözleşmeye çevrilecek. İsteğe bağlı olarak başlangıç ve bitiş tarihi ekleyebilirsiniz.
                        </Alert>

                        <TextField
                            label="Başlangıç Tarihi"
                            type="date"
                            value={convertStartDate}
                            onChange={(e) => setConvertStartDate(e.target.value)}
                            InputLabelProps={{ shrink: true }}
                            fullWidth
                        />

                        <TextField
                            label="Bitiş Tarihi"
                            type="date"
                            value={convertEndDate}
                            onChange={(e) => setConvertEndDate(e.target.value)}
                            InputLabelProps={{ shrink: true }}
                            fullWidth
                        />

                        <TextField
                            label="Ek Notlar"
                            value={convertNotes}
                            onChange={(e) => setConvertNotes(e.target.value)}
                            multiline
                            rows={3}
                            placeholder="Sözleşme ile ilgili ek notlar..."
                            fullWidth
                        />
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setConvertModalOpen(false)}>
                        İptal
                    </Button>
                    <Button
                        onClick={handleConvertToContract}
                        variant="contained"
                        color="primary"
                        startIcon={<ContractIcon />}
                    >
                        Sözleşme Oluştur
                    </Button>
                </DialogActions>
            </Dialog>

            {/*  Email Gönderme Modal */}
            {
                quoteForEmail && (
                    <SendEmailModal
                        open={emailModalOpen}
                        onClose={() => {
                            setEmailModalOpen(false);
                            setQuoteForEmail(null);
                        }}
                        quoteId={quoteForEmail.id}
                        quoteNumber={quoteForEmail.quoteNumber}
                        customerEmail={quoteForEmail.customerEmail || ''}
                    />
                )
            }

            {/* Silme Onay Dialogu */}
            <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle color="error.main">
                    Teklifi Sil
                </DialogTitle>
                <DialogContent>
                    {quoteToDelete && (
                        <Box>
                            <Alert severity="warning" sx={{ mb: 2 }}>
                                Bu işlem geri alınamaz!
                            </Alert>

                            <Typography variant="body1" gutterBottom>
                                <strong>{quoteToDelete.quoteNumber}</strong> silinecek. Emin misiniz?
                            </Typography>

                            <Box sx={{ mt: 2, p: 2, bgcolor: 'background.default', borderRadius: 1 }}>
                                <Typography variant="body2" color="text.secondary" gutterBottom>
                                    <strong>Teklif Detayları:</strong>
                                </Typography>
                                <Typography variant="body2">
                                    • Müşteri: {quoteToDelete.customerName}
                                </Typography>
                                <Typography variant="body2">
                                    • Tutar: {formatPrice(quoteToDelete.totalAmount)}
                                </Typography>
                                <Typography variant="body2">
                                    • Tarih: {formatDate(quoteToDelete.quoteDate)}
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
        </Box >
    );
}