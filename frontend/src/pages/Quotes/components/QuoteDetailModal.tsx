import React, { useState } from 'react';
import {
    Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Typography,
    Grid, Card, CardContent, Divider, Stack, List, ListItem, ListItemText,
    Alert, Chip, Table, TableContainer, TableHead, TableBody, TableRow, TableCell,
    CircularProgress, useMediaQuery, useTheme, IconButton
} from '@mui/material';
import {
    Assignment, Close as CloseIcon, CheckCircle as ApproveIcon,
    Cancel as RejectIcon, Description as ContractIcon, Email as EmailIcon,
    Edit as EditIcon, Send as SendIcon, CalendarMonth
} from '@mui/icons-material';
import { QuoteDetailDto, QuoteStatus, quoteApi, PaymentPlanItemDto } from '../../../api/quoteApi';
import QuoteStatusChip from '../../../components/QuoteStatusChip';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../auth/AuthContext';
import { PermissionGuard, usePermission } from '../../../auth/PermissionGuard';

interface QuoteDetailModalProps {
    open: boolean;
    onClose: () => void;
    quote: QuoteDetailDto | null;
    onRefresh: () => void;
    onConvertToContract: (quoteId: string) => void;
    onSendEmail: (quoteId: string) => void;

}

// Saatli format
const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('tr-TR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
};

// Sadece tarih formatı (Ödeme Planı için)
const formatDateOnly = (dateString: string): string => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('tr-TR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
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

    const { user } = useAuth();
    const isAdmin = user?.roles?.some(r => r.toLowerCase() === 'admin');

    // Backend Enum'u string olarak dönüyor olabilir ('Draft' vs 0)
    // Bu yüzden güvenli karşılaştırma için helper kullanacağız veya direkt string kontrolü yapacağız
    const currentStatusStr = String(quote?.status || '');
    const isDraft = currentStatusStr === 'Draft' || quote?.status === QuoteStatus.Draft;
    const isPendingSalesManager = currentStatusStr === 'PendingSalesManager' || quote?.status === QuoteStatus.PendingSalesManager;
    const isPendingOwner = currentStatusStr === 'PendingOwner' || quote?.status === QuoteStatus.PendingOwner;
    const isApproved = currentStatusStr === 'Approved' || quote?.status === QuoteStatus.Approved;

    // Yetki kontrolleri (Admin her şeyi yapabilir mantığı kaldırıldı, direkt permission kontrolü)
    const canApproveManager = usePermission("Permissions.Quotes.ApproveManager");
    const canApproveOwner = usePermission("Permissions.Quotes.ApproveOwner");

    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

    if (!quote) return null;

    const paymentMethod = (quote.paymentPlan && quote.paymentPlan.length > 0)
        ? quote.paymentPlan[0].paymentMethod
        : 'Belirtilmemiş';


    const handleSendForApproval = async () => {
        if (!quote) return;
        setLoading(true);
        try {
            await quoteApi.changeStatus({
                quoteId: quote.id,
                newStatus: QuoteStatus.PendingSalesManager
            });
            onRefresh();
            onClose();
        } catch (err: any) {
            alert('Onaya gönderme hatası: ' + (err.response?.data?.message || err.message));
        } finally {
            setLoading(false);
        }
    };
    const handleApprove = async (targetStatus?: QuoteStatus) => {
        if (!quote) return;

        setLoading(true);
        try {
            let newStatus: QuoteStatus;

            if (targetStatus) {
                newStatus = targetStatus;
            } else {
                // Varsayılan mantık (Eski)
                if (isDraft || isPendingSalesManager) {
                    newStatus = QuoteStatus.PendingOwner;
                } else if (isPendingOwner) {
                    newStatus = QuoteStatus.Approved;
                } else {
                    return;
                }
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

    const handleRevise = async () => {
        if (!quote) return;

        if (!window.confirm('Teklifi revize etmek üzeresiniz.\n\nBu işlem sonucunda:\n1. Mevcut tüm onaylar (Satış Müdürü, İşletme Sahibi) İPTAL edilecektir.\n2. Teklif "Taslak" durumuna dönecek ve onay süreci baştan başlayacaktır.\n3. Eğer bu teklife ait bir sözleşme varsa ve henüz ödeme alınmamışsa, sözleşme SİLİNECEKTİR.\n\nDevam etmek istiyor musunuz?')) {
            return;
        }

        setLoading(true);
        try {
            await quoteApi.changeStatus({
                quoteId: quote.id,
                newStatus: QuoteStatus.Draft
            });

            onRefresh();
            onClose();
            // İsteğe bağlı: Revize sonrası direkt edit sayfasına git
            navigate(`/quotes/edit/${quote.id}`);
        } catch (err: any) {
            alert('Revize hatası: ' + (err.response?.data?.message || err.message));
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
            fullScreen={isMobile}
            PaperProps={{
                sx: {
                    minHeight: isMobile ? '100vh' : '90vh',
                    maxHeight: isMobile ? '100vh' : '90vh'
                }
            }}
        >
            {/* 1. HEADER / DIALOG TITLE (Dark Mode Uyumlu) */}
            <DialogTitle sx={{
                pb: 1,
                // ✨ Dark Mode uyumu: background.paper'ı kullan
                bgcolor: 'background.paper',
                color: 'text.primary',
                borderBottom: 1,
                borderColor: 'divider',
                pr: isMobile ? 6 : 2
            }}>
                <Box sx={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', alignItems: isMobile ? 'flex-start' : 'center', justifyContent: 'space-between', gap: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Assignment fontSize="large" color="primary" />
                        <Box>
                            <Typography variant="h5" fontWeight="bold" color="text.primary">
                                Teklif Detayları
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                                {quote.quoteNumber}
                            </Typography>
                        </Box>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: isMobile ? 1 : 0 }}>
                        <QuoteStatusChip status={quote.status} size="medium" />

                        {/* Email Gönder Butonu - Header'a taşındı */}
                        <Button
                            variant="contained"
                            color="info" // veya secondary
                            size="small"
                            sx={{ borderRadius: '20px', textTransform: 'none', px: 2 }}
                            startIcon={<EmailIcon />}
                            onClick={() => onSendEmail(quote.id)}
                        >
                            Email Gönder
                        </Button>

                        {quote.isConvertedToContract && (
                            <Chip
                                icon={<ContractIcon />}
                                label="Sözleşmeye Git"
                                color="success"
                                clickable
                                onClick={() => {
                                    if (quote.contractId) {
                                        navigate(`/contracts/${quote.contractId}`);
                                    }
                                }}
                                sx={{ fontWeight: 'bold' }}
                            />
                        )}
                        {isMobile && (
                            <IconButton
                                aria-label="close"
                                onClick={onClose}
                                sx={{
                                    position: 'absolute',
                                    right: 8,
                                    top: 8,
                                    color: (theme) => theme.palette.grey[500],
                                }}
                            >
                                <CloseIcon />
                            </IconButton>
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
                    <Grid container spacing={0} sx={{ height: isMobile ? 'auto' : '100%' }}>

                        {/* 2. SOL PANEL (Dark Mode Uyumlu Arka Plan) */}
                        <Grid item xs={12} md={4} sx={{
                            borderRight: isMobile ? 0 : 1,
                            borderBottom: isMobile ? 1 : 0,
                            borderColor: 'divider',
                            // ✨ Dark Mode uyumu: background.default kullan
                            bgcolor: 'background.default',
                            overflowY: 'auto' // Mobile already handled by page scroll if height is auto
                        }}>
                            <Box sx={{ p: isMobile ? 2 : 3 }}>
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
                                                <Typography variant="body1" fontWeight="600" color="text.primary">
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
                                            {quote.description && (
                                                <ListItem sx={{ px: 0 }}>
                                                    <ListItemText
                                                        primary={<Typography variant="body2" color="text.secondary">Fiyat Listesi</Typography>}
                                                        secondary={<Typography variant="body1" fontWeight="600" color="text.primary">{quote.description}</Typography>}
                                                    />
                                                </ListItem>
                                            )}
                                            {quote.softwareVersionCode && (
                                                <ListItem sx={{ px: 0 }}>
                                                    <ListItemText
                                                        primary={<Typography variant="body2" color="text.secondary">Yazılım Sürümü</Typography>}
                                                        secondary={
                                                            <Typography variant="body1" fontWeight="600" color="text.primary">
                                                                {quote.softwareVersionCode === 'Baslangic' ? 'Başlangıç Sürümü' :
                                                                 quote.softwareVersionCode === 'Standart' ? 'Standart Sürüm' :
                                                                 quote.softwareVersionCode === 'Ileri' ? 'İleri Sürüm' :
                                                                 quote.softwareVersionCode === 'Kurumsal' ? 'Kurumsal Sürüm' :
                                                                 quote.softwareVersionCode}
                                                            </Typography>
                                                        }
                                                    />
                                                </ListItem>
                                            )}
                                            <ListItem sx={{ px: 0 }}>
                                                <ListItemText
                                                    primary={<Typography variant="body2" color="text.secondary">Teklif Tarihi</Typography>}
                                                    secondary={<Typography variant="body1" fontWeight="600" color="text.primary">{formatDate(quote.quoteDate)}</Typography>}
                                                />
                                            </ListItem>
                                            {quote.validUntil && (
                                                <ListItem sx={{ px: 0 }}>
                                                    <ListItemText
                                                        primary={<Typography variant="body2" color="text.secondary">Geçerlilik Tarihi</Typography>}
                                                        secondary={<Typography variant="body1" fontWeight="600" color="text.primary">{formatDateOnly(quote.validUntil)}</Typography>}
                                                    />
                                                </ListItem>
                                            )}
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

                                {/* 🔴 REVİZYON UYARISI — Sözleşme revizyonu sonrası Draft'a döndüyse göster */}
                                {isDraft && quote.revisionNote && (
                                    <Card sx={{ mb: 2, boxShadow: 2, border: 2, borderColor: 'warning.main' }}>
                                        <CardContent sx={{ p: 2 }}>
                                            <Alert
                                                severity="warning"
                                                variant="filled"
                                                sx={{ mb: 1.5 }}
                                                icon={<EditIcon />}
                                            >
                                                <Typography variant="subtitle2" fontWeight="bold">
                                                    ⚠️ Sözleşme Düzeltme İstendi
                                                </Typography>
                                            </Alert>
                                            <Typography variant="body2" color="text.primary" sx={{ mb: 1.5, whiteSpace: 'pre-wrap' }}>
                                                <strong>Düzeltme Notu:</strong> {quote.revisionNote}
                                            </Typography>
                                            <Button
                                                variant="contained"
                                                color="warning"
                                                size="small"
                                                startIcon={<EditIcon />}
                                                fullWidth
                                                onClick={() => {
                                                    navigate(`/quotes/edit/${quote.id}`);
                                                    onClose();
                                                }}
                                            >
                                                Teklifi Düzenle
                                            </Button>
                                        </CardContent>
                                    </Card>
                                )}

                                {/* Notlar */}
                                {(quote.description || quote.notes) && (
                                    <Card sx={{ boxShadow: 2 }}>
                                        <CardContent>
                                            <Typography variant="overline" color="text.secondary" fontWeight="bold">
                                                💬 NOTLAR
                                            </Typography>
                                            <Divider sx={{ my: 1 }} />
                                            {quote.description && (
                                                <Typography variant="body2" sx={{ mb: 1 }} color="text.primary">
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

                        {/* 3. SAĞ PANEL */}
                        <Grid item xs={12} md={8} sx={{ overflowY: 'auto' }}>
                            <Box sx={{ p: isMobile ? 2 : 3 }}>
                                {/* Teklif Satırları */}
                                <Card sx={{ mb: 2, boxShadow: 3 }}>
                                    <CardContent>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                            <Typography variant="h6" fontWeight="bold" color="text.primary">
                                                📦 Teklif Satırları
                                            </Typography>
                                            <Chip
                                                label={`${quote.quoteLines.length} Ürün`}
                                                color="primary"
                                                size="small"
                                            />
                                        </Box>

                                        <TableContainer sx={{ maxHeight: '300px', border: 1, borderColor: 'divider', borderRadius: 1 }}>
                                            <Table stickyHeader size="small">
                                                <TableHead>
                                                    <TableRow>
                                                        <TableCell sx={{ fontWeight: 'bold', bgcolor: 'action.hover', color: 'text.primary' }}>Ürün Adı</TableCell>
                                                        <TableCell align="right" sx={{ fontWeight: 'bold', bgcolor: 'action.hover', color: 'text.primary' }}>Birim Fiyat</TableCell>
                                                        <TableCell align="center" sx={{ fontWeight: 'bold', bgcolor: 'action.hover', color: 'text.primary', width: 70 }}>Adet</TableCell>
                                                        <TableCell align="right" sx={{ fontWeight: 'bold', bgcolor: 'action.hover', color: 'text.primary' }}>Toplam</TableCell>
                                                    </TableRow>
                                                </TableHead>
                                                <TableBody>
                                                    {(() => {
                                                        const sorted = quote.quoteLines
                                                            .slice()
                                                            .sort((a, b) => a.lineNumber - b.lineNumber);
                                                        const groups: Record<string, typeof sorted> = {};
                                                        sorted.forEach(line => {
                                                            const cat = line.productGroupDescription || 'Diğer';
                                                            if (!groups[cat]) groups[cat] = [];
                                                            groups[cat].push(line);
                                                        });
                                                        return Object.entries(groups).map(([category, lines]) => (
                                                            <React.Fragment key={category}>
                                                                <TableRow sx={{ bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(144,202,249,0.08)' : 'rgba(25,118,210,0.05)' }}>
                                                                    <TableCell colSpan={4} sx={{ fontWeight: 'bold', color: 'primary.main', py: 1, fontSize: '0.85rem' }}>
                                                                        {category}
                                                                    </TableCell>
                                                                </TableRow>
                                                                {lines.map(line => (
                                                                    <TableRow
                                                                        key={line.id}
                                                                        sx={{ '&:hover': { bgcolor: 'action.hover' } }}
                                                                    >
                                                                        <TableCell>
                                                                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                                                                {line.productGroupCode}
                                                                            </Typography>
                                                                            <Typography variant="body2" fontWeight="600" color="text.primary">
                                                                                {line.modelDescription || '-'}
                                                                            </Typography>
                                                                        </TableCell>
                                                                        <TableCell align="right">
                                                                            <Typography variant="body2" color="text.primary">
                                                                                {formatPrice(line.unitPrice)} {line.currencyCode}
                                                                            </Typography>
                                                                        </TableCell>
                                                                        <TableCell align="center">
                                                                            <Typography variant="body2" fontWeight="bold" color="text.primary">
                                                                                {line.qty}
                                                                            </Typography>
                                                                        </TableCell>
                                                                        <TableCell align="right">
                                                                            <Typography variant="body2" fontWeight="bold" color="success.main">
                                                                                {formatPrice(line.totalAmount)} {line.currencyCode}
                                                                            </Typography>
                                                                        </TableCell>
                                                                    </TableRow>
                                                                ))}
                                                            </React.Fragment>
                                                        ));
                                                    })()}
                                                </TableBody>
                                            </Table>
                                        </TableContainer>
                                    </CardContent>
                                </Card>

                                {/* 4. FİNANSAL ÖZET (Sadeleştirilmiş ve Dark Mode Uyumlu) */}
                                <Card sx={{ mb: 2, boxShadow: 3, bgcolor: 'background.paper' }}>
                                    <CardContent sx={{ p: isMobile ? 2 : 3 }}>
                                        <Typography variant="h6" fontWeight="bold" gutterBottom color="text.primary" sx={{ mb: 2 }}>
                                            💰 FİNANSAL ÖZET
                                        </Typography>

                                        <Stack spacing={1} divider={<Divider light />}>
                                            {/* Brüt Tutar */}
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                                <Typography variant="body1" color="text.secondary">Brüt Tutar</Typography>
                                                <Typography variant="body1" fontWeight="bold" color="text.primary">
                                                    {formatPrice(quote.grossAmount)} {quote.currencyCode}
                                                </Typography>
                                            </Box>

                                            {/* İskonto */}
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                                <Typography variant="body1" color="text.secondary">İskonto</Typography>
                                                <Typography variant="body1" fontWeight="bold" color="error.main">
                                                    -{formatPrice(quote.discountAmount)} {quote.currencyCode}
                                                </Typography>
                                            </Box>

                                            {/* Net Tutar */}
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                                <Typography variant="body1" color="text.secondary">Net Tutar (KDV Hariç)</Typography>
                                                <Typography variant="body1" fontWeight="bold" color="info.main">
                                                    {formatPrice(quote.netAmount)} {quote.currencyCode}
                                                </Typography>
                                            </Box>

                                            {/* KDV */}
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                                <Typography variant="body1" color="text.secondary">KDV Tutarı ({quote.vatRate}%)</Typography>
                                                <Typography variant="body1" fontWeight="bold" color="warning.main">
                                                    +{formatPrice(quote.vatAmount)} {quote.currencyCode}
                                                </Typography>
                                            </Box>

                                            {/* GENEL TOPLAM - Büyük */}
                                            <Box sx={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                p: 1.5,
                                                mt: 1,
                                                bgcolor: 'primary.dark',
                                                borderRadius: 1
                                            }}>
                                                <Typography variant="h5" fontWeight="bold" sx={{ color: 'white', fontSize: isMobile ? '1.2rem' : '1.5rem' }}>
                                                    GENEL TOPLAM
                                                </Typography>
                                                <Typography variant="h5" fontWeight="bold" sx={{ color: 'white', fontSize: isMobile ? '1.2rem' : '1.5rem' }}>
                                                    {formatPrice(quote.totalAmount)} {quote.currencyCode}
                                                </Typography>
                                            </Box>

                                            {/* AYLIK BAKIM ÜCRETİ */}
                                            {quote.monthlyMaintenanceFee != null && quote.monthlyMaintenanceFee > 0 && (
                                                <Box sx={{
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'center',
                                                    p: 1.5,
                                                    mt: 1,
                                                    bgcolor: 'success.dark',
                                                    borderRadius: 1
                                                }}>
                                                    <Box>
                                                        <Typography variant="body1" fontWeight="bold" sx={{ color: 'white' }}>
                                                            AYLIK BAKIM ÜCRETİ
                                                        </Typography>
                                                        {quote.softwareVersionCode && (
                                                            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)' }}>
                                                                {quote.softwareVersionCode === 'Baslangic' ? 'Başlangıç (%50)' :
                                                                 quote.softwareVersionCode === 'Standart' ? 'Standart (%35)' :
                                                                 quote.softwareVersionCode === 'Ileri' ? 'İleri (%24)' :
                                                                 quote.softwareVersionCode === 'Kurumsal' ? 'Kurumsal (%24)' :
                                                                 quote.softwareVersionCode}
                                                            </Typography>
                                                        )}
                                                    </Box>
                                                    <Box sx={{ textAlign: 'right' }}>
                                                        <Typography variant="h6" fontWeight="bold" sx={{ color: 'white' }}>
                                                            {formatPrice(quote.monthlyMaintenanceFee)} TRY/ay
                                                        </Typography>
                                                        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)' }}>
                                                            Yıllık: {formatPrice(quote.monthlyMaintenanceFee * 12)} TRY
                                                        </Typography>
                                                    </Box>
                                                </Box>
                                            )}
                                        </Stack>
                                    </CardContent>
                                </Card>

                                {/* 5. Ödeme Planı Tablosu */}
                                {quote.paymentPlan && quote.paymentPlan.length > 0 && (
                                    <Card sx={{ mb: 2, boxShadow: 3, bgcolor: 'background.paper' }}>
                                        <CardContent>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                                <Typography variant="h6" fontWeight="bold" color="text.primary">
                                                    <CalendarMonth sx={{ mr: 1, verticalAlign: 'bottom' }} color="secondary" />
                                                    Ödeme Planı
                                                </Typography>
                                                <Chip
                                                    label={`${quote.paymentPlan.length} Taksit / ${paymentMethod}`}
                                                    color="secondary"
                                                    size="small"
                                                />
                                            </Box>

                                            <TableContainer sx={{ maxHeight: '150px', border: 1, borderColor: 'divider', borderRadius: 1 }}>
                                                <Table stickyHeader size="small">
                                                    <TableHead>
                                                        <TableRow>
                                                            {/* ✨ Dark Mode Uyumlu Tablo Başlıkları */}
                                                            <TableCell sx={{ fontWeight: 'bold', bgcolor: 'action.hover', color: 'text.primary' }}>#</TableCell>
                                                            <TableCell sx={{ fontWeight: 'bold', bgcolor: 'action.hover', color: 'text.primary' }}>Vade Tarihi</TableCell>
                                                            <TableCell align="right" sx={{ fontWeight: 'bold', bgcolor: 'action.hover', color: 'text.primary' }}>Tutar</TableCell>
                                                        </TableRow>
                                                    </TableHead>
                                                    <TableBody>
                                                        {quote.paymentPlan
                                                            .slice()
                                                            .sort((a, b) => a.installmentNumber - b.installmentNumber)
                                                            .map((item: PaymentPlanItemDto) => (
                                                                <TableRow key={item.id} sx={{ '&:nth-of-type(odd)': { bgcolor: 'background.default' } }}>
                                                                    <TableCell>{item.installmentNumber}</TableCell>
                                                                    <TableCell>{formatDateOnly(item.dueDate)}</TableCell>
                                                                    <TableCell align="right" sx={{ fontWeight: 'bold', color: 'text.primary' }}>
                                                                        {formatPrice(item.amount)} {item.currencyCode}
                                                                    </TableCell>
                                                                </TableRow>

                                                            ))}

                                                    </TableBody>
                                                </Table>
                                            </TableContainer>
                                        </CardContent>

                                    </Card>
                                )}
                            </Box>
                        </Grid>
                    </Grid>
                )}
            </DialogContent>

            {/* 6. DİALOG ACTIONS (Dark Mode Uyumlu) */}
            <DialogActions sx={{
                p: 2,
                // ✨ Dark Mode uyumu: background.default kullan
                bgcolor: 'background.default',
                borderTop: 1,
                borderColor: 'divider',
                flexDirection: isMobile ? 'column-reverse' : 'row',
                justifyContent: isMobile ? 'stretch' : 'space-between',
                gap: isMobile ? 2 : 0
            }}>
                <Box sx={{ width: isMobile ? '100%' : 'auto' }}>
                    <Button
                        onClick={onClose}
                        variant="outlined"
                        size={isMobile ? "medium" : "large"}
                        fullWidth={isMobile}
                    >
                        ❌ Kapat
                    </Button>
                </Box>

                <Stack direction={isMobile ? "column" : "row"} spacing={2} sx={{ width: isMobile ? '100%' : 'auto' }}>
                    {isDraft && (
                        <Button
                            variant="outlined"
                            startIcon={<EditIcon />}
                            onClick={() => {
                                navigate(`/quotes/edit/${quote.id}`);
                                onClose();
                            }}
                            size={isMobile ? "medium" : "large"}
                            fullWidth={isMobile}
                        >
                            Düzenle
                        </Button>
                    )}



                    {/* Onaya Gönder butonu (Taslak) - Standart Kullanıcı İçin (veya İlk Onayı Veremeyen Owner İçin) */}
                    {isDraft && !canApproveManager && (
                        <Button
                            variant="contained"
                            color="info"
                            startIcon={<SendIcon />}
                            onClick={handleSendForApproval}
                            disabled={loading}
                            size={isMobile ? "medium" : "large"}
                            fullWidth={isMobile}
                        >
                            Onaya Gönder
                        </Button>
                    )}

                    {/* Hızlı Onay Butonları (Sequential Flow) */}
                    {/* 1. Adım: Taslak is ve Yönetici ise -> Satış Müdürü Onayına Gönder/Onayla */}
                    {isDraft && canApproveManager && (
                        <Button
                            variant="contained"
                            color="warning" // Sales Manager rengi
                            startIcon={<ApproveIcon />}
                            onClick={() => handleApprove(QuoteStatus.PendingOwner)}
                            disabled={loading}
                            size={isMobile ? "medium" : "large"}
                            fullWidth={isMobile}
                        >
                            Satış Müdürü Onayla
                        </Button>
                    )}



                    {/* Onay/Red butonları (Onay Bekleyenler) */}
                    {/* Satış Müdürü Onayı (Bekleyen) */}
                    {isPendingSalesManager && (
                        canApproveManager ? (
                            <>
                                <Button
                                    color="error"
                                    variant="outlined"
                                    startIcon={<RejectIcon />}
                                    onClick={handleReject}
                                    disabled={loading}
                                    size={isMobile ? "medium" : "large"}
                                    fullWidth={isMobile}
                                >
                                    Reddet
                                </Button>

                                <Button
                                    color="success"
                                    variant="contained"
                                    startIcon={<ApproveIcon />}
                                    onClick={() => handleApprove()}
                                    disabled={loading}
                                    size={isMobile ? "medium" : "large"}
                                    fullWidth={isMobile}
                                >
                                    Satış Müdürü Onayla
                                </Button>
                            </>
                        ) : (
                            <Chip
                                label="Satış Müdürü Onayı Bekleniyor"
                                color="warning"
                                variant="outlined"
                                sx={{ fontWeight: 'bold' }}
                            />
                        )
                    )}

                    {/* İşletme Sahibi Onayı (Bekleyen) */}
                    {isPendingOwner && (
                        canApproveOwner ? (
                            <>
                                <Button
                                    color="error"
                                    variant="outlined"
                                    startIcon={<RejectIcon />}
                                    onClick={handleReject}
                                    disabled={loading}
                                    size={isMobile ? "medium" : "large"}
                                    fullWidth={isMobile}
                                >
                                    Reddet
                                </Button>

                                <Button
                                    color="success"
                                    variant="contained"
                                    startIcon={<ApproveIcon />}
                                    onClick={() => handleApprove()}
                                    disabled={loading}
                                    size={isMobile ? "medium" : "large"}
                                    fullWidth={isMobile}
                                >
                                    İşletme Sahibi Onayla
                                </Button>
                            </>
                        ) : (
                            <Chip
                                label="İşletme Sahibi Onayı Bekleniyor"
                                color="warning"
                                variant="outlined"
                                sx={{ fontWeight: 'bold' }}
                            />
                        )
                    )}

                    {/* Sözleşmeye Çevir butonu (Onaylandı) - KALDIRILDI (Otomatik Oluşuyor) */}
                    {/* 
                    {quote.status === QuoteStatus.Approved && !quote.isConvertedToContract && (
                        <Button
                            variant="contained"
                            color="primary"
                            startIcon={<ContractIcon />}
                            onClick={() => onConvertToContract(quote.id)}
                            size={isMobile ? "medium" : "large"}
                            fullWidth={isMobile}
                        >
                            Sözleşmeye Çevir
                        </Button>
                    )} 
                    */}

                    {/* Revize Et Butonu (Onay sürecinde veya Onaylanmış ama henüz ödeme alınmamış) */}
                    {(isApproved || isPendingSalesManager || isPendingOwner) && (
                        <Button
                            variant="outlined"
                            color="warning"
                            startIcon={<EditIcon />}
                            onClick={handleRevise}
                            disabled={loading}
                            size={isMobile ? "medium" : "large"}
                            fullWidth={isMobile}
                        >
                            Revize Et (Düzenle)
                        </Button>
                    )}
                </Stack>
            </DialogActions>
        </Dialog>
    );
};

export default QuoteDetailModal;