
import React, { useState, useEffect } from 'react';
import {
    Box, Grid, Paper, Typography, TextField, MenuItem, Button,
    FormControl, InputLabel, Select, Alert, CircularProgress,
    Stack, Card, CardContent, Divider
} from '@mui/material';
import { Save, AttachFile } from '@mui/icons-material';
import { LoadingButton } from '@mui/lab';
import api from '../../api/apiClient';
import FileUploader from '../../components/FileUploader';
import { useNavigate } from 'react-router-dom';
import { getTodayLocalDate, toLocalISOString, parseLocalDate } from '../../utils/dateUtils';

// Types
enum PaymentMethodType {
    Cash = 99,
    CreditCard = 91,
    BankTransfer = 160,
    Check = 130,
    PromissoryNote = 145
}

interface BankListItemDto {
    bankCode: string;
    bankDescription: string;
}

interface BankBranchListItemDto {
    bankBranchCode: string;
    description: string;
}

// Mock/Static Data
const OFFICE_CODES = [{ code: 'M', name: 'Merkez' }];
const CASH_ACCOUNTS = [
    { code: 'SRBDNR', name: 'Ana Kasa TRY' },
    { code: 'SRBEUR', name: 'Şube Kasa EUR' }
];

export default function IndependentPaymentPage() {
    const navigate = useNavigate();

    // -- Form State --
    const [customerSearch, setCustomerSearch] = useState('');
    const [customerLoading, setCustomerLoading] = useState(false);
    const [customers, setCustomers] = useState<any[]>([]);
    const [selectedCustomer, setSelectedCustomer] = useState<any>(null);

    const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>(PaymentMethodType.Cash);
    const [documentNumber, setDocumentNumber] = useState('');
    const [amount, setAmount] = useState<string>('');
    const [notes, setNotes] = useState('');
    const [paymentDate, setPaymentDate] = useState(getTodayLocalDate());
    const [files, setFiles] = useState<File[]>([]);

    // Specific Fields
    const [officeCode, setOfficeCode] = useState('M');
    const [cashAccountCode, setCashAccountCode] = useState('');
    const [cashTransTypeCode, setCashTransTypeCode] = useState(1);
    const [currency, setCurrency] = useState('TRY');

    const [creditCardTypeCode, setCreditCardTypeCode] = useState('');
    const [installmentCount, setInstallmentCount] = useState(1);
    const [acquirerBankCode, setAcquirerBankCode] = useState('');
    const [issuerBankCode, setIssuerBankCode] = useState('');

    const [bankCurrAccCode, setBankCurrAccCode] = useState('');
    const [iban, setIban] = useState('');
    const [receiverBankCode, setReceiverBankCode] = useState('');
    const [receiverBankBranchCode, setReceiverBankBranchCode] = useState('');

    const [bankCode, setBankCode] = useState('');
    const [bankBranchCode, setBankBranchCode] = useState('');
    const [dueDate, setDueDate] = useState('');

    // Metadata
    const [bankList, setBankList] = useState<BankListItemDto[]>([]);
    const [branchList, setBranchList] = useState<BankBranchListItemDto[]>([]);
    const [loadingBankData, setLoadingBankData] = useState(false);

    // Status
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);

    // -- Loaders --
    useEffect(() => {
        loadBanks();
        generateDocumentNumber();
    }, []);

    useEffect(() => {
        generateDocumentNumber();
    }, [paymentMethod]);

    const loadBanks = async () => {
        try {
            const res = await api.get('/api/Contracts/banks');
            setBankList(res.data);
        } catch (e) {
            console.error('Failed to load banks', e);
        }
    };

    const loadBranches = async (code: string) => {
        if (!code) return;
        setLoadingBankData(true);
        try {
            const res = await api.get(`/api/Contracts/banks/${code}/branches`);
            setBranchList(res.data);
        } catch (e) {
            console.error('Failed to load branches', e);
        } finally {
            setLoadingBankData(false);
        }
    };

    const handleCustomerSearch = async (query: string) => {
        setCustomerSearch(query);
        if (query.length < 3) {
            setCustomers([]);
            return;
        }
        setCustomerLoading(true);
        try {
            const res = await api.get('/api/CustomerSearch/hybrid', { params: { search: query } });
            setCustomers(res.data.customers || []);
        } catch (e) {
            console.error(e);
        } finally {
            setCustomerLoading(false);
        }
    };

    const generateDocumentNumber = () => {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        let prefix = 'NK';
        if (paymentMethod === PaymentMethodType.CreditCard) prefix = 'KK';
        if (paymentMethod === PaymentMethodType.BankTransfer) prefix = 'EFT';
        if (paymentMethod === PaymentMethodType.Check) prefix = 'CEK';
        if (paymentMethod === PaymentMethodType.PromissoryNote) prefix = 'SNT';

        setDocumentNumber(`${prefix}${year}${month}${day}${random}`);
    };

    const handleSubmit = async () => {
        setError(null);
        setSuccess(false);

        if (!selectedCustomer) {
            setError("Lütfen bir müşteri seçiniz.");
            return;
        }
        if (!amount || Number(amount) <= 0) {
            setError("Geçerli bir tutar giriniz.");
            return;
        }

        setSubmitting(true);
        try {
            const formData = new FormData();
            formData.append('PaymentDocumentNumber', documentNumber);
            // TR Backend için virgül separator
            // amount state'i zaten string (örn "123,45") olabilir.
            // Ama biz float'a çevirip tekrar formatlayalım veya direct replace yapalım.
            // Güvenli yol: Eğer valid sayı ise, string olarak virgüllü gönder.
            let amountToSend = amount;
            if (amount.includes('.')) {
                amountToSend = amount.replace('.', ',');
            }
            formData.append('PaidAmount', amountToSend);
            formData.append('PaymentMethod', paymentMethod.toString());
            formData.append('PaymentDate', toLocalISOString(parseLocalDate(paymentDate)));
            formData.append('Notes', notes);
            formData.append('CurrAccCode', selectedCustomer.currAccCode); // Critical for independent payment

            // Common
            formData.append('OfficeCode', officeCode);
            formData.append('DocCurrencyCode', currency);
            formData.append('LocalCurrencyCode', currency); // Assuming same for now

            switch (paymentMethod) {
                case PaymentMethodType.Cash:
                    formData.append('CashAccountCode', cashAccountCode);
                    formData.append('CashTransTypeCode', cashTransTypeCode.toString());
                    break;
                case PaymentMethodType.CreditCard:
                    formData.append('CreditCardTypeCode', creditCardTypeCode);
                    formData.append('InstallmentCount', installmentCount.toString());
                    formData.append('AcquirerBankCode', acquirerBankCode);
                    formData.append('IssuerBankCode', issuerBankCode);
                    formData.append('CreditCardPaymentTypeCode', '1');
                    break;
                case PaymentMethodType.BankTransfer:
                    formData.append('BankCurrAccCode', bankCurrAccCode);
                    formData.append('Iban', iban);
                    formData.append('ReceiverBankCode', receiverBankCode);
                    formData.append('ReceiverBankBranchCode', receiverBankBranchCode);
                    formData.append('TransferDueDate', dueDate ? toLocalISOString(parseLocalDate(dueDate)) : '');
                    break;
                case PaymentMethodType.Check:
                case PaymentMethodType.PromissoryNote:
                    formData.append('BankCode', paymentMethod === PaymentMethodType.Check ? bankCode : '');
                    formData.append('BankBranchCode', bankBranchCode);
                    formData.append('DueDate', toLocalISOString(parseLocalDate(dueDate)));
                    formData.append('CurrencyCode', currency);
                    break;
            }

            files.forEach(f => formData.append('files', f));

            await api.post('/api/finance/payments', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            setSuccess(true);
            setTimeout(() => navigate('/finance'), 2000);

        } catch (err: any) {
            setError(err.response?.data?.message || 'Ödeme oluşturulurken hata oluştu.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Box>
            <Typography variant="h5" gutterBottom>Bağımsız Ödeme Girişi</Typography>

            <Grid container spacing={3}>
                <Grid item xs={12} md={8}>
                    <Paper sx={{ p: 3 }}>
                        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
                        {success && <Alert severity="success" sx={{ mb: 2 }}>Ödeme başarıyla kaydedildi. Yönlendiriliyorsunuz...</Alert>}

                        <Stack spacing={3}>
                            {/* Customer Select */}
                            <Box>
                                <Typography variant="subtitle2" gutterBottom>Müşteri Seçimi</Typography>
                                <TextField
                                    fullWidth
                                    placeholder="Müşteri kodu veya adı ile ara..."
                                    value={customerSearch}
                                    onChange={(e) => handleCustomerSearch(e.target.value)}
                                    InputProps={{
                                        endAdornment: customerLoading ? <CircularProgress size={20} /> : null
                                    }}
                                />
                                {customers.length > 0 && (
                                    <Paper sx={{ maxHeight: 200, overflow: 'auto', mt: 1, position: 'absolute', zIndex: 10, width: '60%' }}>
                                        {customers.map((c) => (
                                            <MenuItem key={c.id || c.currAccCode} onClick={() => {
                                                setSelectedCustomer(c);
                                                setCustomers([]);
                                                setCustomerSearch(c.currAccDescription);
                                            }}>
                                                <Box>
                                                    <Typography variant="body2" fontWeight="bold">{c.currAccCode}</Typography>
                                                    <Typography variant="caption">{c.currAccDescription}</Typography>
                                                </Box>
                                            </MenuItem>
                                        ))}
                                    </Paper>
                                )}
                                {selectedCustomer && (
                                    <Alert severity="info" sx={{ mt: 1 }}>
                                        Seçilen Müşteri: <strong>{selectedCustomer.currAccDescription}</strong> ({selectedCustomer.currAccCode})
                                    </Alert>
                                )}
                            </Box>

                            <Divider />

                            {/* Payment Details */}
                            <Grid container spacing={2}>
                                <Grid item xs={12} sm={6}>
                                    <FormControl fullWidth>
                                        <InputLabel>Ödeme Yöntemi</InputLabel>
                                        <Select
                                            value={paymentMethod}
                                            label="Ödeme Yöntemi"
                                            onChange={(e) => setPaymentMethod(Number(e.target.value))}
                                        >
                                            <MenuItem value={PaymentMethodType.Cash}>Nakit</MenuItem>
                                            <MenuItem value={PaymentMethodType.CreditCard}>Kredi Kartı</MenuItem>
                                            <MenuItem value={PaymentMethodType.BankTransfer}>Banka Havalesi/EFT</MenuItem>
                                            <MenuItem value={PaymentMethodType.Check}>Çek</MenuItem>
                                            <MenuItem value={PaymentMethodType.PromissoryNote}>Senet</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <TextField
                                        fullWidth
                                        label="Belge Numarası"
                                        value={documentNumber}
                                        onChange={(e) => setDocumentNumber(e.target.value)}
                                    />
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <TextField
                                        fullWidth
                                        label="Tutar"
                                        type="text"
                                        inputMode="decimal"
                                        value={amount}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            // Dot to comma normalization for UI consistency
                                            const normalizedVal = val.replace('.', ',');
                                            // Allow digits and single comma
                                            if (/^\d*,?\d*$/.test(normalizedVal)) {
                                                setAmount(normalizedVal);
                                            }
                                        }}
                                        InputProps={{ endAdornment: <Typography>{currency}</Typography> }}
                                    />
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <TextField
                                        fullWidth
                                        label="Tarih"
                                        type="date"
                                        value={paymentDate}
                                        onChange={(e) => setPaymentDate(e.target.value)}
                                        InputLabelProps={{ shrink: true }}
                                    />
                                </Grid>
                            </Grid>

                            {/* Specific Fields Based on Method */}
                            <Box sx={{ p: 2, bgcolor: 'background.default', borderRadius: 1 }}>
                                {paymentMethod === PaymentMethodType.Cash && (
                                    <Grid container spacing={2}>
                                        <Grid item xs={12}>
                                            <FormControl fullWidth>
                                                <InputLabel>Kasa</InputLabel>
                                                <Select value={cashAccountCode} label="Kasa" onChange={(e) => setCashAccountCode(e.target.value)}>
                                                    {CASH_ACCOUNTS.map(c => <MenuItem key={c.code} value={c.code}>{c.name}</MenuItem>)}
                                                </Select>
                                            </FormControl>
                                        </Grid>
                                        <Grid item xs={12}>
                                            <FormControl fullWidth>
                                                <InputLabel>İşlem</InputLabel>
                                                <Select value={cashTransTypeCode} label="İşlem" onChange={(e) => setCashTransTypeCode(Number(e.target.value))}>
                                                    <MenuItem value={1}>Tahsilat</MenuItem>
                                                    <MenuItem value={2}>Ödeme</MenuItem>
                                                </Select>
                                            </FormControl>
                                        </Grid>
                                    </Grid>
                                )}

                                {paymentMethod === PaymentMethodType.BankTransfer && (
                                    <Grid container spacing={2}>
                                        <Grid item xs={12}>
                                            <TextField fullWidth label="IBAN" value={iban} onChange={(e) => setIban(e.target.value)} />
                                        </Grid>
                                        <Grid item xs={6}>
                                            <FormControl fullWidth>
                                                <InputLabel>Alıcı Banka</InputLabel>
                                                <Select value={receiverBankCode} label="Alıcı Banka" onChange={(e) => {
                                                    setReceiverBankCode(e.target.value);
                                                    loadBranches(e.target.value);
                                                }}>
                                                    {bankList.map(b => <MenuItem key={b.bankCode} value={b.bankCode}>{b.bankDescription}</MenuItem>)}
                                                </Select>
                                            </FormControl>
                                        </Grid>
                                        <Grid item xs={6}>
                                            <FormControl fullWidth disabled={!receiverBankCode}>
                                                <InputLabel>Şube</InputLabel>
                                                <Select value={receiverBankBranchCode} label="Şube" onChange={(e) => setReceiverBankBranchCode(e.target.value)}>
                                                    {branchList.map(b => <MenuItem key={b.bankBranchCode} value={b.bankBranchCode}>{b.description}</MenuItem>)}
                                                </Select>
                                            </FormControl>
                                        </Grid>
                                        <Grid item xs={12}>
                                            <TextField fullWidth label="Banka Hesap Kodu (Muhasebe)" value={bankCurrAccCode} onChange={(e) => setBankCurrAccCode(e.target.value)} />
                                        </Grid>
                                    </Grid>
                                )}

                                {(paymentMethod === PaymentMethodType.Check || paymentMethod === PaymentMethodType.PromissoryNote) && (
                                    <Grid container spacing={2}>
                                        <Grid item xs={12}>
                                            <TextField fullWidth label="Vade Tarihi" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} InputLabelProps={{ shrink: true }} />
                                        </Grid>
                                        {paymentMethod === PaymentMethodType.Check && (
                                            <Grid item xs={12}>
                                                <FormControl fullWidth>
                                                    <InputLabel>Banka</InputLabel>
                                                    <Select value={bankCode} label="Banka" onChange={(e) => {
                                                        setBankCode(e.target.value);
                                                        loadBranches(e.target.value);
                                                    }}>
                                                        {bankList.map(b => <MenuItem key={b.bankCode} value={b.bankCode}>{b.bankDescription}</MenuItem>)}
                                                    </Select>
                                                </FormControl>
                                            </Grid>
                                        )}
                                    </Grid>
                                )}
                            </Box>

                            <TextField
                                fullWidth
                                label="Notlar"
                                multiline
                                rows={2}
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                            />

                            <Box>
                                <Typography variant="subtitle2" gutterBottom>Dosya Ekle</Typography>
                                <FileUploader onFilesChange={setFiles} />
                            </Box>

                            <LoadingButton
                                loading={submitting}
                                variant="contained"
                                size="large"
                                startIcon={<Save />}
                                onClick={handleSubmit}
                            >
                                Kaydet
                            </LoadingButton>
                        </Stack>
                    </Paper>
                </Grid>

                <Grid item xs={12} md={4}>
                    <Card>
                        <CardContent>
                            <Typography variant="h6" gutterBottom>Bilgi</Typography>
                            <Typography variant="body2" color="text.secondary">
                                Bağımsız ödeme girişleri herhangi bir sözleşmeye bağlanmadan doğrudan cari hesaba işlenir.
                                Nebim V3 entegrasyonu sayesinde ödemeler anında ERP sistemine yansır.
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>
        </Box>
    );
}
