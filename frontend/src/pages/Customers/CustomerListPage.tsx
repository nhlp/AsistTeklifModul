import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box, Typography, CircularProgress, Paper, Alert, Table, TableContainer,
    TableHead, TableBody, TableRow, TableCell, IconButton, Button, TextField,
    Pagination, InputAdornment, Chip, Menu, MenuItem, Dialog, DialogTitle,
    DialogContent, DialogActions, Divider, Tooltip, Stack, List, ListItem,
    ListItemText, ListItemIcon, FormControl, InputLabel, Select, Card,
    CardContent, Grid, Collapse, Badge, Snackbar, useTheme, useMediaQuery,
    CardActions
} from '@mui/material';
import {
    Edit as EditIcon, Delete as DeleteIcon, Add as AddIcon, Search as SearchIcon,
    FileDownload as ExportIcon, Print as PrintIcon, MoreVert as MoreIcon,
    FilterList as FilterIcon, Visibility as ViewIcon, AccountCircle, Business,
    Phone, Email, Clear as ClearIcon, ExpandMore, ExpandLess, Refresh as RefreshIcon,

    Sort as SortIcon, Warning
} from '@mui/icons-material';
import { useDebounce } from '../../hooks/useDebounce';
import { exportToCSV, printTable } from '../../utils/exportHelper';
import { formatDateTimeShort } from '../../utils/dateUtils';
import ConvertProspectModal from '../../components/ConvertProspectModal';
import api, { API_BASE_URL } from '../../api/apiClient';
import * as signalR from '@microsoft/signalr'; // YENİ

// --- TİP TANIMLARI ---
interface CustomerCommunication { communicationType: number; commAddress: string; }
interface CustomerAddress { address: string; cityCode?: string; addressTypeCode?: string; countryCode?: string; stateCode?: string; districtCode?: string; }
interface Customer {
    id: string; currAccCode: string | null; currAccDescription: string; customerType: number | string;
    firstName: string | null; lastName: string | null; prospectCode?: string;
    communications: CustomerCommunication[]; createdAt?: string; updatedAt?: string; addresses?: CustomerAddress[];
    isSyncedWithNebim?: boolean; // YENİ
    lastNebimSyncError?: string; // YENİ
}

interface CustomerDetail extends Customer {
    identityNum?: string;
    taxOffice?: string;
    taxNumber?: string;
    mersisNum?: string;
    creditLimit?: number;
    updatedAt?: string;
    addresses?: CustomerAddress[];
}

// --- YARDIMCI FONKSİYONLAR ---
const CustomerTypeMap: Record<string, number> = {
    'ToptanMusteri': 0, 'Bayi': 1, 'KonsinyeBayi': 2,
    'YurtDisiMusteri': 3, 'YurtDisiBayi': 4, 'PerakendeMusteri': 100
};

const getCustomerTypeName = (typeCodeOrName: number | string) => {
    let typeCode = typeCodeOrName;

    // String ise map'ten bul
    if (typeof typeCodeOrName === 'string') {
        typeCode = CustomerTypeMap[typeCodeOrName];
        if (typeCode === undefined && !isNaN(Number(typeCodeOrName))) {
            typeCode = Number(typeCodeOrName);
        }
    }

    switch (typeCode) {
        case 0: return 'Toptan Müşteri'; case 1: return 'Bayi'; case 2: return 'Konsinye Bayi';
        case 3: return 'Yurt Dışı Müşteri'; case 4: return 'Yurt Dışı Bayi'; case 100: return 'Perakende Müşteri';
        default: return 'Bilinmeyen (' + typeCodeOrName + ')';
    }
};

const getCustomerTypeColor = (typeCode: number) => {
    switch (typeCode) {
        case 0: return 'primary'; case 1: return 'secondary'; case 2: return 'warning';
        case 3: return 'info'; case 4: return 'error'; case 100: return 'success';
        default: return 'default';
    }
};

const getStatusName = (c: Customer) => {
    if (c.currAccCode) return "Nebim'de Kayıtlı";
    if (c.lastNebimSyncError) return "Hata (Senk)";
    if (!c.isSyncedWithNebim && !c.currAccCode && !c.prospectCode) return "Nebim'e Gönderiliyor...";
    return 'Müşteri Adayı (Yerel)';
};
const getStatusColor = (c: Customer) => {
    if (c.currAccCode) return 'success';
    if (c.lastNebimSyncError) return 'error';
    if (!c.isSyncedWithNebim && !c.currAccCode && !c.prospectCode) return 'info';
    return 'warning';
};
const getEmail = (comms: CustomerCommunication[]) => comms.find(c => c.communicationType === 3 || String(c.communicationType) === 'EPosta')?.commAddress || '-';
const getPhone = (comms: CustomerCommunication[]) => comms.find(c => [1, 7, 5, 6].includes(Number(c.communicationType)) || ['Telefon', 'OzelMobilTelefonu', 'IsTelefonu', 'IsMobilTelefonu'].includes(String(c.communicationType)))?.commAddress || '-';
const getFullName = (c: Customer) => c.customerType === 100 ? `${c.firstName || ''} ${c.lastName || ''}`.trim() : c.currAccDescription;

// Arama Fonksiyonu
const searchInAllFields = (customer: Customer, searchTerm: string) => {
    const term = searchTerm.toLowerCase();
    const basicFields = [customer.currAccDescription, customer.currAccCode || '', customer.firstName || '', customer.lastName || '', getFullName(customer)];
    const typeStatusFields = [getCustomerTypeName(customer.customerType), getStatusName(customer)];
    const communicationFields = [getEmail(customer.communications), getPhone(customer.communications)];
    return [...basicFields, ...typeStatusFields, ...communicationFields].some(field => field.toLowerCase().includes(term));
};

// Column definitions
const getCustomerColumns = () => [
    { header: 'Kod', accessor: (c: Customer) => c.currAccCode || '-' },
    { header: 'Ad', accessor: (c: Customer) => getFullName(c) },
    { header: 'Tip', accessor: (c: Customer) => getCustomerTypeName(c.customerType) },
    { header: 'Email', accessor: (c: Customer) => getEmail(c.communications) },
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
    const [statusFilter, setStatusFilter] = useState<'all' | 'registered' | 'candidate'>('all');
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

    const [viewLoading, setViewLoading] = useState(false);
    const [customerDetail, setCustomerDetail] = useState<CustomerDetail | null>(null);


    // YENİ: SignalR Integration
    useEffect(() => {
        const hubUrl = API_BASE_URL
            ? `${API_BASE_URL}/hubs/notifications`
            : "/hubs/notifications";

        const connection = new signalR.HubConnectionBuilder()
            .withUrl(hubUrl, {
                withCredentials: true,
                skipNegotiation: true,
                transport: signalR.HttpTransportType.WebSockets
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
    // --- SERVER SIDE STATE ---
    const [totalCount, setTotalCount] = useState(0);

    // Etkili Filters
    useEffect(() => {
        setPage(1);
    }, [debouncedSearchTerm, customerTypeFilter, statusFilter, sortField, sortOrder]);

    // Veri Yükleme
    useEffect(() => {
        fetchCustomers();
        // fetchStats();
    }, [page, rowsPerPage, debouncedSearchTerm, customerTypeFilter, statusFilter, sortField, sortOrder]);

    const fetchCustomers = async () => {
        try {
            setLoading(true); setError(null);

            const params: any = {
                skip: (page - 1) * rowsPerPage,
                take: rowsPerPage,
                customerType: customerTypeFilter === 'all' ? undefined : customerTypeFilter,
                isProspect: statusFilter === 'all' ? undefined : (statusFilter === 'candidate' ? true : false),
                sortField,
                sortOrder
            };

            // Always use Hybrid Search to get both Local and Nebim customers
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
                    <Button variant="outlined" startIcon={<AddIcon />} onClick={() => navigate('/customers/prospects/create')} sx={{ display: { xs: 'none', sm: 'flex' } }}>Müşteri Adayı</Button>
                    <Button variant="contained" startIcon={<AddIcon />} onClick={() => navigate('/customers/create')} sx={{ display: { xs: 'none', sm: 'flex' } }}>Yeni Müşteri</Button>
                    <Button variant="outlined" startIcon={<PrintIcon />} onClick={() => printTable('Müşteri Listesi', customers, getCustomerColumns())} sx={{ display: { xs: 'flex', sm: 'none' }, width: '100%' }}>Yazdır</Button>
                    <IconButton onClick={(e) => setMenuAnchor(e.currentTarget)} sx={{ border: 1, borderColor: 'divider', display: { xs: 'none', sm: 'flex' } }}><MoreIcon /></IconButton>
                    <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
                        <MenuItem onClick={() => {
                            exportToCSV(
                                customers,
                                ['Nebim Kodu', 'Müşteri Adı', 'Müşteri Tipi', 'E-Mail', 'Telefon', 'Durum', 'Oluşturma Tarihi'],
                                (c) => [
                                    c.currAccCode || 'Bekliyor',
                                    `"${getFullName(c)}"`,
                                    getCustomerTypeName(c.customerType),
                                    getEmail(c.communications),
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
                        placeholder="Ara... (ad, tip, durum, e-posta, telefon)"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        InputProps={{
                            startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment>,
                            endAdornment: searchTerm && <IconButton size="small" onClick={() => setSearchTerm('')}><ClearIcon /></IconButton>
                        }}
                        sx={{ flexGrow: 1, width: '100%' }} size="small"
                    />
                    <Button variant="outlined" startIcon={<FilterIcon />} onClick={() => setFiltersExpanded(!filtersExpanded)} fullWidth={isMobile}>
                        Filtreler {(customerTypeFilter !== 'all' || statusFilter !== 'all') && <Badge color="primary" variant="dot" sx={{ ml: 1 }} />}
                    </Button>
                </Box>
                <Collapse in={filtersExpanded}>
                    <Divider sx={{ my: 2 }} />
                    <Grid container spacing={2}>
                        <Grid item xs={12} sm={4}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Müşteri Tipi</InputLabel>
                                <Select value={customerTypeFilter} label="Müşteri Tipi" onChange={(e) => setCustomerTypeFilter(e.target.value as any)}>
                                    <MenuItem value="all">Tümü</MenuItem>
                                    <MenuItem value={0}>Toptan</MenuItem>
                                    <MenuItem value={1}>Bayi</MenuItem>
                                    {/* Diğerleri... */}
                                </Select>
                            </FormControl>
                        </Grid>
                        <Grid item xs={12} sm={4}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Durum</InputLabel>
                                <Select value={statusFilter} label="Durum" onChange={(e) => setStatusFilter(e.target.value as any)}>
                                    <MenuItem value="all">Tümü</MenuItem>
                                    <MenuItem value="registered">Kayıtlı</MenuItem>
                                    <MenuItem value="candidate">Aday</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>
                        <Grid item xs={12} sm={4}>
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
                                            <Chip label={customer.currAccCode || 'Aday'} size="small" color={customer.currAccCode ? 'success' : 'warning'} />
                                            <IconButton size="small" onClick={() => handleViewCustomer(customer)}><ViewIcon fontSize="small" /></IconButton>
                                        </Box>
                                        <Typography variant="subtitle1" fontWeight="bold">{getFullName(customer)}</Typography>
                                        <Typography variant="caption" color="text.secondary">{getCustomerTypeName(customer.customerType)}</Typography>
                                        <Divider sx={{ my: 1 }} />
                                        <Stack spacing={0.5}>
                                            <Box sx={{ display: 'flex', alignItems: 'center' }}><Email sx={{ fontSize: 16, mr: 1, color: 'text.secondary' }} /><Typography variant="body2">{getEmail(customer.communications)}</Typography></Box>
                                            <Box sx={{ display: 'flex', alignItems: 'center' }}><Phone sx={{ fontSize: 16, mr: 1, color: 'text.secondary' }} /><Typography variant="body2">{getPhone(customer.communications)}</Typography></Box>
                                        </Stack>
                                    </CardContent>
                                    <CardActions sx={{ justifyContent: 'flex-end', bgcolor: 'action.hover' }}>
                                        <Button size="small" startIcon={<EditIcon />} onClick={() => navigate(`/customers/edit/${customer.id}`)}>Düzenle</Button>
                                        {!customer.currAccCode && <Button size="small" color="error" startIcon={<DeleteIcon />} onClick={() => { setCustomerToDelete(customer); setDeleteDialogOpen(true); }}>Sil</Button>}
                                    </CardActions>
                                </Card>
                            ))}
                        </Box>
                    ) : (
                        /* MASAÜSTÜ İÇİN TABLO GÖRÜNÜMÜ (ORİJİNAL) */
                        <TableContainer component={Paper}>
                            <Table>
                                <TableHead>
                                    <TableRow sx={{ bgcolor: 'action.hover' }}>
                                        <TableCell sx={{ fontWeight: 'bold', width: 50 }}>#</TableCell>
                                        <TableCell sx={{ fontWeight: 'bold', cursor: 'pointer' }} onClick={() => handleSort('name')}>Ad <SortIcon sx={{ fontSize: 14, verticalAlign: 'middle' }} /></TableCell>
                                        <TableCell sx={{ fontWeight: 'bold' }}>Kod</TableCell>
                                        <TableCell sx={{ fontWeight: 'bold' }}>Tip</TableCell>
                                        <TableCell sx={{ fontWeight: 'bold' }}>İletişim</TableCell>
                                        <TableCell sx={{ fontWeight: 'bold' }}>Durum</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 'bold' }}>İşlemler</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {paginatedCustomers.map((customer) => (
                                        <TableRow key={customer.id} hover>
                                            <TableCell>
                                                <Typography variant="body2" color="text.secondary">
                                                    {(page - 1) * rowsPerPage + paginatedCustomers.indexOf(customer) + 1}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Typography variant="body2" fontWeight="medium">{getFullName(customer)}</Typography>
                                                <Typography variant="caption" color="text.secondary">{formatDateTimeShort(customer.createdAt!)}</Typography>
                                            </TableCell>
                                            <TableCell>{customer.currAccCode || <Chip label="Aday" size="small" color="warning" />}</TableCell>
                                            <TableCell><Chip label={getCustomerTypeName(customer.customerType)} size="small" variant="outlined" /></TableCell>
                                            <TableCell>
                                                <Typography variant="caption" display="block">{getPhone(customer.communications)}</Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Tooltip title={customer.lastNebimSyncError || ""}>
                                                    <Chip
                                                        label={getStatusName(customer)}
                                                        color={getStatusColor(customer) as any}
                                                        size="small"
                                                        icon={!customer.currAccCode && !customer.lastNebimSyncError && !customer.prospectCode ? <CircularProgress size={16} color="inherit" /> : undefined}
                                                    />
                                                </Tooltip>
                                            </TableCell>
                                            <TableCell align="right">
                                                <Tooltip title="Dönüştür">
                                                    <span><IconButton size="small" disabled={!!customer.currAccCode} onClick={() => { setProspectToConvert(customer); setConvertModalOpen(true); }}><Business fontSize="small" /></IconButton></span>
                                                </Tooltip>
                                                <IconButton size="small" onClick={() => handleViewCustomer(customer)}><ViewIcon fontSize="small" /></IconButton>
                                                <IconButton size="small" onClick={() => navigate(`/customers/edit/${customer.id}`)}><EditIcon fontSize="small" /></IconButton>
                                                <IconButton size="small" color="error" disabled={!!customer.currAccCode} onClick={() => { setCustomerToDelete(customer); setDeleteDialogOpen(true); }}><DeleteIcon fontSize="small" /></IconButton>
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

            {/* --- MODALLAR --- */}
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
            <Dialog open={viewModalOpen} onClose={() => setViewModalOpen(false)} maxWidth="md" fullWidth>
                <DialogTitle>Müşteri Detayı</DialogTitle>
                <DialogContent dividers>
                    {viewLoading ? (
                        <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}><CircularProgress /></Box>
                    ) : (customerDetail ? (
                        <Box>
                            <Grid container spacing={2}>
                                <Grid item xs={12} md={6}>
                                    <Typography variant="h6" gutterBottom color="primary">Temel Bilgiler</Typography>
                                    <List dense>
                                        <ListItem><ListItemText primary="Ad/Unvan" secondary={getFullName(customerDetail)} /></ListItem>
                                        <ListItem><ListItemText primary="Kod" secondary={customerDetail.currAccCode || 'Yok (Aday)'} /></ListItem>
                                        <ListItem><ListItemText primary="Tip" secondary={getCustomerTypeName(customerDetail.customerType)} /></ListItem>
                                        <ListItem><ListItemText primary="Durum" secondary={getStatusName(customerDetail)} /></ListItem>
                                        <ListItem><ListItemText primary="Oluşturulma" secondary={customerDetail.createdAt ? formatDateTimeShort(customerDetail.createdAt) : '-'} /></ListItem>
                                    </List>
                                </Grid>
                                <Grid item xs={12} md={6}>
                                    <Typography variant="h6" gutterBottom color="primary">Finansal & Resmi</Typography>
                                    <List dense>
                                        {customerDetail.customerType === 100 ? (
                                            <ListItem><ListItemText primary="TCKN" secondary={customerDetail.identityNum || '-'} /></ListItem>
                                        ) : (
                                            <>
                                                <ListItem><ListItemText primary="Vergi Dairesi" secondary={customerDetail.taxOffice || '-'} /></ListItem>
                                                <ListItem><ListItemText primary="Vergi No" secondary={customerDetail.taxNumber || '-'} /></ListItem>
                                                <ListItem><ListItemText primary="Mersis No" secondary={customerDetail.mersisNum || '-'} /></ListItem>
                                            </>
                                        )}
                                        <ListItem><ListItemText primary="Kredi Limiti" secondary={`${customerDetail.creditLimit || 0} ₺`} /></ListItem>
                                    </List>
                                </Grid>

                                <Grid item xs={12}>
                                    <Divider sx={{ my: 1 }} />
                                    <Typography variant="h6" gutterBottom color="primary" sx={{ mt: 1 }}>İletişim</Typography>
                                    {customerDetail.communications && customerDetail.communications.length > 0 ? (
                                        <Grid container spacing={1}>
                                            {customerDetail.communications.map((c, i) => (
                                                <Grid item xs={12} sm={6} key={i}>
                                                    <Paper variant="outlined" sx={{ p: 1 }}>
                                                        <Typography variant="caption" color="text.secondary">
                                                            {['', 'Telefon', 'Fax', 'E-Posta', 'Ev Tel', 'İş Tel', 'İş Cep', 'Cep'][c.communicationType] || 'Diğer'}
                                                        </Typography>
                                                        <Typography variant="body2">{c.commAddress}</Typography>
                                                    </Paper>
                                                </Grid>
                                            ))}
                                        </Grid>
                                    ) : <Typography variant="body2" color="text.secondary">İletişim bilgisi yok.</Typography>}
                                </Grid>

                                <Grid item xs={12}>
                                    <Divider sx={{ my: 1 }} />
                                    <Typography variant="h6" gutterBottom color="primary" sx={{ mt: 1 }}>Adresler</Typography>
                                    {customerDetail.addresses && customerDetail.addresses.length > 0 ? (
                                        <Grid container spacing={1}>
                                            {customerDetail.addresses.map((a, i) => (
                                                <Grid item xs={12} key={i}>
                                                    <Paper variant="outlined" sx={{ p: 1 }}>
                                                        <Typography variant="subtitle2">
                                                            {{ '1': 'Fatura Adresi', '2': 'Şube Adresi', '3': 'Merkez Ofis' }[a.addressTypeCode || ''] || 'Adres'}
                                                            {a.cityCode && ` - ${a.cityCode}`}
                                                        </Typography>
                                                        <Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>{a.address}</Typography>
                                                    </Paper>
                                                </Grid>
                                            ))}
                                        </Grid>
                                    ) : <Typography variant="body2" color="text.secondary">Adres bilgisi yok.</Typography>}
                                </Grid>
                            </Grid>
                        </Box>
                    ) : <Typography>Veri yüklenemedi.</Typography>)}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setViewModalOpen(false)}>Kapat</Button>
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