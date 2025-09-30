// src/pages/AuditLogsPage.tsx
import { useState, useEffect } from 'react';
import {
    Box, Paper, Table, TableContainer, TableHead, TableBody,
    TableRow, TableCell, Typography, Chip, TextField,
    FormControl, InputLabel, Select, MenuItem, IconButton,
    Tooltip, Dialog, DialogTitle, DialogContent
} from '@mui/material';
import { Visibility, Refresh } from '@mui/icons-material';
import api from '../api/apiClient';

interface AuditLog {
    id: string;
    userId: string;
    userName: string;
    userEmail: string;
    action: string;
    entityType: string;
    entityId?: string;
    entityName?: string;
    ipAddress: string;
    endpoint?: string;
    createdAt: string;
    executionTime?: string;
    hasError: boolean;
}
const formatJsonDetails = (value: any): string => {
    if (value === null || value === undefined) {
        return "{}"; // null veya undefined ise boş obje göster
    }
    // Eğer değer zaten bir obje ise, JSON.parse yapmaya gerek yok.
    if (typeof value === 'object') {
        return JSON.stringify(value, null, 2);
    }
    // Eğer değer bir string ise, JSON olarak ayrıştırmayı dene.
    if (typeof value === 'string') {
        try {
            // Boş string ise parse etme
            if (value.trim() === '') return "{}";
            const parsed = JSON.parse(value);
            return JSON.stringify(parsed, null, 2);
        } catch (error) {
            // Eğer string geçerli bir JSON değilse, olduğu gibi göster.
            return value;
        }
    }
    // Diğer tüm türler için (sayı vb.), string'e çevir.
    return String(value);
};
export default function AuditLogsPage() {
    const [logs, setLogs] = useState<AuditLog[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedLog, setSelectedLog] = useState<any>(null);
    const [detailOpen, setDetailOpen] = useState(false);
    
    // Filtreler
    const [filters, setFilters] = useState({
        entityType: '',
        action: '',
        userId: ''
    });

    const fetchLogs = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (filters.entityType) params.append('entityType', filters.entityType);
            if (filters.action) params.append('action', filters.action);
            if (filters.userId) params.append('userId', filters.userId);
            
            const response = await api.get(`/api/auditlogs?${params}`);
            setLogs(response.data);
        } catch (error) {
            console.error('Audit logları yüklenemedi:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchLogs();
    }, [filters]);

    const getActionColor = (action: string) => {
        switch (action) {
            case 'CREATE': return 'success';
            case 'UPDATE': return 'info';
            case 'DELETE': return 'error';
            case 'VIEW': return 'default';
            default: return 'default';
        }
    };

    const viewDetails = async (logId: string) => {
        try {
            const response = await api.get(`/api/auditlogs/${logId}`);
            setSelectedLog(response.data);
            setDetailOpen(true);
        } catch (error) {
            console.error('Detay yüklenemedi:', error);
        }
    };

    return (
        <Box sx={{ p: 3 }}>
            <Typography variant="h4" gutterBottom>
                İşlem Kayıtları (Audit Log)
            </Typography>

            {/* Filtreler */}
            <Paper sx={{ p: 2, mb: 3 }}>
                <Box sx={{ display: 'flex', gap: 2 }}>
                    <FormControl size="small" sx={{ minWidth: 150 }}>
                        <InputLabel>Modül</InputLabel>
                        <Select
                            value={filters.entityType}
                            onChange={(e) => setFilters({...filters, entityType: e.target.value})}
                            label="Modül"
                        >
                            <MenuItem value="">Tümü</MenuItem>
                            <MenuItem value="Customers">Müşteriler</MenuItem>
                            <MenuItem value="Products">Ürünler</MenuItem>
                            <MenuItem value="Orders">Siparişler</MenuItem>
                        </Select>
                    </FormControl>

                    <FormControl size="small" sx={{ minWidth: 150 }}>
                        <InputLabel>İşlem</InputLabel>
                        <Select
                            value={filters.action}
                            onChange={(e) => setFilters({...filters, action: e.target.value})}
                            label="İşlem"
                        >
                            <MenuItem value="">Tümü</MenuItem>
                            <MenuItem value="CREATE">Oluşturma</MenuItem>
                            <MenuItem value="UPDATE">Güncelleme</MenuItem>
                            <MenuItem value="DELETE">Silme</MenuItem>
                            <MenuItem value="VIEW">Görüntüleme</MenuItem>
                        </Select>
                    </FormControl>

                    <TextField
                        size="small"
                        label="Kullanıcı ID"
                        value={filters.userId}
                        onChange={(e) => setFilters({...filters, userId: e.target.value})}
                    />

                    <IconButton onClick={fetchLogs} color="primary">
                        <Refresh />
                    </IconButton>
                </Box>
            </Paper>

            {/* Log Tablosu */}
            <TableContainer component={Paper}>
                <Table>
                    <TableHead>
                        <TableRow>
                            <TableCell>Tarih/Saat</TableCell>
                            <TableCell>Kullanıcı</TableCell>
                            <TableCell>İşlem</TableCell>
                            <TableCell>Modül</TableCell>
                            <TableCell>Kayıt</TableCell>
                            <TableCell>IP Adresi</TableCell>
                            <TableCell>Süre</TableCell>
                            <TableCell>İşlemler</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {logs.map((log) => (
                            <TableRow key={log.id}>
                                <TableCell>
                                    {new Date(log.createdAt).toLocaleString('tr-TR')}
                                </TableCell>
                                <TableCell>
                                    <Typography variant="body2">{log.userName}</Typography>
                                    <Typography variant="caption" color="text.secondary">
                                        {log.userEmail}
                                    </Typography>
                                </TableCell>
                                <TableCell>
                                    <Chip
                                        label={log.action}
                                        color={getActionColor(log.action) as any}
                                        size="small"
                                    />
                                </TableCell>
                                <TableCell>{log.entityType}</TableCell>
                                <TableCell>
                                    {log.entityName || log.entityId || '-'}
                                </TableCell>
                                <TableCell>{log.ipAddress}</TableCell>
                                <TableCell>
                                    {log.executionTime ? `${log.executionTime}ms` : '-'}
                                </TableCell>
                                <TableCell>
                                    <Tooltip title="Detayları Görüntüle">
                                        <IconButton
                                            size="small"
                                            onClick={() => viewDetails(log.id)}
                                        >
                                            <Visibility />
                                        </IconButton>
                                    </Tooltip>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>

            {/* Detay Dialog */}
            <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} maxWidth="md" fullWidth>
                <DialogTitle>İşlem Detayı</DialogTitle>
                <DialogContent>
                    {selectedLog && (
                        <Box>
                            <Typography variant="body2">
                                <strong>Eski Değerler:</strong>
                            </Typography>
                            {/* Yeni yardımcı fonksiyonu burada kullan */}
                            <pre>{formatJsonDetails(selectedLog.oldValues)}</pre>
                            
                            <Typography variant="body2" sx={{ mt: 2 }}>
                                <strong>Yeni Değerler:</strong>
                            </Typography>
                            {/* Yeni yardımcı fonksiyonu burada kullan */}
                            <pre>{formatJsonDetails(selectedLog.newValues)}</pre>
                        </Box>
                    )}
                </DialogContent>
            </Dialog>
        </Box>
    );
}


