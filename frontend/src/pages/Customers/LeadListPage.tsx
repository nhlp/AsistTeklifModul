import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box, Typography, CircularProgress, Paper, Table, TableContainer,
    TableHead, TableBody, TableRow, TableCell, IconButton, Button, TextField,
    Chip, Tooltip, Stack, FormControl, InputLabel, Select, MenuItem,
    Dialog, DialogTitle, DialogContent, DialogActions, Snackbar, Alert, Checkbox,
    Popover, FormGroup, FormControlLabel, InputAdornment
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
    Add as AddIcon, Edit as EditIcon, CheckCircle as ApproveIcon,
    TrendingUp as OpportunityIcon, EmojiEvents as WinIcon, Cancel as LoseIcon,
    UploadFile as UploadFileIcon, DeleteOutline as DeleteIcon, ViewColumn as ViewColumnIcon,
    Search as SearchIcon
} from '@mui/icons-material';
import { leadApi, Lead, LeadStatus, LeadStatusLabels, LeadStatusColors } from '../../api/leadApi';
import { formatDateShort, getTodayLocalDate } from '../../utils/dateUtils';
import LeadBulkImportModal from './components/LeadBulkImportModal';

// Kazanıldığında adayın dönüşeceği gerçek müşteri tipleri (Nebim CurrAccTypeCode)
const WonCustomerTypeOptions = [
    { value: 3, label: 'Toptan Müşteri' },
    { value: 4, label: 'Perakende Müşteri' },
    { value: 5, label: 'Mağaza' },
];

const kalanGunColor = (kalanGun?: number | null): 'default' | 'success' | 'warning' | 'error' => {
    if (kalanGun === null || kalanGun === undefined) return 'default';
    if (kalanGun <= 3) return 'error';
    if (kalanGun <= 7) return 'warning';
    return 'success';
};

// Türkçe karakter/duyarlılık farkı gözetmeden karşılaştırma için normalize eder
const normalizeTr = (s: string) => s
    .toLocaleLowerCase('tr-TR')
    .replace(/İ/g, 'i').replace(/ı/g, 'i').replace(/ü/g, 'u')
    .replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ç/g, 'c');

type RowUrgency = 'cancelled' | 'expired' | 'warning' | 'normal';

// Sistemin kendi hesapladığı sayaç (Onaylandı/Fırsat Girildi akışı) ile Excel'den içe aktarılan
// kalan gün sayısı aynı bilgiyi taşır — kayıt sistem içinde aktif olarak takip ediliyorsa (kalanGun
// dolu) o değer öncelikli, aksi halde (henüz "Aday" durumundaysa) Excel'deki değer gösterilir.
const getEffectiveKalanGun = (lead: Lead): number | null =>
    lead.kalanGun ?? lead.excelKalanGun ?? null;

// Satır rengini belirleyen aciliyet durumu: önce Excel'deki "Son Durum" iptal mi diye bakar,
// yoksa etkin kalan gün sayısına göre karar verir.
const getRowUrgency = (lead: Lead): RowUrgency => {
    if (normalizeTr(lead.sonDurum || '').includes('iptal')) return 'cancelled';
    const effectiveKalanGun = getEffectiveKalanGun(lead);
    if (effectiveKalanGun !== null) {
        if (effectiveKalanGun < 0) return 'expired';
        if (effectiveKalanGun <= 7) return 'warning';
    }
    return 'normal';
};

const getAddressText = (lead: Lead) => lead.addresses?.[0]?.address || '-';
const getCityText = (lead: Lead) => lead.addresses?.[0]?.cityCode || '-';
const getContactText = (lead: Lead) => {
    const c = lead.contacts?.[0];
    if (!c) return '-';
    return [c.name, c.phone].filter(Boolean).join(' · ') || '-';
};

// Arama kutusu için: satırdaki her görünür alanı tek bir metinde toplayıp normalize eder
const getSearchableText = (lead: Lead): string => normalizeTr([
    lead.currAccDescription,
    lead.prospectCode,
    getCityText(lead),
    lead.onayDurumu,
    lead.kaynak,
    lead.not,
    lead.sonDurum,
    LeadStatusLabels[lead.leadStatus],
    getContactText(lead),
    lead.email,
    getAddressText(lead),
].filter(Boolean).join(' '));

export default function LeadListPage() {
    const navigate = useNavigate();
    const theme = useTheme();

    const [leads, setLeads] = useState<Lead[]>([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState<number | 'all'>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [importModalOpen, setImportModalOpen] = useState(false);
    const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' | 'info' }>({ open: false, message: '', severity: 'info' });

    const [opportunityDialog, setOpportunityDialog] = useState<{ open: boolean; lead: Lead | null; date: string }>({ open: false, lead: null, date: getTodayLocalDate() });
    const [confirmDialog, setConfirmDialog] = useState<{ open: boolean; lead: Lead | null; action: 'kazanildi' | 'kaybedildi' | null; customerType: number }>({ open: false, lead: null, action: null, customerType: WonCustomerTypeOptions[0].value });

    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [bulkDeleteDialogOpen, setBulkDeleteDialogOpen] = useState(false);
    const [bulkDeleting, setBulkDeleting] = useState(false);
    const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; lead: Lead | null }>({ open: false, lead: null });
    const [deleting, setDeleting] = useState(false);

    // Adres / Kontak / E-Posta sütunları varsayılan olarak gizli
    const [visibleExtraColumns, setVisibleExtraColumns] = useState({ contact: false, email: false, address: false });
    const [columnMenuAnchor, setColumnMenuAnchor] = useState<HTMLElement | null>(null);

    const fetchLeads = async () => {
        try {
            setLoading(true);
            const data = await leadApi.list();
            setLeads(data);
        } catch (err: any) {
            setSnackbar({ open: true, message: 'Müşteri adayları yüklenemedi.', severity: 'error' });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchLeads(); }, []);

    const filteredLeads = useMemo(() => {
        let result = statusFilter === 'all' ? leads : leads.filter(l => l.leadStatus === statusFilter);
        const q = normalizeTr(searchQuery.trim());
        if (q) result = result.filter(l => getSearchableText(l).includes(q));
        return result;
    }, [leads, statusFilter, searchQuery]);

    // Varsayılan sıralama: kalan süresi en az olan (en acil / en çok süresi geçmiş) en üstte.
    // Kalan gün bilgisi olmayan kayıtlar en sona düşer.
    const sortedLeads = useMemo(() => {
        return [...filteredLeads].sort((a, b) => {
            const av = getEffectiveKalanGun(a);
            const bv = getEffectiveKalanGun(b);
            if (av === null && bv === null) return 0;
            if (av === null) return 1;
            if (bv === null) return -1;
            return av - bv;
        });
    }, [filteredLeads]);

    // Filtre değişince, artık listede görünmeyen kayıtların seçimini de temizle
    useEffect(() => {
        setSelectedIds(prev => {
            const visibleIds = new Set(filteredLeads.map(l => l.id));
            const next = new Set(Array.from(prev).filter(id => visibleIds.has(id)));
            return next.size === prev.size ? prev : next;
        });
    }, [filteredLeads]);

    const allVisibleSelected = filteredLeads.length > 0 && filteredLeads.every(l => selectedIds.has(l.id));
    const someVisibleSelected = filteredLeads.some(l => selectedIds.has(l.id)) && !allVisibleSelected;

    const toggleSelectAll = () => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (allVisibleSelected) filteredLeads.forEach(l => next.delete(l.id));
            else filteredLeads.forEach(l => next.add(l.id));
            return next;
        });
    };

    const toggleSelectOne = (id: string) => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
        });
    };

    const handleBulkDelete = async () => {
        if (selectedIds.size === 0) return;
        setBulkDeleting(true);
        try {
            const result = await leadApi.bulkDelete(Array.from(selectedIds));
            const parts = [`${result.deletedCount} kayıt kalıcı olarak silindi.`];
            if (result.failed.length > 0) parts.push(`${result.failed.length} kayıt bağlı kayıtları (sözleşme/teklif vb.) olduğu için silinemedi.`);
            setSnackbar({ open: true, message: parts.join(' '), severity: result.failed.length > 0 ? 'info' : 'success' });
            setSelectedIds(new Set());
            setBulkDeleteDialogOpen(false);
            fetchLeads();
        } catch (err: any) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Silme işlemi başarısız.', severity: 'error' });
        } finally {
            setBulkDeleting(false);
        }
    };

    // NOT: Şu an kalıcı (hard) silme yapılır — ileride soft delete'e çevrilecek.
    const handleDelete = async () => {
        if (!deleteDialog.lead) return;
        setDeleting(true);
        try {
            const result = await leadApi.bulkDelete([deleteDialog.lead.id]);
            if (result.deletedCount > 0) {
                setSnackbar({ open: true, message: `"${deleteDialog.lead.currAccDescription}" kalıcı olarak silindi.`, severity: 'success' });
            } else {
                const reason = result.failed[0]?.reason || 'Kayıt silinemedi.';
                setSnackbar({ open: true, message: reason, severity: 'error' });
            }
            setSelectedIds(prev => {
                if (!prev.has(deleteDialog.lead!.id)) return prev;
                const next = new Set(prev);
                next.delete(deleteDialog.lead!.id);
                return next;
            });
            setDeleteDialog({ open: false, lead: null });
            fetchLeads();
        } catch (err: any) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'Silme işlemi başarısız.', severity: 'error' });
        } finally {
            setDeleting(false);
        }
    };

    const handleOnayla = async (lead: Lead) => {
        try {
            await leadApi.onayla(lead.id);
            setSnackbar({ open: true, message: 'Aday onaylandı. 15 günlük takip başladı.', severity: 'success' });
            fetchLeads();
        } catch (err: any) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'İşlem başarısız.', severity: 'error' });
        }
    };

    const handleGirFirsat = async () => {
        if (!opportunityDialog.lead) return;
        try {
            await leadApi.girFirsat(opportunityDialog.lead.id, opportunityDialog.date);
            setSnackbar({ open: true, message: 'Fırsat girildi. 120 günlük takip başladı.', severity: 'success' });
            setOpportunityDialog({ open: false, lead: null, date: getTodayLocalDate() });
            fetchLeads();
        } catch (err: any) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'İşlem başarısız.', severity: 'error' });
        }
    };

    const handleConfirmAction = async () => {
        if (!confirmDialog.lead || !confirmDialog.action) return;
        try {
            if (confirmDialog.action === 'kazanildi') {
                await leadApi.kazanildi(confirmDialog.lead.id, confirmDialog.customerType);
                setSnackbar({ open: true, message: 'Müşteri adayı kazanıldı ve müşteriye dönüştürüldü.', severity: 'success' });
            } else {
                await leadApi.kaybedildi(confirmDialog.lead.id);
                setSnackbar({ open: true, message: 'Müşteri adayı kaybedildi olarak işaretlendi.', severity: 'info' });
            }
            setConfirmDialog({ open: false, lead: null, action: null, customerType: WonCustomerTypeOptions[0].value });
            fetchLeads();
        } catch (err: any) {
            setSnackbar({ open: true, message: err.response?.data?.message || 'İşlem başarısız.', severity: 'error' });
        }
    };

    // Aciliyet durumuna göre satır arka planı (seçili satırda MUI'nin kendi vurgusu geçerli olsun diye dokunulmaz)
    const getRowBg = (lead: Lead): string | undefined => {
        switch (getRowUrgency(lead)) {
            case 'cancelled': return alpha(theme.palette.text.disabled, 0.12);
            case 'expired': return alpha(theme.palette.error.main, 0.14);
            case 'warning': return alpha(theme.palette.warning.main, 0.14);
            default: return undefined;
        }
    };
    const getRowSx = (lead: Lead) => {
        if (selectedIds.has(lead.id)) return undefined;
        const bg = getRowBg(lead);
        return bg ? { bgcolor: bg } : { '&:nth-of-type(even)': { bgcolor: 'action.hover' } };
    };
    // Sabit (sticky) başlığın altta kayan satır yazılarıyla karışmaması için tam opak bir zemin gerekir
    const headerBg = theme.palette.mode === 'dark' ? theme.palette.grey[900] : theme.palette.grey[100];

    if (loading) return <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '400px' }}><CircularProgress /></Box>;

    return (
        <Box sx={{ p: { xs: 2, md: 3 } }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 2 }}>
                <Typography variant="h4" component="h1" fontWeight="bold">Müşteri Adayları</Typography>
                <Stack direction="row" spacing={1.5}>
                    <Button variant="outlined" startIcon={<UploadFileIcon />} onClick={() => setImportModalOpen(true)}>
                        Excel İçe Aktar
                    </Button>
                    <Button variant="contained" startIcon={<AddIcon />} onClick={() => navigate('/leads/create')}>
                        Yeni Aday
                    </Button>
                </Stack>
            </Box>

            <Paper sx={{ p: 2, mb: 3 }}>
                <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
                    <FormControl size="small" sx={{ minWidth: 220 }}>
                        <InputLabel>Durum</InputLabel>
                        <Select value={statusFilter} label="Durum" onChange={(e) => setStatusFilter(e.target.value as any)}>
                            <MenuItem value="all">Tümü</MenuItem>
                            {Object.entries(LeadStatusLabels).map(([value, label]) => (
                                <MenuItem key={value} value={Number(value)}>{label}</MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                    <TextField
                        size="small"
                        placeholder="Herhangi bir kelime ara… (firma, il, kaynak, not, telefon, e-posta vb.)"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        sx={{ minWidth: 320 }}
                        InputProps={{
                            startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>,
                        }}
                    />
                    <Typography variant="body2" color="text.secondary">{filteredLeads.length} kayıt</Typography>
                    <Button
                        variant="outlined"
                        size="small"
                        startIcon={<ViewColumnIcon />}
                        onClick={(e) => setColumnMenuAnchor(e.currentTarget)}
                    >
                        Sütunlar
                    </Button>
                    <Box sx={{ flexGrow: 1 }} />
                    {selectedIds.size > 0 && (
                        <Stack direction="row" spacing={1.5} alignItems="center">
                            <Chip label={`${selectedIds.size} seçili`} color="primary" onDelete={() => setSelectedIds(new Set())} />
                            <Button
                                variant="outlined"
                                color="error"
                                size="small"
                                startIcon={<DeleteIcon />}
                                onClick={() => setBulkDeleteDialogOpen(true)}
                            >
                                Seçilenleri Sil
                            </Button>
                        </Stack>
                    )}
                </Stack>
            </Paper>

            <Popover
                open={!!columnMenuAnchor}
                anchorEl={columnMenuAnchor}
                onClose={() => setColumnMenuAnchor(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Box sx={{ p: 2, minWidth: 220 }}>
                    <Typography variant="subtitle2" sx={{ mb: 1 }}>Gösterilecek Sütunlar</Typography>
                    <FormGroup>
                        <FormControlLabel
                            control={<Checkbox size="small" checked={visibleExtraColumns.contact} onChange={(e) => setVisibleExtraColumns(prev => ({ ...prev, contact: e.target.checked }))} />}
                            label="Kontak / Telefon"
                        />
                        <FormControlLabel
                            control={<Checkbox size="small" checked={visibleExtraColumns.email} onChange={(e) => setVisibleExtraColumns(prev => ({ ...prev, email: e.target.checked }))} />}
                            label="E-Posta"
                        />
                        <FormControlLabel
                            control={<Checkbox size="small" checked={visibleExtraColumns.address} onChange={(e) => setVisibleExtraColumns(prev => ({ ...prev, address: e.target.checked }))} />}
                            label="Adres"
                        />
                    </FormGroup>
                </Box>
            </Popover>

            {filteredLeads.length === 0 ? (
                <Paper sx={{ p: 4, textAlign: 'center' }}><Typography>Kayıt bulunamadı.</Typography></Paper>
            ) : (
                <>
                <Stack direction="row" spacing={2.5} alignItems="center" flexWrap="wrap" sx={{ mb: 1.5 }}>
                    <Typography variant="caption" color="text.secondary">Satır rengi:</Typography>
                    {[
                        { label: 'Süresi yaklaşıyor (≤7 gün)', color: theme.palette.warning.main },
                        { label: 'Süresi doldu', color: theme.palette.error.main },
                        { label: 'İptal', color: theme.palette.text.disabled },
                    ].map(item => (
                        <Stack key={item.label} direction="row" spacing={0.75} alignItems="center">
                            <Box sx={{ width: 12, height: 12, borderRadius: 0.5, bgcolor: alpha(item.color, 0.4), border: '1px solid', borderColor: item.color }} />
                            <Typography variant="caption" color="text.secondary">{item.label}</Typography>
                        </Stack>
                    ))}
                </Stack>
                <TableContainer component={Paper} sx={{ maxHeight: '75vh' }}>
                    <Table
                        size="small"
                        stickyHeader
                        sx={{ '& .MuiTableCell-root': { border: '1px solid', borderColor: 'divider' } }}
                    >
                        <TableHead>
                            <TableRow>
                                <TableCell padding="checkbox" sx={{ fontWeight: 'bold', bgcolor: headerBg }}>
                                    <Checkbox
                                        size="small"
                                        checked={allVisibleSelected}
                                        indeterminate={someVisibleSelected}
                                        onChange={toggleSelectAll}
                                    />
                                </TableCell>
                                <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>Firma Adı</TableCell>
                                <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>Aday Açılış</TableCell>
                                <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>Kalan Süre</TableCell>
                                <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>İl</TableCell>
                                <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>Onay Durumu</TableCell>
                                <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>Kaynak</TableCell>
                                <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>Not</TableCell>
                                <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>Fırsat Açılış</TableCell>
                                <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>Fırsat Geçerlilik</TableCell>
                                <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>Son Durum</TableCell>
                                <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>Durum</TableCell>
                                <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>Onay Tarihi</TableCell>
                                <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>Kalan Gün</TableCell>
                                {visibleExtraColumns.contact && <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>Kontak / Telefon</TableCell>}
                                {visibleExtraColumns.email && <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>E-Posta</TableCell>}
                                {visibleExtraColumns.address && <TableCell sx={{ fontWeight: 'bold', bgcolor: headerBg }}>Adres</TableCell>}
                                <TableCell align="right" sx={{ fontWeight: 'bold', bgcolor: headerBg }}>İşlemler</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {sortedLeads.map((lead) => (
                                <TableRow
                                    key={lead.id}
                                    hover
                                    selected={selectedIds.has(lead.id)}
                                    sx={getRowSx(lead)}
                                >
                                    <TableCell padding="checkbox">
                                        <Checkbox size="small" checked={selectedIds.has(lead.id)} onChange={() => toggleSelectOne(lead.id)} />
                                    </TableCell>
                                    <TableCell>
                                        <Typography variant="body2" fontWeight="medium">{lead.currAccDescription}</Typography>
                                        <Typography variant="caption" color="text.secondary">{lead.prospectCode}</Typography>
                                    </TableCell>
                                    <TableCell>{formatDateShort(lead.createdAt)}</TableCell>
                                    <TableCell>{lead.excelKalanSureTarihi ? formatDateShort(lead.excelKalanSureTarihi) : '-'}</TableCell>
                                    <TableCell><Typography variant="body2">{getCityText(lead)}</Typography></TableCell>
                                    <TableCell><Typography variant="body2">{lead.onayDurumu || '-'}</Typography></TableCell>
                                    <TableCell><Typography variant="body2">{lead.kaynak || '-'}</Typography></TableCell>
                                    <TableCell>
                                        <Tooltip title={lead.not || ''}>
                                            <Typography variant="caption" sx={{ maxWidth: 150, display: 'block' }} noWrap>{lead.not || '-'}</Typography>
                                        </Tooltip>
                                    </TableCell>
                                    <TableCell>{formatDateShort(lead.firsatAcilisTarihi)}</TableCell>
                                    <TableCell>{lead.excelFirsatGecerlilikTarihi ? formatDateShort(lead.excelFirsatGecerlilikTarihi) : '-'}</TableCell>
                                    <TableCell>
                                        <Tooltip title={lead.sonDurum || ''}>
                                            <Typography variant="body2" sx={{ maxWidth: 160 }} noWrap>{lead.sonDurum || '-'}</Typography>
                                        </Tooltip>
                                    </TableCell>
                                    <TableCell>
                                        <Chip label={LeadStatusLabels[lead.leadStatus]} size="small" color={LeadStatusColors[lead.leadStatus]} />
                                    </TableCell>
                                    <TableCell>{lead.adayOnayTarihi ? formatDateShort(lead.adayOnayTarihi) : '-'}</TableCell>
                                    <TableCell>
                                        {getEffectiveKalanGun(lead) !== null ? (
                                            <Chip label={`${getEffectiveKalanGun(lead)} gün`} size="small" color={kalanGunColor(getEffectiveKalanGun(lead))} />
                                        ) : '-'}
                                    </TableCell>
                                    {visibleExtraColumns.contact && <TableCell><Typography variant="body2">{getContactText(lead)}</Typography></TableCell>}
                                    {visibleExtraColumns.email && <TableCell><Typography variant="body2">{lead.email || '-'}</Typography></TableCell>}
                                    {visibleExtraColumns.address && (
                                        <TableCell>
                                            <Tooltip title={getAddressText(lead)}>
                                                <Typography variant="body2" sx={{ maxWidth: 180 }} noWrap>{getAddressText(lead)}</Typography>
                                            </Tooltip>
                                        </TableCell>
                                    )}
                                    <TableCell align="right">
                                        <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                                            {lead.leadStatus === LeadStatus.Aday && (
                                                <Tooltip title="Onayla">
                                                    <IconButton size="small" color="info" onClick={() => handleOnayla(lead)}><ApproveIcon fontSize="small" /></IconButton>
                                                </Tooltip>
                                            )}
                                            {(lead.leadStatus === LeadStatus.Onaylandi || lead.leadStatus === LeadStatus.SuresiDoldu) && (
                                                <Tooltip title="Fırsat Gir">
                                                    <IconButton size="small" color="primary" onClick={() => setOpportunityDialog({ open: true, lead, date: getTodayLocalDate() })}><OpportunityIcon fontSize="small" /></IconButton>
                                                </Tooltip>
                                            )}
                                            {lead.leadStatus === LeadStatus.FirsatGirildi && (
                                                <>
                                                    <Tooltip title="Kazanıldı">
                                                        <IconButton size="small" color="success" onClick={() => setConfirmDialog({ open: true, lead, action: 'kazanildi', customerType: WonCustomerTypeOptions[0].value })}><WinIcon fontSize="small" /></IconButton>
                                                    </Tooltip>
                                                    <Tooltip title="Kaybedildi">
                                                        <IconButton size="small" color="error" onClick={() => setConfirmDialog({ open: true, lead, action: 'kaybedildi', customerType: WonCustomerTypeOptions[0].value })}><LoseIcon fontSize="small" /></IconButton>
                                                    </Tooltip>
                                                </>
                                            )}
                                            <Tooltip title="Düzenle">
                                                <IconButton size="small" onClick={() => navigate(`/leads/edit/${lead.id}`)}><EditIcon fontSize="small" /></IconButton>
                                            </Tooltip>
                                            <Tooltip title="Sil">
                                                <IconButton size="small" color="error" onClick={() => setDeleteDialog({ open: true, lead })}><DeleteIcon fontSize="small" /></IconButton>
                                            </Tooltip>
                                        </Stack>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
                </>
            )}

            {/* Fırsat Açılış Tarihi Dialog */}
            <Dialog open={opportunityDialog.open} onClose={() => setOpportunityDialog({ open: false, lead: null, date: getTodayLocalDate() })}>
                <DialogTitle>Fırsat Girişi</DialogTitle>
                <DialogContent sx={{ minWidth: 320 }}>
                    <Typography variant="body2" sx={{ mb: 2 }}>
                        "{opportunityDialog.lead?.currAccDescription}" için fırsat açılış tarihini girin. 120 günlük takip bu tarihi baz alacak.
                    </Typography>
                    <TextField
                        type="date"
                        label="Fırsat Açılış Tarihi"
                        value={opportunityDialog.date}
                        onChange={(e) => setOpportunityDialog(prev => ({ ...prev, date: e.target.value }))}
                        fullWidth
                        InputLabelProps={{ shrink: true }}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOpportunityDialog({ open: false, lead: null, date: getTodayLocalDate() })}>İptal</Button>
                    <Button variant="contained" onClick={handleGirFirsat}>Kaydet</Button>
                </DialogActions>
            </Dialog>

            {/* Kazanıldı / Kaybedildi Onay Dialog */}
            <Dialog open={confirmDialog.open} onClose={() => setConfirmDialog({ open: false, lead: null, action: null, customerType: WonCustomerTypeOptions[0].value })}>
                <DialogTitle>{confirmDialog.action === 'kazanildi' ? 'Fırsat Kazanıldı' : 'Fırsat Kaybedildi'}</DialogTitle>
                <DialogContent sx={{ minWidth: 320 }}>
                    <Typography variant="body2" sx={{ mb: confirmDialog.action === 'kazanildi' ? 2 : 0 }}>
                        "{confirmDialog.lead?.currAccDescription}" {confirmDialog.action === 'kazanildi'
                            ? 'kazanıldı olarak işaretlenecek ve gerçek müşteriye dönüştürülecek (Nebim\'e otomatik gönderilmez, müşteri listesinden "Dönüştür" ile gönderilir). Emin misiniz?'
                            : 'kaybedildi olarak işaretlenecek. Emin misiniz?'}
                    </Typography>
                    {confirmDialog.action === 'kazanildi' && (
                        <FormControl fullWidth size="small">
                            <InputLabel>Müşteri Tipi</InputLabel>
                            <Select
                                label="Müşteri Tipi"
                                value={confirmDialog.customerType}
                                onChange={(e) => setConfirmDialog(prev => ({ ...prev, customerType: Number(e.target.value) }))}
                            >
                                {WonCustomerTypeOptions.map(opt => (
                                    <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirmDialog({ open: false, lead: null, action: null, customerType: WonCustomerTypeOptions[0].value })}>İptal</Button>
                    <Button
                        variant="contained"
                        color={confirmDialog.action === 'kazanildi' ? 'success' : 'error'}
                        onClick={handleConfirmAction}
                    >
                        Onayla
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Toplu Silme Onay Dialog */}
            <Dialog open={bulkDeleteDialogOpen} onClose={() => !bulkDeleting && setBulkDeleteDialogOpen(false)}>
                <DialogTitle>Seçilen Adayları Sil</DialogTitle>
                <DialogContent sx={{ minWidth: 320 }}>
                    <Typography variant="body2">
                        {selectedIds.size} müşteri adayı <strong>kalıcı olarak</strong> silinecek. Bu işlem geri alınamaz. Emin misiniz?
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setBulkDeleteDialogOpen(false)} disabled={bulkDeleting}>İptal</Button>
                    <Button
                        variant="contained"
                        color="error"
                        onClick={handleBulkDelete}
                        disabled={bulkDeleting}
                        startIcon={bulkDeleting ? <CircularProgress size={16} color="inherit" /> : <DeleteIcon />}
                    >
                        Kalıcı Olarak Sil
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Tekli Silme Onay Dialog */}
            <Dialog open={deleteDialog.open} onClose={() => !deleting && setDeleteDialog({ open: false, lead: null })}>
                <DialogTitle>Müşteri Adayını Sil</DialogTitle>
                <DialogContent sx={{ minWidth: 320 }}>
                    <Typography variant="body2">
                        "{deleteDialog.lead?.currAccDescription}" <strong>kalıcı olarak</strong> silinecek. Bu işlem geri alınamaz. Emin misiniz?
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeleteDialog({ open: false, lead: null })} disabled={deleting}>İptal</Button>
                    <Button
                        variant="contained"
                        color="error"
                        onClick={handleDelete}
                        disabled={deleting}
                        startIcon={deleting ? <CircularProgress size={16} color="inherit" /> : <DeleteIcon />}
                    >
                        Kalıcı Olarak Sil
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar open={snackbar.open} autoHideDuration={4000} onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}>
                <Alert severity={snackbar.severity}>{snackbar.message}</Alert>
            </Snackbar>

            <LeadBulkImportModal
                open={importModalOpen}
                onClose={() => setImportModalOpen(false)}
                onImported={fetchLeads}
            />
        </Box>
    );
}
