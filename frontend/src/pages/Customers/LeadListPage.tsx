import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box, Typography, CircularProgress, Paper, Table, TableContainer,
    TableHead, TableBody, TableRow, TableCell, IconButton, Button, TextField,
    Chip, Tooltip, Stack, FormControl, InputLabel, Select, MenuItem,
    Dialog, DialogTitle, DialogContent, DialogActions, Snackbar, Alert, Checkbox,
    Popover, FormGroup, FormControlLabel, InputAdornment, TableSortLabel, Divider
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
    Add as AddIcon, Edit as EditIcon, CheckCircle as ApproveIcon,
    TrendingUp as OpportunityIcon, EmojiEvents as WinIcon, Cancel as LoseIcon,
    UploadFile as UploadFileIcon, DeleteOutline as DeleteIcon, ViewColumn as ViewColumnIcon,
    Search as SearchIcon
} from '@mui/icons-material';
import { leadApi, Lead, LeadStatus, LeadStatusLabels, LeadStatusColors } from '../../api/leadApi';
import { formatDateShort, getTodayLocalDate, toLocalDateString } from '../../utils/dateUtils';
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

// Arka planda çalışan süre kontrolü periyodik olsun diye (6 saatte bir), Onaylandı/Fırsat Girildi
// kayıtları backend'de anında "Süresi Doldu"ya geçmeyebilir. Kalan gün eksiye düştüğünde ekranda
// gösterilen durum, gerçek işlem kaydı gelene kadar burada anında "Süresi Doldu" olarak zorlanır.
const getEffectiveLeadStatus = (lead: Lead): number => {
    if (lead.leadStatus === LeadStatus.Onaylandi || lead.leadStatus === LeadStatus.FirsatGirildi) {
        const kalanGun = getEffectiveKalanGun(lead);
        if (kalanGun !== null && kalanGun < 0) return LeadStatus.SuresiDoldu;
    }
    return lead.leadStatus;
};

// Sütun sıralaması için tip bazlı karşılaştırma: boş değerler sıralama yönünden bağımsız hep en
// sona düşer, metinler Türkçe alfabetik, tarih/sayılar sayısal olarak karşılaştırılır.
type ColumnType = 'string' | 'date' | 'number';
const compareColumnValues = (av: unknown, bv: unknown, type: ColumnType, direction: 'asc' | 'desc'): number => {
    const dir = direction === 'asc' ? 1 : -1;
    const aEmpty = av === null || av === undefined || av === '';
    const bEmpty = bv === null || bv === undefined || bv === '';
    if (aEmpty && bEmpty) return 0;
    if (aEmpty) return 1;
    if (bEmpty) return -1;
    if (type === 'string') return dir * String(av).localeCompare(String(bv), 'tr-TR', { sensitivity: 'base' });
    return dir * ((av as number) - (bv as number));
};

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

interface LeadColumnDef {
    key: string;
    label: string;
    type: ColumnType;
    // Sütunlar menüsünden kapatılamaz, her zaman görünür (Firma Adı gibi kimlik sütunu için)
    always?: boolean;
    // Yeni açılan listede varsayılan olarak görünsün mü (Sütunlar menüsünden sonradan açılabilir)
    defaultVisible?: boolean;
    getValue: (lead: Lead) => string | number | null;
    render: (lead: Lead) => React.ReactNode;
}

const leadColumns: LeadColumnDef[] = [
    {
        key: 'firma', label: 'Firma Adı', type: 'string', always: true,
        getValue: (l) => l.currAccDescription || '',
        render: (l) => (
            <>
                <Typography variant="body2" fontWeight="medium">{l.currAccDescription}</Typography>
                <Typography variant="caption" color="text.secondary">{l.prospectCode}</Typography>
            </>
        ),
    },
    {
        key: 'adayAcilis', label: 'Aday Açılış', type: 'date', defaultVisible: true,
        getValue: (l) => l.createdAt ? new Date(l.createdAt).getTime() : null,
        render: (l) => formatDateShort(l.createdAt),
    },
    {
        key: 'kalanSure', label: 'Kalan Süre', type: 'date', defaultVisible: true,
        getValue: (l) => l.excelKalanSureTarihi ? new Date(l.excelKalanSureTarihi).getTime() : null,
        render: (l) => l.excelKalanSureTarihi ? formatDateShort(l.excelKalanSureTarihi) : '-',
    },
    {
        key: 'il', label: 'İl', type: 'string', defaultVisible: true,
        getValue: (l) => { const v = getCityText(l); return v === '-' ? '' : v; },
        render: (l) => <Typography variant="body2">{getCityText(l)}</Typography>,
    },
    {
        key: 'onayDurumu', label: 'Onay Durumu', type: 'string', defaultVisible: false,
        getValue: (l) => l.onayDurumu || '',
        render: (l) => <Typography variant="body2">{l.onayDurumu || '-'}</Typography>,
    },
    {
        key: 'kaynak', label: 'Kaynak', type: 'string', defaultVisible: false,
        getValue: (l) => l.kaynak || '',
        render: (l) => <Typography variant="body2">{l.kaynak || '-'}</Typography>,
    },
    {
        key: 'not', label: 'Not', type: 'string', defaultVisible: false,
        getValue: (l) => l.not || '',
        render: (l) => (
            <Tooltip title={l.not || ''}>
                <Typography variant="caption" sx={{ maxWidth: 150, display: 'block' }} noWrap>{l.not || '-'}</Typography>
            </Tooltip>
        ),
    },
    {
        key: 'firsatAcilis', label: 'Fırsat Açılış', type: 'date', defaultVisible: false,
        getValue: (l) => l.firsatAcilisTarihi ? new Date(l.firsatAcilisTarihi).getTime() : null,
        render: (l) => formatDateShort(l.firsatAcilisTarihi),
    },
    {
        key: 'firsatGecerlilik', label: 'Fırsat Geçerlilik', type: 'date', defaultVisible: false,
        getValue: (l) => l.excelFirsatGecerlilikTarihi ? new Date(l.excelFirsatGecerlilikTarihi).getTime() : null,
        render: (l) => l.excelFirsatGecerlilikTarihi ? formatDateShort(l.excelFirsatGecerlilikTarihi) : '-',
    },
    {
        key: 'sonDurum', label: 'Son Durum', type: 'string', defaultVisible: true,
        getValue: (l) => l.sonDurum || '',
        render: (l) => (
            <Tooltip title={l.sonDurum || ''}>
                <Typography variant="body2" sx={{ maxWidth: 160 }} noWrap>{l.sonDurum || '-'}</Typography>
            </Tooltip>
        ),
    },
    {
        key: 'durum', label: 'Durum', type: 'string', defaultVisible: true,
        getValue: (l) => LeadStatusLabels[getEffectiveLeadStatus(l)] || '',
        render: (l) => {
            const effectiveStatus = getEffectiveLeadStatus(l);
            return <Chip label={LeadStatusLabels[effectiveStatus]} size="small" color={LeadStatusColors[effectiveStatus]} />;
        },
    },
    {
        key: 'onayTarihi', label: 'Onay Tarihi', type: 'date', defaultVisible: false,
        getValue: (l) => l.adayOnayTarihi ? new Date(l.adayOnayTarihi).getTime() : null,
        render: (l) => l.adayOnayTarihi ? formatDateShort(l.adayOnayTarihi) : '-',
    },
    {
        key: 'kalanGun', label: 'Kalan Gün', type: 'number', defaultVisible: true,
        getValue: (l) => getEffectiveKalanGun(l),
        render: (l) => {
            const kalanGun = getEffectiveKalanGun(l);
            return kalanGun !== null ? <Chip label={`${kalanGun} gün`} size="small" color={kalanGunColor(kalanGun)} /> : '-';
        },
    },
    {
        key: 'kontak', label: 'Kontak / Telefon', type: 'string', defaultVisible: false,
        getValue: (l) => { const v = getContactText(l); return v === '-' ? '' : v; },
        render: (l) => <Typography variant="body2">{getContactText(l)}</Typography>,
    },
    {
        key: 'email', label: 'E-Posta', type: 'string', defaultVisible: false,
        getValue: (l) => l.email || '',
        render: (l) => <Typography variant="body2">{l.email || '-'}</Typography>,
    },
    {
        key: 'adres', label: 'Adres', type: 'string', defaultVisible: false,
        getValue: (l) => { const v = getAddressText(l); return v === '-' ? '' : v; },
        render: (l) => (
            <Tooltip title={getAddressText(l)}>
                <Typography variant="body2" sx={{ maxWidth: 180 }} noWrap>{getAddressText(l)}</Typography>
            </Tooltip>
        ),
    },
];

const defaultVisibleColumns: Record<string, boolean> = Object.fromEntries(
    leadColumns.filter(c => !c.always).map(c => [c.key, !!c.defaultVisible])
);

// Tarih filtresinde seçilebilecek sütunlar: listedeki tüm tarih tipli sütunlar
const dateColumns = leadColumns.filter(c => c.type === 'date');

export default function LeadListPage() {
    const navigate = useNavigate();
    const theme = useTheme();

    const [leads, setLeads] = useState<Lead[]>([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState<number | 'all'>('all');
    const [searchQuery, setSearchQuery] = useState('');
    // Tarih aralığı filtresi: hangi tarih sütununa göre filtrelenecek + aralığın başlangıç/bitişi
    const [dateFilterColumn, setDateFilterColumn] = useState<string>('');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const clearDateFilter = () => { setDateFilterColumn(''); setDateFrom(''); setDateTo(''); };
    const [importModalOpen, setImportModalOpen] = useState(false);
    const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' | 'info' }>({ open: false, message: '', severity: 'info' });

    const [opportunityDialog, setOpportunityDialog] = useState<{ open: boolean; lead: Lead | null; date: string }>({ open: false, lead: null, date: getTodayLocalDate() });
    const [confirmDialog, setConfirmDialog] = useState<{ open: boolean; lead: Lead | null; action: 'kazanildi' | 'kaybedildi' | null; customerType: number }>({ open: false, lead: null, action: null, customerType: WonCustomerTypeOptions[0].value });

    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [bulkDeleteDialogOpen, setBulkDeleteDialogOpen] = useState(false);
    const [bulkDeleting, setBulkDeleting] = useState(false);
    const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; lead: Lead | null }>({ open: false, lead: null });
    const [deleting, setDeleting] = useState(false);

    // Firma Adı ve İşlemler dışındaki tüm sütunlar Sütunlar menüsünden açılıp kapatılabilir
    const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>(defaultVisibleColumns);
    const [columnMenuAnchor, setColumnMenuAnchor] = useState<HTMLElement | null>(null);
    const toggleColumn = (key: string) => setVisibleColumns(prev => ({ ...prev, [key]: !prev[key] }));

    const [sortConfig, setSortConfig] = useState<{ key: string | null; direction: 'asc' | 'desc' }>({ key: null, direction: 'asc' });
    const handleSort = (key: string) => {
        setSortConfig(prev => prev.key === key
            ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
            : { key, direction: 'asc' });
    };

    const displayedColumns = useMemo(() => leadColumns.filter(c => c.always || visibleColumns[c.key]), [visibleColumns]);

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
        // Durum filtresi, ekranda gösterilen (kalan günü eksiye düşünce "Süresi Doldu"ya
        // zorlanan) etkin duruma göre çalışır — aksi halde filtrede görünenle listedeki uyuşmaz
        let result = statusFilter === 'all' ? leads : leads.filter(l => getEffectiveLeadStatus(l) === statusFilter);
        const q = normalizeTr(searchQuery.trim());
        if (q) result = result.filter(l => getSearchableText(l).includes(q));
        if (dateFilterColumn && (dateFrom || dateTo)) {
            const col = leadColumns.find(c => c.key === dateFilterColumn);
            if (col) {
                result = result.filter(l => {
                    const raw = col.getValue(l);
                    if (raw === null || raw === '') return false;
                    const dateStr = toLocalDateString(new Date(raw as number));
                    if (dateFrom && dateStr < dateFrom) return false;
                    if (dateTo && dateStr > dateTo) return false;
                    return true;
                });
            }
        }
        return result;
    }, [leads, statusFilter, searchQuery, dateFilterColumn, dateFrom, dateTo]);

    // Bir sütun başlığına tıklanınca o sütuna göre sıralanır; hiçbir başlık seçili değilse
    // varsayılan sıralama kullanılır: kalan süresi en az olan (en acil / en çok süresi geçmiş) en
    // üstte, kalan gün bilgisi olmayan kayıtlar en sona düşer.
    const sortedLeads = useMemo(() => {
        if (sortConfig.key) {
            const col = leadColumns.find(c => c.key === sortConfig.key);
            if (col) {
                return [...filteredLeads].sort((a, b) => compareColumnValues(col.getValue(a), col.getValue(b), col.type, sortConfig.direction));
            }
        }
        return [...filteredLeads].sort((a, b) => {
            const av = getEffectiveKalanGun(a);
            const bv = getEffectiveKalanGun(b);
            if (av === null && bv === null) return 0;
            if (av === null) return 1;
            if (bv === null) return -1;
            return av - bv;
        });
    }, [filteredLeads, sortConfig]);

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
    // Sağda sabitlenen "İşlemler" sütunu, yatayda kayan diğer hücrelerin altından görünmemesi için
    // satırın gerçek arka planıyla birebir aynı (ve her zaman opak) bir renge sahip olmalı
    const getStickyCellBg = (lead: Lead, index: number): string => {
        if (selectedIds.has(lead.id)) return theme.palette.action.selected;
        const bg = getRowBg(lead);
        if (bg) return bg;
        return index % 2 === 1 ? theme.palette.action.hover : theme.palette.background.paper;
    };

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

                <Divider sx={{ my: 1.5 }} />

                <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
                    <FormControl size="small" sx={{ minWidth: 200 }}>
                        <InputLabel>Tarih Sütunu</InputLabel>
                        <Select
                            value={dateFilterColumn}
                            label="Tarih Sütunu"
                            onChange={(e) => setDateFilterColumn(e.target.value)}
                        >
                            <MenuItem value="">Tarihe göre filtreleme yok</MenuItem>
                            {dateColumns.map(col => (
                                <MenuItem key={col.key} value={col.key}>{col.label}</MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                    <TextField
                        size="small"
                        type="date"
                        label="Başlangıç"
                        value={dateFrom}
                        onChange={(e) => setDateFrom(e.target.value)}
                        disabled={!dateFilterColumn}
                        InputLabelProps={{ shrink: true }}
                        sx={{ minWidth: 170 }}
                    />
                    <TextField
                        size="small"
                        type="date"
                        label="Bitiş"
                        value={dateTo}
                        onChange={(e) => setDateTo(e.target.value)}
                        disabled={!dateFilterColumn}
                        InputLabelProps={{ shrink: true }}
                        sx={{ minWidth: 170 }}
                    />
                    {(dateFilterColumn || dateFrom || dateTo) && (
                        <Button size="small" onClick={clearDateFilter}>Tarih Filtresini Temizle</Button>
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
                <Box sx={{ p: 2, minWidth: 240 }}>
                    <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
                        <Typography variant="subtitle2">Gösterilecek Sütunlar</Typography>
                        <Stack direction="row" spacing={1}>
                            <Button size="small" onClick={() => setVisibleColumns(Object.fromEntries(leadColumns.filter(c => !c.always).map(c => [c.key, true])))}>Tümü</Button>
                            <Button size="small" onClick={() => setVisibleColumns(Object.fromEntries(leadColumns.filter(c => !c.always).map(c => [c.key, false])))}>Hiçbiri</Button>
                        </Stack>
                    </Stack>
                    <Divider sx={{ mb: 1 }} />
                    <FormGroup>
                        {leadColumns.filter(c => !c.always).map(col => (
                            <FormControlLabel
                                key={col.key}
                                control={<Checkbox size="small" checked={!!visibleColumns[col.key]} onChange={() => toggleColumn(col.key)} />}
                                label={col.label}
                            />
                        ))}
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
                                {displayedColumns.map(col => (
                                    <TableCell
                                        key={col.key}
                                        sortDirection={sortConfig.key === col.key ? sortConfig.direction : false}
                                        sx={{ fontWeight: 'bold', bgcolor: headerBg, whiteSpace: 'nowrap' }}
                                    >
                                        <TableSortLabel
                                            active={sortConfig.key === col.key}
                                            direction={sortConfig.key === col.key ? sortConfig.direction : 'asc'}
                                            onClick={() => handleSort(col.key)}
                                        >
                                            {col.label}
                                        </TableSortLabel>
                                    </TableCell>
                                ))}
                                <TableCell
                                    align="right"
                                    sx={{
                                        fontWeight: 'bold', bgcolor: headerBg,
                                        position: 'sticky', right: 0, zIndex: 3,
                                        boxShadow: '-2px 0 4px rgba(0,0,0,0.12)',
                                    }}
                                >
                                    İşlemler
                                </TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {sortedLeads.map((lead, index) => (
                                <TableRow
                                    key={lead.id}
                                    hover
                                    selected={selectedIds.has(lead.id)}
                                    sx={getRowSx(lead)}
                                >
                                    <TableCell padding="checkbox">
                                        <Checkbox size="small" checked={selectedIds.has(lead.id)} onChange={() => toggleSelectOne(lead.id)} />
                                    </TableCell>
                                    {displayedColumns.map(col => (
                                        <TableCell key={col.key}>{col.render(lead)}</TableCell>
                                    ))}
                                    <TableCell
                                        align="right"
                                        sx={{
                                            position: 'sticky', right: 0, zIndex: 1,
                                            bgcolor: getStickyCellBg(lead, index),
                                            boxShadow: '-2px 0 4px rgba(0,0,0,0.12)',
                                        }}
                                    >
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
