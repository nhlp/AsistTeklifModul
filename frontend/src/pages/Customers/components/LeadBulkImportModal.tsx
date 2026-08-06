import { useState, useRef } from 'react';
import {
    Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Typography,
    Table, TableHead, TableBody, TableRow, TableCell, TableContainer, Select,
    MenuItem, FormControl, Alert, CircularProgress, Checkbox,
    FormControlLabel, Chip, Stack, Paper, List, ListItem, ListItemText
} from '@mui/material';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { leadApi, LeadImportPreview, LeadImportResult } from '../../../api/leadApi';

interface LeadBulkImportModalProps {
    open: boolean;
    onClose: () => void;
    onImported: () => void; // liste yenileme
}

// Backend'deki ValidLeadImportTargets ile birebir aynı olmalı
const TARGET_FIELDS: { value: string; label: string }[] = [
    { value: 'ignore', label: '— Aktarma —' },
    { value: 'companyName', label: 'Firma Adı' },
    { value: 'city', label: 'İl' },
    { value: 'address', label: 'Adres' },
    { value: 'phone', label: 'Telefon' },
    { value: 'email', label: 'E-Posta' },
    { value: 'contactName', label: 'Kontak — Ad Soyad' },
    { value: 'contactPhone', label: 'Kontak — Telefon' },
    { value: 'source', label: 'Kaynak' },
    { value: 'approvalStatus', label: 'Onay Durumu' },
    { value: 'note', label: 'Not / Son Durum Açıklaması' },
    { value: 'openedDate', label: 'Aday Açılış Tarihi' },
    { value: 'opportunityDate', label: 'Fırsat Açılış Tarihi' },
    { value: 'finalStatus', label: 'Son Durum' },
    { value: 'excelKalanSureTarihi', label: 'Kalan Süre (Tarih)' },
    { value: 'excelKalanGun', label: 'Kalan Süre / Gün (Sayı)' },
    { value: 'excelFirsatGecerlilikTarihi', label: 'Fırsat Geçerlilik Tarihi' },
];

// Başlık metninden alan tahmini (başlık satırı varsa)
const guessTarget = (header: string): string => {
    const h = header
        .toLocaleLowerCase('tr-TR')
        .replace(/İ/g, 'i').replace(/ı/g, 'i').replace(/ü/g, 'u')
        .replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ç/g, 'c');
    if (!h) return 'ignore';
    if (h.includes('firma') || h.includes('unvan')) return 'companyName';
    if (h.includes('firsat') && h.includes('gecerlilik')) return 'excelFirsatGecerlilikTarihi';
    if (h.includes('kalan sure') || h.includes('kalan gun')) return 'excelKalanSureTarihi'; // ilk eşleşen "kalan..." sütunu tarih kabul edilir, ikincisi elle "Sayı" olarak seçilebilir
    if (h === 'il' || h.includes('sehir')) return 'city';
    if (h.includes('adres')) return 'address';
    if (h.includes('onay')) return 'approvalStatus';
    if (h.includes('kaynak')) return 'source';
    if (h.includes('firsat') && h.includes('acilis')) return 'opportunityDate';
    if (h.includes('aday') && h.includes('acilis')) return 'openedDate';
    // "MÜŞTERİ ADAY SON DURUM" gibi uzun serbest metin sütunları not olarak eşleşsin;
    // sadece "SON DURUM" başlığı kısa/kategorik durum alanına gitsin.
    if (h.includes('musteri') && h.includes('son durum')) return 'note';
    if (h.includes('musteri ad')) return 'companyName';
    if (h.includes('son durum')) return 'finalStatus';
    if (h.includes('durum')) return 'note';
    if (h.includes('mail') || h.includes('posta')) return 'email';
    if (h.includes('tel') || h.includes('gsm') || h.includes('cep')) return 'phone';
    if (h.includes('yetkili') || h.includes('kisi')) return 'contactName';
    return 'ignore';
};

const columnLetter = (index: number): string => {
    let s = '';
    let n = index;
    do { s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26) - 1; } while (n >= 0);
    return s;
};

export default function LeadBulkImportModal({ open, onClose, onImported }: LeadBulkImportModalProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<LeadImportPreview | null>(null);
    const [mapping, setMapping] = useState<string[]>([]);
    const [hasHeaderRow, setHasHeaderRow] = useState(true);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<LeadImportResult | null>(null);

    const reset = () => {
        setFile(null); setPreview(null); setMapping([]); setError(null);
        setResult(null); setHasHeaderRow(true);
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
            const data = await leadApi.previewImport(selected);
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
        if (!mapping.includes('companyName')) {
            setError("En az bir sütunu 'Firma Adı' olarak eşleştirmelisiniz.");
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const data = await leadApi.importLeads(file, mapping, hasHeaderRow);
            setResult(data);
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
                    <span>Excel'den Toplu Müşteri Adayı Aktarımı</span>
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
                            <Chip label={`${result.imported} aday eklendi`} color="success" />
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
                            Aktarılan tüm kayıtlar "Aday" durumunda açıldı. Excel'deki "Son Durum" metni olduğu gibi
                            saklandı ve düzenleme ekranından değiştirilebilir; sistemin onay/fırsat akışı listeden
                            yönetilmeye devam eder.
                        </Alert>
                    </Box>
                ) : !preview ? (
                    /* DOSYA SEÇİM EKRANI */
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
                        </Stack>

                        <Alert severity="info" sx={{ mb: 2 }}>
                            Her Excel sütununu aktarılacağı alana eşleştirin. "Kalan Süre", "Kalan Süre / Gün" ve
                            "Fırsat Geçerlilik Tarihi" sütunları Excel'deki değerleriyle birebir aktarılır ve
                            listede/aday detayında olduğu gibi görünür — sistem bu değerleri yeniden hesaplamaz.
                            Okunamayan (#DEĞER! vb.) hücreler otomatik olarak boş bırakılır. "— Aktarma —" seçilen
                            sütunlar yok sayılır.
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
