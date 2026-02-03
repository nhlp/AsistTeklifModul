import React, { useState, useEffect } from 'react';
import {
    Box, Paper, Typography, Grid, TextField, Button, Divider,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    IconButton, Chip, Dialog, DialogTitle, DialogContent, DialogActions,
    FormControl, InputLabel, Select, MenuItem, Alert, CircularProgress,
    Snackbar, Tooltip, Card, CardContent
} from '@mui/material';
import { DatePicker, LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { tr } from 'date-fns/locale';
import {
    Add as AddIcon,
    Delete as DeleteIcon,
    Save as SaveIcon,
    Close as CloseIcon,
    QrCodeScanner as QrCodeIcon,
    LocalShipping as ShippingIcon,
    Inventory as InventoryIcon,
    Business as BusinessIcon,
    Warning as WarningIcon
} from '@mui/icons-material';
import CustomerSelect, { Customer } from '../../components/CustomerSelect';
import api from '../../api/apiClient';
import { useNavigate } from 'react-router-dom';
import { toLocalISOString, formatDateTimeShort } from '../../utils/dateUtils';

// --- Types ---
interface WaybillLine {
    id: string; // OrderLineId or temp ID
    orderLineId: string;
    orderNumber: string;
    itemCode: string;
    itemDescription: string;
    orderQty: number;
    remainingQty: number;
    shipQty: number;
    unitPrice: number;
    currencyCode: string;
    serialNumber?: string;
}

interface Address {
    localId: string;
    nebimPostalAddressId: string;
    hasNebimId: boolean;
    address: string;
    addressTypeCode: string;
    cityCode: string;
}

interface ActiveOrder {
    id: string;
    orderNumber: string;
    orderDate: string;
    totalAmount: number;
    currencyCode: string;
    status: number;
    lineCount: number;
}

const WaybillCreatePage: React.FC = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    // Header State
    const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
    const [addresses, setAddresses] = useState<Address[]>([]);
    const [shippingAddressId, setShippingAddressId] = useState<string>('');
    const [billingAddressId, setBillingAddressId] = useState<string>('');

    const [operationDate, setOperationDate] = useState<Date | null>(new Date());
    const [shippingDate, setShippingDate] = useState<Date | null>(new Date());

    const [warehouseCode, setWarehouseCode] = useState('1-1-1'); // Default Source
    const [targetWarehouseCode, setTargetWarehouseCode] = useState(''); // Customer Warehouse
    const [targetWarehouses, setTargetWarehouses] = useState<any[]>([]); // New state for fetched warehouses
    const [description, setDescription] = useState('');

    // Lines State
    const [lines, setLines] = useState<WaybillLine[]>([]);

    // Modal State
    const [orderModalOpen, setOrderModalOpen] = useState(false);
    const [activeOrders, setActiveOrders] = useState<ActiveOrder[]>([]);
    const [loadingOrders, setLoadingOrders] = useState(false);

    // Snackbar
    const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' | 'warning' }>({
        open: false, message: '', severity: 'success'
    });

    // Fetch Addresses and Warehouses when customer changes
    useEffect(() => {
        if (selectedCustomer?.id) {
            loadAddresses(selectedCustomer.id);
            if (selectedCustomer.currAccCode) {
                loadCustomerWarehouses(selectedCustomer.currAccCode);
            }
        } else {
            setAddresses([]);
            setTargetWarehouses([]);
            setShippingAddressId('');
            setBillingAddressId('');
            setTargetWarehouseCode('');
        }
    }, [selectedCustomer]);

    const loadCustomerWarehouses = async (currAccCode: string) => {
        try {
            const res = await api.get('/api/Waybills/customer-warehouses', { params: { customerCode: currAccCode } });
            setTargetWarehouses(res.data || []);
            // Auto Select first if available
            if (res.data && res.data.length > 0) {
                // Try to find one that looks like a default or just pick first
                setTargetWarehouseCode(res.data[0].warehouseCode);
            } else {
                // Fallback if no list returned but user knows code? Keep empty.
                setTargetWarehouseCode('1-0-145'); // Keep hardcoded fallback if API returns nothing? Or empty.
            }
        } catch (err) {
            console.error("Depo yüklenemedi", err);
            setTargetWarehouses([]); // Fallback to manual entry not supported nicely with Select, so maybe keep empty array
        }
    }

    const loadAddresses = async (customerId: string) => {
        try {
            console.log('[WaybillCreate] Loading addresses for customerId:', customerId);
            const res = await api.get(`/api/NebimTest/customer/${customerId}/addresses`);
            console.log('[WaybillCreate] Address API response:', res.data);

            if (res.data && res.data.addresses) {
                const addrList = res.data.addresses;
                console.log('[WaybillCreate] Address list:', addrList);
                setAddresses(addrList);

                // Smart Auto-Selection logic
                // Type 1: Fatura (Invoice), Type 2: Sevk (Shipping) - This varies by Nebim setup but common standard
                // If specific type not found, fallback to any valid address
                // AddressTypeCode might come as number or string, normalize comparison
                const shipAddr = addrList.find((a: any) => String(a.addressTypeCode) === '2' && a.hasNebimId);
                const billAddr = addrList.find((a: any) => String(a.addressTypeCode) === '1' && a.hasNebimId);
                const defaultAddr = addrList.find((a: any) => a.hasNebimId);

                console.log('[WaybillCreate] Found addresses - Ship:', shipAddr, 'Bill:', billAddr, 'Default:', defaultAddr);

                // Convert nebimPostalAddressId to string to ensure consistent comparison
                if (shipAddr) {
                    const shipId = String(shipAddr.nebimPostalAddressId);
                    console.log('[WaybillCreate] Setting shipping address ID:', shipId);
                    setShippingAddressId(shipId);
                } else if (defaultAddr) {
                    const defaultId = String(defaultAddr.nebimPostalAddressId);
                    console.log('[WaybillCreate] Setting shipping address ID (default):', defaultId);
                    setShippingAddressId(defaultId);
                } else {
                    console.log('[WaybillCreate] No valid shipping address found');
                    setShippingAddressId('');
                }

                if (billAddr) {
                    const billId = String(billAddr.nebimPostalAddressId);
                    console.log('[WaybillCreate] Setting billing address ID:', billId);
                    setBillingAddressId(billId);
                } else if (defaultAddr) {
                    const defaultId = String(defaultAddr.nebimPostalAddressId);
                    console.log('[WaybillCreate] Setting billing address ID (default):', defaultId);
                    setBillingAddressId(defaultId);
                } else {
                    console.log('[WaybillCreate] No valid billing address found');
                    setBillingAddressId('');
                }
            } else {
                console.log('[WaybillCreate] No addresses in response or response is null');
                setAddresses([]);
            }
        } catch (err) {
            console.error('[WaybillCreate] Adres yükleme hatası:', err);
            setAddresses([]);
        }
    };

    const handleOpenOrderModal = async () => {
        if (!selectedCustomer) {
            setSnackbar({ open: true, message: 'Önce müşteri seçmelisiniz', severity: 'warning' });
            return;
        }

        setOrderModalOpen(true);
        setLoadingOrders(true);
        try {
            // Fetch Active Orders (Status 2 = Approved)
            // Fetch Active Orders (Status 2 = Approved) AND Verified in Nebim stOrder
            const res = await api.get('/api/Orders/for-waybill', {
                params: {
                    customerCode: selectedCustomer.currAccCode
                }
            });
            console.log("Orders response:", res.data); // Debug

            // Filter manually by customer ID just in case (backend filters by code)
            const customerOrders = (res.data.orders || []);

            setActiveOrders(customerOrders);
        } catch (err) {
            setSnackbar({ open: true, message: 'Siparişler yüklenemedi', severity: 'error' });
        } finally {
            setLoadingOrders(false);
        }
    };

    const handleSelectOrder = async (orderId: string) => {
        try {
            const res = await api.get(`/api/Orders/${orderId}`);
            const orderDetail = res.data;

            const newLines: WaybillLine[] = orderDetail.orderLines.map((ol: any) => ({
                id: ol.id, // Keeping local OrderLineId
                orderLineId: ol.id,
                orderNumber: orderDetail.orderNumber,
                itemCode: ol.itemCode,
                itemDescription: ol.itemDescription,
                orderQty: ol.qty,
                remainingQty: ol.remainingQty,
                shipQty: ol.remainingQty, // Default to remaining qty
                unitPrice: ol.unitPrice,
                currencyCode: orderDetail.currencyCode,
                serialNumber: ''
            }));

            // Filter out existing lines to avoid duplicates
            const uniqueLines = newLines.filter(nl => !lines.some(existing => existing.orderLineId === nl.orderLineId));

            if (uniqueLines.length === 0) {
                setSnackbar({ open: true, message: 'Bu siparişin satırları zaten eklenmiş.', severity: 'warning' });
            } else {
                setLines([...lines, ...uniqueLines]);
                setSnackbar({ open: true, message: `${uniqueLines.length} satır eklendi.`, severity: 'success' });
            }
            setOrderModalOpen(false);
        } catch (err) {
            setSnackbar({ open: true, message: 'Sipariş detayı yüklenemedi', severity: 'error' });
        }
    };

    const handleRemoveLine = (index: number) => {
        const newLines = [...lines];
        newLines.splice(index, 1);
        setLines(newLines);
    };

    const handleQtyChange = (index: number, val: string) => {
        const qty = parseFloat(val);
        if (isNaN(qty)) return;

        const newLines = [...lines];
        if (qty > newLines[index].remainingQty) {
            // Validation warn
            setSnackbar({ open: true, message: 'Sevk miktarı kalan miktardan fazla olamaz!', severity: 'warning' });
            // Allow it visually but show error? Or clamp? Clamp for safety
            newLines[index].shipQty = newLines[index].remainingQty;
        } else {
            newLines[index].shipQty = qty;
        }
        setLines(newLines);
    };

    const handleSerialChange = (index: number, val: string) => {
        const newLines = [...lines];
        newLines[index].serialNumber = val;
        setLines(newLines);
    };

    const validate = () => {
        if (!selectedCustomer) return "Müşteri seçilmedi";
        if (!shippingAddressId || !billingAddressId) return "Adres seçilmedi";
        if (lines.length === 0) return "Hiç ürün satırı yok";
        if (!targetWarehouseCode) return "Hedef depo kodu girilmedi";
        return null;
    };

    const handleSubmit = async () => {
        const err = validate();
        if (err) {
            setSnackbar({ open: true, message: err, severity: 'error' });
            return;
        }

        setSubmitting(true);
        try {
            // Find Names
            const targetWhName = targetWarehouses.find(w => w.warehouseCode === targetWarehouseCode)?.warehouseDescription || '';
            const whName = "Merkez Depo"; // Hardcoded for now for 1-1-1

            const payload = {
                customerId: selectedCustomer?.id,
                warehouseCode,
                warehouseName: whName,
                targetWarehouseCode,
                targetWarehouseName: targetWhName,
                shippingPostalAddressId: shippingAddressId,
                billingPostalAddressId: billingAddressId,
                operationDate: operationDate ? toLocalISOString(operationDate) : toLocalISOString(new Date()),
                shippingDate: shippingDate ? toLocalISOString(shippingDate) : toLocalISOString(new Date()),
                description,
                lines: lines.map(l => ({
                    orderLineId: l.orderLineId,
                    quantity: l.shipQty,
                    serialNumber: l.serialNumber
                }))
            };

            const res = await api.post('/api/Waybills', payload);
            if (res.data.success) {
                setSnackbar({ open: true, message: `✅ İrsaliye Başarılı! No: ${res.data.shippingNumber}`, severity: 'success' });
                // Clear form
                setLines([]);
                setSelectedCustomer(null);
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
                    <ShippingIcon fontSize="large" color="primary" /> İrsaliye Oluştur
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                    Seçili siparişleri sevk irsaliyesine dönüştürün ve Nebim'e gönderin.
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
                                    fullWidth
                                    multiline
                                    rows={2}
                                    size="small"
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                />
                            </Box>
                        </Paper>
                    </Grid>

                    {/* RIGHT: Content */}
                    <Grid item xs={12} md={8}>
                        <Paper sx={{ p: 2, mb: 3 }}>
                            <Typography variant="h6" gutterBottom>2. Depo Seçimi</Typography>
                            <Grid container spacing={2}>
                                <Grid item xs={6}>
                                    <TextField
                                        label="Kaynak Depo (Biz)"
                                        fullWidth size="small"
                                        value={warehouseCode}
                                        onChange={(e) => setWarehouseCode(e.target.value)}
                                        InputProps={{
                                            startAdornment: <BusinessIcon color="action" sx={{ mr: 1 }} />
                                        }}
                                        helperText="Varsayılan: Merkez Depo"
                                    />
                                </Grid>
                                <Grid item xs={6}>
                                    {targetWarehouses.length > 0 ? (
                                        <FormControl fullWidth size="small">
                                            <InputLabel>Hedef Depo (Müşteri)</InputLabel>
                                            <Select
                                                value={targetWarehouseCode}
                                                label="Hedef Depo (Müşteri)"
                                                onChange={(e) => setTargetWarehouseCode(e.target.value)}
                                            >
                                                {targetWarehouses.map((w: any) => (
                                                    <MenuItem key={w.warehouseCode} value={w.warehouseCode}>
                                                        {w.warehouseCode} - {w.warehouseDescription}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        </FormControl>
                                    ) : (
                                        <TextField
                                            label="Hedef Depo (Müşteri)"
                                            fullWidth size="small"
                                            value={targetWarehouseCode}
                                            onChange={(e) => setTargetWarehouseCode(e.target.value)}
                                            placeholder="Örn: 1-0-145"
                                            helperText="Liste yüklenemedi, kodu elle girin"
                                        />
                                    )}
                                </Grid>
                            </Grid>
                        </Paper>

                        <Paper sx={{ p: 2 }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                <Typography variant="h6">3. Ürünler ve Seriler</Typography>
                                <Button
                                    variant="contained"
                                    startIcon={<AddIcon />}
                                    onClick={handleOpenOrderModal}
                                    disabled={!selectedCustomer}
                                >
                                    Sipariş Ekle
                                </Button>
                            </Box>

                            <TableContainer sx={{ maxHeight: 400 }}>
                                <Table stickyHeader size="small">
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>Sipariş No</TableCell>
                                            <TableCell>Ürün</TableCell>
                                            <TableCell align="right">Sip. Adet</TableCell>
                                            <TableCell align="right">Kalan Adet</TableCell>
                                            <TableCell align="right" sx={{ minWidth: 100 }}>Sevk Adet</TableCell>
                                            <TableCell sx={{ minWidth: 200 }}>Seri No / Barkod</TableCell>
                                            <TableCell width={50}></TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {lines.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={6} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                                                    <InventoryIcon sx={{ fontSize: 40, mb: 1, opacity: 0.5 }} /><br />
                                                    Henüz ürün eklenmedi. "Sipariş Ekle" butonunu kullanın.
                                                </TableCell>
                                            </TableRow>
                                        ) : lines.map((line, index) => (
                                            <TableRow key={index}>
                                                <TableCell>{line.orderNumber}</TableCell>
                                                <TableCell>
                                                    <Typography variant="body2" fontWeight="bold">{line.itemCode}</Typography>
                                                    <Typography variant="caption">{line.itemDescription}</Typography>
                                                </TableCell>
                                                <TableCell align="right">{line.orderQty}</TableCell>
                                                <TableCell align="right">{line.remainingQty}</TableCell>
                                                <TableCell align="right">
                                                    <TextField
                                                        type="number"
                                                        size="small"
                                                        value={line.shipQty}
                                                        onChange={(e) => handleQtyChange(index, e.target.value)}
                                                        inputProps={{ min: 1, max: line.remainingQty, style: { textAlign: 'right', width: '80px' } }}
                                                    />
                                                </TableCell>
                                                <TableCell>
                                                    <TextField
                                                        size="small"
                                                        placeholder="Seri No Oku..."
                                                        value={line.serialNumber || ''}
                                                        onChange={(e) => handleSerialChange(index, e.target.value)}
                                                        InputProps={{
                                                            endAdornment: line.serialNumber ? <QrCodeIcon color="success" fontSize="small" /> : <QrCodeIcon color="disabled" fontSize="small" />
                                                        }}
                                                        fullWidth
                                                    />
                                                </TableCell>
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

                            <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end' }}>
                                <Button
                                    variant="contained"
                                    size="large"
                                    color="success"
                                    startIcon={submitting ? <CircularProgress size={20} color="inherit" /> : <SaveIcon />}
                                    onClick={handleSubmit}
                                    disabled={submitting || lines.length === 0}
                                >
                                    {submitting ? 'Gönderiliyor...' : 'İrsaliye Oluştur ve Gönder'}
                                </Button>
                            </Box>
                        </Paper>
                    </Grid>
                </Grid>

                {/* ORDER SELECTION MODAL */}
                <Dialog open={orderModalOpen} onClose={() => setOrderModalOpen(false)} maxWidth="md" fullWidth>
                    <DialogTitle>Aktif Sipariş Seçimi</DialogTitle>
                    <DialogContent dividers>
                        {loadingOrders ? (
                            <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}><CircularProgress /></Box>
                        ) : activeOrders.length === 0 ? (
                            <Alert severity="info">Bu müşteri için uygun sipariş bulunamadı.</Alert>
                        ) : (
                            <Grid container spacing={2}>
                                {activeOrders.map(order => (
                                    <Grid item xs={12} sm={6} key={order.id}>
                                        <Card
                                            variant="outlined"
                                            sx={{
                                                cursor: 'pointer',
                                                '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' }
                                            }}
                                            onClick={() => handleSelectOrder(order.id)}
                                        >
                                            <CardContent>
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                                    <Typography variant="subtitle1" fontWeight="bold">{order.orderNumber}</Typography>
                                                    <Chip
                                                        label={order.status === 2 ? 'Onaylı' : order.status === 3 ? 'İşleniyor' : 'Diğer'}
                                                        color={order.status === 2 || order.status === 3 ? 'success' : 'default'}
                                                        size="small"
                                                    />
                                                </Box>
                                                <Typography variant="body2" color="text.secondary">
                                                    Tarih: {formatDateTimeShort(order.orderDate)}
                                                </Typography>
                                                <Typography variant="h6" color="primary" sx={{ mt: 1 }}>
                                                    {order.totalAmount} {order.currencyCode}
                                                </Typography>
                                            </CardContent>
                                        </Card>
                                    </Grid>
                                ))}
                            </Grid>
                        )}
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={() => setOrderModalOpen(false)}>Kapat</Button>
                    </DialogActions>
                </Dialog>

                {/* Global Snackbar */}
                <Snackbar
                    open={snackbar.open}
                    autoHideDuration={6000}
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

export default WaybillCreatePage;
