
import React, { useState } from 'react';
import { Box, Card, CardContent, Grid, Typography, TextField, Button, CircularProgress, Tabs, Tab } from '@mui/material';
import { Search, TrendingUp, Speed } from '@mui/icons-material';
import { DataGrid, GridColDef } from '@mui/x-data-grid';
import api from '../../api/apiClient';

interface SalesReport {
    totalSalesAmount: number;
    totalOrders: number;
    totalContracts: number;
    salesByPerson: any[];
}

interface OperationalReport {
    averagePreparationTimeHours: number;
    averageApprovalTimeHours: number;
    ordersShippedOnTime: number;
    ordersShippedLate: number;
}

export default function ReportsPage() {
    const [tab, setTab] = useState(0);
    const [startDate, setStartDate] = useState(new Date(new Date().setMonth(new Date().getMonth() - 1)).toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

    const [loading, setLoading] = useState(false);
    const [salesReport, setSalesReport] = useState<SalesReport | null>(null);
    const [operationalReport, setOperationalReport] = useState<OperationalReport | null>(null);

    const loadData = async () => {
        setLoading(true);
        try {
            if (tab === 0) {
                const res = await api.get('/api/finance/reports/sales', { params: { startDate, endDate } });
                setSalesReport(res.data);
            } else {
                const res = await api.get('/api/finance/reports/operational', { params: { startDate, endDate } });
                setOperationalReport(res.data);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    React.useEffect(() => {
        loadData();
    }, [tab]); // Tab değişince yükler. Tarih değişince butona basmak gerekebilir.

    const salesColumns: GridColDef[] = [
        { field: 'salesPersonName', headerName: 'Personel', flex: 1 },
        { field: 'orderCount', headerName: 'Sipariş Sayısı', type: 'number', width: 130 },
        {
            field: 'totalAmount',
            headerName: 'Toplam Satış',
            flex: 1,
            valueFormatter: (params) => params.value?.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })
        },
    ];

    return (
        <Box>
            <Typography variant="h5" gutterBottom>Raporlar</Typography>

            <Card sx={{ mb: 3 }}>
                <CardContent>
                    <Grid container spacing={2} alignItems="center">
                        <Grid item xs={12} sm={4}>
                            <TextField fullWidth type="date" label="Başlangıç" value={startDate} onChange={(e) => setStartDate(e.target.value)} InputLabelProps={{ shrink: true }} />
                        </Grid>
                        <Grid item xs={12} sm={4}>
                            <TextField fullWidth type="date" label="Bitiş" value={endDate} onChange={(e) => setEndDate(e.target.value)} InputLabelProps={{ shrink: true }} />
                        </Grid>
                        <Grid item xs={12} sm={4}>
                            <Button fullWidth variant="contained" startIcon={<Search />} onClick={loadData} disabled={loading}>
                                Raporu Yenile
                            </Button>
                        </Grid>
                    </Grid>
                </CardContent>
            </Card>

            <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
                <Tabs value={tab} onChange={(e, v) => setTab(v)}>
                    <Tab label="Satış Performansı" icon={<TrendingUp />} iconPosition="start" />
                    <Tab label="Operasyonel (Mock)" icon={<Speed />} iconPosition="start" />
                </Tabs>
            </Box>

            {loading ? <CircularProgress /> : (
                <Box>
                    {tab === 0 && salesReport && (
                        <Grid container spacing={3}>
                            <Grid item xs={12} md={4}>
                                <Card sx={{ bgcolor: 'primary.light', color: 'white' }}>
                                    <CardContent>
                                        <Typography variant="h6">Toplam Satış</Typography>
                                        <Typography variant="h4" fontWeight="bold">
                                            {salesReport.totalSalesAmount.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })}
                                        </Typography>
                                    </CardContent>
                                </Card>
                            </Grid>
                            <Grid item xs={12} md={4}>
                                <Card>
                                    <CardContent>
                                        <Typography variant="h6">Sipariş Adedi</Typography>
                                        <Typography variant="h4">{salesReport.totalOrders}</Typography>
                                    </CardContent>
                                </Card>
                            </Grid>
                            <Grid item xs={12} md={4}>
                                <Card>
                                    <CardContent>
                                        <Typography variant="h6">Sözleşme Adedi</Typography>
                                        <Typography variant="h4">{salesReport.totalContracts}</Typography>
                                    </CardContent>
                                </Card>
                            </Grid>

                            <Grid item xs={12}>
                                <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>Personel Bazlı Satışlar</Typography>
                                <div style={{ height: 400, width: '100%' }}>
                                    <DataGrid
                                        rows={salesReport.salesByPerson.map((r: any, i: number) => ({ id: i, ...r }))}
                                        columns={salesColumns}
                                        autoHeight
                                    />
                                </div>
                            </Grid>
                        </Grid>
                    )}

                    {tab === 1 && operationalReport && (
                        <Grid container spacing={3}>
                            <Grid item xs={12} md={4}>
                                <Card>
                                    <CardContent>
                                        <Typography variant="h6">Ort. Hazırlık Süresi</Typography>
                                        <Typography variant="h4">{operationalReport.averagePreparationTimeHours} Saat</Typography>
                                    </CardContent>
                                </Card>
                            </Grid>
                            <Grid item xs={12} md={4}>
                                <Card>
                                    <CardContent>
                                        <Typography variant="h6">Kargolanan Sipariş</Typography>
                                        <Typography variant="h4">{operationalReport.ordersShippedOnTime}</Typography>
                                    </CardContent>
                                </Card>
                            </Grid>
                            <Grid item xs={12}>
                                <Alert severity="warning">
                                    Operasyonel veriler şu anda sistemde tam olarak izlenmediği için bu değerler yaklaşıktır veya simüle edilmiştir.
                                </Alert>
                            </Grid>
                        </Grid>
                    )}
                </Box>
            )}
        </Box>
    );
}
