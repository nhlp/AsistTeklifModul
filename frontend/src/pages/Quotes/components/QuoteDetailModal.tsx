// ===============================================================================
// DOSYA 2: src/pages/Quotes/components/QuoteDetailModal.tsx
// ===============================================================================

import React, { useState } from 'react';
import {
    Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Typography,
    Grid, Card, CardContent, Divider, Stack, List, ListItem, ListItemText,
    Alert, Chip, Table, TableContainer, TableHead, TableBody, TableRow, TableCell,
    Paper, CircularProgress
} from '@mui/material';
import {
    Assignment, Event, AttachMoney, CheckCircle as ApproveIcon,
    Cancel as RejectIcon, Description as ContractIcon, Email as EmailIcon,
    Edit as EditIcon, Send as SendIcon
} from '@mui/icons-material';
import { QuoteDetailDto, QuoteStatus, quoteApi } from '../../../api/quoteApi';
import QuoteStatusChip from '../../../components/QuoteStatusChip';
import { useNavigate } from 'react-router-dom';

interface QuoteDetailModalProps {
    open: boolean;
    onClose: () => void;
    quote: QuoteDetailDto | null;
    onRefresh: () => void;
    onConvertToContract: (quoteId: string) => void;
    onSendEmail: (quoteId: string) => void;

}

const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('tr-TR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
};

const formatPrice = (price: number) => {
    return new Intl.NumberFormat('tr-TR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(price);
};

const QuoteDetailModal: React.FC<QuoteDetailModalProps> = ({
    open,
    onClose,
    quote,
    onRefresh,
    onConvertToContract,
    onSendEmail
}) => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);

    if (!quote) return null;
    const handleSendForApproval = async () => {
        if (!quote) return;
        setLoading(true);
        try {
            // Teklifi "Satış Müdürü Onayında" durumuna geçir
            await quoteApi.changeStatus({
                quoteId: quote.id,
                newStatus: QuoteStatus.PendingSalesManager
            });
            onRefresh(); // Listeyi yenile
            onClose();   // Modalı kapat
        } catch (err: any) {
            alert('Onaya gönderme hatası: ' + (err.response?.data?.message || err.message));
        } finally {
            setLoading(false);
        }
    };
    const handleApprove = async () => {
        if (!quote) return;

        setLoading(true);
        try {
            let newStatus: QuoteStatus;

            // Basit onay akışı - rollere göre değişecek
            if (quote.status === QuoteStatus.Draft || quote.status === QuoteStatus.PendingSalesManager) {
                newStatus = QuoteStatus.PendingOwner; // Satış Müdürü onayladı, şimdi Sahip onaylayacak
            } else if (quote.status === QuoteStatus.PendingOwner) {
                newStatus = QuoteStatus.Approved; // İşletme Sahibi onayladı
            } else {
                return;
            }

            await quoteApi.changeStatus({
                quoteId: quote.id,
                newStatus: newStatus
            });

            onRefresh();
            onClose();
        } catch (err: any) {
            alert('Onaylama hatası: ' + (err.response?.data?.message || err.message));
        } finally {
            setLoading(false);
        }
    };

    const handleReject = async () => {
        if (!quote) return;

        const reason = window.prompt('Red nedeni (zorunlu):');
        if (!reason || reason.trim() === '') {
            alert('Red nedeni girilmelidir');
            return;
        }

        setLoading(true);
        try {
            await quoteApi.changeStatus({
                quoteId: quote.id,
                newStatus: QuoteStatus.Rejected,
                reason: reason
            });

            onRefresh();
            onClose();
        } catch (err: any) {
            alert('Red hatası: ' + (err.response?.data?.message || err.message));
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="xl"
            fullWidth
            PaperProps={{
                sx: {
                    minHeight: '90vh',
                    maxHeight: '90vh'
                }
            }}
        >
            <DialogTitle sx={{ pb: 1, bgcolor: 'primary.main', color: 'white' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Assignment fontSize="large" />
                        <Box>
                            <Typography variant="h5" fontWeight="bold">
                                Teklif Detayları
                            </Typography>
                            <Typography variant="body2" sx={{ opacity: 0.9 }}>
                                {quote.quoteNumber}
                            </Typography>
                        </Box>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                        <QuoteStatusChip status={quote.status} size="medium" />
                        {quote.isConvertedToContract && (
                            <Chip
                                icon={<ContractIcon />}
                                label="Sözleşmeye Çevrildi"
                                sx={{
                                    fontWeight: 'bold',
                                    color: 'white',
                                    bgcolor: 'rgba(76, 175, 80, 0.3)',
                                    backdropFilter: 'blur(10px)'
                                }}
                            />
                        )}
                    </Box>
                </Box>
            </DialogTitle>

            <DialogContent dividers sx={{ p: 0 }}>
                {loading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
                        <CircularProgress size={60} />
                    </Box>
                ) : (
                    <Grid container spacing={0} sx={{ height: '100%' }}>
                        {/* SOL PANEL */}
                        <Grid item xs={12} md={4} sx={{ borderRight: 1, borderColor: 'divider', bgcolor: 'grey.50' }}>
                            <Box sx={{ p: 3 }}>
                                {/* Müşteri */}
                                <Card sx={{ mb: 2, boxShadow: 2 }}>
                                    <CardContent>
                                        <Typography variant="overline" color="text.secondary" fontWeight="bold">
                                            👤 MÜŞTERİ BİLGİLERİ
                                        </Typography>
                                        <Divider sx={{ my: 1 }} />
                                        <Stack spacing={1.5}>
                                            <Box>
                                                <Typography variant="caption" color="text.secondary">
                                                    Müşteri Kodu
                                                </Typography>
                                                <Typography variant="h6" fontWeight="bold" color="primary">
                                                    {quote.customerCode}
                                                </Typography>
                                            </Box>
                                            <Box>
                                                <Typography variant="caption" color="text.secondary">
                                                    Müşteri Adı
                                                </Typography>
                                                <Typography variant="body1" fontWeight="600">
                                                    {quote.customerName}
                                                </Typography>
                                            </Box>
                                        </Stack>
                                    </CardContent>
                                </Card>

                                {/* Teklif Bilgileri */}
                                <Card sx={{ mb: 2, boxShadow: 2 }}>
                                    <CardContent>
                                        <Typography variant="overline" color="text.secondary" fontWeight="bold">
                                            📋 TEKLİF BİLGİLERİ
                                        </Typography>
                                        <Divider sx={{ my: 1 }} />
                                        <List dense disablePadding>

                                            <ListItem sx={{ px: 0 }}>
                                                <ListItemText
                                                    primary="Teklif Tarihi"
                                                    secondary={formatDate(quote.quoteDate)}
                                                />
                                            </ListItem>
                                            {quote.validUntil && (
                                                <ListItem sx={{ px: 0 }}>
                                                    <ListItemText
                                                        primary="Geçerlilik Tarihi"
                                                        secondary={formatDate(quote.validUntil)}
                                                    />
                                                </ListItem>
                                            )}
                                            <ListItem sx={{ px: 0 }}>
                                                <ListItemText
                                                    primary="Para Birimi"
                                                    secondary={quote.currencyCode}
                                                />
                                            </ListItem>
                                            <ListItem sx={{ px: 0 }}>
                                                <ListItemText
                                                    primary="Vergi Tipi"
                                                    secondary={
                                                        <Chip
                                                            label={
                                                                quote.taxTypeCode === '1' ? 'Dahil' :
                                                                    quote.taxTypeCode === '2' ? 'Hariç' :
                                                                        quote.taxTypeCode === '4' ? 'Muaf' :
                                                                            quote.taxTypeCode
                                                            }
                                                            size="small"
                                                            color={quote.taxTypeCode === '4' ? 'warning' : 'default'}
                                                        />
                                                    }
                                                />
                                            </ListItem>
                                        </List>
                                    </CardContent>
                                </Card>

                                {/* Onay Bilgileri */}
                                {(quote.salesManagerApprovedAt || quote.ownerApprovedAt || quote.rejectedAt) && (
                                    <Card sx={{ mb: 2, boxShadow: 2 }}>
                                        <CardContent>
                                            <Alert
                                                severity={quote.rejectedAt ? 'error' : 'success'}
                                                variant="outlined"
                                                sx={{ p: 2 }}
                                            >
                                                <Typography variant="subtitle2" fontWeight="bold" gutterBottom>
                                                    {quote.rejectedAt ? '❌ RED BİLGİLERİ' : '✅ ONAY BİLGİLERİ'}
                                                </Typography>
                                                <Stack spacing={1}>
                                                    {quote.salesManagerApprovedAt && (
                                                        <Box>
                                                            <Typography variant="caption" fontWeight="bold">
                                                                Satış Müdürü Onayı:
                                                            </Typography>
                                                            <Typography variant="body2">
                                                                {quote.salesManagerApprovedBy} - {formatDate(quote.salesManagerApprovedAt)}
                                                            </Typography>
                                                        </Box>
                                                    )}
                                                    {quote.ownerApprovedAt && (
                                                        <Box>
                                                            <Typography variant="caption" fontWeight="bold">
                                                                İşletme Sahibi Onayı:
                                                            </Typography>
                                                            <Typography variant="body2">
                                                                {quote.ownerApprovedBy} - {formatDate(quote.ownerApprovedAt)}
                                                            </Typography>
                                                        </Box>
                                                    )}
                                                    {quote.rejectedAt && (
                                                        <Box>
                                                            <Typography variant="caption" fontWeight="bold">
                                                                Reddeden:
                                                            </Typography>
                                                            <Typography variant="body2">
                                                                {quote.rejectedBy} - {formatDate(quote.rejectedAt)}
                                                            </Typography>
                                                            {quote.rejectionReason && (
                                                                <Typography variant="body2" sx={{ mt: 1 }}>
                                                                    <strong>Neden:</strong> {quote.rejectionReason}
                                                                </Typography>
                                                            )}
                                                        </Box>
                                                    )}
                                                </Stack>
                                            </Alert>
                                        </CardContent>
                                    </Card>
                                )}

                                {/* Açıklama */}
                                {(quote.description || quote.notes) && (
                                    <Card sx={{ boxShadow: 2 }}>
                                        <CardContent>
                                            <Typography variant="overline" color="text.secondary" fontWeight="bold">
                                                💬 NOTLAR
                                            </Typography>
                                            <Divider sx={{ my: 1 }} />
                                            {quote.description && (
                                                <Typography variant="body2" sx={{ mb: 1 }}>
                                                    {quote.description}
                                                </Typography>
                                            )}
                                            {quote.notes && (
                                                <Typography variant="body2" color="text.secondary">
                                                    {quote.notes}
                                                </Typography>
                                            )}
                                        </CardContent>
                                    </Card>
                                )}
                            </Box>
                        </Grid>

                        {/* SAĞ PANEL */}
                        <Grid item xs={12} md={8}>
                            <Box sx={{ p: 3 }}>
                                {/* Teklif Satırları */}
                                <Card sx={{ mb: 3, boxShadow: 3 }}>
                                    <CardContent>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                            <Typography variant="h6" fontWeight="bold">
                                                📦 Teklif Satırları
                                            </Typography>
                                            <Chip
                                                label={`${quote.quoteLines.length} Ürün`}
                                                color="primary"
                                                size="small"
                                            />
                                        </Box>

                                        <TableContainer sx={{ maxHeight: '400px', border: 1, borderColor: 'divider', borderRadius: 1 }}>
                                            <Table stickyHeader size="small">
                                                <TableHead>
                                                    <TableRow>
                                                        <TableCell sx={{ fontWeight: 'bold', bgcolor: 'primary.light', color: 'white' }}>
                                                            #
                                                        </TableCell>
                                                        <TableCell sx={{ fontWeight: 'bold', bgcolor: 'primary.light', color: 'white' }}>
                                                            Ürün Grubu
                                                        </TableCell>
                                                        <TableCell sx={{ fontWeight: 'bold', bgcolor: 'primary.light', color: 'white' }}>
                                                            Model
                                                        </TableCell>
                                                        <TableCell sx={{ fontWeight: 'bold', bgcolor: 'primary.light', color: 'white' }}>
                                                            Açıklama
                                                        </TableCell>
                                                        <TableCell align="right" sx={{ fontWeight: 'bold', bgcolor: 'primary.light', color: 'white' }}>
                                                            Miktar
                                                        </TableCell>
                                                        <TableCell align="right" sx={{ fontWeight: 'bold', bgcolor: 'primary.light', color: 'white' }}>
                                                            Birim Fiyat
                                                        </TableCell>
                                                        <TableCell align="right" sx={{ fontWeight: 'bold', bgcolor: 'primary.light', color: 'white' }}>
                                                            İsk %
                                                        </TableCell>
                                                        <TableCell align="right" sx={{ fontWeight: 'bold', bgcolor: 'primary.light', color: 'white' }}>
                                                            Toplam
                                                        </TableCell>
                                                    </TableRow>
                                                </TableHead>
                                                <TableBody>
                                                    {quote.quoteLines.map((line) => (
                                                        <TableRow
                                                            key={line.id}
                                                            sx={{
                                                                '&:nth-of-type(odd)': { bgcolor: 'grey.50' },
                                                                '&:hover': { bgcolor: 'action.hover' }
                                                            }}
                                                        >
                                                            <TableCell>
                                                                <Chip label={line.lineNumber} size="small" color="default" />
                                                            </TableCell>
                                                            {/* YENİ: Ürün Grubu */}
                                                            <TableCell>
                                                                <Typography variant="body2" fontWeight="600">
                                                                    {line.productGroupDescription || '-'}
                                                                </Typography>
                                                                <Typography variant="caption" color="text.secondary">
                                                                    ({line.productGroupCode})
                                                                </Typography>
                                                            </TableCell>

                                                            {/* YENİ: Model */}
                                                            <TableCell>
                                                                <Typography variant="body2" fontWeight="600">
                                                                    {line.modelDescription || '-'}
                                                                </Typography>
                                                                <Typography variant="caption" color="text.secondary">
                                                                    ({line.modelCode})
                                                                </Typography>
                                                            </TableCell>
                                                            <TableCell>
                                                                <Typography variant="body2">
                                                                    {line.itemDescription}
                                                                </Typography>
                                                            </TableCell>
                                                            <TableCell align="right">
                                                                <Typography variant="body2" fontWeight="bold">
                                                                    {line.qty}
                                                                </Typography>
                                                            </TableCell>
                                                            <TableCell align="right">
                                                                <Typography variant="body2">
                                                                    {formatPrice(line.unitPrice)}
                                                                </Typography>
                                                            </TableCell>
                                                            <TableCell align="right">
                                                                <Chip
                                                                    label={`${line.discountRate}%`}
                                                                    size="small"
                                                                    color={line.discountRate > 0 ? 'error' : 'default'}
                                                                />
                                                            </TableCell>
                                                            <TableCell align="right">
                                                                <Typography variant="body2" fontWeight="bold" color="success.main">
                                                                    {formatPrice(line.totalAmount)}
                                                                </Typography>
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </TableContainer>
                                    </CardContent>
                                </Card>

                                {/* Tutarlar */}
                                <Card sx={{ boxShadow: 3, background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
                                    <CardContent sx={{ p: 4 }}>
                                        <Typography variant="h6" fontWeight="bold" gutterBottom sx={{ color: 'white', mb: 3 }}>
                                            💰 FİNANSAL ÖZET
                                        </Typography>

                                        <Grid container spacing={3}>
                                            <Grid item xs={6}>
                                                <Paper sx={{ p: 2, textAlign: 'center', bgcolor: 'rgba(255,255,255,0.9)' }}>
                                                    <Typography variant="caption" color="text.secondary" fontWeight="bold">
                                                        BRÜT TUTAR
                                                    </Typography>
                                                    <Typography variant="h5" fontWeight="bold" color="text.primary">
                                                        {formatPrice(quote.grossAmount)}
                                                    </Typography>
                                                    <Typography variant="caption" color="text.secondary">
                                                        {quote.currencyCode}
                                                    </Typography>
                                                </Paper>
                                            </Grid>

                                            <Grid item xs={6}>
                                                <Paper sx={{ p: 2, textAlign: 'center', bgcolor: 'rgba(255,255,255,0.9)' }}>
                                                    <Typography variant="caption" color="text.secondary" fontWeight="bold">
                                                        İSKONTO
                                                    </Typography>
                                                    <Typography variant="h5" fontWeight="bold" color="error.main">
                                                        -{formatPrice(quote.discountAmount)}
                                                    </Typography>
                                                    <Typography variant="caption" color="text.secondary">
                                                        {quote.currencyCode}
                                                    </Typography>
                                                </Paper>
                                            </Grid>

                                            <Grid item xs={6}>
                                                <Paper sx={{ p: 2, textAlign: 'center', bgcolor: 'rgba(255,255,255,0.9)' }}>
                                                    <Typography variant="caption" color="text.secondary" fontWeight="bold">
                                                        NET TUTAR
                                                    </Typography>
                                                    <Typography variant="h5" fontWeight="bold" color="info.main">
                                                        {formatPrice(quote.netAmount)}
                                                    </Typography>
                                                    <Typography variant="caption" color="text.secondary">
                                                        {quote.currencyCode}
                                                    </Typography>
                                                </Paper>
                                            </Grid>

                                            <Grid item xs={6}>
                                                <Paper sx={{ p: 2, textAlign: 'center', bgcolor: 'rgba(255,255,255,0.9)' }}>
                                                    <Typography variant="caption" color="text.secondary" fontWeight="bold">
                                                        KDV
                                                    </Typography>
                                                    <Typography variant="h5" fontWeight="bold" color="warning.main">
                                                        {formatPrice(quote.vatAmount)}
                                                    </Typography>
                                                    <Typography variant="caption" color="text.secondary">
                                                        {quote.currencyCode}
                                                    </Typography>
                                                </Paper>
                                            </Grid>

                                            <Grid item xs={12}>
                                                <Paper
                                                    sx={{
                                                        p: 3,
                                                        textAlign: 'center',
                                                        bgcolor: 'success.main',
                                                        boxShadow: 4
                                                    }}
                                                >
                                                    <Typography variant="overline" sx={{ color: 'white', fontWeight: 'bold', fontSize: '1rem' }}>
                                                        GENEL TOPLAM
                                                    </Typography>
                                                    <Typography variant="h3" fontWeight="bold" sx={{ color: 'white', my: 1 }}>
                                                        {formatPrice(quote.totalAmount)} {quote.currencyCode}
                                                    </Typography>
                                                    <Typography variant="caption" sx={{ color: 'white', opacity: 0.9 }}>
                                                        KDV Dahil Son Tutar
                                                    </Typography>
                                                </Paper>
                                            </Grid>
                                        </Grid>
                                    </CardContent>
                                </Card>
                            </Box>
                        </Grid>
                    </Grid>
                )}
            </DialogContent>

            <DialogActions sx={{ p: 2, bgcolor: 'grey.50', justifyContent: 'space-between' }}>
                <Box>
                    <Button
                        onClick={onClose}
                        variant="outlined"
                        size="large"
                    >
                        ❌ Kapat
                    </Button>
                </Box>

                <Stack direction="row" spacing={2}>
                    {quote.status === QuoteStatus.Draft && (
                        <Button
                            variant="outlined"
                            startIcon={<EditIcon />}
                            onClick={() => {
                                navigate(`/quotes/edit/${quote.id}`);
                                onClose();
                            }}
                            size="large"
                        >
                            Düzenle
                        </Button>
                    )}

                    <Button
                        variant="outlined"
                        startIcon={<EmailIcon />}
                        onClick={() => onSendEmail(quote.id)}
                        size="large"
                    >
                        Email Gönder
                    </Button>
                    {/* 1. YENİ: Taslak durumundayken "Onaya Gönder" butonu */}
                    {quote.status === QuoteStatus.Draft && (
                        <Button
                            variant="contained"
                            color="info"
                            startIcon={<SendIcon />}
                            onClick={handleSendForApproval}
                            disabled={loading}
                            size="large"
                        >
                            Onaya Gönder
                        </Button>
                    )}

                    {/* 2. GÜNCELLENDİ: Onay bekleyen durumlar için butonlar */}
                    {(quote.status === QuoteStatus.PendingSalesManager || quote.status === QuoteStatus.PendingOwner) && (
                        <>
                            <Button
                                color="error"
                                variant="outlined"
                                startIcon={<RejectIcon />}
                                onClick={handleReject}
                                disabled={loading}
                                size="large"
                            >
                                Reddet
                            </Button>

                            <Button
                                color="success"
                                variant="contained"
                                startIcon={<ApproveIcon />}
                                onClick={handleApprove}
                                disabled={loading}
                                size="large"
                            >
                                {quote.status === QuoteStatus.PendingSalesManager
                                    ? "Satış Müdürü Onayla"
                                    : "İşletme Sahibi Onayla"
                                }
                            </Button>
                        </>
                    )}

                    {quote.status === QuoteStatus.Approved && !quote.isConvertedToContract && (
                        <Button
                            variant="contained"
                            color="primary"
                            startIcon={<ContractIcon />}
                            onClick={() => onConvertToContract(quote.id)}
                            size="large"
                        >
                            Sözleşmeye Çevir
                        </Button>
                    )}
                </Stack>
            </DialogActions>
        </Dialog>
    );
};

export default QuoteDetailModal;

