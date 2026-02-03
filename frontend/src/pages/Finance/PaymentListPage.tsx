
import React, { useState, useEffect } from 'react';
import { Box, Typography, Card, Grid, TextField, Button, MenuItem } from '@mui/material';
import { DataGrid, GridColDef } from '@mui/x-data-grid';
import { Search } from '@mui/icons-material';
import api from '../../api/apiClient';
import { formatDateTimeShort } from '../../utils/dateUtils';

enum PaymentMethodType {
    Cash = 99,
    CreditCard = 91,
    BankTransfer = 160,
    Check = 130,
    PromissoryNote = 145
}

const methodLabels: Record<number, string> = {
    99: 'Nakit',
    91: 'Kredi Kartı',
    160: 'Havale/EFT',
    130: 'Çek',
    145: 'Senet'
};

interface PaymentRow {
    id: number;
    paymentDate: string; // or Date
    paymentDocumentNumber: string;
    currAccCode: string;
    paymentMethod: number;
    paidAmount: number;
    nebimDocumentNumber: string;
    notes: string;
}

export default function PaymentListPage() {
    const [rows, setRows] = useState<PaymentRow[]>([]);
    const [loading, setLoading] = useState(false);

    // Filters
    const [searchTerm, setSearchTerm] = useState('');
    const [customerCode, setCustomerCode] = useState('');
    const [method, setMethod] = useState<number | ''>('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    const loadData = async () => {
        setLoading(true);
        try {
            const res = await api.get('/api/finance/payments', {
                params: {
                    searchTerm,
                    customerCode,
                    paymentMethod: method || null,
                    startDate: startDate || null,
                    endDate: endDate || null
                }
            });
            // Backend returns { items: [], totalCount... } or just list if I messed up.
            // DTO was Checked: IndependentPaymentSearchResultDto { items: [], totalCount, totalAmount }
            if (res.data && res.data.payments) {
                setRows(res.data.payments);
            } else {
                setRows([]);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { loadData(); }, []);

    const columns: GridColDef[] = [
        {
            field: 'paymentDate',
            headerName: 'Tarih',
            width: 120,
            valueFormatter: (value) => formatDateTimeShort(value)
        },
        { field: 'paymentDocumentNumber', headerName: 'Belge No', width: 150 },
        { field: 'currAccCode', headerName: 'Cari Kod', width: 150 },
        {
            field: 'paymentMethod',
            headerName: 'Yöntem',
            width: 130,
            valueGetter: (value, row) => methodLabels[value] || value
        },
        {
            field: 'paidAmount',
            headerName: 'Tutar',
            width: 130,
            valueFormatter: (value: any) => value != null ? value.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' }) : ''
        },
        { field: 'nebimDocumentNumber', headerName: 'Nebim Fiş No', width: 150 },
        { field: 'notes', headerName: 'Açıklama', flex: 1 },
    ];

    return (
        <Box>
            <Typography variant="h5" gutterBottom>Bağımsız Ödeme Listesi</Typography>

            <Card sx={{ mb: 3, p: 2 }}>
                <Grid container spacing={2} alignItems="flex-end">
                    <Grid item xs={12} sm={3}>
                        <TextField fullWidth label="Ara (Belge No/Not)" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                    </Grid>
                    <Grid item xs={12} sm={3}>
                        <TextField fullWidth label="Cari Kodu" value={customerCode} onChange={(e) => setCustomerCode(e.target.value)} />
                    </Grid>
                    <Grid item xs={12} sm={2}>
                        <TextField select fullWidth label="Yöntem" value={method} onChange={(e) => setMethod(e.target.value === '' ? '' : Number(e.target.value))}>
                            <MenuItem value="">Tümü</MenuItem>
                            <MenuItem value={99}>Nakit</MenuItem>
                            <MenuItem value={91}>Kredi Kartı</MenuItem>
                            <MenuItem value={160}>Havale</MenuItem>
                            <MenuItem value={130}>Çek</MenuItem>
                            <MenuItem value={145}>Senet</MenuItem>
                        </TextField>
                    </Grid>
                    <Grid item xs={6} sm={2}>
                        <TextField fullWidth type="date" label="Tarih" value={startDate} onChange={(e) => setStartDate(e.target.value)} InputLabelProps={{ shrink: true }} />
                    </Grid>
                    <Grid item xs={12} sm={2}>
                        <Button fullWidth variant="contained" startIcon={<Search />} onClick={loadData}>Ara</Button>
                    </Grid>
                </Grid>
            </Card>

            <div style={{ height: 500, width: '100%' }}>
                <DataGrid
                    rows={rows}
                    columns={columns}
                    loading={loading}
                    initialState={{
                        sorting: { sortModel: [{ field: 'paymentDate', sort: 'desc' }] }
                    }}
                />
            </div>
        </Box>
    );
}
