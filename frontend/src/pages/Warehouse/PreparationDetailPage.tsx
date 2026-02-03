
import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    Box, Typography, Paper, Grid, TextField, Button, LinearProgress,
    List, ListItem, ListItemText, IconButton, Divider, Alert, Card, CardContent,
    Stack, Chip, Dialog, DialogTitle, DialogContent, DialogActions, InputAdornment
} from '@mui/material';
import {
    QrCodeScanner, CheckCircle, DeleteOutline, ArrowBack, LocalShipping,
    Warning
} from '@mui/icons-material';
import api from '../../api/apiClient';

interface Serial {
    id: string;
    serialNumber: string;
    scannedAt: string;
}

interface OrderLine {
    id: string;
    itemCode: string;
    itemDescription: string;
    qty: number;
    serials: Serial[];
}

interface OrderDetail {
    id: string;
    orderNumber: string;
    customerName: string;
    status: number;
    orderLines: OrderLine[];
}

export default function PreparationDetailPage() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [order, setOrder] = useState<OrderDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [inputSerial, setInputSerial] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);
    const [scanProcessing, setScanProcessing] = useState(false);

    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        loadData();
    }, [id]);

    // Sayfa açıldığında inputa odaklan
    useEffect(() => {
        if (!loading && order) {
            inputRef.current?.focus();
        }
    }, [loading, order]);

    const loadData = async () => {
        try {
            setLoading(true);
            const res = await api.get(`/api/Orders/${id}`);
            setOrder(res.data);
        } catch (err: any) {
            setError('Sipariş yüklenemedi.');
        } finally {
            setLoading(false);
        }
    };

    const handleScan = async (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            const serial = inputSerial.trim();
            if (!serial) return;

            setScanProcessing(true);
            setError(null);
            setSuccessMsg(null);

            try {
                // 1. Seri numarasının hangi satıra ait olduğunu bulmamız lazım?
                // Normalde barkod içinde ürün kodu da olur veya önce ürün kodu sonra seri okutulur.
                // FAKAT burada basitleştirilmiş senaryoda: Ürünleri bulmak zor olabilir.
                // ÇÖZÜM: Biz önce seri numarasını gönderelim, backend hangi satıra uyuyorsa ona eklesin?
                // ANCAK backend'deki metodumuz parametre olarak `orderLineId` istiyor.
                // Bu durumda kullanıcı arayüzünde ÖNCE satırı/ürünü seçmeli, SONRA okutmalı.
                // VEYA: Akıllı eşleştirme yapmalıyız. 

                // Şimdilik Basit Yöntem: Kullanıcı ekrandan "Bu ürünü hazırlıyorum" diye satıra tıklar (Seçili Satır).
                // Sonra okutur.

                if (!selectedLineId) {
                    throw new Error("Lütfen önce hazırladığınız ürünü tablodan seçiniz.");
                }

                await api.post(`/api/Orders/${id}/lines/${selectedLineId}/serial`, JSON.stringify(serial), {
                    headers: { 'Content-Type': 'application/json' }
                });

                setSuccessMsg(`Seri No Eklendi: ${serial}`);
                setInputSerial('');
                await loadData(); // Veriyi yenile
            } catch (err: any) {
                // Sesli uyarı verilebilir (Beep)
                setError(err.response?.data?.message || err.message);
            } finally {
                setScanProcessing(false);
                // Odak kaybolmasın
                setTimeout(() => inputRef.current?.focus(), 100);
            }
        }
    };

    const handleRemoveSerial = async (lineId: string, serial: string) => {
        if (!window.confirm(`${serial} silinecek. Onaylıyor musunuz?`)) return;

        try {
            await api.post(`/api/Orders/${id}/lines/${lineId}/serial/remove/${serial}`);
            await loadData();
        } catch (err: any) {
            alert('Silinemedi: ' + err.message);
        }
    };

    const handleComplete = async () => {
        if (!window.confirm("Sipariş hazırlığı tamamlanıp İrsaliye oluşturulacak ve Nebim'e gönderilecek. Onaylıyor musunuz?")) return;

        try {
            setLoading(true);
            await api.post(`/api/Orders/${id}/complete-preparation`);
            alert("İşlem Başarılı! Kurye modülüne aktarıldı.");
            navigate('/warehouse/prep-list');
        } catch (err: any) {
            setError(err.response?.data?.message || err.message);
            setLoading(false);
        }
    };

    const [selectedLineId, setSelectedLineId] = useState<string | null>(null);

    if (loading) return <LinearProgress />;
    if (!order) return <Alert severity="error">Bulunamadı</Alert>;

    // Hazırlık durumu
    const totalItems = order.orderLines.reduce((acc, l) => acc + l.qty, 0);
    const scannedItems = order.orderLines.reduce((acc, l) => acc + (l.serials?.length || 0), 0);
    const progress = Math.round((scannedItems / totalItems) * 100);
    const isComplete = scannedItems === totalItems && totalItems > 0;

    return (
        <Box p={2} sx={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
            {/* Header */}
            <Stack direction="row" alignItems="center" spacing={2} mb={2}>
                <IconButton onClick={() => navigate('/warehouse/prep-list')}>
                    <ArrowBack />
                </IconButton>
                <Box flex={1}>
                    <Typography variant="h6">{order.customerName}</Typography>
                    <Typography variant="body2" color="text.secondary">Sipariş: {order.orderNumber}</Typography>
                </Box>
                <Box textAlign="right">
                    <Typography variant="h4" color={isComplete ? 'success.main' : 'primary'}>
                        %{progress}
                    </Typography>
                </Box>
            </Stack>

            <LinearProgress variant="determinate" value={progress} sx={{ mb: 2, height: 10, borderRadius: 5 }} />

            {/* Scanner Input */}
            <Paper sx={{ p: 2, mb: 2, backgroundColor: '#e3f2fd' }}>
                <Typography variant="subtitle2" gutterBottom>Barkod / Seri No Okutunuz:</Typography>
                <TextField
                    inputRef={inputRef}
                    fullWidth
                    autoFocus
                    variant="outlined"
                    placeholder={selectedLineId ? "Okutun..." : "Önce ürün seçiniz!"}
                    value={inputSerial}
                    onChange={(e) => setInputSerial(e.target.value)}
                    onKeyDown={handleScan}
                    disabled={scanProcessing || !selectedLineId}
                    InputProps={{
                        startAdornment: (
                            <InputAdornment position="start">
                                <QrCodeScanner />
                            </InputAdornment>
                        ),
                    }}
                />
                {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
                {successMsg && <Alert severity="success" sx={{ mt: 1 }}>{successMsg}</Alert>}
                {!selectedLineId && <Alert severity="info" sx={{ mt: 1 }}>Lütfen aşağıdan bir ürün satırı seçiniz.</Alert>}
            </Paper>

            {/* Order Lines */}
            <Box sx={{ flex: 1, overflowY: 'auto' }}>
                {order.orderLines.map(line => {
                    const isLineComplete = (line.serials?.length || 0) >= line.qty;
                    const isSelected = selectedLineId === line.id;

                    return (
                        <Card
                            key={line.id}
                            sx={{
                                mb: 2,
                                border: isSelected ? '2px solid #2196f3' : '1px solid #ddd',
                                backgroundColor: isLineComplete ? '#f1f8e9' : 'white'
                            }}
                            onClick={() => setSelectedLineId(line.id)}
                        >
                            <CardContent sx={{ pb: 1 }}>
                                <Stack direction="row" justifyContent="space-between">
                                    <Typography fontWeight="bold">{line.itemDescription}</Typography>
                                    {isLineComplete && <CheckCircle color="success" />}
                                </Stack>
                                <Typography variant="caption" display="block">{line.itemCode}</Typography>

                                <Stack direction="row" justifyContent="space-between" alignItems="center" mt={1}>
                                    <Typography variant="body2">
                                        Beklenen: <strong>{line.qty}</strong>
                                    </Typography>
                                    <Typography variant="body2">
                                        Okunan: <strong>{line.serials?.length || 0}</strong>
                                    </Typography>
                                </Stack>

                                {/* Scanned Serials List */}
                                {line.serials && line.serials.length > 0 && (
                                    <Box mt={2} p={1} bgcolor="#fafafa" borderRadius={1}>
                                        {line.serials.map(s => (
                                            <Chip
                                                key={s.id}
                                                label={s.serialNumber}
                                                onDelete={() => handleRemoveSerial(line.id, s.serialNumber)}
                                                size="small"
                                                sx={{ m: 0.5 }}
                                            />
                                        ))}
                                    </Box>
                                )}
                            </CardContent>
                        </Card>
                    );
                })}
            </Box>

            {/* Actions */}
            <Paper sx={{ p: 2, mt: 'auto', borderTop: '1px solid #ddd' }}>
                <Button
                    variant="contained"
                    color="success"
                    fullWidth
                    size="large"
                    disabled={!isComplete}
                    onClick={handleComplete}
                    startIcon={<LocalShipping />}
                >
                    HAZIRLIĞI TAMAMLA & SEVK ET
                </Button>
            </Paper>

        </Box>
    );
}
