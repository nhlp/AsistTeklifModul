import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
    Box, Typography, Paper, Grid, TextField, Button,
    MenuItem, Table, TableBody, TableCell, TableContainer,
    TableHead, TableRow, IconButton, Card, CardContent,
    CircularProgress, Alert, Divider, InputAdornment,
    Tooltip, Chip, Dialog, DialogTitle, DialogContent, DialogActions
} from '@mui/material';
import {
    Add as AddIcon,
    Delete as DeleteIcon,
    Save as SaveIcon,
    Print as PrintIcon,
    TrendingUp as TrendingUpIcon,
    Person as PersonIcon,
    Description as DescriptionIcon,
    Calculate as CalculateIcon,
    Visibility as VisibilityIcon
} from '@mui/icons-material';
import CustomerSelect, { Customer } from '../../components/CustomerSelect';
import apiClient from '../../api/apiClient';
import QuoteTemplate from './components/QuoteTemplate'; // Şablon bileşeni

interface PriceListVersion {
    id: string;
    name: string;
}

interface PriceListItem {
    id: string;
    category: string;
    itemCode: string;
    itemName: string;
    unitPrice: number;
    currencyCode: string;
    personHour: number | null;
    personDay: number | null;
}

interface QuoteLine extends PriceListItem {
    qty: number;
    total: number;
    isCustom?: boolean;
}

const NewQuoteCreatePage: React.FC = () => {
    const navigate = useNavigate();
    const { id } = useParams<{ id: string }>();
    
    // --- State ---
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    
    const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
    const [versions, setVersions] = useState<PriceListVersion[]>([]);
    const [selectedVersionId, setSelectedVersionId] = useState<string>('');
    const [items, setItems] = useState<QuoteLine[]>([]);
    
    const [quoteDate, setQuoteDate] = useState<string>(new Date().toISOString().split('T')[0]);
    const [validUntil, setValidUntil] = useState<string>(
        new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    );
    const [discountRate, setDiscountRate] = useState<number>(25); // Varsayılan kampanya indirimi
    const [specialDiscount, setSpecialDiscount] = useState<number>(0);
    const [softwareVersionCode, setSoftwareVersionCode] = useState<string>('');
    const [campaignDiscountAmount, setCampaignDiscountAmount] = useState<number>(0);
    
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);

    // --- Efektler ---
    useEffect(() => {
        fetchVersions();
    }, []);

    useEffect(() => {
        if (selectedVersionId) {
            fetchItems(selectedVersionId);
        }
    }, [selectedVersionId]);

    const fetchVersions = async () => {
        try {
            const response = await apiClient.get('/api/pricelist/versions');
            setVersions(response.data);
            // Otomatik seçim yapılmaz, kullanıcı "Seçiniz" ile başlar
        } catch (err) {
            console.error('Versiyonlar yüklenemedi:', err);
        }
    };

    const fetchItems = async (versionId: string) => {
        setLoading(true);
        try {
            const response = await apiClient.get(`/api/pricelist/items/${versionId}`);
            const data = response.data.map((item: any) => ({
                ...item,
                qty: 0, // Varsayılan adet 0
                total: 0
            }));
            setItems(data);
        } catch (err) {
            console.error('Öğeler yüklenemedi:', err);
        } finally {
            setLoading(false);
        }
    };

    // --- Hesaplamalar ---
    const handleQtyChange = (itemId: string, val: string) => {
        const qty = parseInt(val) || 0;
        setItems(prev => prev.map(item => {
            if (item.id === itemId) {
                return { ...item, qty, total: qty * item.unitPrice };
            }
            return item;
        }));
    };

    const handlePriceChange = (itemId: string, val: string) => {
        const price = parseFloat(val) || 0;
        setItems(prev => prev.map(item => {
            if (item.id === itemId) {
                return { ...item, unitPrice: price, total: item.qty * price };
            }
            return item;
        }));
    };

    const handleAddCustomRow = () => {
        const newRow: QuoteLine = {
            id: `custom-${Date.now()}`,
            category: 'Özel Satırlar',
            itemCode: '',
            itemName: '',
            unitPrice: 0,
            currencyCode: 'TRY',
            personHour: null,
            personDay: null,
            qty: 1,
            total: 0,
            isCustom: true,
        };
        setItems(prev => [...prev, newRow]);
    };

    const handleCustomNameChange = (itemId: string, val: string) => {
        setItems(prev => prev.map(item =>
            item.id === itemId ? { ...item, itemName: val } : item
        ));
    };

    const handleDeleteRow = (itemId: string) => {
        setItems(prev => prev.filter(item => item.id !== itemId));
    };

    const MAINTENANCE_RATES: Record<string, number> = {
        Baslangic: 0.50,
        Standart: 0.35,
        Ileri: 0.24,
        Kurumsal: 0.24,
    };

    const totals = useMemo(() => {
        const listTotal = items.reduce((sum, item) => sum + item.total, 0);
        const discountAmount = (listTotal * discountRate) / 100;
        const netTotal = listTotal - discountAmount;
        const finalTotal = specialDiscount > 0 ? specialDiscount : netTotal;

        const maintenanceRate = MAINTENANCE_RATES[softwareVersionCode] ?? 0;
        const maintenanceBase = Math.max(0, listTotal - campaignDiscountAmount);
        const monthlyMaintenanceFee = (maintenanceBase * maintenanceRate) / 12;

        return {
            listTotal,
            discountAmount,
            netTotal,
            finalTotal,
            monthlyMaintenanceFee,
        };
    }, [items, discountRate, specialDiscount, softwareVersionCode, campaignDiscountAmount]);

    const customRows = useMemo(() => items.filter(item => item.isCustom), [items]);

    const groupedItems = useMemo(() => {
        const groups: { [key: string]: QuoteLine[] } = {};
        items.filter(item => !item.isCustom).forEach(item => {
            if (!groups[item.category]) groups[item.category] = [];
            groups[item.category].push(item);
        });
        return groups;
    }, [items]);

    const handleSave = async () => {
        if (!selectedCustomer) {
            setError('Lütfen bir müşteri seçiniz.');
            return;
        }

        const activeLines = items.filter(item => item.qty > 0);
        if (activeLines.length === 0) {
            setError('Lütfen en az bir ürün için adet giriniz.');
            return;
        }

        setSaving(true);
        setError(null);

        try {
            const selectedVersion = versions.find(v => v.id === selectedVersionId);
            
            const payload = {
                customerId: selectedCustomer.id,
                customerCode: selectedCustomer.currAccCode || selectedCustomer.prospectCode,
                customerName: selectedCustomer.currAccDescription,
                quoteDate: quoteDate + 'T12:00:00Z',
                validUntil: validUntil + 'T12:00:00Z',
                description: `${selectedVersion?.name} teklifi`,
                softwareVersionCode: softwareVersionCode || undefined,
                campaignDiscountAmount: campaignDiscountAmount || 0,
                quoteLines: activeLines.map(line => ({
                    productGroupCode: line.itemCode || 'EXCEL',
                    productGroupDescription: line.category,
                    modelCode: line.itemCode || 'EXCEL',
                    modelDescription: line.itemName,
                    qty: line.qty,
                    unitPrice: line.unitPrice,
                    netPrice: line.unitPrice * (1 - discountRate / 100),
                    currencyCode: line.currencyCode,
                    personHour: line.personHour,
                    personDay: line.personDay
                }))
            };

            await apiClient.post('/api/quotes', payload);
            setSuccess(true);
            setTimeout(() => navigate('/quotes'), 2000);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Teklif kaydedilirken bir hata oluştu.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Box sx={{ p: { xs: 2, md: 4 }, bgcolor: 'background.default', minHeight: '100vh' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
                <Box>
                    <Typography variant="h4" fontWeight="800" color="primary.main" sx={{ letterSpacing: '-0.5px' }}>
                        Yeni Teklif Oluştur
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        Fiyat listesi üzerinden hızlı ve dinamik teklif hazırlama.
                    </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 2 }}>
                    <Button
                        variant="outlined"
                        startIcon={<VisibilityIcon />}
                        onClick={() => setIsPreviewOpen(true)}
                        sx={{ borderRadius: 2 }}
                    >
                        Teklifi Önizle
                    </Button>
                    <Button
                        variant="contained"
                        startIcon={saving ? <CircularProgress size={20} color="inherit" /> : <SaveIcon />}
                        onClick={handleSave}
                        disabled={saving}
                        sx={{ borderRadius: 2, px: 4, boxShadow: '0 4px 12px rgba(25, 118, 210, 0.3)' }}
                    >
                        {saving ? 'Kaydediliyor...' : 'Teklifi Kaydet'}
                    </Button>
                </Box>
            </Box>

            {error && <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>{error}</Alert>}
            {success && <Alert severity="success" sx={{ mb: 3, borderRadius: 2 }}>Teklif başarıyla oluşturuldu!</Alert>}

            <Grid container spacing={3}>
                {/* Sol Sütun: Müşteri ve Bilgiler */}
                <Grid item xs={12} lg={4}>
                    <Card sx={{ borderRadius: 4, boxShadow: (theme) => theme.palette.mode === 'dark' ? '0 4px 20px rgba(0,0,0,0.4)' : '0 4px 20px rgba(0,0,0,0.05)', mb: 3, bgcolor: 'background.paper', overflow: 'visible' }}>
                        <CardContent sx={{ p: 3, overflow: 'visible' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                                <PersonIcon sx={{ mr: 1, color: 'primary.main' }} />
                                <Typography variant="h6" fontWeight="bold">Müşteri Seçimi</Typography>
                            </Box>
                            <CustomerSelect onCustomerSelect={setSelectedCustomer} />
                            {selectedCustomer && (
                                <Box sx={{ mt: 2, p: 2, bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(144, 202, 249, 0.12)' : 'rgba(25, 118, 210, 0.08)', borderRadius: 2 }}>
                                    <Typography variant="subtitle2">Seçili Müşteri:</Typography>
                                    <Typography variant="h6" fontWeight="bold">{selectedCustomer.currAccDescription}</Typography>
                                    <Typography variant="caption">{selectedCustomer.currAccCode || selectedCustomer.prospectCode}</Typography>
                                </Box>
                            )}
                        </CardContent>
                    </Card>

                    <Card sx={{ borderRadius: 4, boxShadow: (theme) => theme.palette.mode === 'dark' ? '0 4px 20px rgba(0,0,0,0.4)' : '0 4px 20px rgba(0,0,0,0.05)', bgcolor: 'background.paper' }}>
                        <CardContent sx={{ p: 3 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                                <DescriptionIcon sx={{ mr: 1, color: 'primary.main' }} />
                                <Typography variant="h6" fontWeight="bold">Teklif Detayları</Typography>
                            </Box>
                            
                            <TextField
                                select
                                fullWidth
                                label="Fiyat Listesi Versiyonu"
                                value={selectedVersionId}
                                onChange={(e) => setSelectedVersionId(e.target.value)}
                                sx={{ mb: 3 }}
                            >
                                <MenuItem value="" disabled>
                                    <em>Seçiniz</em>
                                </MenuItem>
                                {versions.map((v) => (
                                    <MenuItem key={v.id} value={v.id}>{v.name}</MenuItem>
                                ))}
                            </TextField>

                            <Grid container spacing={2}>
                                <Grid item xs={6}>
                                    <TextField
                                        fullWidth
                                        type="date"
                                        label="Teklif Tarihi"
                                        InputLabelProps={{ shrink: true }}
                                        value={quoteDate}
                                        onChange={(e) => setQuoteDate(e.target.value)}
                                    />
                                </Grid>
                                <Grid item xs={6}>
                                    <TextField
                                        fullWidth
                                        type="date"
                                        label="Geçerlilik Tarihi"
                                        InputLabelProps={{ shrink: true }}
                                        value={validUntil}
                                        onChange={(e) => setValidUntil(e.target.value)}
                                    />
                                </Grid>
                            </Grid>

                            <Divider sx={{ my: 3 }} />

                            {/* Bakım Ücreti Girdileri */}
                            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                                <CalculateIcon sx={{ mr: 1, color: 'success.main' }} />
                                <Typography variant="h6" fontWeight="bold">Bakım Ücreti</Typography>
                            </Box>

                            <TextField
                                select
                                fullWidth
                                label="Müşteri Sürümü / Paketi"
                                value={softwareVersionCode}
                                onChange={(e) => setSoftwareVersionCode(e.target.value)}
                                sx={{ mb: 2 }}
                            >
                                <MenuItem value=""><em>-- Seçiniz --</em></MenuItem>
                                <MenuItem value="Baslangic">Başlangıç Sürümü (%50)</MenuItem>
                                <MenuItem value="Standart">Standart Sürüm (%35)</MenuItem>
                                <MenuItem value="Ileri">İleri Sürüm (%24)</MenuItem>
                                <MenuItem value="Kurumsal">Kurumsal Sürüm (%24)</MenuItem>
                            </TextField>

                            <TextField
                                fullWidth
                                label="İlk Alım Kampanya İndirimi"
                                type="number"
                                value={campaignDiscountAmount || ''}
                                onChange={(e) => setCampaignDiscountAmount(parseFloat(e.target.value) || 0)}
                                InputProps={{ endAdornment: <InputAdornment position="end">TL</InputAdornment> }}
                                sx={{ mb: 2 }}
                            />

                            {totals.monthlyMaintenanceFee > 0 && (
                                <Box sx={{
                                    p: 2,
                                    bgcolor: 'success.dark',
                                    color: 'white',
                                    borderRadius: 2,
                                    mb: 1,
                                    boxShadow: '0 4px 12px rgba(46, 125, 50, 0.3)'
                                }}>
                                    <Typography variant="caption" sx={{ opacity: 0.85, display: 'block', mb: 0.5 }}>
                                        Aylık Bakım Ücreti
                                    </Typography>
                                    <Typography variant="h6" fontWeight="800">
                                        {totals.monthlyMaintenanceFee.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL/ay
                                    </Typography>
                                    <Typography variant="caption" sx={{ opacity: 0.75 }}>
                                        Yıllık: {(totals.monthlyMaintenanceFee * 12).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL
                                    </Typography>
                                </Box>
                            )}

                            <Divider sx={{ my: 3 }} />

                            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                                <CalculateIcon sx={{ mr: 1, color: 'primary.main' }} />
                                <Typography variant="h6" fontWeight="bold">Özet ve İndirim</Typography>
                            </Box>

                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                                <Typography color="text.secondary">Liste Toplamı:</Typography>
                                <Typography fontWeight="bold">{totals.listTotal.toLocaleString('tr-TR')} TL</Typography>
                            </Box>

                            <TextField
                                fullWidth
                                label="Liste İndirimi (%)"
                                type="number"
                                value={discountRate}
                                onChange={(e) => setDiscountRate(parseFloat(e.target.value) || 0)}
                                InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }}
                                sx={{ mb: 2, mt: 1 }}
                            />

                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2, p: 1, bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)', borderRadius: 1 }}>
                                <Typography color="text.secondary">İndirimli Tutar:</Typography>
                                <Typography color="primary.main" fontWeight="bold">{totals.netTotal.toLocaleString('tr-TR')} TL</Typography>
                            </Box>

                            <TextField
                                fullWidth
                                label="Özel İndirimli Net Bedel"
                                type="number"
                                value={specialDiscount}
                                onChange={(e) => setSpecialDiscount(parseFloat(e.target.value) || 0)}
                                helperText="Boş bırakılırsa indirimli tutar kullanılır."
                                InputProps={{ endAdornment: <InputAdornment position="end">TL</InputAdornment> }}
                                sx={{ mb: 2 }}
                            />

                            <Box sx={{
                                p: 2,
                                bgcolor: 'success.main',
                                color: 'white',
                                borderRadius: 2,
                                textAlign: 'center',
                                boxShadow: '0 4px 12px rgba(76, 175, 80, 0.3)'
                            }}>
                                <Typography variant="caption" sx={{ opacity: 0.85, display: 'block', mb: 0.5 }}>Özel İndirimli Teklif Bedeli</Typography>
                                <Typography variant="h6" fontWeight="800">
                                    {(specialDiscount > 0 ? specialDiscount : totals.netTotal).toLocaleString('tr-TR')} TL
                                </Typography>
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>

                {/* Sağ Sütun: Ürün Tablosu */}
                <Grid item xs={12} lg={8}>
                    <Card sx={{ borderRadius: 4, boxShadow: (theme) => theme.palette.mode === 'dark' ? '0 4px 20px rgba(0,0,0,0.4)' : '0 4px 20px rgba(0,0,0,0.05)', overflow: 'hidden', bgcolor: 'background.paper' }}>
                        {/* Fiyat listesi tablosu - kaydırılabilir */}
                        <TableContainer sx={{ maxHeight: 'calc(100vh - 200px)' }}>
                            <Table stickyHeader size="small">
                                <TableHead>
                                    <TableRow>
                                        <TableCell sx={{ fontWeight: 'bold', bgcolor: (theme) => theme.palette.mode === 'dark' ? '#1a1a2e' : '#f8f9fa', color: 'text.primary' }}>Ürün Kodu / Adı</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 'bold', bgcolor: (theme) => theme.palette.mode === 'dark' ? '#1a1a2e' : '#f8f9fa', color: 'text.primary' }}>Birim Fiyat</TableCell>
                                        <TableCell align="center" sx={{ fontWeight: 'bold', bgcolor: (theme) => theme.palette.mode === 'dark' ? '#1a1a2e' : '#f8f9fa', color: 'text.primary', width: 100 }}>Adet</TableCell>
                                        <TableCell align="right" sx={{ fontWeight: 'bold', bgcolor: (theme) => theme.palette.mode === 'dark' ? '#1a1a2e' : '#f8f9fa', color: 'text.primary' }}>Toplam</TableCell>
                                        <TableCell align="center" sx={{ fontWeight: 'bold', bgcolor: (theme) => theme.palette.mode === 'dark' ? '#1a1a2e' : '#f8f9fa', color: 'text.primary' }}>Eğitim (H/G)</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {loading ? (
                                        <TableRow>
                                            <TableCell colSpan={5} align="center" sx={{ py: 10 }}>
                                                <CircularProgress />
                                                <Typography variant="body2" sx={{ mt: 2 }}>Ürünler yükleniyor...</Typography>
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        Object.entries(groupedItems).map(([category, catItems]) => (
                                            <React.Fragment key={category}>
                                                <TableRow sx={{ bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(144, 202, 249, 0.08)' : 'rgba(25, 118, 210, 0.05)' }}>
                                                    <TableCell colSpan={5} sx={{ fontWeight: 'bold', color: 'primary.main', py: 1.5, fontSize: '0.95rem', letterSpacing: '0.3px' }}>
                                                        {category}
                                                    </TableCell>
                                                </TableRow>
                                                {catItems.map((item) => (
                                                    <TableRow key={item.id} hover sx={{
                                                        bgcolor: (theme) => item.qty > 0 ? (theme.palette.mode === 'dark' ? 'rgba(76, 175, 80, 0.1)' : 'rgba(76, 175, 80, 0.05)') : 'transparent',
                                                        transition: 'background-color 0.2s'
                                                    }}>
                                                        <TableCell>
                                                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                                                {item.itemCode}
                                                            </Typography>
                                                            <Typography variant="body2" fontWeight={item.qty > 0 ? '600' : '400'}>
                                                                {item.itemName}
                                                            </Typography>
                                                        </TableCell>
                                                        <TableCell align="right">
                                                            <TextField
                                                                variant="standard"
                                                                type="number"
                                                                value={item.unitPrice}
                                                                onChange={(e) => handlePriceChange(item.id, e.target.value)}
                                                                InputProps={{
                                                                    disableUnderline: true,
                                                                    endAdornment: <Typography variant="caption" sx={{ ml: 0.5 }}>TL</Typography>
                                                                }}
                                                                sx={{ width: 80, '& input': { textAlign: 'right', fontSize: '0.875rem' } }}
                                                            />
                                                        </TableCell>
                                                        <TableCell align="center">
                                                            <TextField
                                                                size="small"
                                                                type="number"
                                                                value={item.qty}
                                                                onChange={(e) => handleQtyChange(item.id, e.target.value)}
                                                                sx={{
                                                                    width: 70,
                                                                    '& input': { textAlign: 'center' },
                                                                    '& .MuiOutlinedInput-root': { borderRadius: 2 }
                                                                }}
                                                            />
                                                        </TableCell>
                                                        <TableCell align="right" sx={{ fontWeight: '600' }}>
                                                            {item.total.toLocaleString('tr-TR')} TL
                                                        </TableCell>
                                                        <TableCell align="center">
                                                            <Tooltip title="Kişi/Saat | Kişi/Gün">
                                                                <Chip
                                                                    label={`${item.personHour || 0} | ${item.personDay || 0}`}
                                                                    size="small"
                                                                    variant="outlined"
                                                                    sx={{ fontSize: '0.7rem' }}
                                                                />
                                                            </Tooltip>
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </React.Fragment>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </TableContainer>

                        {/* Boş Satır Ekle butonu - TableContainer dışında */}
                        <Box sx={{ px: 2, pt: 2, pb: customRows.length > 0 ? 1 : 2, borderTop: 1, borderColor: 'divider' }}>
                            <Button
                                startIcon={<AddIcon />}
                                onClick={handleAddCustomRow}
                                variant="outlined"
                                size="small"
                                sx={{ borderRadius: 2 }}
                            >
                                Boş Satır Ekle
                            </Button>
                        </Box>

                        {/* Özel satırlar - scroll dışında, butonun altında */}
                        {customRows.length > 0 && (
                            <Box sx={{ borderTop: 1, borderColor: 'divider' }}>
                                <Box sx={{ px: 2, py: 1, bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255,193,7,0.1)' : 'rgba(255,193,7,0.07)' }}>
                                    <Typography variant="caption" fontWeight="bold" color="warning.main">
                                        ÖZEL SATIRLAR
                                    </Typography>
                                </Box>
                                <Table size="small">
                                    <TableHead>
                                        <TableRow>
                                            <TableCell sx={{ fontWeight: 'bold', color: 'text.secondary', fontSize: '0.75rem', py: 0.75 }}>Açıklama</TableCell>
                                            <TableCell align="right" sx={{ fontWeight: 'bold', color: 'text.secondary', fontSize: '0.75rem', py: 0.75 }}>Birim Fiyat</TableCell>
                                            <TableCell align="center" sx={{ fontWeight: 'bold', color: 'text.secondary', fontSize: '0.75rem', py: 0.75, width: 100 }}>Adet</TableCell>
                                            <TableCell align="right" sx={{ fontWeight: 'bold', color: 'text.secondary', fontSize: '0.75rem', py: 0.75 }}>Toplam</TableCell>
                                            <TableCell sx={{ width: 40, py: 0.75 }} />
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {customRows.map((item) => (
                                            <TableRow key={item.id} sx={{ bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255,193,7,0.05)' : 'rgba(255,193,7,0.03)' }}>
                                                <TableCell>
                                                    <TextField
                                                        variant="standard"
                                                        placeholder="Ürün / hizmet adı..."
                                                        value={item.itemName}
                                                        onChange={(e) => handleCustomNameChange(item.id, e.target.value)}
                                                        fullWidth
                                                        InputProps={{ disableUnderline: false }}
                                                        sx={{ '& input': { fontSize: '0.875rem' } }}
                                                    />
                                                </TableCell>
                                                <TableCell align="right">
                                                    <TextField
                                                        variant="standard"
                                                        type="number"
                                                        value={item.unitPrice || ''}
                                                        placeholder="0"
                                                        onChange={(e) => handlePriceChange(item.id, e.target.value)}
                                                        InputProps={{
                                                            disableUnderline: true,
                                                            endAdornment: <Typography variant="caption" sx={{ ml: 0.5 }}>TL</Typography>
                                                        }}
                                                        sx={{ width: 90, '& input': { textAlign: 'right', fontSize: '0.875rem' } }}
                                                    />
                                                </TableCell>
                                                <TableCell align="center">
                                                    <TextField
                                                        size="small"
                                                        type="number"
                                                        value={item.qty}
                                                        onChange={(e) => handleQtyChange(item.id, e.target.value)}
                                                        sx={{
                                                            width: 70,
                                                            '& input': { textAlign: 'center' },
                                                            '& .MuiOutlinedInput-root': { borderRadius: 2 }
                                                        }}
                                                    />
                                                </TableCell>
                                                <TableCell align="right" sx={{ fontWeight: '600', fontSize: '0.875rem' }}>
                                                    {item.total.toLocaleString('tr-TR')} TL
                                                </TableCell>
                                                <TableCell align="center" sx={{ p: 0.5 }}>
                                                    <IconButton size="small" color="error" onClick={() => handleDeleteRow(item.id)}>
                                                        <DeleteIcon fontSize="small" />
                                                    </IconButton>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </Box>
                        )}
                    </Card>
                </Grid>
            </Grid>

            {/* Önizleme Dialog */}
            <Dialog 
                open={isPreviewOpen} 
                onClose={() => setIsPreviewOpen(false)}
                maxWidth="lg"
                fullWidth
            >
                <DialogTitle sx={{ borderBottom: 1, borderColor: 'divider' }}>Teklif Önizleme</DialogTitle>
                <DialogContent sx={{ p: 0 }}>
                    <QuoteTemplate 
                        customer={selectedCustomer}
                        items={items.filter(i => i.qty > 0)}
                        totals={totals}
                        specialDiscount={specialDiscount}
                        discountRate={discountRate}
                        versionName={versions.find(v => v.id === selectedVersionId)?.name || ''}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setIsPreviewOpen(false)}>Kapat</Button>
                    <Button variant="contained" startIcon={<PrintIcon />} onClick={() => window.print()}>Yazdır / PDF Kaydet</Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default NewQuoteCreatePage;
