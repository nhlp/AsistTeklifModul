// src/pages/Quotes/QuoteListPage.tsx
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box, Typography, CircularProgress, Paper, Alert, Table, TableContainer,
    TableHead, TableBody, TableRow, TableCell, IconButton, Button, TextField,
    Pagination, InputAdornment, Chip, Menu, MenuItem, Dialog, DialogTitle,
    DialogContent, DialogActions, Divider, Tooltip, Stack, FormControl,
    InputLabel, Select, Card, CardContent, Grid, Collapse, Badge, Checkbox,
    Snackbar
} from '@mui/material';
import {
    Edit as EditIcon, Delete as DeleteIcon, Add as AddIcon, Search as SearchIcon,
    FileDownload as ExportIcon, Print as PrintIcon, MoreVert as MoreIcon,
    Visibility as ViewIcon, Clear as ClearIcon, ExpandMore, ExpandLess,
    Refresh as RefreshIcon, Email as EmailIcon, Description as ContractIcon,
    CheckCircle as ApproveIcon, Cancel as RejectIcon, FilterList as FilterIcon,
    Assignment
} from '@mui/icons-material';
import { quoteApi, QuoteListItemDto, QuoteDetailDto, QuoteStatus, getQuoteStatusText, getQuoteStatusColor } from '../../api/quoteApi';
import { contractApi } from '../../api/contractApi'; 
import QuoteStatusChip from '../../components/QuoteStatusChip';
import QuoteDetailModal from './components/QuoteDetailModal'; 
import SendEmailModal from './components/SendEmailModal'; 

// Utility Functions
const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('tr-TR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
};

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

const exportToCSV = (quotes: QuoteListItemDto[], filename: string = 'teklifler.csv') => {
    const headers = ['Teklif No', 'Müşteri Kodu', 'Müşteri Adı', 'Ürün Grubu', 'Model', 'Tarih', 'Tutar', 'Para Birimi', 'Durum'];
    const csvContent = [
        headers.join(','),
        ...quotes.map(quote => [
            quote.quoteNumber,
            quote.customerCode,
            `"${quote.customerName}"`,
            `"${quote.productGroupDescription}"`,
            `"${quote.modelDescription}"`,
            formatDate(quote.quoteDate),
            quote.totalAmount.toFixed(2),
            quote.currencyCode,
            getQuoteStatusText(quote.status)
        ].join(','))
    ].join('\n');

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
};

const printTable = (quotes: QuoteListItemDto[]) => {
    const printContent = `
        <html>
        <head>
            <title>Teklif Listesi</title>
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
                <h1>Teklif Listesi</h1>
                <p>Tarih: ${new Date().toLocaleDateString('tr-TR')}</p>
                <p>Toplam: ${quotes.length} teklif</p>
            </div>
            <table>
                <thead>
                    <tr>
                        <th>Teklif No</th>
                        <th>Müşteri</th>
                        <th>Ürün Grubu</th>
                        <th>Model</th>
                        <th>Tarih</th>
                        <th>Tutar</th>
                        <th>Durum</th>
                    </tr>
                </thead>
                <tbody>
                    ${quotes.map(quote => `
                        <tr>
                            <td>${quote.quoteNumber}</td>
                            <td>${quote.customerCode} - ${quote.customerName}</td>
                            <td>${quote.productGroupDescription}</td>
                            <td>${quote.modelDescription}</td>
                            <td>${formatDate(quote.quoteDate)}</td>
                            <td>${quote.totalAmount.toFixed(2)} ${quote.currencyCode}</td>
                            <td>${getQuoteStatusText(quote.status)}</td>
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

export default function QuoteListPage() {
    const navigate = useNavigate();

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
    const [modalLoading, setModalLoading] = useState(false);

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
    const [selectedRows, setSelectedRows] = useState<string[]>([]);

    const stats = useMemo(() => {
        const total = quotes.length;
        const draft = quotes.filter(q => q.status === QuoteStatus.Draft).length;
        const pendingSalesManager = quotes.filter(q => q.status === QuoteStatus.PendingSalesManager).length;
        const pendingOwner = quotes.filter(q => q.status === QuoteStatus.PendingOwner).length;
        const approved = quotes.filter(q => q.status === QuoteStatus.Approved).length;
        const rejected = quotes.filter(q => q.status === QuoteStatus.Rejected).length;
        const converted = quotes.filter(q => q.isConvertedToContract).length;

        return { total, draft, pendingSalesManager, pendingOwner, approved, rejected, converted };
    }, [quotes]);

    useEffect(() => {
        loadQuotes();
    }, []);

    const loadQuotes = async () => {
        try {
            setLoading(true);
            setError(null);

            const response = await quoteApi.search({
                skip: 0,
                take: 1000
            });

            setQuotes(response.quotes || []);
        } catch (err: any) {
            console.error('API hatası:', err);
            setError(`Teklifler yüklenemedi: ${err.response?.data?.message || err.message}`);
        } finally {
            setLoading(false);
        }
    };

    const loadQuoteDetail = async (quoteId: string) => {
        setModalLoading(true);
        try {
            const response = await quoteApi.getById(quoteId);
            setSelectedQuote(response);
            setViewModalOpen(true);
        } catch (err: any) {
            setSnackbar({
                open: true,
                message: 'Teklif detayı yüklenemedi',
                severity: 'error'
            });
        } finally {
            setModalLoading(false);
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

            setQuotes(prev => prev.filter(q => q.id !== quoteToDelete.id));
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

    const filteredAndSortedQuotes = useMemo(() => {
        let filtered = quotes.filter(quote => {
            const matchesSearch = searchTerm === '' ||
                quote.quoteNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                quote.customerCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
                quote.customerName.toLowerCase().includes(searchTerm.toLowerCase());

            const matchesStatus = statusFilter === 'all' || quote.status === statusFilter;

            const matchesConverted = convertedFilter === 'all' ||
                (convertedFilter === 'converted' && quote.isConvertedToContract) ||
                (convertedFilter === 'not_converted' && !quote.isConvertedToContract);

            return matchesSearch && matchesStatus && matchesConverted;
        });

        filtered.sort((a, b) => {
            let comparison = 0;

            switch (sortField) {
                case 'date':
                    comparison = new Date(a.quoteDate).getTime() - new Date(b.quoteDate).getTime();
                    break;
                case 'amount':
                    comparison = a.totalAmount - b.totalAmount;
                    break;
            }

            return sortOrder === 'asc' ? comparison : -comparison;
        });

        return filtered;
    }, [quotes, searchTerm, statusFilter, convertedFilter, sortField, sortOrder]);

    const paginatedQuotes = useMemo(() => {
        const startIndex = (page - 1) * rowsPerPage;
        return filteredAndSortedQuotes.slice(startIndex, startIndex + rowsPerPage);
    }, [filteredAndSortedQuotes, page, rowsPerPage]);

    const totalPages = Math.ceil(filteredAndSortedQuotes.length / rowsPerPage);

    const handleMenuClose = () => setMenuAnchor(null);

    const clearAllFilters = () => {
        setSearchTerm('');
        setStatusFilter('all');
        setConvertedFilter('all');
        setSortField('date');
        setSortOrder('desc');
        setPage(1);
    };

    const handleSelectRow = (quoteId: string) => {
        setSelectedRows(prev =>
            prev.includes(quoteId)
                ? prev.filter(id => id !== quoteId)
                : [...prev, quoteId]
        );
    };

    const handleSelectAll = () => {
        if (selectedRows.length === paginatedQuotes.length) {
            setSelectedRows([]);
        } else {
            setSelectedRows(paginatedQuotes.map(q => q.id));
        }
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
        <Box sx={{ p: 3 }}>
            {/* Header */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                <Box>
                    <Typography variant="h4" component="h1" fontWeight="bold">
                        Teklif Yönetimi
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        Toplam {stats.total} teklif • {stats.approved} onaylandı • {stats.converted} sözleşmeye çevrildi
                    </Typography>
                </Box>
                <Stack direction="row" spacing={2}>
                    <Button
                        variant="outlined"
                        startIcon={<RefreshIcon />}
                        onClick={loadQuotes}
                        disabled={loading}
                    >
                        Yenile
                    </Button>
                    <Button
                        variant="contained"
                        startIcon={<AddIcon />}
                        onClick={() => navigate('/quotes/new')}
                        size="large"
                    >
                        Yeni Teklif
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
                            exportToCSV(filteredAndSortedQuotes);
                            handleMenuClose();
                        }}>
                            <ExportIcon sx={{ mr: 1 }} />
                            Excel'e Aktar ({filteredAndSortedQuotes.length})
                        </MenuItem>
                        <MenuItem onClick={() => {
                            printTable(filteredAndSortedQuotes);
                            handleMenuClose();
                        }}>
                            <PrintIcon sx={{ mr: 1 }} />
                            Yazdır ({filteredAndSortedQuotes.length})
                        </MenuItem>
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

            {/* Filtreler */}
            <Paper sx={{ p: 2, mb: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    <TextField
                        placeholder="Teklif no, müşteri kodu veya adı..."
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
                        {(statusFilter !== 'all' || convertedFilter !== 'all') && (
                            <Badge color="primary" variant="dot" sx={{ ml: 1 }} />
                        )}
                    </Button>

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
                        {filteredAndSortedQuotes.length} teklif bulundu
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
                    <TableContainer component={Paper}>
                        <Table>
                            <TableHead>
                                <TableRow sx={{ backgroundColor: 'grey.50' }}>
                                    <TableCell padding="checkbox">
                                        <Checkbox
                                            checked={selectedRows.length === paginatedQuotes.length && paginatedQuotes.length > 0}
                                            indeterminate={selectedRows.length > 0 && selectedRows.length < paginatedQuotes.length}
                                            onChange={handleSelectAll}
                                        />
                                    </TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Teklif No</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Müşteri</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Ürün Grubu</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Model</TableCell>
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
                                        selected={selectedRows.includes(quote.id)}
                                    >
                                        <TableCell padding="checkbox">
                                            <Checkbox
                                                checked={selectedRows.includes(quote.id)}
                                                onChange={() => handleSelectRow(quote.id)}
                                            />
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
                                                {quote.productGroupDescription}
                                            </Typography>
                                        </TableCell>

                                        <TableCell>
                                            <Typography variant="body2">
                                                {quote.modelDescription}
                                            </Typography>
                                        </TableCell>

                                        <TableCell>
                                            <Typography variant="body2">
                                                {formatDate(quote.quoteDate)}
                                            </Typography>
                                        </TableCell>

                                        <TableCell>
                                            <Typography variant="body2" fontWeight="bold">
                                                {formatPrice(quote.totalAmount)} {quote.currencyCode}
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
                                Gösterilen: {((page - 1) * rowsPerPage) + 1}-{Math.min(page * rowsPerPage, filteredAndSortedQuotes.length)} / {filteredAndSortedQuotes.length}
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

            {/* Quote Detail Modal */}
            {selectedQuote && (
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
                        const quote = quotes.find(q => q.id === quoteId);
                        if (quote) {
                            loadQuoteDetail(quoteId).then(() => {
                                setQuoteForEmail(selectedQuote);
                                setEmailModalOpen(true);
                            });
                        }
                    }}
                />
            )}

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
            {quoteForEmail && (
                <SendEmailModal
                    open={emailModalOpen}
                    onClose={() => {
                        setEmailModalOpen(false);
                        setQuoteForEmail(null);
                    }}
                    quoteId={quoteForEmail.id}
                    quoteNumber={quoteForEmail.quoteNumber}
                    customerEmail=""
                />
            )}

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

                            <Box sx={{ mt: 2, p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
                                <Typography variant="body2" color="text.secondary" gutterBottom>
                                    <strong>Teklif Detayları:</strong>
                                </Typography>
                                <Typography variant="body2">
                                    • Müşteri: {quoteToDelete.customerName}
                                </Typography>
                                <Typography variant="body2">
                                    • Tutar: {formatPrice(quoteToDelete.totalAmount)} {quoteToDelete.currencyCode}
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
        </Box>
    );
}