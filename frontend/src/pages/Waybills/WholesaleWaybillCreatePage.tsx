import React, { useState, useEffect } from 'react';
import {
    Box, Paper, Typography, Grid, TextField, Button, Divider,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    IconButton, FormControl, InputLabel, Select, MenuItem, Alert, CircularProgress,
    Snackbar,
    Avatar
} from '@mui/material';
import { DatePicker, LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { tr } from 'date-fns/locale';
import {
    Delete as DeleteIcon,
    Save as SaveIcon,
    QrCodeScanner as QrCodeIcon,
    LocalShipping as ShippingIcon,
    Business as BusinessIcon
} from '@mui/icons-material';
import CustomerSelect, { Customer } from '../../components/CustomerSelect';
import api from '../../api/apiClient';
import { useNavigate } from 'react-router-dom';
import { toLocalISOString } from '../../utils/dateUtils';

interface WholesaleLine {
    serialNumber: string;
    itemCode?: string;
    itemDescription?: string;
    barcode?: string;
}

interface Address {
    localId: string;
    nebimPostalAddressId: string;
    hasNebimId: boolean;
    address: string;
    addressTypeCode: string;
    cityCode: string;
}

const WholesaleWaybillCreatePage: React.FC = () => {
    const navigate = useNavigate();
    const [submitting, setSubmitting] = useState(false);
    const [resolving, setResolving] = useState(false); // New state for resolving serial

    // Header State
    const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
    const [addresses, setAddresses] = useState<Address[]>([]);
    const [shippingAddressId, setShippingAddressId] = useState<string>('');
    const [billingAddressId, setBillingAddressId] = useState<string>('');

    const [operationDate, setOperationDate] = useState<Date | null>(new Date());
    const [shippingDate, setShippingDate] = useState<Date | null>(new Date());

    const warehouseCode = '1-1-1'; // Fixed Source
    const [description, setDescription] = useState('');

    // Lines State
    const [lines, setLines] = useState<WholesaleLine[]>([]);
    const [currentSerial, setCurrentSerial] = useState('');

    // Snackbar
    const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' | 'warning' }>({
        open: false, message: '', severity: 'success'
    });

    // Fetch Addresses when customer changes
    useEffect(() => {
        if (selectedCustomer?.id) {
            loadAddresses(selectedCustomer.id);
        } else {
            setAddresses([]);
            setShippingAddressId('');
            setBillingAddressId('');
        }
    }, [selectedCustomer]);

    const loadAddresses = async (customerId: string) => {
        try {
            const res = await api.get(`/api/NebimTest/customer/${customerId}/addresses`);
            if (res.data && res.data.addresses) {
                const addrList = res.data.addresses;
                setAddresses(addrList);

                // Normalize addressTypeCode comparison (might be number or string)
                const shipAddr = addrList.find((a: any) => String(a.addressTypeCode) === '2' && a.hasNebimId);
                const billAddr = addrList.find((a: any) => String(a.addressTypeCode) === '1' && a.hasNebimId);
                const defaultAddr = addrList.find((a: any) => a.hasNebimId);

                // Convert to string for consistent comparison
                if (shipAddr) setShippingAddressId(String(shipAddr.nebimPostalAddressId));
                else if (defaultAddr) setShippingAddressId(String(defaultAddr.nebimPostalAddressId));

                if (billAddr) setBillingAddressId(String(billAddr.nebimPostalAddressId));
                else if (defaultAddr) setBillingAddressId(String(defaultAddr.nebimPostalAddressId));
            }
        } catch (err) {
            console.error('Adres yükleme hatası:', err);
            setAddresses([]);
        }
    };

    const handleAddSerial = async () => {
        const serialInput = currentSerial.trim();
        if (!serialInput) return;

        // Check duplicates
        if (lines.some(l => l.serialNumber === serialInput)) {
            setSnackbar({ open: true, message: 'Bu seri numarası zaten listede var!', severity: 'warning' });
            return;
        }

        let searchQuery = serialInput;
        // Frontend GS1-128 Parsing (GTIN Extraction)
        // Format: 01 + 14 digits (GTIN) + other data
        if (serialInput.startsWith('01') && serialInput.length > 16) {
            const gtin14 = serialInput.substring(2, 16); // Extract 14 digits after 01
            // Convert to EAN-13 if starts with 0
            if (gtin14.startsWith('0')) {
                searchQuery = gtin14.substring(1);
            } else {
                searchQuery = gtin14;
            }
        }

        setResolving(true);
        try {
            // Send extracted barcode/GTIN to backend for resolution
            const res = await api.get('/api/Products/resolve-serial', { params: { serial: searchQuery } });

            const product = res.data;
            // Success
            setLines([...lines, {
                serialNumber: serialInput, // Keep original full serial string
                itemCode: product.itemCode,
                itemDescription: product.itemDescription,
                barcode: product.barcode
            }]);

            setSnackbar({ open: true, message: 'Ürün bulundu ve eklendi.', severity: 'success' });
        } catch (err: any) {
            console.error(err);
            // Fail fallback
            setLines([...lines, { serialNumber: serialInput, itemDescription: 'Bilinmeyen Ürün (Manuel)' }]);
            setSnackbar({ open: true, message: 'Ürün bulunamadı, sadece seri no eklendi.', severity: 'warning' });
        } finally {
            setResolving(false);
            setCurrentSerial('');
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleAddSerial();
        }
    };

    const handleRemoveLine = (index: number) => {
        const newLines = [...lines];
        newLines.splice(index, 1);
        setLines(newLines);
    };

    const handleUpdateSerial = (index: number, val: string) => {
        const newLines = [...lines];
        newLines[index].serialNumber = val;
        setLines(newLines);
    };

    const handleSubmit = async () => {
        // Validation
        if (!selectedCustomer) {
            setSnackbar({ open: true, message: 'Müşteri seçiniz', severity: 'error' });
            return;
        }
        if (!shippingAddressId || !billingAddressId) {
            setSnackbar({ open: true, message: 'Adres seçiniz', severity: 'error' });
            return;
        }
        if (lines.length === 0) {
            setSnackbar({ open: true, message: 'Hiç barkod/seri no girmediniz.', severity: 'error' });
            return;
        }

        setSubmitting(true);
        try {
            const whName = "Merkez Depo";

            const payload = {
                customerId: selectedCustomer?.id,
                warehouseCode,
                warehouseName: whName,
                targetWarehouseCode: '', // Hedef depo yok
                targetWarehouseName: '',
                shippingPostalAddressId: shippingAddressId,
                billingPostalAddressId: billingAddressId,
                operationDate: operationDate ? toLocalISOString(operationDate) : toLocalISOString(new Date()),
                shippingDate: shippingDate ? toLocalISOString(shippingDate) : toLocalISOString(new Date()),
                description,
                lines: lines.map(l => ({
                    serialNumber: l.serialNumber,
                    itemCode: l.itemCode,
                    itemDescription: l.itemDescription,
                    barcode: l.barcode
                }))
            };

            const res = await api.post('/api/WholesaleWaybills', payload);
            if (res.data.success) {
                setSnackbar({ open: true, message: `✅ İrsaliye Başarılı! No: ${res.data.shippingNumber}`, severity: 'success' });
                // Reset
                setLines([]);
                setSelectedCustomer(null);
                setDescription('');
            } else {
                setSnackbar({ open: true, message: 'Hata: ' + res.data.message, severity: 'error' });
            }
        } catch (apiErr: any) {
            setSnackbar({
                open: true,
                message: 'Sunucu Hatası: ' + (apiErr.response?.data?.message || apiErr.message),
                severity: 'error'
            });
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={tr}>
            <Box sx={{ p: 3 }}>
                <Typography variant="h4" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <ShippingIcon fontSize="large" color="primary" /> Toptan İrsaliye (Sipariş Bağımsız)
                </Typography>

                <Grid container spacing={3}>
                    {/* LEFT: Header Info */}
                    <Grid item xs={12} md={4}>
                        <Paper sx={{ p: 2, height: '100%' }}>
                            <Typography variant="h6" gutterBottom>1. Sevkiyat Bilgileri</Typography>
                            <Box sx={{ mb: 2 }}>
                                <CustomerSelect
                                    onCustomerSelect={setSelectedCustomer}
                                    initialCustomer={selectedCustomer}
                                />
                            </Box>

                            <Divider sx={{ my: 2 }} />

                            <Typography variant="subtitle2" sx={{ mb: 1 }}>Adres Seçimi</Typography>
                            <FormControl fullWidth size="small" sx={{ mb: 2 }}>
                                <InputLabel>Sevk Adresi</InputLabel>
                                <Select value={shippingAddressId} label="Sevk Adresi" onChange={(e) => setShippingAddressId(e.target.value)}>
                                    {addresses.map((a, idx) => (
                                        <MenuItem key={`ship_${String(a.nebimPostalAddressId) || idx}`} value={String(a.nebimPostalAddressId)} disabled={!a.hasNebimId}>
                                            {a.addressTypeCode} - {a.address} {!a.hasNebimId && "(Nebim ID Yok!)"}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>

                            <FormControl fullWidth size="small" sx={{ mb: 2 }}>
                                <InputLabel>Fatura Adresi</InputLabel>
                                <Select value={billingAddressId} label="Fatura Adresi" onChange={(e) => setBillingAddressId(e.target.value)}>
                                    {addresses.map((a, idx) => (
                                        <MenuItem key={`bill_${String(a.nebimPostalAddressId) || idx}`} value={String(a.nebimPostalAddressId)} disabled={!a.hasNebimId}>
                                            {a.addressTypeCode} - {a.address}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>

                            <Divider sx={{ my: 2 }} />

                            <Grid container spacing={2}>
                                <Grid item xs={6}>
                                    <DatePicker
                                        label="İşlem Tarihi"
                                        value={operationDate}
                                        onChange={(val) => setOperationDate(val)}
                                        slotProps={{ textField: { size: 'small', fullWidth: true } }}
                                    />
                                </Grid>
                                <Grid item xs={6}>
                                    <DatePicker
                                        label="Sevk Tarihi"
                                        value={shippingDate}
                                        onChange={(val) => setShippingDate(val)}
                                        slotProps={{ textField: { size: 'small', fullWidth: true } }}
                                    />
                                </Grid>
                            </Grid>

                            <Box sx={{ mt: 2 }}>
                                <TextField
                                    label="Açıklama"
                                    fullWidth multiline rows={2} size="small"
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                />
                            </Box>
                        </Paper>
                    </Grid>

                    {/* RIGHT: Content */}
                    <Grid item xs={12} md={8}>
                        <Paper sx={{ p: 2, mb: 3 }}>
                            <Typography variant="h6" gutterBottom>2. Depo Bilgisi</Typography>
                            <TextField
                                label="Kaynak Depo"
                                fullWidth
                                size="small"
                                value="Merkez Depo (1-1-1)"
                                disabled
                                InputProps={{ startAdornment: <BusinessIcon color="action" sx={{ mr: 1 }} /> }}
                            />
                        </Paper>

                        <Paper sx={{ p: 2 }}>
                            <Typography variant="h6" gutterBottom>3. Barkod Girişi</Typography>

                            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', mb: 2 }}>
                                <TextField
                                    autoFocus
                                    fullWidth
                                    label="Barkod / Seri No Okut"
                                    placeholder="Okutun ve Enter'a basın..."
                                    value={currentSerial}
                                    onChange={(e) => setCurrentSerial(e.target.value)}
                                    onKeyDown={handleKeyDown}
                                    disabled={resolving}
                                    InputProps={{
                                        startAdornment: <QrCodeIcon color="action" sx={{ mr: 1 }} />
                                    }}
                                />
                                <Button
                                    variant="contained"
                                    onClick={handleAddSerial}
                                    sx={{ height: 56 }}
                                    disabled={resolving || !currentSerial}
                                >
                                    {resolving ? <CircularProgress size={24} color="inherit" /> : 'Ekle'}
                                </Button>
                            </Box>

                            <TableContainer sx={{ maxHeight: 400 }}>
                                <Table stickyHeader size="small">
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>#</TableCell>
                                            <TableCell>Barkod</TableCell>
                                            <TableCell>Ürün Kodu / Açıklama</TableCell>
                                            <TableCell>Seri No</TableCell>
                                            <TableCell align="right">Miktar</TableCell>
                                            <TableCell width={50}></TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {lines.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={6} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                                                    Henüz barkod okutulmadı.
                                                </TableCell>
                                            </TableRow>
                                        ) : lines.map((line, index) => (
                                            <TableRow key={index}>
                                                <TableCell>{index + 1}</TableCell>
                                                <TableCell>
                                                    <Typography variant="body2" fontWeight="bold">
                                                        {line.barcode || '-'}
                                                    </Typography>
                                                </TableCell>
                                                <TableCell>
                                                    <Typography variant="body2" fontWeight="bold">
                                                        {line.itemCode || '-'}
                                                    </Typography>
                                                    <Typography variant="caption" sx={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                                        {line.itemDescription || '-'}
                                                    </Typography>
                                                </TableCell>
                                                <TableCell>
                                                    <TextField
                                                        size="small"
                                                        value={line.serialNumber}
                                                        onChange={(e) => handleUpdateSerial(index, e.target.value)}
                                                        placeholder="Seri No (Opsiyonel)"
                                                        fullWidth
                                                        sx={{ fontFamily: 'monospace' }}
                                                    />
                                                </TableCell>
                                                <TableCell align="right">1</TableCell>
                                                <TableCell>
                                                    <IconButton size="small" color="error" onClick={() => handleRemoveLine(index)}>
                                                        <DeleteIcon fontSize="small" />
                                                    </IconButton>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>

                            <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
                                <Typography variant="h6" sx={{ alignSelf: 'center' }}>
                                    Toplam: {lines.length} Adet
                                </Typography>
                                <Button
                                    variant="contained"
                                    size="large"
                                    color="success"
                                    startIcon={submitting ? <CircularProgress size={20} color="inherit" /> : <SaveIcon />}
                                    onClick={handleSubmit}
                                    disabled={submitting || lines.length === 0}
                                >
                                    {submitting ? 'Gönderiliyor...' : 'İrsaliye Oluştur'}
                                </Button>
                            </Box>
                        </Paper>
                    </Grid>
                </Grid>

                <Snackbar
                    open={snackbar.open}
                    autoHideDuration={4000}
                    onClose={() => setSnackbar({ ...snackbar, open: false })}
                    anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                >
                    <Alert severity={snackbar.severity} onClose={() => setSnackbar({ ...snackbar, open: false })}>
                        {snackbar.message}
                    </Alert>
                </Snackbar>
            </Box>
        </LocalizationProvider>
    );
};

export default WholesaleWaybillCreatePage;
