import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box, Typography, CircularProgress, Paper, Alert, Table, TableContainer,
    TableHead, TableBody, TableRow, TableCell, IconButton, Button, TextField,
    Pagination, InputAdornment, Chip, Menu, MenuItem, Dialog, DialogTitle,
    DialogContent, DialogActions, Divider, Tooltip, Stack, List, ListItem,
    ListItemText, ListItemIcon, FormControl, InputLabel, Select, Card,
    CardContent, Grid, Collapse, Badge, Checkbox, Snackbar, useTheme, useMediaQuery,
    CardActions
} from '@mui/material';
import {
    Edit as EditIcon, Delete as DeleteIcon, Add as AddIcon, Search as SearchIcon,
    FileDownload as ExportIcon, Print as PrintIcon, MoreVert as MoreIcon,
    FilterList as FilterIcon, Visibility as ViewIcon, AccountCircle, Business,
    Phone, Email, Clear as ClearIcon, ExpandMore, ExpandLess, Refresh as RefreshIcon,
    Sort as SortIcon, TableChart as TableIcon, Warning
} from '@mui/icons-material';
import ConvertProspectModal from '../../components/ConvertProspectModal';
import api from '../../api/apiClient';

// --- TİP TANIMLARI ---
interface CustomerCommunication { communicationType: number; commAddress: string; }
interface CustomerAddress { address: string; cityCode?: string; addressTypeCode?: string; countryCode?: string; stateCode?: string; districtCode?: string; }
interface Customer {
    id: string; currAccCode: string | null; currAccDescription: string; customerType: number;
    firstName: string | null; lastName: string | null; prospectCode?: string;
    communications: CustomerCommunication[]; createdAt?: string; updatedAt?: string; addresses?: CustomerAddress[];
}

// --- YARDIMCI FONKSİYONLAR ---
const getCustomerTypeName = (typeCode: number) => {
    switch (typeCode) {
        case 0: return 'Toptan Müşteri'; case 1: return 'Bayi'; case 2: return 'Konsinye Bayi';
        case 3: return 'Yurt Dışı Müşteri'; case 4: return 'Yurt Dışı Bayi'; case 100: return 'Perakende Müşteri';
        default: return 'Bilinmeyen';
    }
};

const getCustomerTypeColor = (typeCode: number) => {
    switch (typeCode) {
        case 0: return 'primary'; case 1: return 'secondary'; case 2: return 'warning';
        case 3: return 'info'; case 4: return 'error'; case 100: return 'success';
        default: return 'default';
    }
};

const getStatusName = (c: Customer) => c.currAccCode ? "Nebim'de Kayıtlı" : 'Müşteri Adayı (Yerel)';
const getStatusColor = (c: Customer) => c.currAccCode ? 'success' : 'warning';
const getEmail = (comms: CustomerCommunication[]) => comms.find(c => c.communicationType === 3)?.commAddress || '-';
const getPhone = (comms: CustomerCommunication[]) => comms.find(c => [1, 7].includes(c.communicationType))?.commAddress || '-';
const getFullName = (c: Customer) => c.customerType === 100 ? `${c.firstName || ''} ${c.lastName || ''}`.trim() : c.currAccDescription;

// Arama Fonksiyonu
const searchInAllFields = (customer: Customer, searchTerm: string) => {
    const term = searchTerm.toLowerCase();
    const basicFields = [customer.currAccDescription, customer.currAccCode || '', customer.firstName || '', customer.lastName || '', getFullName(customer)];
    const typeStatusFields = [getCustomerTypeName(customer.customerType), getStatusName(customer)];
    const communicationFields = [getEmail(customer.communications), getPhone(customer.communications)];
    return [...basicFields, ...typeStatusFields, ...communicationFields].some(field => field.toLowerCase().includes(term));
};

// Export ve Print Fonksiyonları (Geri Getirildi)
const exportToCSV = (customers: Customer[], filename: string = 'customers.csv') => {
    const headers = ['Nebim Kodu', 'Müşteri Adı', 'Müşteri Tipi', 'E-Mail', 'Telefon', 'Durum', 'Oluşturma Tarihi'];
    const csvContent = [
        headers.join(','),
        ...customers.map(customer => [
            customer.currAccCode || 'Bekliyor', `"${getFullName(customer)}"`,
            getCustomerTypeName(customer.customerType), getEmail(customer.communications),
            getPhone(customer.communications), getStatusName(customer),
            customer.createdAt ? new Date(customer.createdAt).toLocaleDateString('tr-TR') : '-'
        ].join(','))
    ].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
};

const printTable = (customers: Customer[]) => {
    const printContent = `
        <html><head><title>Müşteri Listesi</title>
        <style>body{font-family:Arial;font-size:12px}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #ddd;padding:6px;text-align:left}th{background-color:#f5f5f5}</style>
        </head><body><h1 style="text-align:center">Müşteri Listesi</h1>
        <table><thead><tr><th>Kod</th><th>Ad</th><th>Tip</th><th>Email</th><th>Tel</th><th>Durum</th></tr></thead>
        <tbody>${customers.map(c => `<tr><td>${c.currAccCode || '-'}</td><td>${getFullName(c)}</td><td>${getCustomerTypeName(c.customerType)}</td><td>${getEmail(c.communications)}</td><td>${getPhone(c.communications)}</td><td>${getStatusName(c)}</td></tr>`).join('')}</tbody></table></body></html>`;
    const printWindow = window.open('', '_blank');
    if (printWindow) { printWindow.document.write(printContent); printWindow.document.close(); printWindow.print(); }
};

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
    const [selectedRows, setSelectedRows] = useState<string[]>([]);
    const pollingTimeoutRef = useRef<number | null>(null);

    // --- İstatistikler (Senin Kodun) ---
    const stats = useMemo(() => {
        const total = customers.length;
        const registered = customers.filter(c => c.currAccCode).length;
        const candidates = total - registered;
        const wholesale = customers.filter(c => c.customerType === 0).length;
        const dealer = customers.filter(c => c.customerType === 1).length;
        const consignmentDealer = customers.filter(c => c.customerType === 2).length;
        const internationalCustomer = customers.filter(c => c.customerType === 3).length;
        const internationalDealer = customers.filter(c => c.customerType === 4).length;
        const retail = customers.filter(c => c.customerType === 100).length;
        return { total, registered, candidates, wholesale, dealer, consignmentDealer, internationalCustomer, internationalDealer, retail };
    }, [customers]);

    // --- Veri Çekme ---
    const fetchCustomers = async () => {
        try {
            setLoading(true); setError(null);
            const response = await api.get('/api/customers');
            setCustomers(response.data.customers || []);
        } catch (err: any) {
            setError(err.message || 'Yükleme hatası');
        } finally { setLoading(false); }
    };

    useEffect(() => { fetchCustomers(); return () => { if (pollingTimeoutRef.current) clearTimeout(pollingTimeoutRef.current); }; }, []);

    // --- Filtreleme ve Sıralama ---
    const filteredAndSortedCustomers = useMemo(() => {
        let filtered = customers.filter(customer => {
            const matchesSearch = searchTerm === '' || searchInAllFields(customer, searchTerm);
            const matchesType = customerTypeFilter === 'all' || customer.customerType === customerTypeFilter;
            const matchesStatus = statusFilter === 'all' || (statusFilter === 'registered' && customer.currAccCode) || (statusFilter === 'candidate' && !customer.currAccCode);
            return matchesSearch && matchesType && matchesStatus;
        });
        filtered.sort((a, b) => {
            let comparison = 0;
            if (sortField === 'name') comparison = getFullName(a).localeCompare(getFullName(b), 'tr');
            else if (sortField === 'type') comparison = a.customerType - b.customerType;
            else if (sortField === 'status') comparison = (a.currAccCode ? 1 : 0) - (b.currAccCode ? 1 : 0);
            else comparison = new Date(a.createdAt || '').getTime() - new Date(b.createdAt || '').getTime();
            return sortOrder === 'asc' ? comparison : -comparison;
        });
        return filtered;
    }, [customers, searchTerm, customerTypeFilter, statusFilter, sortField, sortOrder]);

    const paginatedCustomers = useMemo(() => {
        const startIndex = (page - 1) * rowsPerPage;
        return filteredAndSortedCustomers.slice(startIndex, startIndex + rowsPerPage);
    }, [filteredAndSortedCustomers, page, rowsPerPage]);

    const totalPages = Math.ceil(filteredAndSortedCustomers.length / rowsPerPage);

    // --- Handlerlar ---
    const handleSort = (field: any) => {
        if (sortField === field) setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
        else { setSortField(field); setSortOrder('asc'); }
    };
    const handleSelectRow = (id: string) => {
        setSelectedRows(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
    };
    const handleSelectAll = () => {
        if (selectedRows.length === paginatedCustomers.length) setSelectedRows([]);
        else setSelectedRows(paginatedCustomers.map(c => c.id));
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

    if (loading) return <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '400px' }}><CircularProgress /></Box>;

    return (
        <Box sx={{ p: { xs: 2, md: 3 } }}>
            {/* --- HEADER --- */}
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' }, mb: 3, gap: 2 }}>
                <Box>
                    <Typography variant="h4" component="h1" fontWeight="bold">Müşteri Yönetimi</Typography>
                    <Typography variant="body2" color="text.secondary">Toplam {stats.total} müşteri • {stats.registered} kayıtlı • {stats.candidates} aday</Typography>
                </Box>
                <Stack direction="row" spacing={2} sx={{ width: { xs: '100%', md: 'auto' } }}>
                    <Button variant="outlined" startIcon={<RefreshIcon />} onClick={fetchCustomers} fullWidth={isMobile}>Yenile</Button>
                    <Button variant="contained" startIcon={<AddIcon />} onClick={() => navigate('/customers/create')} fullWidth={isMobile}>Yeni Müşteri</Button>
                    <IconButton onClick={(e) => setMenuAnchor(e.currentTarget)} sx={{ border: 1, borderColor: 'divider' }}><MoreIcon /></IconButton>
                    <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
                        <MenuItem onClick={() => { exportToCSV(filteredAndSortedCustomers); setMenuAnchor(null); }}><ExportIcon sx={{ mr: 1 }} /> Excel'e Aktar</MenuItem>
                        <MenuItem onClick={() => { printTable(filteredAndSortedCustomers); setMenuAnchor(null); }}><PrintIcon sx={{ mr: 1 }} /> Yazdır</MenuItem>
                    </Menu>
                </Stack>
            </Box>

            {/* --- İSTATİSTİK KARTLARI (GERİ GELDİ) --- */}
            <Grid container spacing={2} sx={{ mb: 3 }}>
                {[
                    { label: 'Toptan', count: stats.wholesale, color: 'primary.main' },
                    { label: 'Bayi', count: stats.dealer, color: 'secondary.main' },
                    { label: 'Konsinye', count: stats.consignmentDealer, color: 'warning.main' },
                    { label: 'Yurt Dışı', count: stats.internationalCustomer + stats.internationalDealer, color: 'info.main' },
                    { label: 'Perakende', count: stats.retail, color: 'success.main' },
                    { label: 'Aday', count: stats.candidates, color: 'error.main' }
                ].map((stat, i) => (
                    // Responsive Grid Ayarı: Mobilde 6 (yan yana 2), Tablette 4 (yan yana 3), PC'de 2 (yan yana 6)
                    <Grid item xs={6} sm={4} md={2} key={i}>
                        <Card>
                            <CardContent sx={{ textAlign: 'center', py: 1.5, '&:last-child': { pb: 1.5 } }}>
                                <Typography variant="h5" sx={{ color: stat.color, fontWeight: 'bold' }}>{stat.count}</Typography>
                                <Typography variant="caption" color="text.secondary">{stat.label}</Typography>
                            </CardContent>
                        </Card>
                    </Grid>
                ))}
            </Grid>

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
                        {filteredAndSortedCustomers.length} kayıt • {selectedRows.length} seçili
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
                                            <IconButton size="small" onClick={() => { setSelectedCustomer(customer); setViewModalOpen(true); }}><ViewIcon fontSize="small" /></IconButton>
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
                                        <TableCell padding="checkbox">
                                            <Checkbox checked={selectedRows.length === paginatedCustomers.length} indeterminate={selectedRows.length > 0 && selectedRows.length < paginatedCustomers.length} onChange={handleSelectAll} />
                                        </TableCell>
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
                                        <TableRow key={customer.id} hover selected={selectedRows.includes(customer.id)}>
                                            <TableCell padding="checkbox"><Checkbox checked={selectedRows.includes(customer.id)} onChange={() => handleSelectRow(customer.id)} /></TableCell>
                                            <TableCell>
                                                <Typography variant="body2" fontWeight="medium">{getFullName(customer)}</Typography>
                                                <Typography variant="caption" color="text.secondary">{new Date(customer.createdAt!).toLocaleDateString('tr-TR')}</Typography>
                                            </TableCell>
                                            <TableCell>{customer.currAccCode || <Chip label="Aday" size="small" color="warning" />}</TableCell>
                                            <TableCell><Chip label={getCustomerTypeName(customer.customerType)} size="small" variant="outlined" /></TableCell>
                                            <TableCell>
                                                <Typography variant="caption" display="block">{getEmail(customer.communications)}</Typography>
                                                <Typography variant="caption" display="block">{getPhone(customer.communications)}</Typography>
                                            </TableCell>
                                            <TableCell><Chip label={getStatusName(customer)} color={getStatusColor(customer) as any} size="small" /></TableCell>
                                            <TableCell align="right">
                                                <Tooltip title="Dönüştür">
                                                    <span><IconButton size="small" disabled={!!customer.currAccCode} onClick={() => { setProspectToConvert(customer); setConvertModalOpen(true); }}><Business fontSize="small" /></IconButton></span>
                                                </Tooltip>
                                                <IconButton size="small" onClick={() => { setSelectedCustomer(customer); setViewModalOpen(true); }}><ViewIcon fontSize="small" /></IconButton>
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

            {/* Detay Görme Modalı (Aynı kalacak) */}
            <Dialog open={viewModalOpen} onClose={() => setViewModalOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Müşteri Detayı</DialogTitle>
                <DialogContent dividers>
                    {selectedCustomer && (
                        <List dense>
                            <ListItem><ListItemText primary="Ad/Unvan" secondary={getFullName(selectedCustomer)} /></ListItem>
                            <ListItem><ListItemText primary="Kod" secondary={selectedCustomer.currAccCode || 'Yok'} /></ListItem>
                            <ListItem><ListItemText primary="Tip" secondary={getCustomerTypeName(selectedCustomer.customerType)} /></ListItem>
                            <Divider sx={{ my: 1 }} />
                            <ListItem><ListItemText primary="Email" secondary={getEmail(selectedCustomer.communications)} /></ListItem>
                            <ListItem><ListItemText primary="Telefon" secondary={getPhone(selectedCustomer.communications)} /></ListItem>
                        </List>
                    )}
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