import { useEffect, useMemo, useState } from 'react';
import {
    Box, Typography, CircularProgress, Paper, Table, TableContainer, TableHead, TableBody,
    TableRow, TableCell, IconButton, Button, TextField, Chip, Tooltip, Stack, InputAdornment,
    Snackbar, Alert, Dialog, DialogTitle, DialogContent, DialogActions
} from '@mui/material';
import {
    Add as AddIcon, Edit as EditIcon, DeleteOutline as DeleteIcon,
    UploadFile as UploadFileIcon, Search as SearchIcon
} from '@mui/icons-material';
import { salesOpportunityApi, SalesOpportunity, SalesOpportunityCategory } from '../../api/salesOpportunityApi';
import { formatDateShort } from '../../utils/dateUtils';
import { usePermission } from '../../auth/PermissionGuard';
import SalesOpportunityFormModal from './components/SalesOpportunityFormModal';
import SalesOpportunityImportModal from './components/SalesOpportunityImportModal';

const normalizeTr = (s: string) => s
    .toLocaleLowerCase('tr-TR')
    .replace(/İ/g, 'i').replace(/ı/g, 'i').replace(/ü/g, 'u')
    .replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ç/g, 'c');

const formatMoney = (v?: number | null) =>
    v === null || v === undefined ? '-' : new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(v);

const durumColor = (durum?: string | null): 'default' | 'success' | 'error' | 'info' => {
    const d = normalizeTr(durum || '');
    if (d.includes('satildi') || d === 's') return 'success';
    if (d.includes('iptal')) return 'error';
    if (d.includes('teklif') || d === 't') return 'info';
    return 'default';
};

const getSearchableText = (o: SalesOpportunity): string => normalizeTr([
    o.musteriAdi, o.durum, o.yorum, o.firsatAciklamasi, o.firsatTipi, o.icerik, o.il, o.dovizliTeklif,
].filter(Boolean).join(' '));

interface Props {
    category: number;
    title: string; // "Güncel Müşteri Fırsatları" / "Müşteri Adayı Fırsatları"
}

export default function SalesOpportunityListPage({ category, title }: Props) {
    const isGuncelMusteri = category === SalesOpportunityCategory.GuncelMusteri;
    const canCreate = usePermission('Permissions.SalesOpportunities.Create');
    const canEdit = usePermission('Permissions.SalesOpportunities.Edit');

    const [items, setItems] = useState<SalesOpportunity[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [importOpen, setImportOpen] = useState(false);
    const [editing, setEditing] = useState<SalesOpportunity | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<SalesOpportunity | null>(null);
    const [snackbar, setSnackbar] = useState<{ message: string; severity: 'success' | 'error' } | null>(null);

    const load = async () => {
        setLoading(true);
        try {
            const data = await salesOpportunityApi.list(category);
            setItems(data);
        } catch {
            setSnackbar({ message: 'Fırsat listesi alınamadı.', severity: 'error' });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, [category]);

    const filtered = useMemo(() => {
        const term = normalizeTr(search.trim());
        if (!term) return items;
        return items.filter(o => getSearchableText(o).includes(term));
    }, [items, search]);

    const handleDelete = async () => {
        if (!deleteTarget) return;
        try {
            await salesOpportunityApi.bulkDelete([deleteTarget.id]);
            setSnackbar({ message: 'Fırsat kaydı silindi.', severity: 'success' });
            setDeleteTarget(null);
            load();
        } catch {
            setSnackbar({ message: 'Silme sırasında hata oluştu.', severity: 'error' });
        }
    };

    return (
        <Box sx={{ p: 3 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }} flexWrap="wrap" gap={1}>
                <Typography variant="h5">{title}</Typography>
                <Stack direction="row" spacing={1}>
                    {canCreate && (
                        <Button variant="outlined" startIcon={<UploadFileIcon />} onClick={() => setImportOpen(true)}>
                            Excel'den İçe Aktar
                        </Button>
                    )}
                    {canCreate && (
                        <Button variant="contained" startIcon={<AddIcon />} onClick={() => { setEditing(null); setFormOpen(true); }}>
                            Yeni Fırsat
                        </Button>
                    )}
                </Stack>
            </Stack>

            <TextField
                placeholder="Ara (müşteri adı, durum, yorum...)"
                size="small"
                value={search}
                onChange={e => setSearch(e.target.value)}
                sx={{ mb: 2, width: 360 }}
                InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }}
            />

            {loading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
            ) : (
                <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>Müşteri Adı</TableCell>
                                {isGuncelMusteri ? (
                                    <>
                                        <TableCell>Teklif Tarihi</TableCell>
                                        <TableCell>Fırsat Tipi</TableCell>
                                        <TableCell>Fırsat Açıklaması</TableCell>
                                        <TableCell>İçerik</TableCell>
                                    </>
                                ) : (
                                    <>
                                        <TableCell>İl</TableCell>
                                        <TableCell>Teklif/Randevu Tarihi</TableCell>
                                    </>
                                )}
                                <TableCell>Dövizli Teklif</TableCell>
                                <TableCell align="right">İlk Teklif Bedeli</TableCell>
                                <TableCell align="right">{isGuncelMusteri ? 'NebimExtra Artış' : 'İlk NebimExtra'}</TableCell>
                                <TableCell align="right">{isGuncelMusteri ? 'Son Teklif Bedeli' : 'Son Teklif'}</TableCell>
                                {!isGuncelMusteri && <TableCell align="right">Son NebimExtra</TableCell>}
                                <TableCell>Durum</TableCell>
                                <TableCell>Yorum</TableCell>
                                <TableCell align="right">İşlemler</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {filtered.map(o => (
                                <TableRow key={o.id} hover>
                                    <TableCell>
                                        <Tooltip title={o.customerLinked ? 'Sistemde kayıtlı müşteri/müşteri adayına bağlı' : 'Sistemdeki kayıtlarla eşleşmedi — düzenlemek için tıklayın'}>
                                            <span
                                                onClick={() => { if (canEdit && !o.customerLinked) { setEditing(o); setFormOpen(true); } }}
                                                style={!o.customerLinked && canEdit ? { cursor: 'pointer', textDecoration: 'underline dotted' } : undefined}
                                            >
                                                {o.musteriAdi}{!o.customerLinked && ' ⚠️'}
                                            </span>
                                        </Tooltip>
                                    </TableCell>
                                    {isGuncelMusteri ? (
                                        <>
                                            <TableCell>{formatDateShort(o.teklifTarihi)}</TableCell>
                                            <TableCell>{o.firsatTipi || '-'}</TableCell>
                                            <TableCell>{o.firsatAciklamasi || '-'}</TableCell>
                                            <TableCell>{o.icerik || '-'}</TableCell>
                                        </>
                                    ) : (
                                        <>
                                            <TableCell>{o.il || '-'}</TableCell>
                                            <TableCell>{formatDateShort(o.teklifRandevuTarihi)}</TableCell>
                                        </>
                                    )}
                                    <TableCell>{o.dovizliTeklif || '-'}</TableCell>
                                    <TableCell align="right">{formatMoney(o.ilkTeklifBedeli)}</TableCell>
                                    <TableCell align="right">{formatMoney(o.nebimExtraBedeli)}</TableCell>
                                    <TableCell align="right">{formatMoney(o.sonTeklifBedeli)}</TableCell>
                                    {!isGuncelMusteri && <TableCell align="right">{formatMoney(o.sonNebimExtraBedeli)}</TableCell>}
                                    <TableCell>
                                        {o.durum ? <Chip label={o.durum} size="small" color={durumColor(o.durum)} /> : '-'}
                                    </TableCell>
                                    <TableCell sx={{ maxWidth: 200, whiteSpace: 'normal' }}>{o.yorum || '-'}</TableCell>
                                    <TableCell align="right">
                                        {canEdit && (
                                            <Tooltip title="Düzenle">
                                                <IconButton size="small" onClick={() => { setEditing(o); setFormOpen(true); }}>
                                                    <EditIcon fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                        )}
                                        {canEdit && (
                                            <Tooltip title="Sil">
                                                <IconButton size="small" onClick={() => setDeleteTarget(o)}>
                                                    <DeleteIcon fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))}
                            {filtered.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={12} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                                        Kayıt bulunamadı.
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}

            <SalesOpportunityFormModal
                open={formOpen}
                category={category}
                opportunity={editing}
                onClose={() => setFormOpen(false)}
                onSaved={() => { setSnackbar({ message: 'Fırsat kaydedildi.', severity: 'success' }); load(); }}
            />
            <SalesOpportunityImportModal
                open={importOpen}
                onClose={() => setImportOpen(false)}
                onImported={load}
            />

            <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
                <DialogTitle>Fırsat kaydını sil</DialogTitle>
                <DialogContent>
                    <Typography>"{deleteTarget?.musteriAdi}" fırsat kaydını silmek istediğinize emin misiniz?</Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeleteTarget(null)}>Vazgeç</Button>
                    <Button color="error" variant="contained" onClick={handleDelete}>Sil</Button>
                </DialogActions>
            </Dialog>

            <Snackbar open={!!snackbar} autoHideDuration={4000} onClose={() => setSnackbar(null)}>
                {snackbar ? <Alert severity={snackbar.severity} onClose={() => setSnackbar(null)}>{snackbar.message}</Alert> : undefined}
            </Snackbar>
        </Box>
    );
}
