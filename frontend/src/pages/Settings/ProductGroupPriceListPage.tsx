import React, { useState, useEffect } from 'react';
import {
    Box,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Button,
    TextField,
    Typography,
    IconButton,
    CircularProgress,
    MenuItem,
    Select,
    FormControl,
    InputLabel,
    Alert,
    Snackbar,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Autocomplete
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import AddIcon from '@mui/icons-material/Add';
import SaveIcon from '@mui/icons-material/Save';
import CancelIcon from '@mui/icons-material/Cancel';
import { itemAttributeApi, ItemAttributeDto } from '../../api/itemAttributeApi';
import { productGroupPriceApi, ProductGroupPriceDto } from '../../api/productGroupPriceApi';
import { useTheme } from '../../contexts/ThemeContext';

interface PriceRow {
    groupCode: string;
    groupDescription: string;
    price: number;
    currencyCode: string;
    isEditing: boolean;
    isNew?: boolean; // Veritabanında henüz yoksa
}

const ProductGroupPriceListPage: React.FC = () => {
    const { theme } = useTheme();
    const [rows, setRows] = useState<PriceRow[]>([]);
    const [availableGroups, setAvailableGroups] = useState<ItemAttributeDto[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);

    // Yeni ekleme state'leri
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [selectedGroup, setSelectedGroup] = useState<ItemAttributeDto | null>(null);
    const [newPrice, setNewPrice] = useState<string>('');
    const [newCurrency, setNewCurrency] = useState<string>('TRY');

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            // 1. Tüm ürün gruplarını çek (Nebim/Local)
            const groups = await itemAttributeApi.getProductGroups();
            setAvailableGroups(groups);

            // 2. Kayıtlı fiyatları çek
            const prices = await productGroupPriceApi.getAll();
            const priceMap = new Map<string, ProductGroupPriceDto>();
            prices.forEach(p => priceMap.set(p.productGroupCode, p));

            // 3. Birleştir
            const combinedRows: PriceRow[] = groups.map(g => {
                const existingPrice = priceMap.get(g.attributeCode);
                return {
                    groupCode: g.attributeCode,
                    groupDescription: g.attributeDescription,
                    price: existingPrice ? existingPrice.price : 0,
                    currencyCode: existingPrice ? existingPrice.currencyCode : 'USD',
                    isEditing: false,
                    isNew: !existingPrice
                };
            });

            setRows(combinedRows);
        } catch (err: any) {
            setError('Veriler yüklenirken hata oluştu.');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleEdit = (groupCode: string) => {
        setRows(rows.map(r => r.groupCode === groupCode ? { ...r, isEditing: true } : r));
    };

    const handleCancel = (groupCode: string) => {
        // İptal edince yeniden yüklemek (veya eski haline getirmek) en temizi
        loadData();
    };

    const handleSave = async (row: PriceRow) => {
        try {
            await productGroupPriceApi.setPrice({
                productGroupCode: row.groupCode,
                price: Number(row.price),
                currencyCode: row.currencyCode
            });

            setSuccessMsg('Fiyat kaydedildi.');
            setRows(rows.map(r => r.groupCode === row.groupCode ? { ...r, isEditing: false, isNew: false } : r));
        } catch (err: any) {
            setError('Kaydedilemedi: ' + err.message);
        }
    };

    const handleChange = (groupCode: string, field: keyof PriceRow, value: any) => {
        setRows(rows.map(r =>
            r.groupCode === groupCode ? { ...r, [field]: value } : r
        ));
    };

    const handleAddSave = async () => {
        if (!selectedGroup) {
            setError('Lütfen bir ürün grubu seçin.');
            return;
        }
        if (!newPrice || isNaN(Number(newPrice))) {
            setError('Lütfen geçerli bir fiyat girin.');
            return;
        }

        try {
            await productGroupPriceApi.setPrice({
                productGroupCode: selectedGroup.attributeCode,
                price: Number(newPrice),
                currencyCode: newCurrency
            });

            setSuccessMsg('Yeni fiyat başarıyla eklendi.');
            setIsAddOpen(false);
            setSelectedGroup(null);
            setNewPrice('');
            setNewCurrency('TRY');

            // Verileri yenile
            loadData();
        } catch (err: any) {
            setError('Eklenirken hata oluştu: ' + err.message);
        }
    };

    return (
        <Box sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                <Typography variant="h5" sx={{ fontWeight: 'bold' }}>
                    Ürün Grubu Fiyat Listesi
                </Typography>
                <Button
                    variant="contained"
                    color="primary"
                    startIcon={<AddIcon />}
                    onClick={() => setIsAddOpen(true)}
                >
                    Yeni Fiyat Ekle
                </Button>
            </Box>

            <Typography variant="body2" sx={{ mb: 3, color: 'text.secondary' }}>
                Burada belirlediğiniz fiyatlar Teklif ve Sözleşme oluşturulurken varsayılan olarak gelecektir.
            </Typography>

            {loading ? (
                <CircularProgress />
            ) : (
                <TableContainer component={Paper} elevation={3}>
                    <Table>
                        <TableHead sx={{ backgroundColor: theme.palette.action.hover }}>
                            <TableRow>
                                <TableCell sx={{ fontWeight: 'bold' }}>Ürün Grubu Kodu</TableCell>
                                <TableCell sx={{ fontWeight: 'bold' }}>Ürün Grubu Adı</TableCell>
                                <TableCell sx={{ fontWeight: 'bold' }}>Varsayılan Fiyat</TableCell>
                                <TableCell sx={{ fontWeight: 'bold' }}>Para Birimi</TableCell>
                                <TableCell align="right" sx={{ fontWeight: 'bold' }}>İşlemler</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {rows.map((row) => (
                                <TableRow key={row.groupCode}>
                                    <TableCell>{row.groupCode}</TableCell>
                                    <TableCell>{row.groupDescription}</TableCell>
                                    <TableCell>
                                        {row.isEditing ? (
                                            <TextField
                                                type="number"
                                                size="small"
                                                value={row.price}
                                                onChange={(e) => handleChange(row.groupCode, 'price', e.target.value)}
                                                sx={{ width: 120 }}
                                            />
                                        ) : (
                                            <Typography fontWeight="500">
                                                {new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2 }).format(row.price)}
                                            </Typography>
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        {row.isEditing ? (
                                            <FormControl size="small" sx={{ width: 100 }}>
                                                <Select
                                                    value={row.currencyCode}
                                                    onChange={(e) => handleChange(row.groupCode, 'currencyCode', e.target.value)}
                                                >
                                                    <MenuItem value="TRY">TRY</MenuItem>
                                                    <MenuItem value="USD">USD</MenuItem>
                                                    <MenuItem value="EUR">EUR</MenuItem>
                                                </Select>
                                            </FormControl>
                                        ) : (
                                            <Typography>{row.currencyCode}</Typography>
                                        )}
                                    </TableCell>
                                    <TableCell align="right">
                                        {row.isEditing ? (
                                            <>
                                                <IconButton color="success" onClick={() => handleSave(row)}>
                                                    <SaveIcon />
                                                </IconButton>
                                                <IconButton color="error" onClick={() => handleCancel(row.groupCode)}>
                                                    <CancelIcon />
                                                </IconButton>
                                            </>
                                        ) : (
                                            <IconButton color="primary" onClick={() => handleEdit(row.groupCode)}>
                                                <EditIcon />
                                            </IconButton>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))}
                            {rows.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={5} align="center">Kayıt bulunamadı</TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}

            <Dialog open={isAddOpen} onClose={() => setIsAddOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Yeni Fiyat Ekle</DialogTitle>
                <DialogContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
                        <Autocomplete
                            options={availableGroups}
                            getOptionLabel={(option) => `${option.attributeCode} - ${option.attributeDescription}`}
                            value={selectedGroup}
                            onChange={(e, newValue) => setSelectedGroup(newValue)}
                            renderInput={(params) => <TextField {...params} label="Ürün Ana Grubu" required />}
                        />
                        <Box sx={{ display: 'flex', gap: 2 }}>
                            <TextField
                                label="Fiyat"
                                type="number"
                                value={newPrice}
                                onChange={(e) => setNewPrice(e.target.value)}
                                required
                                fullWidth
                            />
                            <FormControl sx={{ minWidth: 120 }}>
                                <InputLabel>Para Birimi</InputLabel>
                                <Select
                                    value={newCurrency}
                                    label="Para Birimi"
                                    onChange={(e) => setNewCurrency(e.target.value)}
                                >
                                    <MenuItem value="TRY">TRY</MenuItem>
                                    <MenuItem value="USD">USD</MenuItem>
                                    <MenuItem value="EUR">EUR</MenuItem>
                                </Select>
                            </FormControl>
                        </Box>
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setIsAddOpen(false)}>İptal</Button>
                    <Button onClick={handleAddSave} variant="contained" color="primary">
                        Kaydet
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar open={!!error} autoHideDuration={6000} onClose={() => setError(null)}>
                <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>
            </Snackbar>
            <Snackbar open={!!successMsg} autoHideDuration={3000} onClose={() => setSuccessMsg(null)}>
                <Alert severity="success" onClose={() => setSuccessMsg(null)}>{successMsg}</Alert>
            </Snackbar>
        </Box>
    );
};

export default ProductGroupPriceListPage;
