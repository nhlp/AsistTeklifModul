import { useRef, useState } from 'react';
import {
    Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Typography,
    Alert, CircularProgress, List, ListItem, ListItemText, Stack, Chip
} from '@mui/material';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import { salesOpportunityApi, SalesOpportunityImportResult } from '../../../api/salesOpportunityApi';

interface Props {
    open: boolean;
    onClose: () => void;
    onImported: () => void; // liste yenileme
}

// "Satış Fırsat Raporu" sabit formatındaki Excel'i tek adımda içe aktarır — Lead içe aktarımının
// aksine sütun eşleştirme sihirbazı gerekmez, backend her iki sayfayı (Güncel Müşteri / Müşteri
// Adayı) başlık metninden kendisi tanır.
export default function SalesOpportunityImportModal({ open, onClose, onImported }: Props) {
    const [file, setFile] = useState<File | null>(null);
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<SalesOpportunityImportResult | null>(null);
    const [error, setError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const reset = () => {
        setFile(null);
        setResult(null);
        setError(null);
    };

    const handleClose = () => {
        reset();
        onClose();
    };

    const handleImport = async () => {
        if (!file) return;
        setLoading(true);
        setError(null);
        try {
            const res = await salesOpportunityApi.importExcel(file);
            setResult(res);
            onImported();
        } catch (err: any) {
            setError(err?.response?.data?.message || 'İçe aktarma sırasında bir hata oluştu.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
            <DialogTitle>Excel'den İçe Aktar</DialogTitle>
            <DialogContent>
                {!result && (
                    <>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                            "Güncel Müşteri" ve "Müşteri Adayı" sayfalarını içeren Satış Fırsat Raporu (.xlsx)
                            dosyasını yükleyin. Sayfalar otomatik tanınır, müşteri adları sistemdeki kayıtlarla
                            eşleştirilmeye çalışılır.
                        </Typography>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".xlsx,.xlsm"
                            hidden
                            onChange={e => setFile(e.target.files?.[0] || null)}
                        />
                        <Button
                            variant="outlined"
                            startIcon={<UploadFileIcon />}
                            onClick={() => fileInputRef.current?.click()}
                            fullWidth
                            sx={{ py: 1.5 }}
                        >
                            {file ? file.name : 'Excel Dosyası Seç'}
                        </Button>
                        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
                    </>
                )}

                {result && (
                    <Box>
                        <Alert severity={result.imported > 0 ? 'success' : 'info'} sx={{ mb: 2 }}>
                            {result.imported} fırsat kaydı eklendi.
                        </Alert>
                        <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
                            <Chip label={`Eşleşen müşteri: ${result.matchedCustomerCount}`} color="success" size="small" />
                            <Chip label={`Eşleşmeyen isim: ${result.unmatchedCount}`} color="warning" size="small" />
                            <Chip label={`Atlanan (mükerrer): ${result.skippedCount}`} size="small" />
                        </Stack>

                        {result.unmatched.length > 0 && (
                            <>
                                <Typography variant="subtitle2" sx={{ mt: 2 }}>
                                    Sistemde kayıtlı bir müşteri/müşteri adayıyla eşleşmeyen satırlar
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                    Kayıt yine de eklendi; isim serbest metin olarak saklandı. Dilerseniz sonradan
                                    düzenleme ekranından doğru müşteriye bağlayabilirsiniz.
                                </Typography>
                                <List dense sx={{ maxHeight: 200, overflow: 'auto' }}>
                                    {result.unmatched.map((u, i) => (
                                        <ListItem key={i} disableGutters>
                                            <ListItemText primary={u.reason} secondary={`${u.sheet} — satır ${u.row}`} />
                                        </ListItem>
                                    ))}
                                </List>
                            </>
                        )}

                        {result.skipped.length > 0 && (
                            <>
                                <Typography variant="subtitle2" sx={{ mt: 2 }}>Atlanan satırlar</Typography>
                                <List dense sx={{ maxHeight: 150, overflow: 'auto' }}>
                                    {result.skipped.map((s, i) => (
                                        <ListItem key={i} disableGutters>
                                            <ListItemText primary={s.reason} secondary={`${s.sheet} — satır ${s.row}`} />
                                        </ListItem>
                                    ))}
                                </List>
                            </>
                        )}
                    </Box>
                )}
            </DialogContent>
            <DialogActions>
                {!result ? (
                    <>
                        <Button onClick={handleClose} disabled={loading}>Vazgeç</Button>
                        <Button
                            variant="contained"
                            startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <CloudUploadIcon />}
                            onClick={handleImport}
                            disabled={!file || loading}
                        >
                            İçe Aktar
                        </Button>
                    </>
                ) : (
                    <Button onClick={handleClose} variant="contained">Kapat</Button>
                )}
            </DialogActions>
        </Dialog>
    );
}
