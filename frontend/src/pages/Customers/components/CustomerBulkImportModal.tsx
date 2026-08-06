import { useState, useRef } from 'react';
import {
    Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Typography,
    Table, TableHead, TableBody, TableRow, TableCell, TableContainer, Select,
    MenuItem, FormControl, InputLabel, Alert, CircularProgress, Checkbox,
    FormControlLabel, Chip, Stack, Paper, List, ListItem, ListItemText
} from '@mui/material';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import DownloadIcon from '@mui/icons-material/Download';
import api from '../../../api/apiClient';

interface CustomerBulkImportModalProps {
    open: boolean;
    onClose: () => void;
    onImported: () => void; // liste yenileme
}

interface PreviewData {
    columnCount: number;
    totalRows: number;
    rows: string[][];
}

interface ImportResult {
    imported: number;
    skippedCount: number;
    emptyRows: number;
    skipped: { row: number; reason: string }[];
}

// Backend'deki ValidTargets ile birebir aynı olmalı
const TARGET_FIELDS: { value: string; label: string }[] = [
    { value: 'ignore', label: '— Aktarma —' },
    { value: 'currAccCode', label: 'Nebim Kodu' },
    { value: 'name', label: 'Firma Unvanı' },
    { value: 'firstName', label: 'Ad (Perakende)' },
    { value: 'lastName', label: 'Soyad (Perakende)' },
    { value: 'taxOffice', label: 'Vergi Dairesi' },
    { value: 'taxNumber', label: 'Vergi No' },
    { value: 'identityNum', label: 'TC Kimlik No' },
    { value: 'mersisNum', label: 'Mersis No' },
    { value: 'creditLimit', label: 'Kredi Limiti' },
    { value: 'surum', label: 'Sürüm' },
    { value: 'phone', label: 'Telefon' },
    { value: 'email', label: 'E-Posta' },
    { value: 'address', label: 'Adres' },
    { value: 'contactName', label: 'İletişim Kişisi — Ad Soyad' },
    { value: 'contactRole', label: 'İletişim Kişisi — Görev' },
    { value: 'contactPhone', label: 'İletişim Kişisi — Telefon' },
    { value: 'contactEmail', label: 'İletişim Kişisi — E-Posta' },
];

const CUSTOMER_TYPES = [
    { value: 1, label: 'Tedarikçi' },
    { value: 3, label: 'Toptan Müşteri' },
    { value: 4, label: 'Perakende Müşteri' },
    { value: 5, label: 'Mağaza' },
];

// Başlık metninden alan tahmini (başlık satırı varsa)
const guessTarget = (header: string): string => {
    const h = header
        .toLocaleLowerCase('tr-TR')
        .replace(/İ/g, 'i').replace(/ı/g, 'i').replace(/ü/g, 'u')
        .replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ç/g, 'c');
    if (!h) return 'ignore';
    if (h.includes('nebim') || h.includes('cari') || h === 'kod' || h.includes('musteri no')) return 'currAccCode';
    if (h.includes('vergi dairesi')) return 'taxOffice';
    if (h.includes('vergi')) return 'taxNumber';
    if (h.includes('mersis')) return 'mersisNum';
    if (h.includes('kimlik') || h === 'tc' || h.includes('tckn')) return 'identityNum';
    if (h.includes('surum')) return 'surum';
    if (h.includes('limit')) return 'creditLimit';
    if (h.includes('yetkili') || h.includes('kisi')) return 'contactName';
    if (h.includes('gorev') || h.includes('pozisyon')) return 'contactRole';
    if (h.includes('mail') || h.includes('posta')) return 'email';
    if (h.includes('tel') || h.includes('gsm') || h.includes('cep')) return 'phone';
    if (h.includes('adres')) return 'address';
    if (h.includes('unvan') || h.includes('firma') || h.includes('musteri') || h === 'ad' || h.includes('isim')) return 'name';
    return 'ignore';
};

const columnLetter = (index: number): string => {
    let s = '';
    let n = index;
    do { s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26) - 1; } while (n >= 0);
    return s;
};

export default function CustomerBulkImportModal({ open, onClose, onImported }: CustomerBulkImportModalProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<PreviewData | null>(null);
    const [mapping, setMapping] = useState<string[]>([]);
    const [hasHeaderRow, setHasHeaderRow] = useState(true);
    const [customerType, setCustomerType] = useState(3);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<ImportResult | null>(null);
    const [templateDownloading, setTemplateDownloading] = useState(false);

    const handleDownloadTemplate = async () => {
        setTemplateDownloading(true);
        setError(null);
        try {
            const response = await api.get('/api/customers/import/template', { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', 'musteri_ice_aktarma_ornek_sablon.xlsx');
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } catch {
            setError('Örnek şablon indirilemedi.');
        } finally {
            setTemplateDownloading(false);
        }
    };

    const reset = () => {
        setFile(null); setPreview(null); setMapping([]); setError(null);
        setResult(null); setHasHeaderRow(true); setCustomerType(3);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleClose = () => {
        if (result && result.imported > 0) onImported();
        reset();
        onClose();
    };

    const handleFileSelected = async (selected: File | null) => {
        if (!selected) return;
        setFile(selected);
        setError(null);
        setResult(null);
        setLoading(true);
        try {
            const formData = new FormData();
            formData.append('file', selected);
            const response = await api.post('/api/customers/import/preview', formData, {
                headers: { 'Content-Type': 'multipart/form-data' } // apiClient varsayılanı JSON — FormData için şart
            });
            const data: PreviewData = response.data;
            setPreview(data);
            // Başlık satırından otomatik tahmin
            const headerRow = data.rows[0] || [];
            setMapping(Array.from({ length: data.columnCount }, (_, i) => guessTarget(headerRow[i] || '')));
        } catch (err: any) {
            const status = err.response?.status;
            setError(err.response?.data?.message
                || (status === 404
                    ? 'Önizleme servisi bulunamadı (404). Backend yeniden başlatılmamış olabilir.'
                    : `Dosya önizlemesi alınamadı${status ? ` (HTTP ${status})` : ''}.`));
            setFile(null);
            setPreview(null);
        } finally {
            setLoading(false);
        }
    };

    const handleImport = async () => {
        if (!file || !preview) return;
        if (!mapping.includes('name') && !mapping.includes('firstName')) {
            setError("En az bir sütunu 'Firma Unvanı' (veya 'Ad') olarak eşleştirmelisiniz.");
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('mapping', JSON.stringify(mapping));
            formData.append('hasHeaderRow', String(hasHeaderRow));
            formData.append('customerType', String(customerType));
            const response = await api.post('/api/customers/import', formData, {
                headers: { 'Content-Type': 'multipart/form-data' } // apiClient varsayılanı JSON — FormData için şart
            });
            setResult(response.data);
        } catch (err: any) {
            setError(err.response?.data?.message || 'İçe aktarma sırasında hata oluştu.');
        } finally {
            setLoading(false);
        }
    };

    // Önizlemede gösterilecek örnek veri satırları (başlık hariç)
    const sampleRows = preview ? preview.rows.slice(hasHeaderRow ? 1 : 0, (hasHeaderRow ? 1 : 0) + 3) : [];
    const headerRow = preview && hasHeaderRow ? preview.rows[0] : null;
    const dataRowCount = preview ? preview.totalRows - (hasHeaderRow ? 1 : 0) : 0;

    return (
        <Dialog open={open} onClose={handleClose} maxWidth="lg" fullWidth>
            <DialogTitle>
                <Stack direction="row" alignItems="center" spacing={1}>
                    <UploadFileIcon color="primary" />
                    <span>Excel'den Toplu Müşteri Aktarımı</span>
                </Stack>
            </DialogTitle>
            <DialogContent dividers>
                {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

                {/* SONUÇ EKRANI */}
                {result ? (
                    <Box sx={{ textAlign: 'center', py: 2 }}>
                        <CheckCircleIcon color="success" sx={{ fontSize: 56, mb: 1 }} />
                        <Typography variant="h6" gutterBottom>İçe aktarma tamamlandı</Typography>
                        <Stack direction="row" spacing={1} justifyContent="center" sx={{ mb: 2 }}>
                            <Chip label={`${result.imported} kayıt eklendi`} color="success" />
                            {result.skippedCount > 0 && <Chip label={`${result.skippedCount} satır atlandı`} color="warning" />}
                            {result.emptyRows > 0 && <Chip label={`${result.emptyRows} boş satır`} variant="outlined" />}
                        </Stack>
                        {result.skipped.length > 0 && (
                            <Paper variant="outlined" sx={{ maxHeight: 240, overflow: 'auto', textAlign: 'left' }}>
                                <List dense>
                                    {result.skipped.map((s, i) => (
                                        <ListItem key={i}>
                                            <ListItemText primary={`Satır ${s.row}: ${s.reason}`} />
                                        </ListItem>
                                    ))}
                                </List>
                            </Paper>
                        )}
                        <Alert severity="info" sx={{ mt: 2, textAlign: 'left' }}>
                            Kayıtlar "Müşteri Adayı" değil, doğrudan <b>Müşteri</b> olarak eklendi; listede Nebim'e
                            gönderilene kadar <b>(Yerel)</b> etiketiyle görünürler. Nebim'e <b>gönderilmedi</b> — listeden
                            müşterileri seçip "Nebim'e Gönder" ile aktarımı başlatabilirsiniz.
                        </Alert>
                    </Box>
                ) : !preview ? (
                    /* DOSYA SEÇİM EKRANI */
                    <Box>
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ xs: 'stretch', sm: 'center' }} sx={{ mb: 2 }}>
                            <Typography variant="body2" color="text.secondary" sx={{ flexGrow: 1 }}>
                                Emin değilseniz önce örnek şablonu indirip sütunları ona göre hazırlayın.
                            </Typography>
                            <Button
                                variant="outlined"
                                size="small"
                                startIcon={templateDownloading ? <CircularProgress size={16} /> : <DownloadIcon />}
                                onClick={handleDownloadTemplate}
                                disabled={templateDownloading}
                            >
                                Örnek Excel Şablonunu İndir
                            </Button>
                        </Stack>
                        <Box
                            sx={{
                                border: '2px dashed', borderColor: 'divider', borderRadius: 2,
                                p: 6, textAlign: 'center', cursor: 'pointer',
                                '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' }
                            }}
                            onClick={() => fileInputRef.current?.click()}
                        >
                            {loading ? (
                                <CircularProgress />
                            ) : (
                                <>
                                    <CloudUploadIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
                                    <Typography>Excel dosyası seçmek için tıklayın (.xlsx)</Typography>
                                    <Typography variant="caption" color="text.secondary">
                                        Dosya yüklendikten sonra sütunları hangi alana aktarılacağını seçeceksiniz.
                                    </Typography>
                                </>
                            )}
                        </Box>
                    </Box>
                ) : (
                    /* SÜTUN EŞLEŞTİRME EKRANI */
                    <Box>
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="center" sx={{ mb: 2 }}>
                            <Chip label={file?.name} onDelete={reset} />
                            <Typography variant="body2" color="text.secondary">{dataRowCount} veri satırı</Typography>
                            <Box sx={{ flexGrow: 1 }} />
                            <FormControlLabel
                                control={<Checkbox checked={hasHeaderRow} onChange={(e) => setHasHeaderRow(e.target.checked)} />}
                                label="İlk satır başlık"
                            />
                            <FormControl size="small" sx={{ minWidth: 180 }}>
                                <InputLabel>Müşteri Tipi (tümü)</InputLabel>
                                <Select value={customerType} label="Müşteri Tipi (tümü)" onChange={(e) => setCustomerType(Number(e.target.value))}>
                                    {CUSTOMER_TYPES.map(t => <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>)}
                                </Select>
                            </FormControl>
                        </Stack>

                        <Alert severity="info" sx={{ mb: 2 }}>
                            Her Excel sütununu aktarılacağı alana eşleştirin. Birden fazla iletişim kişisi için her kişinin
                            adı ayrı bir "İletişim Kişisi — Ad Soyad" sütunuyla başlar; sağındaki görev/telefon/e-posta
                            sütunları o kişiye bağlanır. "— Aktarma —" seçilen sütunlar yok sayılır.
                        </Alert>

                        <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 420 }}>
                            <Table size="small" stickyHeader>
                                <TableHead>
                                    <TableRow>
                                        <TableCell sx={{ fontWeight: 'bold', minWidth: 70 }}>Sütun</TableCell>
                                        {hasHeaderRow && <TableCell sx={{ fontWeight: 'bold', minWidth: 140 }}>Başlık</TableCell>}
                                        <TableCell sx={{ fontWeight: 'bold', minWidth: 200 }}>Örnek Veri</TableCell>
                                        <TableCell sx={{ fontWeight: 'bold', minWidth: 220 }}>Aktarılacak Alan</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {Array.from({ length: preview.columnCount }, (_, colIndex) => (
                                        <TableRow key={colIndex} hover selected={mapping[colIndex] !== 'ignore'}>
                                            <TableCell><Chip label={columnLetter(colIndex)} size="small" variant="outlined" /></TableCell>
                                            {hasHeaderRow && (
                                                <TableCell>
                                                    <Typography variant="body2" fontWeight={600}>{headerRow?.[colIndex] || '-'}</Typography>
                                                </TableCell>
                                            )}
                                            <TableCell>
                                                {sampleRows.map((r, i) => (
                                                    <Typography key={i} variant="caption" display="block" noWrap sx={{ maxWidth: 260 }} color="text.secondary">
                                                        {r[colIndex] || <i>boş</i>}
                                                    </Typography>
                                                ))}
                                            </TableCell>
                                            <TableCell>
                                                <FormControl size="small" fullWidth>
                                                    <Select
                                                        value={mapping[colIndex] || 'ignore'}
                                                        onChange={(e) => {
                                                            const updated = [...mapping];
                                                            updated[colIndex] = e.target.value;
                                                            setMapping(updated);
                                                        }}
                                                    >
                                                        {TARGET_FIELDS.map(f => (
                                                            <MenuItem key={f.value} value={f.value}>{f.label}</MenuItem>
                                                        ))}
                                                    </Select>
                                                </FormControl>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </Box>
                )}

                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.xlsm"
                    hidden
                    onChange={(e) => handleFileSelected(e.target.files?.[0] || null)}
                />
            </DialogContent>
            <DialogActions>
                <Button onClick={handleClose}>{result ? 'Kapat' : 'İptal'}</Button>
                {preview && !result && (
                    <Button
                        variant="contained"
                        onClick={handleImport}
                        disabled={loading}
                        startIcon={loading ? <CircularProgress size={18} /> : <UploadFileIcon />}
                    >
                        {dataRowCount} Satırı İçe Aktar
                    </Button>
                )}
            </DialogActions>
        </Dialog>
    );
}
