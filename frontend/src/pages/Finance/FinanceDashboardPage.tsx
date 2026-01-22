
import React, { useState } from 'react';
import { Box, Card, CardContent, Grid, Typography, Button, TextField, CircularProgress } from '@mui/material';
import { Search, CreditCard, Assessment } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../../auth/AuthContext';

// Basit Dashboard: Müşteri Durum Sorgulama + Kısayollar
export default function FinanceDashboardPage() {
    const navigate = useNavigate();
    const { token } = useAuth();
    const [searchCode, setSearchCode] = useState('');
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<any>(null); // DTO: FinancialStatusDto
    const [error, setError] = useState('');

    const handleSearch = async () => {
        if (!searchCode) return;
        setLoading(true);
        setError('');
        setStatus(null);

        try {
            // API çağrısı: /api/finance/status/{code}
            const response = await axios.get(`http://localhost:5183/api/finance/status/${searchCode}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setStatus(response.data);
        } catch (err: any) {
            setError('Müşteri bulunamadı veya hata oluştu.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Box>
            <Typography variant="h4" gutterBottom>Finans Paneli</Typography>

            <Grid container spacing={3} sx={{ mb: 4 }}>
                {/* Kısayollar */}
                <Grid item xs={12} md={4}>
                    <Card sx={{ height: '100%', cursor: 'pointer', '&:hover': { boxShadow: 6 } }} onClick={() => navigate('/finance/payments/new')}>
                        <CardContent sx={{ textAlign: 'center', py: 4 }}>
                            <CreditCard sx={{ fontSize: 60, color: 'primary.main', mb: 2 }} />
                            <Typography variant="h6">Ödeme Girişi</Typography>
                            <Typography variant="body2" color="text.secondary">
                                Sözleşmeli veya bağımsız tahsilat/ödeme kaydı oluştur.
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={12} md={4}>
                    <Card sx={{ height: '100%', cursor: 'pointer', '&:hover': { boxShadow: 6 } }} onClick={() => navigate('/finance/reports')}>
                        <CardContent sx={{ textAlign: 'center', py: 4 }}>
                            <Assessment sx={{ fontSize: 60, color: 'secondary.main', mb: 2 }} />
                            <Typography variant="h6">Raporlar</Typography>
                            <Typography variant="body2" color="text.secondary">
                                Satış ve operasyonel performans raporlarını incele.
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={12} md={4}>
                    {/* Placeholder for future features or direct link to lists */}
                    <Card sx={{ height: '100%', cursor: 'pointer', '&:hover': { boxShadow: 6 } }} onClick={() => navigate('/finance/payments')}>
                        <CardContent sx={{ textAlign: 'center', py: 4 }}>
                            <Search sx={{ fontSize: 60, color: 'success.main', mb: 2 }} />
                            <Typography variant="h6">Ödeme Listesi</Typography>
                            <Typography variant="body2" color="text.secondary">
                                Geçmiş ödemeleri ara ve listele.
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            {/* Müşteri Finansal Durum Sorgulama */}
            <Card>
                <CardContent>
                    <Typography variant="h6" gutterBottom>Hızlı Müşteri Finansal Durum Sorgulama</Typography>
                    <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', mb: 3 }}>
                        <TextField
                            label="Cari Hesap Kodu (Nebim)"
                            value={searchCode}
                            onChange={(e) => setSearchCode(e.target.value)}
                            size="small"
                            sx={{ width: 300 }}
                        />
                        <Button variant="contained" startIcon={<Search />} onClick={handleSearch} disabled={loading}>
                            Sorgula
                        </Button>
                    </Box>

                    {loading && <CircularProgress />}

                    {error && <Typography color="error">{error}</Typography>}

                    {status && (
                        <Box sx={{ mt: 2, p: 2, bgcolor: 'background.default', borderRadius: 1 }}>
                            <Grid container spacing={2}>
                                <Grid item xs={12} md={6}>
                                    <Typography variant="subtitle2">Müşteri Adı:</Typography>
                                    <Typography variant="body1" fontWeight="bold">{status.customerName} ({status.customerCode})</Typography>
                                    <Typography variant="body2" color="text.secondary">
                                        {status.email ? status.email : ''} {status.phone ? ` • ${status.phone}` : ''}
                                    </Typography>
                                </Grid>
                                <Grid item xs={6} md={3}>
                                    <Typography variant="subtitle2">Güncel Bakiye (Borç - Alacak):</Typography>
                                    <Typography variant="h6" color={status.balance > 0 ? 'error.main' : 'success.main'}>
                                        {status.balance?.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })}
                                    </Typography>
                                </Grid>
                                <Grid item xs={6} md={3}>
                                    <Typography variant="subtitle2">Kredi & Kalan Limit:</Typography>
                                    <Typography variant="body1">
                                        {status.creditLimit?.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })}
                                        {' / '}
                                        <span style={{ color: status.remainingLimit < 0 ? 'red' : 'green' }}>
                                            {status.remainingLimit?.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })}
                                        </span>
                                    </Typography>
                                </Grid>
                                <Grid item xs={6} md={3}>
                                    <Typography variant="subtitle2">Toplam Borç / Alacak:</Typography>
                                    <Typography variant="body2">
                                        Borç: {status.totalDebit?.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })}
                                        <br />
                                        Alacak: {status.totalCredit?.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })}
                                    </Typography>
                                </Grid>
                                <Grid item xs={6} md={3}>
                                    <Typography variant="subtitle2">Risk Bakiyesi:</Typography>
                                    <Typography variant="body1">
                                        {status.riskBalance?.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })}
                                    </Typography>
                                </Grid>
                            </Grid>
                        </Box>
                    )}
                </CardContent>
            </Card>
        </Box>
    );
}
