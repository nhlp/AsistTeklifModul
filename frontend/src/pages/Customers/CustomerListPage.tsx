// src/pages/CustomersListPage.tsx - 
import { useState, useEffect, useMemo,useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    Box, Typography, CircularProgress, Paper, Alert, Table, TableContainer,
    TableHead, TableBody, TableRow, TableCell, IconButton, Button, TextField,
    Pagination, InputAdornment, Chip, Menu, MenuItem, Dialog, DialogTitle,
    DialogContent, DialogActions, Divider, Tooltip, Stack, List, ListItem, 
    ListItemText, ListItemIcon, FormControl, InputLabel, Select, Card,
    CardContent, Grid, Collapse, Badge, Checkbox, FormControlLabel,Snackbar
} from '@mui/material';
import {
    Edit as EditIcon, Delete as DeleteIcon, Add as AddIcon, Search as SearchIcon,
    FileDownload as ExportIcon, Print as PrintIcon, MoreVert as MoreIcon,
    FilterList as FilterIcon, Visibility as ViewIcon, AccountCircle, Business, 
    Phone, Email, Clear as ClearIcon, ExpandMore, ExpandLess, Refresh as RefreshIcon,
    Sort as SortIcon, TableChart as TableIcon,Warning
} from '@mui/icons-material';
import ConvertProspectModal from '../../components/ConvertProspectModal';

interface CustomerCommunication {
    communicationType: number;
    commAddress: string;
}

interface CustomerAddress {
    address: string;
    cityCode?: string;
    addressTypeCode?: string;
    countryCode?: string;
    stateCode?: string;
    districtCode?: string;
}

interface Customer {
    id: string;
    currAccCode: string | null;
    currAccDescription: string;
    customerType: number;
    firstName: string | null;
    lastName: string | null;
    prospectCode?: string;  // ? ile opsiyonel yap
    communications: CustomerCommunication[];
    createdAt?: string;
    updatedAt?: string;
    addresses?: CustomerAddress[];  // string değil, array olmalı
}

// API Client setup
import api from '../../api/apiClient';

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem('access_token');
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

// Utility Functions
const getCustomerTypeName = (typeCode: number) => {
    switch (typeCode) {
        case 0: return 'Toptan Müşteri';
        case 1: return 'Bayi';
        case 2: return 'Konsinye Bayi';
        case 3: return 'Yurt Dışı Müşteri';
        case 4: return 'Yurt Dışı Bayi';
        case 100: return 'Perakende Müşteri';
        default: return 'Bilinmeyen';
    }
};

const getCustomerTypeColor = (typeCode: number) => {
    switch (typeCode) {
        case 0: return 'primary';
        case 1: return 'secondary';
        case 2: return 'warning';
        case 3: return 'info';
        case 4: return 'error';
        case 100: return 'success';
        default: return 'default';
    }
};

const getStatusName = (customer: Customer) => {
    return customer.currAccCode ? "Nebim'de Kayıtlı" : 'Müşteri Adayı (Yerel)';
};

const getStatusColor = (customer: Customer) => {
    return customer.currAccCode ? 'success' : 'warning';
};

const getEmail = (communications: CustomerCommunication[]) => {
    return communications.find(c => c.communicationType === 3)?.commAddress || '-';
};

const getPhone = (communications: CustomerCommunication[]) => {
    const phone = communications.find(c => [1, 7].includes(c.communicationType))?.commAddress;
    return phone || '-';
};

const getFullName = (customer: Customer) => {
    if (customer.customerType === 100) {
        return `${customer.firstName || ''} ${customer.lastName || ''}`.trim();
    }
    return customer.currAccDescription;
};

// Gelişmiş arama fonksiyonu
const searchInAllFields = (customer: Customer, searchTerm: string) => {
    const term = searchTerm.toLowerCase();
    
    // Temel bilgiler
    const basicFields = [
        customer.currAccDescription,
        customer.currAccCode || '',
        customer.firstName || '',
        customer.lastName || '',
        getFullName(customer)
    ];
    
    // Tip ve durum bilgileri
    const typeStatusFields = [
        getCustomerTypeName(customer.customerType),
        getStatusName(customer),
        customer.customerType.toString()
    ];
    
    // İletişim bilgileri
    const communicationFields = [
        getEmail(customer.communications),
        getPhone(customer.communications)
    ];
    
    // Tüm alanları birleştir ve ara
    const allFields = [...basicFields, ...typeStatusFields, ...communicationFields];
    
    return allFields.some(field => 
        field.toLowerCase().includes(term)
    );
};

const exportToCSV = (customers: Customer[], filename: string = 'customers.csv') => {
    const headers = ['Nebim Kodu', 'Müşteri Adı', 'Müşteri Tipi', 'E-Mail', 'Telefon', 'Durum', 'Oluşturma Tarihi'];
    const csvContent = [
        headers.join(','),
        ...customers.map(customer => [
            customer.currAccCode || 'Bekliyor',
            `"${getFullName(customer)}"`,
            getCustomerTypeName(customer.customerType),
            getEmail(customer.communications),
            getPhone(customer.communications),
            getStatusName(customer),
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
        <html>
        <head>
            <title>Müşteri Listesi</title>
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
                <h1>Müşteri Listesi</h1>
                <p>Tarih: ${new Date().toLocaleDateString('tr-TR')}</p>
                <p>Toplam: ${customers.length} müşteri</p>
            </div>
            <div class="summary">
                <strong>Özet:</strong>
           Toptan: ${customers.filter(c => c.customerType === 0).length}, 
           Bayi: ${customers.filter(c => c.customerType === 1).length}, 
           Konsinye: ${customers.filter(c => c.customerType === 2).length},
           Yurt Dışı: ${customers.filter(c => [3,4].includes(c.customerType)).length}, 
           Perakende: ${customers.filter(c => c.customerType === 100).length}
            </div>
            <table>
                <thead>
                    <tr>
                        <th>Nebim Kodu</th>
                        <th>Müşteri Adı</th>
                        <th>Müşteri Tipi</th>
                        <th>E-Mail</th>
                        <th>Telefon</th>
                        <th>Durum</th>
                    </tr>
                </thead>
                <tbody>
                    ${customers.map(customer => `
                        <tr>
                            <td>${customer.currAccCode || 'Bekliyor'}</td>
                            <td>${getFullName(customer)}</td>
                            <td>${getCustomerTypeName(customer.customerType)}</td>
                            <td>${getEmail(customer.communications)}</td>
                            <td>${getPhone(customer.communications)}</td>
                            <td>${getStatusName(customer)}</td>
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

export default function CustomersPage() {
    const location = useLocation();
    const navigate = useNavigate();


    const [snackbar, setSnackbar] = useState<{
        open: boolean;
        message: string;
        severity: 'success' | 'info' | 'warning' | 'error';
    }>({
        open: false,
        message: '',
        severity: 'info'
    });

    const [customers, setCustomers] = useState<Customer[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    
    // Gelişmiş arama ve filtreleme state'leri
    const [searchTerm, setSearchTerm] = useState('');
    const [customerTypeFilter, setCustomerTypeFilter] = useState<number | 'all'>('all');
    const [statusFilter, setStatusFilter] = useState<'all' | 'registered' | 'candidate'>('all');
    const [sortField, setSortField] = useState<'name' | 'type' | 'status' | 'date'>('date');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
    //  Dönüştürme modal state'leri
    const [convertModalOpen, setConvertModalOpen] = useState(false);
    const [prospectToConvert, setProspectToConvert] = useState<Customer | null>(null);
    // UI state'leri
    const [page, setPage] = useState(1);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);
    const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
    const [viewModalOpen, setViewModalOpen] = useState(false);
    const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
    const [filtersExpanded, setFiltersExpanded] = useState(false);
    const [selectedRows, setSelectedRows] = useState<string[]>([]);
    const pollingTimeoutRef = useRef<number | null>(null);
       


    // İstatistikler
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
    
    return { 
        total, registered, candidates, wholesale, dealer, 
        consignmentDealer, internationalCustomer, internationalDealer, retail 
    };
}, [customers]);

  const handleOpenConvertModal = async (customer: Customer) => {
    // Mevcut adresleri çekmek için detay çağrısı (opsiyonel)
    try {
        const response = await api.get(`/api/customers/${customer.id}`);
       const detailedCustomer = response.data;
        setProspectToConvert({
            ...customer,
              addresses: detailedCustomer.addresses || [] 
        });
    } catch(error) {
              console.error('Adres bilgileri alınamadı:', error);
        // Hata durumunda mevcut customer'ı kullan
        setProspectToConvert({
            ...customer,
            addresses: []  // Boş array
        });
    }
    setConvertModalOpen(true);
};

    const handleCloseConvertModal = () => {
        setConvertModalOpen(false);
        setProspectToConvert(null);
    };



    const handleOpenViewModal = (customer: Customer) => {
        setSelectedCustomer(customer);
        setViewModalOpen(true);
    };

    const handleCloseViewModal = () => {
        setViewModalOpen(false);
        setSelectedCustomer(null);
    };

    const fetchCustomers = async () => {
        try {
            setLoading(true);
            setError(null);
            
         
            const response = await api.get('/api/customers');
             // Gelen nesnenin içindeki 'customers' dizisini al ve state'e ata.
            // Eğer 'customers' propertysi yoksa, güvenlik için boş bir dizi ata.
            setCustomers(response.data.customers || []);
        } catch (err: any) {
            console.error('API hatası:', err);
            
            if (err.response?.status === 401) {
                setError('Oturum süreniz dolmuş. Lütfen tekrar giriş yapın.');
            } else if (err.code === 'ERR_NETWORK') {
                setError('Backend sunucusuna bağlanılamıyor. Sunucu çalışıyor mu?');
            } else {
                setError(`Müşteriler yüklenemedi: ${err.response?.statusText || err.message}`);
            }
        } finally {
            setLoading(false);
        }
    };
useEffect(() => {
    fetchCustomers(); // İlk yükleme
    
    // Component unmount olduğunda cleanup
    return () => {
        if (pollingTimeoutRef.current) {
            clearTimeout(pollingTimeoutRef.current);
        }
    };
}, []); // Boş dependency array = sadece mount'ta çalış

    // YENİ: Tek bir müşteriyi arka planda yenile (Polling)
    const pollForNebimCode = async (customerId: string, customerName: string) => {
        const maxAttempts = 10; // 10 deneme = 20 saniye
        const pollInterval = 2000; // 2 saniye

        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            // Bekle
            await new Promise(resolve => {
                pollingTimeoutRef.current = setTimeout(resolve, pollInterval);
            });

            try {
                const response = await api.get(`/api/customers/${customerId}`);
                const updatedCustomer = response.data;

                // Nebim kodunu kontrol et
                if (updatedCustomer.currAccCode && 
                    updatedCustomer.currAccCode !== '⏳ BEKLIYOR' &&
                    !updatedCustomer.isProspect) {
                    
                    // Başarılı! Listeyi güncelle
                    setCustomers(prev => prev.map(c => 
                        c.id === customerId 
                            ? {
                                ...c,
                                currAccCode: updatedCustomer.currAccCode,
                                isProspect: false,
                                prospectCode: undefined
                              }
                            : c
                    ));

                    // Başarı toast'u göster
                    setSnackbar({
                        open: true,
                        message: `✅ ${customerName} için Nebim kodu alındı: ${updatedCustomer.currAccCode}`,
                        severity: 'success'
                    });

                    return; // Polling'i sonlandır
                }
            } catch (error) {
                console.error(`Polling attempt ${attempt + 1} failed:`, error);
                
                // 5. denemeden sonra hata varsa bilgilendir
                if (attempt === 4) {
                    setSnackbar({
                        open: true,
                        message: 'Nebim bağlantısı kontrol ediliyor...',
                        severity: 'warning'
                    });
                }
            }
        }

        // Timeout - 20 saniye sonunda hala kod gelmediyse
        setSnackbar({
            open: true,
            message: `⚠️ ${customerName} için Nebim kodu beklenenden uzun sürüyor. "Yenile" butonunu kullanabilirsiniz.`,
            severity: 'warning'
        });

        // Son çare: Tüm listeyi yenile (opsiyonel)
        // await fetchCustomers();
    };

    // GÜNCELLE: handleConvertSuccess
    const handleConvertSuccess = () => {
        setConvertModalOpen(false);

        if (!prospectToConvert) return;

        const customerName = getFullName(prospectToConvert);
        const customerId = prospectToConvert.id;

        // 1. Optimistic Update - Hemen göster
        setCustomers(prev => prev.map(c => 
            c.id === customerId 
                ? { 
                    ...c, 
                    currAccCode: '⏳ BEKLIYOR', 
                    isProspect: false 
                  }
                : c
        ));

        // 2. Bilgilendirme Toast'u
        setSnackbar({
            open: true,
            message: `🔄 ${customerName} Nebim'e gönderildi. Kod bekleniyor...`,
            severity: 'info'
        });

        // 3. Arka planda polling başlat
        pollForNebimCode(customerId, customerName);

        setProspectToConvert(null);
    };

    // GÜNCELLE: Yenile butonu - loading state ekle
    const [refreshing, setRefreshing] = useState(false);

    const handleRefresh = async () => {
        setRefreshing(true);
        await fetchCustomers();
        setRefreshing(false);
        
        setSnackbar({
            open: true,
            message: '✅ Liste yenilendi',
            severity: 'success'
        });
    };

    // Gelişmiş filtreleme ve sıralama
    const filteredAndSortedCustomers = useMemo(() => {
        let filtered = customers.filter(customer => {
            // Arama filtresi - tüm alanlarda ara
            const matchesSearch = searchTerm === '' || searchInAllFields(customer, searchTerm);

            // Tip filtresi
            const matchesType = customerTypeFilter === 'all' || customer.customerType === customerTypeFilter;

            // Durum filtresi
            const matchesStatus = statusFilter === 'all' || 
                (statusFilter === 'registered' && customer.currAccCode) ||
                (statusFilter === 'candidate' && !customer.currAccCode);

            return matchesSearch && matchesType && matchesStatus;
        });

        // Sıralama
        filtered.sort((a, b) => {
            let comparison = 0;
            
            switch (sortField) {
                case 'name':
                    comparison = getFullName(a).localeCompare(getFullName(b), 'tr');
                    break;
                case 'type':
                    comparison = a.customerType - b.customerType;
                    break;
                case 'status':
                    comparison = (a.currAccCode ? 1 : 0) - (b.currAccCode ? 1 : 0);
                    break;
                case 'date':
                default:
                    if (a.createdAt && b.createdAt) {
                        comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
                    } else {
                        comparison = a.id.localeCompare(b.id);
                    }
                    break;
            }
            
            return sortOrder === 'asc' ? comparison : -comparison;
        });

        return filtered;
    }, [customers, searchTerm, customerTypeFilter, statusFilter, sortField, sortOrder]);

    // Sayfalama
    const paginatedCustomers = useMemo(() => {
        const startIndex = (page - 1) * rowsPerPage;
        return filteredAndSortedCustomers.slice(startIndex, startIndex + rowsPerPage);
    }, [filteredAndSortedCustomers, page, rowsPerPage]);

    const totalPages = Math.ceil(filteredAndSortedCustomers.length / rowsPerPage);

    const handleDelete = async () => {
        if (!customerToDelete) return;

        try {
            await api.post(`/api/customers/deactivate/${customerToDelete.id}`, {});
            setCustomers(prev => prev.filter(c => c.id !== customerToDelete.id));
            setDeleteDialogOpen(false);
            setCustomerToDelete(null);
        } catch (err: any) {
            console.error('Silme hatası:', err);
            const errorMsg = err.response?.data?.message || 'Müşteri silinirken bir hata oluştu.';
            setError(errorMsg);
        }
    };

    const handleMenuClose = () => setMenuAnchor(null);

    const clearAllFilters = () => {
        setSearchTerm('');
        setCustomerTypeFilter('all');
        setStatusFilter('all');
        setSortField('date');
        setSortOrder('desc');
        setPage(1);
    };

    const handleSort = (field: 'name' | 'type' | 'status' | 'date') => {
        if (sortField === field) {
            setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
        } else {
            setSortField(field);
            setSortOrder('asc');
        }
    };

    const handleSelectRow = (customerId: string) => {
        setSelectedRows(prev => 
            prev.includes(customerId) 
                ? prev.filter(id => id !== customerId)
                : [...prev, customerId]
        );
    };

    const handleSelectAll = () => {
        if (selectedRows.length === paginatedCustomers.length) {
            setSelectedRows([]);
        } else {
            setSelectedRows(paginatedCustomers.map(c => c.id));
        }
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
                <CircularProgress />
                <Typography sx={{ ml: 2 }}>Müşteriler yükleniyor...</Typography>
            </Box>
        );
    }

    return (
        <Box sx={{ p: 3 }}>
            {/* Header */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                <Box>
                    <Typography variant="h4" component="h1" fontWeight="bold">
                        Müşteri Yönetimi
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        Toplam {stats.total} müşteri • {stats.registered} kayıtlı • {stats.candidates} aday
                    </Typography>
                </Box>
                <Stack direction="row" spacing={2}>
                    <Button
                        variant="outlined"
                        startIcon={<RefreshIcon />}
                        onClick={fetchCustomers}
                        disabled={loading}
                    >
                        Yenile
                    </Button>
                    <Button
                        variant="contained"
                        startIcon={<AddIcon />}
                        onClick={() => navigate('/customers/create')}
                        size="large"
                    >
                        Yeni Müşteri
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
                            exportToCSV(filteredAndSortedCustomers);
                            handleMenuClose();
                        }}>
                            <ExportIcon sx={{ mr: 1 }} />
                            Excel'e Aktar ({filteredAndSortedCustomers.length})
                        </MenuItem>
                        <MenuItem onClick={() => {
                            printTable(filteredAndSortedCustomers);
                            handleMenuClose();
                        }}>
                            <PrintIcon sx={{ mr: 1 }} />
                            Yazdır ({filteredAndSortedCustomers.length})
                        </MenuItem>
                        {selectedRows.length > 0 && (
                            <MenuItem onClick={() => {
                                const selectedCustomers = customers.filter(c => selectedRows.includes(c.id));
                                exportToCSV(selectedCustomers, 'secili-musteriler.csv');
                                handleMenuClose();
                            }}>
                                <TableIcon sx={{ mr: 1 }} />
                                Seçilenleri Aktar ({selectedRows.length})
                            </MenuItem>
                        )}
                    </Menu>
                </Stack>
            </Box>
 
            {/* Özet İstatistikleri */}
        <Grid container spacing={2} sx={{ mb: 3 }}>
    <Grid item xs={6} sm={4} md={2}>
        <Card>
            <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
                <Typography variant="h5" color="primary" fontWeight="bold">
                    {stats.wholesale}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                    Toptan
                </Typography>
            </CardContent>
        </Card>
    </Grid>
    <Grid item xs={6} sm={4} md={2}>
        <Card>
            <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
                <Typography variant="h5" color="secondary" fontWeight="bold">
                    {stats.dealer}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                    Bayi
                </Typography>
            </CardContent>
        </Card>
    </Grid>
    <Grid item xs={6} sm={4} md={2}>
        <Card>
            <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
                <Typography variant="h5" color="warning.main" fontWeight="bold">
                    {stats.consignmentDealer}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                    Konsinye
                </Typography>
            </CardContent>
        </Card>
    </Grid>
    <Grid item xs={6} sm={4} md={2}>
        <Card>
            <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
                <Typography variant="h5" color="info.main" fontWeight="bold">
                    {stats.internationalCustomer + stats.internationalDealer}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                    Yurt Dışı
                </Typography>
            </CardContent>
        </Card>
    </Grid>
    <Grid item xs={6} sm={4} md={2}>
        <Card>
            <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
                <Typography variant="h5" color="success.main" fontWeight="bold">
                    {stats.retail}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                    Perakende
                </Typography>
            </CardContent>
        </Card>
    </Grid>
    <Grid item xs={6} sm={4} md={2}>
        <Card>
            <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
                <Typography variant="h5" color="error.main" fontWeight="bold">
                    {stats.candidates}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                    Aday
                </Typography>
            </CardContent>
        </Card>
    </Grid>
</Grid>

            {/* Gelişmiş Filtreler */}
            <Paper sx={{ p: 2, mb: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    <TextField
                        placeholder="Tüm alanlarda ara... (ad, tip, durum, e-posta, telefon)"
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
                        {(customerTypeFilter !== 'all' || statusFilter !== 'all') && (
                            <Badge color="primary" variant="dot" sx={{ ml: 1 }} />
                        )}
                    </Button>

                    {(searchTerm || customerTypeFilter !== 'all' || statusFilter !== 'all') && (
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
                                <InputLabel>Müşteri Tipi</InputLabel>
                                <Select
                                    value={customerTypeFilter}
                                    onChange={(e) => setCustomerTypeFilter(e.target.value as any)}
                                    label="Müşteri Tipi"
                                >
                                <MenuItem value={0}>Toptan Müşteri</MenuItem>
                                <MenuItem value={1}>Bayi</MenuItem>
                                <MenuItem value={2}>Konsinye Bayi</MenuItem>
                                <MenuItem value={3}>Yurt Dışı Müşteri</MenuItem>
                                <MenuItem value={4}>Yurt Dışı Bayi</MenuItem>
                                <MenuItem value={100}>Perakende Müşteri</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>
                        
                        <Grid item xs={12} sm={4}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Durum</InputLabel>
                                <Select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value as any)}
                                    label="Durum"
                                >
                                    <MenuItem value="all">Tüm Durumlar</MenuItem>
                                    <MenuItem value="registered">Nebim'de Kayıtlı</MenuItem>
                                    <MenuItem value="candidate">Müşteri Adayı</MenuItem>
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
                                    <MenuItem value="name_asc">Ada Göre (A-Z)</MenuItem>
                                    <MenuItem value="name_desc">Ada Göre (Z-A)</MenuItem>
                                    <MenuItem value="type_asc">Tipe Göre</MenuItem>
                                    <MenuItem value="status_desc">Duruma Göre</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>
                    </Grid>
                </Collapse>

                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2 }}>
                    <Typography variant="body2" color="text.secondary">
                        {filteredAndSortedCustomers.length} müşteri bulundu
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
                    <Button size="small" onClick={fetchCustomers} sx={{ ml: 2 }}>
                        Tekrar Dene
                    </Button>
                </Alert>
            )}

            {/* Tablo */}
            {paginatedCustomers.length === 0 && !error ? (
                <Paper sx={{ p: 6, textAlign: 'center' }}>
                    <Typography variant="h6" color="text.secondary" gutterBottom>
                        {searchTerm || customerTypeFilter !== 'all' || statusFilter !== 'all' 
                            ? 'Arama kriterlerinize uygun müşteri bulunamadı.' 
                            : 'Henüz müşteri bulunmuyor.'}
                    </Typography>
                    {(!searchTerm && customerTypeFilter === 'all' && statusFilter === 'all') && (
                        <Button
                            variant="contained"
                            startIcon={<AddIcon />}
                            onClick={() => navigate('/customers/create')}
                            sx={{ mt: 2 }}
                        >
                            İlk Müşteriyi Ekle
                        </Button>
                    )}
                </Paper>
            ) : (
                <>
                    <TableContainer component={Paper}>
                        <Table>
                            <TableHead>
                                <TableRow sx={{ backgroundColor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.05)' : theme.palette.grey[100]}}>
                                    <TableCell padding="checkbox">
                                        <Checkbox
                                            checked={selectedRows.length === paginatedCustomers.length && paginatedCustomers.length > 0}
                                            indeterminate={selectedRows.length > 0 && selectedRows.length < paginatedCustomers.length}
                                            onChange={handleSelectAll}
                                        />
                                    </TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Nebim Kodu</TableCell>
                                    <TableCell 
                                        sx={{ fontWeight: 'bold', cursor: 'pointer' }}
                                        onClick={() => handleSort('name')}
                                    >
                                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                            Müşteri Adı
                                            <SortIcon sx={{ ml: 1, fontSize: 16 }} />
                                        </Box>
                                    </TableCell>
                                    <TableCell 
                                        sx={{ fontWeight: 'bold', cursor: 'pointer' }}
                                        onClick={() => handleSort('type')}
                                    >
                                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                            Tip
                                            <SortIcon sx={{ ml: 1, fontSize: 16 }} />
                                        </Box>
                                    </TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>İletişim</TableCell>
                                    <TableCell 
                                        sx={{ fontWeight: 'bold', cursor: 'pointer' }}
                                        onClick={() => handleSort('status')}
                                    >
                                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                            Durum
                                            <SortIcon sx={{ ml: 1, fontSize: 16 }} />
                                        </Box>
                                    </TableCell>
                                    <TableCell align="right" sx={{ fontWeight: 'bold' }}>İşlemler</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {paginatedCustomers.map((customer) => (
                                    <TableRow 
                                        key={customer.id} 
                                        hover
                                        selected={selectedRows.includes(customer.id)}
                                                                sx={{
                            //  Prospect satırlarını vurgula
                            bgcolor: !customer.currAccCode ? 'warning.50' : 'inherit'
                        }}
                                    >
                                        <TableCell padding="checkbox">
                                            <Checkbox
                                                checked={selectedRows.includes(customer.id)}
                                                onChange={() => handleSelectRow(customer.id)}
                                            />
                                        </TableCell>
                                        
                                        <TableCell>
                                            {!customer.currAccCode ? (
                                                        <Stack spacing={0.5}>
                                    <Chip 
                                        label="Müşteri Adayı" 
                                        size="small" 
                                        color="warning" 
                                        icon={<Warning />}
                                    />
                                    {/* YENİ: Prospect kodu göster */}
                                    {customer.prospectCode && (
                                        <Typography variant="caption" color="text.secondary">
                                            {customer.prospectCode}
                                        </Typography>
                                    )}
                                </Stack>
                                            ) : (
                                                <Typography variant="body2" fontWeight="bold" color="primary">
                                                    {customer.currAccCode}
                                                </Typography>
                                            )}
                                        </TableCell>
                                        
                                        <TableCell>
                                            <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                                {customer.customerType === 100 ? 
                                                    <AccountCircle sx={{ mr: 1, color: 'text.secondary' }} /> : 
                                                    <Business sx={{ mr: 1, color: 'text.secondary' }} />
                                                }
                                                <Box>
                                                    <Typography variant="body1" fontWeight="medium">
                                                        {getFullName(customer)}
                                                    </Typography>
                                                    {customer.createdAt && (
                                                        <Typography variant="caption" color="text.secondary">
                                                            {new Date(customer.createdAt).toLocaleDateString('tr-TR')}
                                                        </Typography>
                                                    )}
                                                </Box>
                                            </Box>
                                        </TableCell>
                                        
                                        <TableCell>
                                            <Chip
                                                label={getCustomerTypeName(customer.customerType)}
                                                color={getCustomerTypeColor(customer.customerType) as any}
                                                size="small"
                                                variant="outlined"
                                            />
                                        </TableCell>
                                        
                                        <TableCell>
                                            <Stack spacing={0.5}>
                                                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                                    <Email sx={{ mr: 0.5, fontSize: 16, color: 'text.secondary' }} />
                                                    <Typography variant="body2">
                                                        {getEmail(customer.communications)}
                                                    </Typography>
                                                </Box>
                                                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                                    <Phone sx={{ mr: 0.5, fontSize: 16, color: 'text.secondary' }} />
                                                    <Typography variant="body2">
                                                        {getPhone(customer.communications)}
                                                    </Typography>
                                                </Box>
                                            </Stack>
                                        </TableCell>
                                        
                                        <TableCell>
                                            <Chip
                                                label={getStatusName(customer)}
                                                color={getStatusColor(customer) as any}
                                                size="small"
                                                icon={customer.currAccCode ? undefined : <Badge color="warning" variant="dot" />}
                                            />
                                        </TableCell>
                                        
                                        <TableCell align="right">
                                            <Stack direction="row" spacing={1} justifyContent="flex-end">
                                                      {!customer.currAccCode && (
                                    <Tooltip title="Müşteriye Dönüştür">
                                        <IconButton 
                                            size="small" 
                                            color="success"
                                            onClick={() => handleOpenConvertModal(customer)}
                                        >
                                            <Business fontSize="small" />
                                        </IconButton>
                                    </Tooltip>
                                )}
                                                <Tooltip title="Detay Görüntüle">
                                                    <IconButton 
                                                        size="small" 
                                                        color="info" 
                                                        onClick={() => handleOpenViewModal(customer)}
                                                    >
                                                        <ViewIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                                
                                                <Tooltip title="Düzenle">
                                                    <IconButton 
                                                        size="small" 
                                                        color="primary"
                                                        onClick={() => navigate(`/customers/edit/${customer.id}`)}
                                                    >
                                                        <EditIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                                
                                                <Tooltip title={
                                                    customer.currAccCode 
                                                        ? "Nebim'de kayıtlı müşteri silinemez." 
                                                        : "Müşteri Adayını Sil"
                                                }>
                                                    <span>
                                                        <IconButton
                                                            size="small"
                                                            color="error"
                                                            disabled={!!customer.currAccCode} 
                                                            onClick={() => {
                                                                setCustomerToDelete(customer);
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
                                Gösterilen: {((page - 1) * rowsPerPage) + 1}-{Math.min(page * rowsPerPage, filteredAndSortedCustomers.length)} / {filteredAndSortedCustomers.length}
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

            {/* Gelişmiş Müşteri Detay Modalı */}
            <Dialog open={viewModalOpen} onClose={handleCloseViewModal} maxWidth="md" fullWidth>
                <DialogTitle sx={{ pb: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Typography variant="h6">Müşteri Detayları</Typography>
                        {selectedCustomer && (
                            <Chip
                                label={getStatusName(selectedCustomer)}
                                color={getStatusColor(selectedCustomer) as any}
                                size="small"
                            />
                        )}
                    </Box>
                </DialogTitle>
                <DialogContent dividers>
                    {selectedCustomer && (
                        <Grid container spacing={3}>
                            {/* Temel Bilgiler */}
                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                                    Temel Bilgiler
                                </Typography>
                                <List dense>
                                    <ListItem>
                                        <ListItemIcon>
                                            {selectedCustomer.customerType === 100 ? 
                                                <AccountCircle color="primary" /> : 
                                                <Business color="primary" />
                                            }
                                        </ListItemIcon>
                                        <ListItemText 
                                            primary={getFullName(selectedCustomer)}
                                            secondary="Müşteri Adı / Unvanı" 
                                        />
                                    </ListItem>
                                    
                                    {selectedCustomer.currAccCode && (
                                        <ListItem>
                                            <ListItemText 
                                                primary={selectedCustomer.currAccCode}
                                                secondary="Nebim Müşteri Kodu"
                                                sx={{ ml: 5 }}
                                            />
                                        </ListItem>
                                    )}
                                    
                                    <ListItem>
                                        <ListItemText 
                                            primary={
                                                <Chip 
                                                    label={getCustomerTypeName(selectedCustomer.customerType)} 
                                                    color={getCustomerTypeColor(selectedCustomer.customerType) as any}
                                                    size="small"
                                                />
                                            }
                                            secondary="Müşteri Tipi"
                                            sx={{ ml: 5 }}
                                        />
                                    </ListItem>
                                </List>
                            </Grid>

                            {/* İletişim Bilgileri */}
                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                                    İletişim Bilgileri
                                </Typography>
                                <List dense>
                                    <ListItem>
                                        <ListItemIcon>
                                            <Email color="primary" />
                                        </ListItemIcon>
                                        <ListItemText 
                                            primary={getEmail(selectedCustomer.communications)}
                                            secondary="E-Posta Adresi" 
                                        />
                                    </ListItem>
                                    
                                    <ListItem>
                                        <ListItemIcon>
                                            <Phone color="primary" />
                                        </ListItemIcon>
                                        <ListItemText 
                                            primary={getPhone(selectedCustomer.communications)}
                                            secondary="Telefon Numarası" 
                                        />
                                    </ListItem>
                                </List>
                            </Grid>

                            {/* Tüm İletişim Detayları */}
                            {selectedCustomer.communications.length > 0 && (
                                <Grid item xs={12}>
                                    <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                                        Tüm İletişim Kanalları
                                    </Typography>
                                    <TableContainer component={Paper} variant="outlined">
                                        <Table size="small">
                                            <TableHead>
                                                <TableRow>
                                                    <TableCell>Tip</TableCell>
                                                    <TableCell>Adres/Numara</TableCell>
                                                </TableRow>
                                            </TableHead>
                                            <TableBody>
                                                {selectedCustomer.communications.map((comm, index) => (
                                                    <TableRow key={index}>
                                                        <TableCell>
                                                            {comm.communicationType === 1 && 'Telefon'}
                                                            {comm.communicationType === 3 && 'E-Posta'}
                                                            {comm.communicationType === 7 && 'Cep Telefonu'}
                                                            {![1, 3, 7].includes(comm.communicationType) && `Tip ${comm.communicationType}`}
                                                        </TableCell>
                                                        <TableCell>{comm.commAddress}</TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </TableContainer>
                                </Grid>
                            )}

                            {/* Tarih Bilgileri */}
                            <Grid item xs={12}>
                                <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                                    Sistem Bilgileri
                                </Typography>
                                <Grid container spacing={2}>
                                    {selectedCustomer.createdAt && (
                                        <Grid item xs={12} sm={6}>
                                            <Typography variant="body2" color="text.secondary">
                                                Oluşturma Tarihi
                                            </Typography>
                                            <Typography variant="body1">
                                                {new Date(selectedCustomer.createdAt).toLocaleString('tr-TR')}
                                            </Typography>
                                        </Grid>
                                    )}
                                    
                                    {selectedCustomer.updatedAt && (
                                        <Grid item xs={12} sm={6}>
                                            <Typography variant="body2" color="text.secondary">
                                                Son Güncelleme
                                            </Typography>
                                            <Typography variant="body1">
                                                {new Date(selectedCustomer.updatedAt).toLocaleString('tr-TR')}
                                            </Typography>
                                        </Grid>
                                    )}
                                </Grid>
                            </Grid>
                        </Grid>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={handleCloseViewModal}>
                        Kapat
                    </Button>
                            {selectedCustomer && !selectedCustomer.currAccCode && (
            <Button
                variant="outlined"
                color="success"
                startIcon={<Business />}
                onClick={() => {
                    handleCloseViewModal();
                    handleOpenConvertModal(selectedCustomer);
                }}
            >
                Müşteriye Dönüştür
            </Button>
        )}
                    <Button 
                        variant="contained" 
                        onClick={() => {
                            navigate(`/customers/edit/${selectedCustomer?.id}`);
                            handleCloseViewModal();
                        }}
                    >
                        Düzenle
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Gelişmiş Silme Onay Dialogu */}
            <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle color="error.main">
                    ⚠️ Müşteriyi Sil
                </DialogTitle>
                <DialogContent>
                    {customerToDelete && (
                        <Box>
                            <Alert severity="warning" sx={{ mb: 2 }}>
                                Bu işlem geri alınamaz!
                            </Alert>
                            
                            <Typography variant="body1" gutterBottom>
                                <strong>{getFullName(customerToDelete)}</strong> adlı müşteriyi silmek istediğinizden emin misiniz?
                            </Typography>
                            
                            <Box sx={{ mt: 2, p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
                                <Typography variant="body2" color="text.secondary" gutterBottom>
                                    <strong>Müşteri Detayları:</strong>
                                </Typography>
                                <Typography variant="body2">
                                    • Tip: {getCustomerTypeName(customerToDelete.customerType)}
                                </Typography>
                                <Typography variant="body2">
                                    • E-Posta: {getEmail(customerToDelete.communications)}
                                </Typography>
                                <Typography variant="body2">
                                    • Telefon: {getPhone(customerToDelete.communications)}
                                </Typography>
                                {customerToDelete.createdAt && (
                                    <Typography variant="body2">
                                        • Oluşturulma: {new Date(customerToDelete.createdAt).toLocaleDateString('tr-TR')}
                                    </Typography>
                                )}
                            </Box>

                            {customerToDelete.currAccCode && (
                                <Alert severity="error" sx={{ mt: 2 }}>
                                    <Typography variant="body2">
                                        <strong>Uyarı:</strong> Bu müşteri Nebim V3'te kayıtlı (Kod: {customerToDelete.currAccCode}). 
                                        Silme işlemi hem yerel veritabanından hem de Nebim'den kaldıracaktır.
                                    </Typography>
                                </Alert>
                            )}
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
                        {prospectToConvert && (
                <ConvertProspectModal
                   open={convertModalOpen}
    onClose={handleCloseConvertModal}
    prospectId={prospectToConvert.id}
    prospectName={getFullName(prospectToConvert)}
    prospectCode={prospectToConvert.prospectCode}
    existingAddresses={prospectToConvert.addresses || []} 
    onSuccess={handleConvertSuccess}
                />
            )}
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