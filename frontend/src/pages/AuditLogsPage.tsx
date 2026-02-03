import React, { useState, useEffect, useCallback, ChangeEvent, KeyboardEvent } from 'react';
import {
    Box, Paper, Table, TableContainer, TableHead, TableBody,
    TableRow, TableCell, Typography, Chip, TextField,
    FormControl, InputLabel, Select, MenuItem, IconButton,
    Dialog, DialogTitle, DialogContent, Grid, Button,
    DialogActions, Alert, TablePagination, Stack,
    useTheme, useMediaQuery, Card, CardContent, Divider, SelectChangeEvent
} from '@mui/material';
import { Visibility, Refresh, Close } from '@mui/icons-material';
import api from '../api/apiClient';

// --- Yardımcı Bileşenler ---
const JsonViewer = ({ data }: { data: any }) => {
    if (!data) return <Typography color="text.secondary" variant="caption">Veri yok</Typography>;
    let formatted = "";
    try {
        const obj = typeof data === 'string' ? JSON.parse(data) : data;
        if (Object.keys(obj).length === 0) return <Typography color="text.secondary" variant="caption">-</Typography>;
        formatted = JSON.stringify(obj, null, 2);
    } catch { formatted = String(data); }

    return (
        <Paper variant="outlined" sx={{ p: 2, bgcolor: '#f8f9fa', maxHeight: 300, overflow: 'auto', fontFamily: 'monospace', fontSize: '0.75rem' }}>
            <pre style={{ margin: 0 }}>{formatted}</pre>
        </Paper>
    );
};

export default function AuditLogsPage() {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));

    // State Yönetimi
    const [logs, setLogs] = useState<any[]>([]);
    const [totalCount, setTotalCount] = useState(0); // Toplam kayıt sayısı
    const [loading, setLoading] = useState(false);

    // Pagination State
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);

    // Detay Modal State
    const [selectedLog, setSelectedLog] = useState<any>(null);
    const [detailOpen, setDetailOpen] = useState(false);
    const [detailLoading, setDetailLoading] = useState(false);

    // Filtreler
    const [filters, setFilters] = useState({
        entityType: '',
        action: '',
        userName: ''
    });

    // Veri Çekme Fonksiyonu
    // useCallback ile sarmaladık ki dependency array'de kullanabilelim
    const fetchLogs = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();

            // Filtreleri ekle
            if (filters.entityType) params.append('entityType', filters.entityType);
            if (filters.action) params.append('action', filters.action);
            if (filters.userName) params.append('userName', filters.userName);

            // Sayfalama parametreleri (Backend Skip/Take bekliyor)
            params.append('skip', (page * rowsPerPage).toString());
            params.append('take', rowsPerPage.toString());

            const response = await api.get(`/api/AuditLogs?${params}`);

            // Backend'den dönen { items: [], totalCount: 100 } yapısı
            setLogs(response.data.items);
            setTotalCount(response.data.totalCount);
        } catch (error) {
            console.error('Audit logları yüklenemedi:', error);
        } finally {
            setLoading(false);
        }
    }, [filters, page, rowsPerPage]);
    // Dependency array: Bu değerler değişince fetchLogs yeni bir referans alır

    // Sayfa veya Satır Sayısı değişince veriyi yeniden çek
    useEffect(() => {
        fetchLogs();
    }, [fetchLogs]);

    // Filtre butonuna basınca (Manuel tetikleme için)
    const handleFilterClick = () => {
        setPage(0); // Filtre değişince ilk sayfaya dönmek en iyisidir
        // useEffect zaten fetchLogs'u tetikleyecek (eğer filtre state'i değişmişse)
        // Değişmemişse manuel çağırmak için:
        fetchLogs();
    };

    // Detay Görüntüleme
    const viewDetails = async (logId: string) => {
        setDetailOpen(true);
        setDetailLoading(true);
        setSelectedLog(null); // Önceki datayı temizle
        try {
            const response = await api.get(`/api/AuditLogs/${logId}`);
            setSelectedLog(response.data);
        } catch (error) {
            console.error('Detay yüklenemedi:', error);
        } finally {
            setDetailLoading(false);
        }
    };

    // Pagination Handler'ları
    const handleChangePage = (_: unknown, newPage: number) => {
        setPage(newPage);
    };

    const handleChangeRowsPerPage = (event: ChangeEvent<HTMLInputElement>) => {
        setRowsPerPage(parseInt(event.target.value, 10));
        setPage(0); // Satır sayısı değişince başa dön
    };

    // UI Yardımcıları
    const getActionColor = (action: string) => {
        const colors: Record<string, "success" | "warning" | "error" | "info" | "default"> = {
            'CREATE': 'success',
            'UPDATE': 'warning',
            'DELETE': 'error',
            'LOGIN': 'info'
        };
        return colors[action] || 'default';
    };

    return (
        <Box sx={{ p: { xs: 2, md: 3 }, overflowX: 'hidden' }}>
            <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', md: 'center' }} mb={3} spacing={2}>
                <Box>
                    <Typography variant="h5" fontWeight="bold">
                        Sistem İşlem Kayıtları
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        Toplam {totalCount} kayıt bulundu.
                    </Typography>
                </Box>
                {/*<Button
                    variant="outlined"
                    startIcon={<Refresh />}
                    onClick={fetchLogs}
                    disabled={loading}
                    sx={{ display: { xs: 'none', sm: 'flex' } }}
                >
                    Yenile
                </Button> */}
            </Stack>

            {/* Filtre Alanı */}
            <Paper sx={{ p: 2, mb: 3 }}>
                <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center', flexDirection: { xs: 'column', md: 'row' } }}>
                    <FormControl size="small" sx={{ minWidth: 150, width: { xs: '100%', md: 'auto' } }}>
                        <InputLabel>İşlem</InputLabel>
                        <Select
                            value={filters.action}
                            onChange={(e: SelectChangeEvent) => setFilters({ ...filters, action: e.target.value })}
                            label="İşlem"
                        >
                            <MenuItem value=""><em>Tümü</em></MenuItem>
                            <MenuItem value="CREATE">Oluşturma</MenuItem>
                            <MenuItem value="UPDATE">Güncelleme</MenuItem>
                            <MenuItem value="DELETE">Silme</MenuItem>
                            <MenuItem value="LOGIN">Giriş</MenuItem>
                        </Select>
                    </FormControl>

                    <TextField
                        size="small"
                        label="Kullanıcı Ara"
                        value={filters.userName}
                        onChange={(e: ChangeEvent<HTMLInputElement>) => setFilters({ ...filters, userName: e.target.value })}
                        placeholder="Ad veya ID..."
                        onKeyDown={(e: KeyboardEvent) => e.key === 'Enter' && handleFilterClick()}
                        sx={{ width: { xs: '100%', md: 'auto' }, flexGrow: { md: 1 } }}
                    />

                    <Button
                        variant="contained"
                        onClick={handleFilterClick}
                        disabled={loading}
                        fullWidth={isMobile}
                    >
                        Filtrele
                    </Button>
                </Box>
            </Paper>

            {/* İçerik (Mobil/Masaüstü) */}
            {isMobile ? (
                // --- MOBİL GÖRÜNÜM (CARD) ---
                <Box>
                    {loading ? (
                        <Box sx={{ p: 4, textAlign: 'center' }}>Yükleniyor...</Box>
                    ) : logs.length === 0 ? (
                        <Box sx={{ p: 4, textAlign: 'center', color: 'text.secondary' }}>Kayıt bulunamadı.</Box>
                    ) : (
                        logs.map((log: any) => (
                            <Card key={log.id} sx={{ mb: 2 }}>
                                <CardContent sx={{ pb: 1 }}>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                                        <Typography variant="subtitle2" fontWeight="bold">
                                            {log.userName}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            {new Date(log.createdAt).toLocaleString('tr-TR')}
                                        </Typography>
                                    </Box>

                                    <Stack direction="row" spacing={1} mb={1}>
                                        <Chip
                                            label={log.action}
                                            color={getActionColor(log.action)}
                                            size="small"
                                            variant="outlined"
                                            sx={{ fontWeight: 'bold' }}
                                        />
                                        <Chip label={log.entityType} size="small" sx={{ bgcolor: 'action.hover' }} />
                                    </Stack>

                                    <Typography variant="caption" display="block" color="text.secondary">
                                        IP: {log.ipAddress}
                                    </Typography>
                                </CardContent>
                                <Divider />
                                <Box sx={{ p: 1, display: 'flex', justifyContent: 'flex-end' }}>
                                    <Button size="small" onClick={() => viewDetails(log.id)}>
                                        Detay Gör
                                    </Button>
                                </Box>
                            </Card>
                        ))
                    )}
                </Box>
            ) : (
                // --- MASAÜSTÜ GÖRÜNÜM (TABLE) ---
                <Paper elevation={2} sx={{ borderRadius: 2, overflow: 'hidden' }}>
                    <TableContainer sx={{ maxHeight: '60vh' }}>
                        <Table stickyHeader size="small">
                            <TableHead>
                                <TableRow>
                                    <TableCell width="50">#</TableCell>
                                    <TableCell width="180">Tarih</TableCell>
                                    <TableCell>Kullanıcı</TableCell>
                                    <TableCell>İşlem</TableCell>
                                    <TableCell>Modül</TableCell>
                                    <TableCell>IP</TableCell>
                                    <TableCell align="right">Detay</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {loading ? (
                                    <TableRow>
                                        <TableCell colSpan={6} align="center" sx={{ py: 5 }}>
                                            Yükleniyor...
                                        </TableCell>
                                    </TableRow>
                                ) : logs.map((log: any) => (
                                    <TableRow key={log.id} hover>
                                        <TableCell>
                                            <Typography variant="body2" color="text.secondary">
                                                {page * rowsPerPage + logs.indexOf(log) + 1}
                                            </Typography>
                                        </TableCell>
                                        <TableCell sx={{ whiteSpace: 'nowrap', fontSize: '0.85rem' }}>
                                            {new Date(log.createdAt).toLocaleString('tr-TR')}
                                        </TableCell>
                                        <TableCell>
                                            <Typography variant="body2" fontWeight="medium">{log.userName}</Typography>
                                        </TableCell>
                                        <TableCell>
                                            <Chip
                                                label={log.action}
                                                color={getActionColor(log.action)}
                                                size="small"
                                                variant="outlined"
                                                sx={{ minWidth: 70, fontWeight: 'bold' }}
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <Chip label={log.entityType} size="small" sx={{ bgcolor: 'grey.555' }} />
                                        </TableCell>
                                        <TableCell sx={{ fontSize: '0.85rem' }}>{log.ipAddress}</TableCell>
                                        <TableCell align="right">
                                            <IconButton size="small" color="primary" onClick={() => viewDetails(log.id)}>
                                                <Visibility fontSize="small" />
                                            </IconButton>
                                        </TableCell>
                                    </TableRow>
                                ))}
                                {!loading && logs.length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={6} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                                            Kayıt bulunamadı.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Paper>
            )
            }

            {/* Pagination Kontrolleri (Ortak) */}
            <TablePagination
                rowsPerPageOptions={[10, 25, 50, 100]}
                component="div"
                count={totalCount} // Backend'den gelen toplam sayı
                rowsPerPage={rowsPerPage}
                page={page}
                onPageChange={handleChangePage}
                onRowsPerPageChange={handleChangeRowsPerPage}
                labelRowsPerPage="Sayfa başına:"
                labelDisplayedRows={({ from, to, count }: { from: number, to: number, count: number }) => `${from}-${to} / ${count}`}
            />

            {/* Detay Dialog */}
            <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} maxWidth="md" fullWidth>
                <DialogTitle sx={{ m: 0, p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    İşlem Detayı
                    <IconButton onClick={() => setDetailOpen(false)} size="small"><Close /></IconButton>
                </DialogTitle>
                <DialogContent dividers>
                    {detailLoading ? (
                        <Box sx={{ p: 4, textAlign: 'center' }}>Yükleniyor...</Box>
                    ) : selectedLog ? (
                        <Grid container spacing={2}>
                            <Grid item xs={12}>
                                <Alert severity="info" icon={false} sx={{ '& .MuiAlert-message': { width: '100%' } }}>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', flexDirection: { xs: 'column', sm: 'row' } }}>
                                        <span><strong>Kullanıcı:</strong> {selectedLog.userName} ({selectedLog.userEmail})</span>
                                        <span><strong>IP:</strong> {selectedLog.ipAddress}</span>
                                    </Box>
                                </Alert>
                            </Grid>

                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle2" color="error.main" gutterBottom>Eski Değerler</Typography>
                                <JsonViewer data={selectedLog.oldValues} />
                            </Grid>
                            <Grid item xs={12} md={6}>
                                <Typography variant="subtitle2" color="success.main" gutterBottom>Yeni Değerler</Typography>
                                <JsonViewer data={selectedLog.newValues} />
                            </Grid>

                            {selectedLog.errorMessage && (
                                <Grid item xs={12}>
                                    <Alert severity="error" sx={{ mt: 2, fontFamily: 'monospace', fontSize: '0.8rem' }}>
                                        HATA: {selectedLog.errorMessage}
                                    </Alert>
                                </Grid>
                            )}
                        </Grid>
                    ) : (
                        <Typography>Veri yüklenemedi.</Typography>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDetailOpen(false)}>Kapat</Button>
                </DialogActions>
            </Dialog>
        </Box >
    );
}