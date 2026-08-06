import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box, Typography, CircularProgress, Paper, Alert, Table, TableContainer,
    TableHead, TableBody, TableRow, TableCell, IconButton, Button, TextField,
    Pagination, InputAdornment, Chip, Menu, MenuItem, Dialog, DialogTitle,
    DialogContent, DialogActions, Divider, Tooltip, Stack, List, ListItem,
    ListItemText, ListItemIcon, FormControl, InputLabel, Select, Card,
    CardContent, Grid, Collapse, Badge, Snackbar, useTheme, useMediaQuery,
    CardActions, Checkbox
} from '@mui/material';
import {
    Edit as EditIcon, Delete as DeleteIcon, Add as AddIcon, Search as SearchIcon,
    FileDownload as ExportIcon, Print as PrintIcon, MoreVert as MoreIcon,
    FilterList as FilterIcon, Visibility as ViewIcon, AccountCircle, Business,
    Phone, Email, Clear as ClearIcon, ExpandMore, ExpandLess, Refresh as RefreshIcon,
    CloudDownload as CloudDownloadIcon, Sort as SortIcon, Warning,
    CalendarToday, LocationOn, UploadFile as UploadFileIcon, CloudUpload as CloudUploadIcon
} from '@mui/icons-material';
import CustomerBulkImportModal from './components/CustomerBulkImportModal';
import { useDebounce } from '../../hooks/useDebounce';
import { exportToCSV, printTable } from '../../utils/exportHelper';
import { formatDateTimeShort } from '../../utils/dateUtils';
import ConvertProspectModal from '../../components/ConvertProspectModal';
import api, { API_BASE_URL } from '../../api/apiClient';
import * as signalR from '@microsoft/signalr'; // YENİ

// --- TİP TANIMLARI ---
interface CustomerCommunication { communicationType: number; commAddress: string; }
interface CustomerAddress { address: string; cityCode?: string; addressTypeCode?: string; countryCode?: string; stateCode?: string; districtCode?: string; }
interface CustomerContact { name?: string; role?: string; phone?: string; email?: string; }
interface Customer {
    id: string; currAccCode: string | null; currAccDescription: string; customerType: number | string;
    firstName: string | null; lastName: string | null; prospectCode?: string; email?: string;
    communications: CustomerCommunication[]; createdAt?: string; updatedAt?: string; addresses?: CustomerAddress[];
    isSyncedWithNebim?: boolean;
    lastNebimSyncError?: string;
    surum?: string | null;
}

interface CustomerDetail extends Customer {
    identityNum?: string;
    taxOffice?: string;
    taxNumber?: string;
    mersisNum?: string;
    creditLimit?: number;
    email?: string;
    updatedAt?: string;
    addresses?: CustomerAddress[];
    contacts?: CustomerContact[];
}

// --- YARDIMCI FONKSİYONLAR ---
const CustomerTypeMap: Record<string, number> = {
    'Tedarikci': 1, 'MusteriAdayi': 2,
    'ToptanMusteri': 3, 'PerakendeMusteri': 4, 'Magaza': 5
};

// isLocal: Nebim'e henüz gönderilmemiş kayıtlarda tip etiketine "(Yerel)" ekler —
// içe aktarılan/yeni oluşturulan kayıtların müşteri adayı değil, henüz senkronize
// olmamış bir müşteri olduğunu listede belirgin şekilde göstermek için.
const getCustomerTypeName = (typeCodeOrName: number | string, isLocal: boolean = false) => {
    let typeCode = typeCodeOrName;

    // String ise map'ten bul
    if (typeof typeCodeOrName === 'string') {
        typeCode = CustomerTypeMap[typeCodeOrName];
        if (typeCode === undefined && !isNaN(Number(typeCodeOrName))) {
            typeCode = Number(typeCodeOrName);
        }
    }

    let name: string;
    switch (typeCode) {
        case 1: name = 'Tedarikçi'; break;
        case 2: name = 'Müşteri Adayı'; break;
        case 3: name = 'Toptan Müşteri'; break;
        case 4: name = 'Perakende Müşteri'; break;
        case 5: name = 'Mağaza'; break;
        default: name = 'Bilinmeyen (' + typeCodeOrName + ')';
    }
    return isLocal ? `${name} (Yerel)` : name;
};

const getCustomerTypeColor = (typeCode: number) => {
    switch (typeCode) {
        case 1: return 'warning';  // Tedarikçi
        case 2: return 'secondary'; // Müşteri Adayı
        case 3: return 'primary';   // Toptan Müşteri
        case 4: return 'success';   // Perakende Müşteri
        case 5: return 'info';      // Mağaza
        default: return 'default';
    }
};

// NOT: Bu liste yalnızca gerçek müşterileri gösterir (müşteri adayları /leads sayfasındadır),
// bu yüzden durum metinlerinin hiçbirinde "Aday" ifadesi geçmemeli.
const getStatusName = (c: Customer) => {
    if (c.currAccCode && c.isSyncedWithNebim) return "Nebim'de Kayıtlı";
    if (c.lastNebimSyncError) return "Hata (Senk)";
    if (c.currAccCode) return "Nebim'e Gönderilmedi"; // Excel'den kodla içe aktarılan, henüz gönderilmemiş
    return "Nebim'e Gönderim Bekliyor"; // yeni oluşturuldu ya da adaydan dönüştürüldü, henüz Nebim'e gönderilmedi
};
const getStatusColor = (c: Customer) => {
    if (c.currAccCode && c.isSyncedWithNebim) return 'success';
    if (c.lastNebimSyncError) return 'error';
    if (c.currAccCode) return 'warning';
    return 'info';
};
// Toplu işlemler (Nebim'e gönderme / silme) için seçilebilir mi?
// Nebim ile senkronize edilmiş kayıtlar ne silinebilir ne yeniden gönderilebilir.
const isSelectable = (c: Customer) => !c.isSyncedWithNebim;
const getEmail = (comms: CustomerCommunication[], fallbackEmail?: string) =>
    comms.find(c => c.communicationType === 3 || String(c.communicationType) === 'EPosta')?.commAddress || fallbackEmail || '-';
const getPhone = (comms: CustomerCommunication[]) =>
    comms.find(c => [1, 7, 5, 6].includes(Number(c.communicationType)) || ['Telefon', 'OzelMobilTelefonu', 'IsTelefonu', 'IsMobilTelefonu'].includes(String(c.communicationType)))?.commAddress || '-';
const getFullName = (c: Customer) => c.customerType === 4 ? `${c.firstName || ''} ${c.lastName || ''}`.trim() : c.currAccDescription;

// Arama Fonksiyonu
const searchInAllFields = (customer: Customer, searchTerm: string) => {
    const term = searchTerm.toLowerCase();
    const basicFields = [customer.currAccDescription, customer.currAccCode || '', customer.firstName || '', customer.lastName || '', getFullName(customer)];
    const typeStatusFields = [getCustomerTypeName(customer.customerType), getStatusName(customer)];
    const communicationFields = [getEmail(customer.communications, customer.email), getPhone(customer.communications)];
    return [...basicFields, ...typeStatusFields, ...communicationFields].some(field => field.toLowerCase().includes(term));
};

// Column definitions
const getCustomerColumns = () => [
    { header: 'Kod', accessor: (c: Customer) => c.currAccCode || '-' },
    { header: 'Ad', accessor: (c: Customer) => getFullName(c) },
    { header: 'Tip', accessor: (c: Customer) => getCustomerTypeName(c.customerType) },
    { header: 'Sürüm', accessor: (c: Customer) => c.surum || '-' },
    { header: 'Email', accessor: (c: Customer) => getEmail(c.communications, c.email) },
    { header: 'Tel', accessor: (c: Customer) => getPhone(c.communications) },
    { header: 'Durum', accessor: (c: Customer) => getStatusName(c) }
];

export default function CustomersPage() {
    const navigate = useNavigate();
    const theme = useTheme();
    // Mobilde miyiz? (900px altı tablet/telefon)
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));

    // --- State Tanımları ---
    const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'info' | 'warning' | 'error' }>({ open: false, message: '', severity: 'info' });
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const debouncedSearchTerm = useDebounce(searchTerm, 500);
    const [customerTypeFilter, setCustomerTypeFilter] = useState<number | 'all'>('all');
    const [sortField, setSortField] = useState<'name' | 'type' | 'status' | 'date'>('date');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
    const [page, setPage] = useState(1);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [convertModalOpen, setConvertModalOpen] = useState(false);
    const [prospectToConvert, setProspectToConvert] = useState<Customer | null>(null);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);
    const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
    const [viewModalOpen, setViewModalOpen] = useState(false);
    const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
    const [filtersExpanded, setFiltersExpanded] = useState(false);
    const pollingTimeoutRef = useRef<number | null>(null);
    const [nebimSearchResults, setNebimSearchResults] = useState<Customer[]>([]);
    const [nebimLoading, setNebimLoading] = useState(false);
    const [nebimSearched, setNebimSearched] = useState(false);

    const [viewLoading, setViewLoading] = useState(false);
    const [customerDetail, setCustomerDetail] = useState<CustomerDetail | null>(null);

    // Sabit (sticky) başlığın altta kayan satır yazılarıyla karışmaması için tam opak bir zemin gerekir
    // (Müşteri Adayları sayfasıyla tutarlı görünüm)
    const headerBg = theme.palette.mode === 'dark' ? theme.palette.grey[900] : theme.palette.grey[100];
    const getRowSx = (selected: boolean) =>
        selected ? undefined : { '&:nth-of-type(even)': { bgcolor: 'action.hover' } };

    // YENİ: Toplu içe aktarma ve toplu Nebim gönderimi
    const [importModalOpen, setImportModalOpen] = useState(false);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [bulkSendDialogOpen, setBulkSendDialogOpen] = useState(false);
    const [bulkSending, setBulkSending] = useState(false);
    const [bulkDeleteDialogOpen, setBulkDeleteDialogOpen] = useState(false);
    const [bulkDeleting, setBulkDeleting] = useState(false);


    // YENİ: SignalR Integration
    useEffect(() => {
        const hubUrl = API_BASE_URL
            ? `${API_BASE_URL}/hubs/notifications`
            : "/hubs/notifications";

        const connection = new signalR.HubConnectionBuilder()
            .withUrl(hubUrl, {
                accessTokenFactory: () => localStorage.getItem('access_token') ?? ''
            })
            .withAutomaticReconnect()
            .build();

        connection.start()
            .then(() => console.log("SignalR Connected"))
            .catch(err => console.error("SignalR Connection Error: ", err));

        connection.on("CustomerSynced", (customerId: string, currAccCode: string) => {
            setCustomers(prev => prev.map(c =>
                c.id === customerId
                    ? { ...c, currAccCode, isSyncedWithNebim: true, lastNebimSyncError: undefined }
                    : c
            ));
            setSnackbar({ open: true, message: `Müşteri başarıyla Nebim'e aktarıldı (Kod: ${currAccCode})`, severity: 'success' });
        });

        connection.on("CustomerSyncFailed", (customerId: string, errorMsg: string) => {
            setCustomers(prev => prev.map(c =>
                c.id === customerId
                    ? { ...c, lastNebimSyncError: errorMsg }
                    : c
            ));
            setSnackbar({ open: true, message: `Nebim aktarım hatası: ${errorMsg}`, severity: 'error' });
        });

        return () => {
            connection.stop();
        };
    }, []);

    // --- Veri Çekme ---
    const [totalCount, setTotalCount] = useState(0);

    useEffect(() => {
        setPage(1);
        setNebimSearchResults([]);
        setNebimSearched(false);
    }, [debouncedSearchTerm, customerTypeFilter, sortField, sortOrder]);

    useEffect(() => {
        fetchCustomers();
    }, [page, rowsPerPage, debouncedSearchTerm, customerTypeFilter, sortField, sortOrder]);

    const fetchCustomers = async () => {
        try {
            setLoading(true); setError(null);

            // Not: müşteri adayları (Leads) bu listede hiçbir zaman gösterilmez —
            // backend (/api/CustomerSearch/hybrid) zaten yalnızca gerçek müşterileri döner.
            const params: any = {
                skip: (page - 1) * rowsPerPage,
                take: rowsPerPage,
                customerType: customerTypeFilter === 'all' ? undefined : customerTypeFilter,
                sortField,
                sortOrder
            };

            if (debouncedSearchTerm.length >= 2) {
                params.search = debouncedSearchTerm;
            }

            const response = await api.get('/api/CustomerSearch/hybrid', { params });

            setCustomers(response.data.customers || []);
            setTotalCount(response.data.totalCount || 0);
        } catch (err: any) {
            setError(err.message || 'Yükleme hatası');
        } finally { setLoading(false); }
    };

    const handleSearchNebim = async () => {
        if (!debouncedSearchTerm || debouncedSearchTerm.length < 2) {
            setSnackbar({ open: true, message: 'Nebim\'de arama için en az 2 karakter girin.', severity: 'warning' });
            return;
        }
        setNebimLoading(true);
        setNebimSearched(true);
        try {
            const response = await api.get('/api/CustomerSearch/nebim', { params: { search: debouncedSearchTerm } });
            setNebimSearchResults(response.data || []);
            if ((response.data || []).length === 0) {
                setSnackbar({ open: true, message: 'Nebim\'de eşleşen kayıt bulunamadı.', severity: 'info' });
            }
        } catch {
            setSnackbar({ open: true, message: 'Nebim\'de arama sırasında hata oluştu.', severity: 'error' });
        } finally {
            setNebimLoading(false);
        }
    };

    // Client-side filtering REMOVED
    // Server-side data used directly
    const paginatedCustomers = customers;

    const totalPages = Math.ceil(totalCount / rowsPerPage);

    // --- Handlerlar ---
    const handleSort = (field: any) => {
        if (sortField === field) setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
        else { setSortField(field); setSortOrder('asc'); }
    };

    const handleDelete = async () => {
        if (!customerToDelete) return;
        try {
            await api.post(`/api/customers/deactivate/${customerToDelete.id}`, {});
            setCustomers(prev => prev.filter(c => c.id !== customerToDelete!.id));
            setDeleteDialogOpen(false); setCustomerToDelete(null);
            setSnackbar({ open: true, message: 'Müşteri silindi.', severity: 'success' });
        } catch (err) { setError('Silme hatası oluştu.'); }
    };

    const handleConvertSuccess = () => {
        setConvertModalOpen(false); setProspectToConvert(null);
        fetchCustomers();
        setSnackbar({ open: true, message: 'Dönüştürme talebi iletildi.', severity: 'success' });
    };

    // YENİ: Satır seçimi
    const toggleSelect = (id: string) => {
        setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
    };
    const selectableOnPage = customers.filter(isSelectable);
    const allSelectedOnPage = selectableOnPage.length > 0 && selectableOnPage.every(c => selectedIds.includes(c.id));
    const toggleSelectAll = () => {
        if (allSelectedOnPage) {
            setSelectedIds(prev => prev.filter(id => !selectableOnPage.some(c => c.id === id)));
        } else {
            setSelectedIds(prev => [...new Set([...prev, ...selectableOnPage.map(c => c.id)])]);
        }
    };

    // YENİ: Seçilenleri Nebim'e gönder
    const handleBulkSendToNebim = async () => {
        setBulkSending(true);
        try {
            const response = await api.post('/api/customers/bulk-send-nebim', { ids: selectedIds });
            const { queued, skippedCount, skipped } = response.data;
            let message = `${queued} müşteri Nebim aktarım kuyruğuna eklendi.`;
            if (skippedCount > 0) {
                message += ` ${skippedCount} kayıt atlandı (${skipped.slice(0, 3).map((s: any) => s.reason).join(' / ')}).`;
            }
            setSnackbar({ open: true, message, severity: queued > 0 ? 'success' : 'warning' });
            setSelectedIds([]);
            setBulkSendDialogOpen(false);
            fetchCustomers();
        } catch (err: any) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Toplu gönderim sırasında hata oluştu.', severity: 'error' });
        } finally {
            setBulkSending(false);
        }
    };

    // YENİ: Seçilenleri toplu sil (soft delete)
    const handleBulkDelete = async () => {
        setBulkDeleting(true);
        try {
            const response = await api.post('/api/customers/bulk-delete', { ids: selectedIds });
            const { deleted, skippedCount, skipped } = response.data;
            let message = `${deleted} müşteri silindi.`;
            if (skippedCount > 0) {
                message += ` ${skippedCount} kayıt atlandı (${skipped.slice(0, 3).map((s: any) => s.reason).join(' / ')}).`;
            }
            setSnackbar({ open: true, message, severity: deleted > 0 ? 'success' : 'warning' });
            setSelectedIds([]);
            setBulkDeleteDialogOpen(false);
            fetchCustomers();
        } catch (err: any) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Toplu silme sırasında hata oluştu.', severity: 'error' });
        } finally {
            setBulkDeleting(false);
        }
    };

    const handleViewCustomer = async (customer: Customer) => {
        setSelectedCustomer(customer);
        setCustomerDetail(null); // Reset previous detail
        setViewModalOpen(true);
        setViewLoading(true);
        try {
            const response = await api.get(`/api/customers/${customer.id}`);
            setCustomerDetail(response.data);
        } catch (error) {
            console.error("Detay yüklenemedi", error);
            // Fallback to basic info if fail
            setCustomerDetail({ ...customer } as CustomerDetail);
        } finally {
            setViewLoading(false);
        }
    };

    if (loading) return <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '400px' }}><CircularProgress /></Box>;

    return (
        <Box sx={{ p: { xs: 2, md: 3 }, overflowX: 'hidden' }}>
            {/* --- HEADER --- */}
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' }, mb: 3, gap: 2 }}>
                <Box>
                    <Typography variant="h4" component="h1" fontWeight="bold">Müşteri Yönetimi</Typography>

                </Box>
                <Stack direction="row" spacing={2} sx={{ width: { xs: '100%', md: 'auto' } }}>
                    {/* <Button variant="outlined" startIcon={<RefreshIcon />} onClick={fetchCustomers} sx={{ display: { xs: 'none', sm: 'flex' } }}>Yenile</Button> */}
                    <Button variant="outlined" color="secondary" startIcon={<UploadFileIcon />} onClick={() => setImportModalOpen(true)} sx={{ display: { xs: 'none', sm: 'flex' } }}>Excel İçe Aktar</Button>
                    {/* <Button variant="outlined" startIcon={<AddIcon />} onClick={() => navigate('/customers/prospects/create')} sx={{ display: { xs: 'none', sm: 'flex' } }}>Müşteri Adayı</Button> */}
                    <Button variant="contained" startIcon={<AddIcon />} onClick={() => navigate('/customers/create')} sx={{ display: { xs: 'none', sm: 'flex' } }}>Yeni Müşteri</Button>
                    <Button variant="outlined" startIcon={<PrintIcon />} onClick={() => printTable('Müşteri Listesi', customers, getCustomerColumns())} sx={{ display: { xs: 'flex', sm: 'none' }, width: '100%' }}>Yazdır</Button>
                    <IconButton onClick={(e) => setMenuAnchor(e.currentTarget)} sx={{ border: 1, borderColor: 'divider', display: { xs: 'none', sm: 'flex' } }}><MoreIcon /></IconButton>
                    <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
                        <MenuItem onClick={() => {
                            exportToCSV(
                                customers,
                                ['Nebim Kodu', 'Müşteri Adı', 'Müşteri Tipi', 'Sürüm', 'E-Mail', 'Telefon', 'Durum', 'Oluşturma Tarihi'],
                                (c) => [
                                    c.currAccCode || 'Bekliyor',
                                    `"${getFullName(c)}"`,
                                    getCustomerTypeName(c.customerType),
                                    c.surum || '-',
                                    getEmail(c.communications, c.email),
                                    getPhone(c.communications),
                                    getStatusName(c),
                                    c.createdAt ? formatDateTimeShort(c.createdAt) : '-'
                                ],
                                'customers.csv'
                            );
                            setMenuAnchor(null);
                        }}>
                            <ExportIcon sx={{ mr: 1 }} /> Excel'e Aktar (Bu Sayfa)
                        </MenuItem>
                        <MenuItem onClick={() => {
                            printTable('Müşteri Listesi', customers, getCustomerColumns());
                            setMenuAnchor(null);
                        }}>
                            <PrintIcon sx={{ mr: 1 }} /> Yazdır (Bu Sayfa)
                        </MenuItem>
                    </Menu>
                </Stack>
            </Box>

            {/* --- FİLTRELER --- */}
            <Paper sx={{ p: 2, mb: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>
                    <TextField
                        placeholder="Ara... (ad, kod, e-posta, telefon)"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        InputProps={{
                            startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment>,
                            endAdornment: searchTerm && <IconButton size="small" onClick={() => { setSearchTerm(''); setNebimSearchResults([]); setNebimSearched(false); }}><ClearIcon /></IconButton>
                        }}
                        sx={{ flexGrow: 1, width: '100%' }} size="small"
                    />
                    {/* <Button
                        variant="outlined"
                        color="secondary"
                        startIcon={nebimLoading ? <CircularProgress size={16} /> : <CloudDownloadIcon />}
                        onClick={handleSearchNebim}
                        disabled={nebimLoading || debouncedSearchTerm.length < 2}
                        sx={{ whiteSpace: 'nowrap', minWidth: 140 }}
                    >
                        Nebim'de Ara
                    </Button> */}
                    <Button variant="outlined" startIcon={<FilterIcon />} onClick={() => setFiltersExpanded(!filtersExpanded)} fullWidth={isMobile}>
                        Filtreler {customerTypeFilter !== 'all' && <Badge color="primary" variant="dot" sx={{ ml: 1 }} />}
                    </Button>
                </Box>
                <Collapse in={filtersExpanded}>
                    <Divider sx={{ my: 2 }} />
                    <Grid container spacing={2}>
                        <Grid item xs={12} sm={6}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Müşteri Tipi</InputLabel>
                                <Select value={customerTypeFilter} label="Müşteri Tipi" onChange={(e) => setCustomerTypeFilter(e.target.value as any)}>
                                    <MenuItem value="all">Tümü</MenuItem>
                                    <MenuItem value={1}>Tedarikçi</MenuItem>
                                    <MenuItem value={3}>Toptan Müşteri</MenuItem>
                                    <MenuItem value={4}>Perakende Müşteri</MenuItem>
                                    <MenuItem value={5}>Mağaza</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Sırala</InputLabel>
                                <Select value={`${sortField}_${sortOrder}`} label="Sırala" onChange={(e) => { const [f, o] = e.target.value.split('_'); setSortField(f as any); setSortOrder(o as any); }}>
                                    <MenuItem value="date_desc">En Yeni</MenuItem>
                                    <MenuItem value="name_asc">İsim (A-Z)</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>
                    </Grid>
                </Collapse>
                {/* Sonuç Özeti ve Satır Sayısı Seçimi (Geri Geldi) */}
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2 }}>
                    <Typography variant="body2" color="text.secondary">
                        {totalCount} kayıt
                    </Typography>
                    <FormControl size="small" sx={{ minWidth: 100 }}>
                        <Select value={rowsPerPage} onChange={(e) => { setRowsPerPage(Number(e.target.value)); setPage(1); }}>
                            <MenuItem value={10}>10</MenuItem>
                            <MenuItem value={25}>25</MenuItem>
                            <MenuItem value={50}>50</MenuItem>
                        </Select>
                    </FormControl>
                </Box>
            </Paper>

            {/* --- TOPLU NEBİM GÖNDERİM ÇUBUĞU --- */}
            {selectedIds.length > 0 && (
                <Paper sx={{ p: 1.5, mb: 2, display: 'flex', alignItems: 'center', gap: 2, bgcolor: 'primary.50', border: '1px solid', borderColor: 'primary.light' }}>
                    <Typography variant="body2" fontWeight={600} sx={{ flexGrow: 1 }}>
                        {selectedIds.length} müşteri seçildi
                    </Typography>
                    <Button size="small" onClick={() => setSelectedIds([])}>Seçimi Temizle</Button>
                    <Button
                        variant="outlined"
                        color="error"
                        size="small"
                        startIcon={<DeleteIcon />}
                        onClick={() => setBulkDeleteDialogOpen(true)}
                    >
                        Sil ({selectedIds.length})
                    </Button>
                    <Button
                        variant="contained"
                        size="small"
                        startIcon={<CloudUploadIcon />}
                        onClick={() => setBulkSendDialogOpen(true)}
                    >
                        Nebim'e Gönder ({selectedIds.length})
                    </Button>
                </Paper>
            )}

            {/* --- LİSTELEME (TABLO vs KART) --- */}
            {paginatedCustomers.length === 0 ? (
                <Paper sx={{ p: 4, textAlign: 'center' }}><Typography>Kayıt bulunamadı.</Typography></Paper>
            ) : (
                <>
                    {/* MOBİL İÇİN KART GÖRÜNÜMÜ */}
                    {isMobile ? (
                        <Box>
                            {paginatedCustomers.map((customer) => (
                                <Card key={customer.id} sx={{ mb: 2, borderRadius: 2 }} elevation={1}>
                                    <CardContent sx={{ pb: 1 }}>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                                            <Chip label={customer.currAccCode || 'Bekliyor'} size="small" color={customer.currAccCode ? 'success' : 'warning'} />
                                            <IconButton size="small" onClick={() => handleViewCustomer(customer)}><ViewIcon fontSize="small" /></IconButton>
                                        </Box>
                                        <Typography variant="subtitle1" fontWeight="bold">{getFullName(customer)}</Typography>
                                        <Typography variant="caption" color="text.secondary">{getCustomerTypeName(customer.customerType, !customer.isSyncedWithNebim)}</Typography>
                                        <Divider sx={{ my: 1 }} />
                                        <Stack spacing={0.5}>
                                            <Box sx={{ display: 'flex', alignItems: 'center' }}><Email sx={{ fontSize: 16, mr: 1, color: 'text.secondary' }} /><Typography variant="body2">{getEmail(customer.communications, customer.email)}</Typography></Box>
                                            <Box sx={{ display: 'flex', alignItems: 'center' }}><Phone sx={{ fontSize: 16, mr: 1, color: 'text.secondary' }} /><Typography variant="body2">{getPhone(customer.communications)}</Typography></Box>
                                        </Stack>
                                    </CardContent>
                                    <CardActions sx={{ justifyContent: 'flex-end', bgcolor: 'action.hover' }}>
                                        <Button size="small" startIcon={<EditIcon />} onClick={() => navigate(`/customers/edit/${customer.id}`)}>Düzenle</Button>
                                        {!customer.isSyncedWithNebim && <Button size="small" color="error" startIcon={<DeleteIcon />} onClick={() => { setCustomerToDelete(customer); setDeleteDialogOpen(true); }}>Sil</Button>}
                                    </CardActions>
                                </Card>
                            ))}
                        </Box>
                    ) : (
                        /* MASAÜSTÜ İÇİN TABLO GÖRÜNÜMÜ (Müşteri Adayları sayfasıyla tutarlı) */
                        <TableContainer component={Paper} sx={{ maxHeight: '75vh' }}>
                            <Table
                                size="small"
                                stickyHeader
                                sx={{ '& .MuiTableCell-root': { border: '1px solid', borderColor: 'divider' } }}
                            >
                                <TableHead>
                                    <TableRow>
                                        <TableCell padding="checkbox" sx={{ fontWeight: 'bold', bgcolor: headerBg }}>
                                            <Tooltip title="Toplu işlem için seçilebilir olanları seç (Nebim'de kayıtlı olmayanlar)">
                                                <Checkbox
                                                    size="small"
                                                    checked={allSelectedOnPage}
                                                    indeterminate={!allSelectedOnPage && selectableOnPage.some(c => selectedIds.includes(c.id))}
                                                    onChange={toggleSelectAll}
                                                    disabled={selectableOnPage.length === 0}
                                                />
                                            </Tooltip>
                                        </TableCell>
                                        <TableCell sx={{ fontWeight: 'bold', width: 50, bgcolor: headerBg }}>#</TableCell>
                                        <TableCell sx={{ fontWeight: 'bold', cursor: 'pointer', bgcolor: headerBg }} onClick={() => handleSort('name')}>Ad <SortIcon sx={{ fontSize: 14, verticalAlign: 'middle' }} /></TableCell>
                                        <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>Kod</TableCell>
                                        <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>Tip</TableCell>
                                        <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>Sürüm</TableCell>
                                        <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>İletişim</TableCell>
                                        <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>Durum</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 'bold', bgcolor: headerBg }}>İşlemler</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {paginatedCustomers.map((customer) => (
                                        <TableRow
                                            key={customer.id}
                                            hover
                                            selected={selectedIds.includes(customer.id)}
                                            sx={getRowSx(selectedIds.includes(customer.id))}
                                        >
                                            <TableCell padding="checkbox">
                                                <Checkbox
                                                    size="small"
                                                    checked={selectedIds.includes(customer.id)}
                                                    onChange={() => toggleSelect(customer.id)}
                                                    disabled={!isSelectable(customer)}
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Typography variant="body2" color="text.secondary">
                                                    {(page - 1) * rowsPerPage + paginatedCustomers.indexOf(customer) + 1}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Typography variant="body2" fontWeight="medium">{getFullName(customer)}</Typography>
                                                <Typography variant="caption" color="text.secondary">{formatDateTimeShort(customer.createdAt!)}</Typography>
                                            </TableCell>
                                            <TableCell>{customer.currAccCode || <Chip label="Bekliyor" size="small" color="warning" />}</TableCell>
                                            <TableCell><Chip label={getCustomerTypeName(customer.customerType, !customer.isSyncedWithNebim)} size="small" variant="outlined" color={customer.isSyncedWithNebim ? 'default' : 'info'} /></TableCell>
                                            <TableCell>
                                                <Typography variant="body2">{customer.surum || '-'}</Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Typography variant="caption" display="block">{getPhone(customer.communications)}</Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Tooltip title={customer.lastNebimSyncError || ""}>
                                                    <Chip
                                                        label={getStatusName(customer)}
                                                        color={getStatusColor(customer) as any}
                                                        size="small"
                                                        icon={!customer.currAccCode && !customer.lastNebimSyncError ? <CircularProgress size={16} color="inherit" /> : undefined}
                                                    />
                                                </Tooltip>
                                            </TableCell>
                                            <TableCell align="right">
                                                <Tooltip title="Dönüştür">
                                                    <span><IconButton size="small" disabled={!!customer.currAccCode} onClick={() => { setProspectToConvert(customer); setConvertModalOpen(true); }}><Business fontSize="small" /></IconButton></span>
                                                </Tooltip>
                                                <IconButton size="small" onClick={() => handleViewCustomer(customer)}><ViewIcon fontSize="small" /></IconButton>
                                                <IconButton size="small" onClick={() => navigate(`/customers/edit/${customer.id}`)}><EditIcon fontSize="small" /></IconButton>
                                                <IconButton size="small" color="error" disabled={!!customer.isSyncedWithNebim} onClick={() => { setCustomerToDelete(customer); setDeleteDialogOpen(true); }}><DeleteIcon fontSize="small" /></IconButton>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    )}

                    {/* Pagination - Ortak */}
                    <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
                        <Pagination count={totalPages} page={page} onChange={(_, p) => setPage(p)} color="primary" showFirstButton showLastButton />
                    </Box>
                </>
            )}

            {/* Nebim Arama Sonuçları */}
            {nebimSearched && nebimSearchResults.length > 0 && (
                <Box sx={{ mt: 4 }}>
                    <Typography variant="h6" fontWeight="bold" sx={{ mb: 2 }}>
                        <CloudDownloadIcon sx={{ mr: 1, verticalAlign: 'middle', color: 'secondary.main' }} />
                        Nebim'de Bulunanlar ({nebimSearchResults.length} kayıt — yerel DB'de olmayan)
                    </Typography>
                    <TableContainer component={Paper} sx={{ border: '2px solid', borderColor: 'secondary.light' }}>
                        <Table size="small">
                            <TableHead>
                                <TableRow sx={{ bgcolor: 'secondary.50' }}>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Nebim Kodu</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Firma Adı</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>E-Posta</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Telefon</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {nebimSearchResults.map((customer, idx) => (
                                    <TableRow key={idx} hover>
                                        <TableCell><Chip label={customer.currAccCode} size="small" color="secondary" /></TableCell>
                                        <TableCell><Typography variant="body2" fontWeight="medium">{getFullName(customer)}</Typography></TableCell>
                                        <TableCell><Typography variant="caption">{getEmail(customer.communications, customer.email)}</Typography></TableCell>
                                        <TableCell><Typography variant="caption">{getPhone(customer.communications)}</Typography></TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Box>
            )}

            {/* --- MODALLAR --- */}
            {/* Excel Toplu İçe Aktarma */}
            <CustomerBulkImportModal
                open={importModalOpen}
                onClose={() => setImportModalOpen(false)}
                onImported={fetchCustomers}
            />

            {/* Toplu Nebim Gönderim Onayı */}
            <Dialog open={bulkSendDialogOpen} onClose={() => !bulkSending && setBulkSendDialogOpen(false)}>
                <DialogTitle>Nebim'e Toplu Gönderim</DialogTitle>
                <DialogContent>
                    <Typography variant="body2" sx={{ mb: 1 }}>
                        Seçilen <b>{selectedIds.length}</b> müşteri Nebim aktarım kuyruğuna eklenecek.
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        Nebim kodu olan kayıtlar Nebim'e <b>kendi kodlarıyla</b> açılır; kodu olmayanlara Nebim yeni kod üretir.
                        Aktarım arka planda çalışır, sonuçlar bildirimlerle listeye yansır.
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setBulkSendDialogOpen(false)} disabled={bulkSending}>İptal</Button>
                    <Button
                        onClick={handleBulkSendToNebim}
                        variant="contained"
                        disabled={bulkSending}
                        startIcon={bulkSending ? <CircularProgress size={16} /> : <CloudUploadIcon />}
                    >
                        Gönder
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Toplu Silme Onayı */}
            <Dialog open={bulkDeleteDialogOpen} onClose={() => !bulkDeleting && setBulkDeleteDialogOpen(false)}>
                <DialogTitle>Toplu Müşteri Silme</DialogTitle>
                <DialogContent>
                    <Typography variant="body2" sx={{ mb: 1 }}>
                        Seçilen <b>{selectedIds.length}</b> müşteri silinecek. Emin misiniz?
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        Nebim ile senkronize edilmiş kayıtlar silinmez, otomatik atlanır.
                        Silinen kayıtların bekleyen Nebim gönderimleri de iptal edilir.
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setBulkDeleteDialogOpen(false)} disabled={bulkDeleting}>İptal</Button>
                    <Button
                        onClick={handleBulkDelete}
                        color="error"
                        variant="contained"
                        disabled={bulkDeleting}
                        startIcon={bulkDeleting ? <CircularProgress size={16} /> : <DeleteIcon />}
                    >
                        Sil
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Silme Onay */}
            <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
                <DialogTitle>Müşteriyi Sil</DialogTitle>
                <DialogContent>"{customerToDelete ? getFullName(customerToDelete) : ''}" silinecek. Emin misiniz?</DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeleteDialogOpen(false)}>İptal</Button>
                    <Button onClick={handleDelete} color="error" variant="contained">Sil</Button>
                </DialogActions>
            </Dialog>

            {/* Detay Görme Modalı */}
            <Dialog
                open={viewModalOpen}
                onClose={() => setViewModalOpen(false)}
                maxWidth="md"
                fullWidth
                PaperProps={{ sx: { borderRadius: 3, overflow: 'hidden' } }}
            >
                {/* ── GRADIENT HEADER ── */}
                <Box sx={{
                    background: 'linear-gradient(135deg, #1565c0 0%, #1e88e5 100%)',
                    px: 3, pt: 2.5, pb: 2.5, position: 'relative'
                }}>
                    <IconButton
                        onClick={() => setViewModalOpen(false)}
                        size="small"
                        sx={{ position: 'absolute', top: 10, right: 10, color: 'rgba(255,255,255,0.65)', '&:hover': { color: 'white', bgcolor: 'rgba(255,255,255,0.12)' } }}
                    >
                        <ClearIcon fontSize="small" />
                    </IconButton>

                    {customerDetail ? (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, pr: 4 }}>
                            {/* Avatar */}
                            <Box sx={{
                                width: 64, height: 64, borderRadius: '50%', flexShrink: 0,
                                background: 'rgba(255,255,255,0.18)',
                                border: '2px solid rgba(255,255,255,0.45)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center'
                            }}>
                                <Typography variant="h5" sx={{ color: 'white', fontWeight: 800, lineHeight: 1 }}>
                                    {getFullName(customerDetail).charAt(0).toUpperCase()}
                                </Typography>
                            </Box>
                            {/* Name + badges */}
                            <Box sx={{ minWidth: 0 }}>
                                <Typography variant="h6" sx={{ color: 'white', fontWeight: 700, lineHeight: 1.25, mb: 0.75 }} noWrap>
                                    {getFullName(customerDetail)}
                                </Typography>
                                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                                    <Chip
                                        label={getCustomerTypeName(customerDetail.customerType, !customerDetail.isSyncedWithNebim)}
                                        size="small"
                                        sx={{ bgcolor: 'rgba(255,255,255,0.16)', color: 'white', border: '1px solid rgba(255,255,255,0.32)', height: 22, fontSize: '0.68rem', fontWeight: 500 }}
                                    />
                                    <Chip
                                        label={customerDetail.currAccCode || (customerDetail as any).prospectCode || 'Kod Yok'}
                                        size="small"
                                        sx={{
                                            bgcolor: customerDetail.currAccCode ? 'rgba(76,175,80,0.8)' : 'rgba(255,152,0,0.8)',
                                            color: 'white', height: 22, fontSize: '0.68rem', fontWeight: 700
                                        }}
                                    />
                                    <Chip
                                        label={getStatusName(customerDetail)}
                                        size="small"
                                        sx={{ bgcolor: 'rgba(255,255,255,0.16)', color: 'white', height: 22, fontSize: '0.68rem' }}
                                    />
                                </Stack>
                            </Box>
                        </Box>
                    ) : (
                        <Typography variant="h6" sx={{ color: 'white', fontWeight: 700 }}>Müşteri Detayı</Typography>
                    )}
                </Box>

                {/* ── CONTENT ── */}
                <DialogContent sx={{ p: 0, bgcolor: '#f5f6f8' }}>
                    {viewLoading ? (
                        <Box sx={{ display: 'flex', justifyContent: 'center', p: 5 }}><CircularProgress /></Box>
                    ) : customerDetail ? (
                        <Box>
                            {/* Info Cards Row */}
                            <Box sx={{ p: 2.5, display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>

                                {/* Sol kart: Firma Bilgileri */}
                                <Box sx={{ flex: 1, bgcolor: 'white', borderRadius: 2, boxShadow: '0 1px 3px rgba(0,0,0,0.08)', overflow: 'hidden' }}>
                                    <Box sx={{ px: 2, py: 1.25, bgcolor: 'rgba(21,101,192,0.06)', borderBottom: '1px solid rgba(21,101,192,0.1)' }}>
                                        <Typography variant="caption" fontWeight={700} color="primary.main" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>
                                            Firma Bilgileri
                                        </Typography>
                                    </Box>
                                    <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.75 }}>
                                        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
                                            <CalendarToday sx={{ fontSize: 15, color: 'text.disabled', mt: 0.2, flexShrink: 0 }} />
                                            <Box>
                                                <Typography variant="caption" color="text.secondary" display="block" sx={{ lineHeight: 1.2, mb: 0.25 }}>Kayıt Tarihi</Typography>
                                                <Typography variant="body2" fontWeight={500}>{customerDetail.createdAt ? formatDateTimeShort(customerDetail.createdAt) : '-'}</Typography>
                                            </Box>
                                        </Box>
                                        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
                                            <Email sx={{ fontSize: 15, color: 'text.disabled', mt: 0.2, flexShrink: 0 }} />
                                            <Box sx={{ minWidth: 0 }}>
                                                <Typography variant="caption" color="text.secondary" display="block" sx={{ lineHeight: 1.2, mb: 0.25 }}>E-Posta</Typography>
                                                <Typography variant="body2" fontWeight={500} sx={{ wordBreak: 'break-all' }}>{getEmail(customerDetail.communications, customerDetail.email)}</Typography>
                                            </Box>
                                        </Box>
                                        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
                                            <Phone sx={{ fontSize: 15, color: 'text.disabled', mt: 0.2, flexShrink: 0 }} />
                                            <Box>
                                                <Typography variant="caption" color="text.secondary" display="block" sx={{ lineHeight: 1.2, mb: 0.25 }}>Telefon</Typography>
                                                <Typography variant="body2" fontWeight={500}>{getPhone(customerDetail.communications)}</Typography>
                                            </Box>
                                        </Box>
                                        {customerDetail.surum && (
                                            <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
                                                <Business sx={{ fontSize: 15, color: 'text.disabled', mt: 0.2, flexShrink: 0 }} />
                                                <Box>
                                                    <Typography variant="caption" color="text.secondary" display="block" sx={{ lineHeight: 1.2, mb: 0.25 }}>Sürüm</Typography>
                                                    <Typography variant="body2" fontWeight={500}>{customerDetail.surum}</Typography>
                                                </Box>
                                            </Box>
                                        )}
                                    </Box>
                                </Box>

                                {/* Sağ kart: Resmi & Finansal */}
                                <Box sx={{ flex: 1, bgcolor: 'white', borderRadius: 2, boxShadow: '0 1px 3px rgba(0,0,0,0.08)', overflow: 'hidden' }}>
                                    <Box sx={{ px: 2, py: 1.25, bgcolor: 'rgba(21,101,192,0.06)', borderBottom: '1px solid rgba(21,101,192,0.1)' }}>
                                        <Typography variant="caption" fontWeight={700} color="primary.main" sx={{ textTransform: 'uppercase', letterSpacing: 1 }}>
                                            Resmi & Finansal
                                        </Typography>
                                    </Box>
                                    <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.75 }}>
                                        {customerDetail.customerType === 4 ? (
                                            <Box>
                                                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.25 }}>TCKN</Typography>
                                                <Typography variant="body2" fontWeight={500} sx={{ fontFamily: 'monospace', letterSpacing: 0.5 }}>{customerDetail.identityNum || '-'}</Typography>
                                            </Box>
                                        ) : (
                                            <>
                                                <Box>
                                                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.25 }}>Vergi Dairesi</Typography>
                                                    <Typography variant="body2" fontWeight={500}>{customerDetail.taxOffice || '-'}</Typography>
                                                </Box>
                                                <Box>
                                                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.25 }}>Vergi Numarası</Typography>
                                                    <Typography variant="body2" fontWeight={500} sx={{ fontFamily: 'monospace', letterSpacing: 0.5 }}>{customerDetail.taxNumber || '-'}</Typography>
                                                </Box>
                                                <Box>
                                                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.25 }}>Mersis No</Typography>
                                                    <Typography variant="body2" fontWeight={500} sx={{ fontFamily: 'monospace', letterSpacing: 0.5 }}>{customerDetail.mersisNum || '-'}</Typography>
                                                </Box>
                                            </>
                                        )}
                                        <Box sx={{ mt: 'auto', pt: 1, borderTop: '1px solid', borderColor: 'divider', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <Typography variant="caption" color="text.secondary">Kredi Limiti</Typography>
                                            <Typography variant="body2" fontWeight={700} color="primary.main" sx={{ fontSize: '0.9rem' }}>
                                                {(customerDetail.creditLimit || 0).toLocaleString('tr-TR')} ₺
                                            </Typography>
                                        </Box>
                                    </Box>
                                </Box>
                            </Box>

                            {/* Adresler */}
                            {customerDetail.addresses && customerDetail.addresses.length > 0 && (
                                <Box sx={{ px: 2.5, pb: 2 }}>
                                    <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1, display: 'block', mb: 1.25 }}>
                                        Adresler
                                    </Typography>
                                    <Grid container spacing={1.5}>
                                        {customerDetail.addresses.map((a, i) => (
                                            <Grid item xs={12} sm={6} key={i}>
                                                <Box sx={{ bgcolor: 'white', borderRadius: 2, boxShadow: '0 1px 3px rgba(0,0,0,0.08)', p: 2, display: 'flex', gap: 1.5 }}>
                                                    <LocationOn sx={{ fontSize: 17, color: 'primary.main', mt: 0.1, flexShrink: 0 }} />
                                                    <Box sx={{ minWidth: 0 }}>
                                                        <Typography variant="caption" fontWeight={700} color="primary.main" display="block" sx={{ mb: 0.25 }}>
                                                            {{ '1': 'Fatura Adresi', '2': 'Şube Adresi', '3': 'Merkez Ofis' }[a.addressTypeCode || ''] || 'Adres'}
                                                            {a.cityCode && <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}> · {a.cityCode}</Box>}
                                                        </Typography>
                                                        <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-line', lineHeight: 1.5 }}>{a.address}</Typography>
                                                    </Box>
                                                </Box>
                                            </Grid>
                                        ))}
                                    </Grid>
                                </Box>
                            )}

                            {/* İletişim Kişileri */}
                            {customerDetail.contacts && customerDetail.contacts.length > 0 && (
                                <Box sx={{ px: 2.5, pb: 2.5 }}>
                                    <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1, display: 'block', mb: 1.25 }}>
                                        İletişim Kişileri
                                    </Typography>
                                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                        {customerDetail.contacts.map((contact, i) => (
                                            <Box key={i} sx={{ bgcolor: 'white', borderRadius: 2, boxShadow: '0 1px 3px rgba(0,0,0,0.08)', p: 2, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                                                <Box sx={{
                                                    width: 38, height: 38, borderRadius: '50%', flexShrink: 0,
                                                    bgcolor: 'rgba(21,101,192,0.1)',
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                                                }}>
                                                    <Typography variant="body2" fontWeight={700} color="primary.main">
                                                        {(contact.name || '?').charAt(0).toUpperCase()}
                                                    </Typography>
                                                </Box>
                                                <Box sx={{ minWidth: 140, flex: 1 }}>
                                                    <Typography variant="body2" fontWeight={600}>{contact.name || '-'}</Typography>
                                                    {contact.role && <Typography variant="caption" color="text.secondary">{contact.role}</Typography>}
                                                </Box>
                                                <Stack direction="row" spacing={2.5} flexWrap="wrap" useFlexGap>
                                                    {contact.phone && (
                                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                            <Phone sx={{ fontSize: 13, color: 'text.disabled' }} />
                                                            <Typography variant="body2" color="text.secondary">{contact.phone}</Typography>
                                                        </Box>
                                                    )}
                                                    {contact.email && (
                                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                            <Email sx={{ fontSize: 13, color: 'text.disabled' }} />
                                                            <Typography variant="body2" color="text.secondary">{contact.email}</Typography>
                                                        </Box>
                                                    )}
                                                </Stack>
                                            </Box>
                                        ))}
                                    </Box>
                                </Box>
                            )}
                        </Box>
                    ) : (
                        <Box sx={{ p: 4 }}><Typography color="text.secondary">Veri yüklenemedi.</Typography></Box>
                    )}
                </DialogContent>

                {/* ── FOOTER ── */}
                <DialogActions sx={{ px: 2.5, py: 1.75, bgcolor: 'white', borderTop: '1px solid', borderColor: 'divider', gap: 1 }}>
                    <Button
                        onClick={() => navigate(`/customers/edit/${customerDetail?.id}`)}
                        variant="outlined"
                        startIcon={<EditIcon />}
                        size="small"
                        disabled={!customerDetail}
                    >
                        Düzenle
                    </Button>
                    <Button onClick={() => setViewModalOpen(false)} variant="contained" size="small" disableElevation>
                        Kapat
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Dönüştürme Modalı */}
            {prospectToConvert && (
                <ConvertProspectModal
                    open={convertModalOpen}
                    onClose={() => setConvertModalOpen(false)}
                    prospectId={prospectToConvert.id}
                    prospectName={getFullName(prospectToConvert)}
                    prospectCode={prospectToConvert.prospectCode}
                    existingAddresses={prospectToConvert.addresses || []}
                    onSuccess={handleConvertSuccess}
                />
            )}

            <Snackbar open={snackbar.open} autoHideDuration={4000} onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}>
                <Alert severity={snackbar.severity}>{snackbar.message}</Alert>
            </Snackbar>
        </Box>
    );
}