// src/pages/CustomersListPage.tsx - Profesyonel Versiyon
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box, Typography, CircularProgress, Paper, Alert, Table, TableContainer,
    TableHead, TableBody, TableRow, TableCell, IconButton, Button, TextField,
    Pagination, InputAdornment, Chip, Menu, MenuItem, Dialog, DialogTitle,
    DialogContent, DialogActions, Divider, Tooltip, Stack, List, ListItem, ListItemText, ListItemIcon
} from '@mui/material';
import {
    Edit as EditIcon, Delete as DeleteIcon, Add as AddIcon, Search as SearchIcon,
    FileDownload as ExportIcon, Print as PrintIcon, MoreVert as MoreIcon,
    FilterList as FilterIcon, Visibility as ViewIcon, AccountCircle, Business, Phone, Email
} from '@mui/icons-material';
import axios from 'axios';

interface CustomerCommunication {
    communicationType: number;
    commAddress: string;
}

interface Customer {
    id: string;
    currAccCode: string | null;
    currAccDescription: string;
    customerType: number;
    firstName: string | null;
    lastName: string | null;
    communications: CustomerCommunication[];
    createdAt?: string;
    updatedAt?: string;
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
        case 100: return 'Perakende Müşteri';
        default: return 'Bilinmeyen';
    }
};

const getCustomerTypeColor = (typeCode: number) => {
    switch (typeCode) {
        case 0: return 'primary';
        case 1: return 'secondary';
        case 100: return 'success';
        default: return 'default';
    }
};

const getEmail = (communications: CustomerCommunication[]) => {
    return communications.find(c => c.communicationType === 3)?.commAddress || '-';
};

const getPhone = (communications: CustomerCommunication[]) => {
    const phone = communications.find(c => [1, 7].includes(c.communicationType))?.commAddress;
    return phone || '-';
};

const exportToCSV = (customers: Customer[], filename: string = 'customers.csv') => {
    const headers = ['Nebim Kodu', 'Müşteri Adı', 'Müşteri Tipi', 'E-Mail', 'Telefon', 'Durum'];
    const csvContent = [
        headers.join(','),
        ...customers.map(customer => [
            customer.currAccCode || 'Bekliyor',
            customer.customerType === 100 
                ? `"${customer.firstName} ${customer.lastName}"`.trim()
                : `"${customer.currAccDescription}"`,
            getCustomerTypeName(customer.customerType),
            getEmail(customer.communications),
            getPhone(customer.communications),
            customer.currAccCode ? 'Nebim\'de Kayıtlı' : 'Yerel'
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
                body { font-family: Arial, sans-serif; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                th { background-color: #f5f5f5; font-weight: bold; }
                .header { text-align: center; margin-bottom: 20px; }
            </style>
        </head>
        <body>
            <div class="header">
                <h1>Müşteri Listesi</h1>
                <p>Tarih: ${new Date().toLocaleDateString('tr-TR')}</p>
            </div>
            <table>
                <thead>
                    <tr>
                        <th>Nebim Kodu</th>
                        <th>Müşteri Adı</th>
                        <th>Müşteri Tipi</th>
                        <th>E-Mail</th>
                        <th>Telefon</th>
                    </tr>
                </thead>
                <tbody>
                    ${customers.map(customer => `
                        <tr>
                            <td>${customer.currAccCode || 'Bekliyor'}</td>
                            <td>${customer.customerType === 100 
                                ? `${customer.firstName || ''} ${customer.lastName || ''}`.trim()
                                : customer.currAccDescription
                            }</td>
                            <td>${getCustomerTypeName(customer.customerType)}</td>
                            <td>${getEmail(customer.communications)}</td>
                            <td>${getPhone(customer.communications)}</td>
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
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [customerTypeFilter, setCustomerTypeFilter] = useState<number | null>(null);
    const [page, setPage] = useState(1);
    const [rowsPerPage] = useState(10);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);
    const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);

    const [viewModalOpen, setViewModalOpen] = useState(false);
    const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);


    const navigate = useNavigate();

    const handleOpenViewModal = (customer: Customer) => {
        setSelectedCustomer(customer);
        setViewModalOpen(true);
    };

    const handleCloseViewModal = () => {
        setViewModalOpen(false);
        setSelectedCustomer(null); // Modalı kapatırken seçili müşteriyi temizle
    };

    const fetchCustomers = async () => {
        try {
            setLoading(true);
            setError(null);
            
            const response = await api.get<Customer[]>('/api/customers');
            
            // En son kaydolan en üstte olsun (tarih varsa tarihe göre, yoksa ID'ye göre)
            const sortedCustomers = response.data.sort((a, b) => {
                if (a.createdAt && b.createdAt) {
                    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
                }
                // Tarih yoksa ID'ye göre tersten sırala (yeni ID'ler genelde daha büyük)
                return b.id.localeCompare(a.id);
            });
            
            setCustomers(sortedCustomers);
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
        fetchCustomers();
    }, []);

    // Filtreleme ve Arama
    const filteredCustomers = useMemo(() => {
        return customers.filter(customer => {
            const matchesSearch = searchTerm === '' || 
                customer.currAccDescription.toLowerCase().includes(searchTerm.toLowerCase()) ||
                customer.currAccCode?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                customer.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                customer.lastName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                getEmail(customer.communications).toLowerCase().includes(searchTerm.toLowerCase());

            const matchesType = customerTypeFilter === null || customer.customerType === customerTypeFilter;

            return matchesSearch && matchesType;
        });
    }, [customers, searchTerm, customerTypeFilter]);

    // Sayfalama
    const paginatedCustomers = useMemo(() => {
        const startIndex = (page - 1) * rowsPerPage;
        return filteredCustomers.slice(startIndex, startIndex + rowsPerPage);
    }, [filteredCustomers, page, rowsPerPage]);

    const totalPages = Math.ceil(filteredCustomers.length / rowsPerPage);

    const handleDelete = async () => {
        if (!customerToDelete) return;

			try {
			    await api.post(`/api/customers/deactivate/${customerToDelete.id}`, {});
				
				// Başarılı olunca listeyi güncelle ve bildirim göster
				setCustomers(prev => prev.filter(c => c.id !== customerToDelete.id));
				//enqueueSnackbar('Müşteri başarıyla silindi!', { variant: 'success' });
				
				setDeleteDialogOpen(false);
				setCustomerToDelete(null);
			} catch (err: any) {
				console.error('Silme hatası:', err);
				const errorMsg = err.response?.data?.message || 'Müşteri silinirken bir hata oluştu.';
				//enqueueSnackbar(errorMsg, { variant: 'error' });
				// setError(errorMsg); // State'e de yazabilirsin.
			}
    };

    const handleMenuClose = () => setMenuAnchor(null);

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
                <Typography variant="h4" component="h1" fontWeight="bold">
                    Müşteri Yönetimi
                </Typography>
                <Stack direction="row" spacing={2}>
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
                            exportToCSV(filteredCustomers);
                            handleMenuClose();
                        }}>
                            <ExportIcon sx={{ mr: 1 }} />
                            Excel'e Aktar
                        </MenuItem>
                        <MenuItem onClick={() => {
                            printTable(filteredCustomers);
                            handleMenuClose();
                        }}>
                            <PrintIcon sx={{ mr: 1 }} />
                            Yazdır
                        </MenuItem>
                    </Menu>
                </Stack>
            </Box>

            {/* Filtreler */}
            <Paper sx={{ p: 2, mb: 3 }}>
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems="center">
                    <TextField
                        placeholder="Müşteri ara..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon />
                                </InputAdornment>
                            ),
                        }}
                        sx={{ minWidth: 300 }}
                    />
                    
                    <Button
                        variant={customerTypeFilter === null ? 'outlined' : 'contained'}
                        onClick={() => setCustomerTypeFilter(customerTypeFilter === null ? 0 : null)}
                        size="small"
                    >
                        {customerTypeFilter === null ? 'Tümü' : 'Filtreyi Kaldır'}
                    </Button>
                    
                    <Button
                        variant={customerTypeFilter === 0 ? 'contained' : 'outlined'}
                        onClick={() => setCustomerTypeFilter(customerTypeFilter === 0 ? null : 0)}
                        size="small"
                    >
                        Toptan
                    </Button>
                    
                    <Button
                        variant={customerTypeFilter === 1 ? 'contained' : 'outlined'}
                        onClick={() => setCustomerTypeFilter(customerTypeFilter === 1 ? null : 1)}
                        size="small"
                    >
                        Bayi
                    </Button>
                    
                    <Button
                        variant={customerTypeFilter === 100 ? 'contained' : 'outlined'}
                        onClick={() => setCustomerTypeFilter(customerTypeFilter === 100 ? null : 100)}
                        size="small"
                    >
                        Perakende
                    </Button>
                    
                    <Typography variant="body2" color="text.secondary" sx={{ ml: 'auto' }}>
                        {filteredCustomers.length} müşteri
                    </Typography>
                </Stack>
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
                        {searchTerm || customerTypeFilter !== null ? 'Arama kriterlerinize uygun müşteri bulunamadı.' : 'Henüz müşteri bulunmuyor.'}
                    </Typography>
                    {!searchTerm && customerTypeFilter === null && (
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
                                <TableRow sx={{ backgroundColor: 'grey.50' }}>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Nebim Kodu</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Müşteri Adı</TableCell>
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
                                            <Typography variant="body2" fontWeight={customer.currAccCode ? 'bold' : 'normal'}>
                                                {!customer.currAccCode ? (
                                                    <Chip label="Aday Kodu Bekliyor" size="small" color="info" variant="outlined" />
                                                               ) : (
                                                   <strong>{customer.currAccCode}</strong>
                                               )}
                                            </Typography>
                                        </TableCell>
                                        
                                        <TableCell>
                                            <Typography variant="body1" fontWeight="medium">
                                                {customer.customerType === 100
                                                    ? `${customer.firstName || ''} ${customer.lastName || ''}`.trim()
                                                    : customer.currAccDescription}
                                            </Typography>
                                        </TableCell>
                                        
                                        <TableCell>
                                            <Chip
                                                label={getCustomerTypeName(customer.customerType)}
                                                color={getCustomerTypeColor(customer.customerType) as any}
                                                size="small"
                                            />
                                        </TableCell>
                                        
                                        <TableCell>
                                            <Stack spacing={0.5}>
                                                <Typography variant="body2">
                                                    📧 {getEmail(customer.communications)}
                                                </Typography>
                                                <Typography variant="body2" color="text.secondary">
                                                    📱 {getPhone(customer.communications)}
                                                </Typography>
                                            </Stack>
                                        </TableCell>
                                        
                                     <TableCell>
                                                <Chip
                                                    // currAccCode yoksa "Müşteri Adayı", varsa "Nebim'de Kayıtlı" yazalım
                                                    label={customer.currAccCode ? "Nebim'de Kayıtlı" : 'Müşteri Adayı (Yerel)'}
                                                    color={customer.currAccCode ? 'success' : 'default'}
                                                    size="small"
                                                />
                                            </TableCell>
                                        
                                        <TableCell align="right">
                                            <Stack direction="row" spacing={1} justifyContent="flex-end">
                                                <Tooltip title="Görüntüle">
                                                       <IconButton size="small" color="info" onClick={() => handleOpenViewModal(customer)}>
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
                                                
                                                <Tooltip title={customer.currAccCode ? "Nebim'de kayıtlı müşteri silinemez." : "Müşteri Adayını Sil"}>
                                                  {/* disabled özelliğini dinamik olarak ayarlamak için span ile sarmalıyoruz.
                                                      Bu, disabled butonlarda bile Tooltip'in çalışmasını sağlar.
                                                  */}
                                                  <span>
                                                      <IconButton
                                                          size="small"
                                                          color="error"
                                                          // ANAHTAR KISIM: currAccCode varsa butonu pasif yap!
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
                        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
                            <Pagination
                                count={totalPages}
                                page={page}
                                onChange={(_, newPage) => setPage(newPage)}
                                color="primary"
                                size="large"
                            />
                        </Box>
                    )}
                </>
            )}
{/* Müşteri Detay Görüntüleme Modalı */}
<Dialog open={viewModalOpen} onClose={handleCloseViewModal} maxWidth="sm" fullWidth>
    <DialogTitle>
        Müşteri Detayları
    </DialogTitle>
    <DialogContent dividers>
        {selectedCustomer && (
            <Box>
                <List>
                    <ListItem>
                        <ListItemIcon>
                            {selectedCustomer.customerType === 100 ? <AccountCircle /> : <Business />}
                        </ListItemIcon>
                        <ListItemText 
                            primary={selectedCustomer.customerType === 100 ? `${selectedCustomer.firstName} ${selectedCustomer.lastName}` : selectedCustomer.currAccDescription} 
                            secondary="Müşteri Adı / Unvanı" 
                        />
                    </ListItem>
                    <Divider component="li" />
                    <ListItem>
                        <ListItemIcon><Email /></ListItemIcon>
                        <ListItemText primary={getEmail(selectedCustomer.communications)} secondary="E-Posta" />
                    </ListItem>
                    <Divider component="li" />
                    <ListItem>
                        <ListItemIcon><Phone /></ListItemIcon>
                        <ListItemText primary={getPhone(selectedCustomer.communications)} secondary="Telefon" />
                    </ListItem>
                     <Divider component="li" />
                    <ListItem>
                        <ListItemText 
                            primary={<Chip label={getCustomerTypeName(selectedCustomer.customerType)} color={getCustomerTypeColor(selectedCustomer.customerType) as any} />}
                            secondary="Müşteri Tipi" 
                        />
                    </ListItem>
                </List>
            </Box>
        )}
    </DialogContent>
    <DialogActions>
        <Button onClick={handleCloseViewModal}>Kapat</Button>
        <Button 
            variant="contained" 
            onClick={() => navigate(`/customers/edit/${selectedCustomer?.id}`)}
        >
            Düzenle
        </Button>
    </DialogActions>
</Dialog>

            {/* Delete Confirmation Dialog */}
            <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
                <DialogTitle>Müşteriyi Sil</DialogTitle>
                <DialogContent>
                    <Typography>
                        <strong>{customerToDelete?.currAccDescription}</strong> adlı müşteriyi silmek istediğinizden emin misiniz?
                    </Typography>
                    {customerToDelete?.currAccCode && (
                        <Alert severity="warning" sx={{ mt: 2 }}>
                            Bu müşteri Nebim V3'te kayıtlı (Kod: {customerToDelete.currAccCode}). 
                            Silme işlemi hem yerel veritabanından hem de Nebim'den kaldıracaktır.
                        </Alert>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeleteDialogOpen(false)}>
                        İptal
                    </Button>
                    <Button onClick={handleDelete} color="error" variant="contained">
                        Sil
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}