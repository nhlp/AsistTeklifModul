// ===============================================================================
// DOSYA 2: src/pages/Contracts/components/ContractDetailModal.tsx
// ===============================================================================

import React, { useState } from 'react';
import {
    Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Typography,
    Grid, Card, CardContent, Divider, Stack, List, ListItem, ListItemText,
    Alert, Chip, Table, TableContainer, TableHead, TableBody, TableRow, TableCell,
    Paper, CircularProgress, LinearProgress, useTheme, useMediaQuery, IconButton
} from '@mui/material';
import {
    Assignment, Event, AttachMoney, ShoppingCart, Email as EmailIcon,
    Description, CheckCircle, Close as CloseIcon, Edit as EditIcon,
    Cancel as CancelIcon, NoteAdd as RevisionIcon
} from '@mui/icons-material';
import { ContractDetailDto } from '../../../api/contractApi';
import ContractStatusChip from '../../../components/ContractStatusChip';
import { PermissionGuard } from '../../../auth/PermissionGuard';
import ContractCancelModal from './ContractCancelModal';
import ContractReviseModal from './ContractReviseModal';
import RequestRevisionModal from './RequestRevisionModal';
import { useNavigate } from 'react-router-dom';
import RevisionTimeline from '../../../components/RevisionTimeline';

interface ContractDetailModalProps {
    open: boolean;
    onClose: () => void;
    contract: ContractDetailDto | null;
    onRefresh: () => void;
    onConvertToOrder: (contractId: string, contractNumber: string) => void;
    onEnterPayment: (contractId: string) => void;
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

const ContractDetailModal: React.FC<ContractDetailModalProps> = ({
    open,
    onClose,
    contract,
    onRefresh,
    onConvertToOrder,
    onEnterPayment
}) => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const navigate = useNavigate();

    // Modal state'leri
    const [cancelModalOpen, setCancelModalOpen] = useState(false);
    const [reviseModalOpen, setReviseModalOpen] = useState(false);
    const [requestRevisionModalOpen, setRequestRevisionModalOpen] = useState(false);

    if (!contract) return null;

    // Backend'den string olarak gelen enum değerlerini kontrol için helper
    const statusStr = String(contract.status);
    const isPending = statusStr === '1' || statusStr === 'Pending';
    const isActive = statusStr === '0' || statusStr === 'Active';
    const isCompleted = statusStr === '3' || statusStr === 'Completed';
    const isCancelled = statusStr === '2' || statusStr === 'Cancelled';
    const isRevisionRequested = statusStr === '5' || statusStr === 'RevisionRequested';

    // Ödeme girilmiş mi?
    const hasPayment = !!(contract.isPaymentDocumentEntered || (contract.paidAmount && contract.paidAmount > 0));

    // Modal başarılı callback
    const handleCancelSuccess = () => {
        onRefresh();
        onClose();
    };

    const handleReviseSuccess = () => {
        onRefresh();
        onClose();
    };

    const handleRequestRevisionSuccess = () => {
        onRefresh();
        onClose();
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
            <DialogTitle sx={{
                pb: 1,
                bgcolor: 'background.paper',
                color: 'text.primary',
                borderBottom: 1,
                borderColor: 'divider',
                pr: isMobile ? 6 : 2 // Close button space
            }}>
                <Box sx={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', alignItems: isMobile ? 'flex-start' : 'center', justifyContent: 'space-between', gap: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Description fontSize="large" color="primary" />
                        <Box>
                            <Typography variant="h5" fontWeight="bold" color="text.primary">
                                Sözleşme Detayları
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                                No: {contract.contractNumber}
                            </Typography>
                        </Box>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: isMobile ? 1 : 0 }}>
                        <ContractStatusChip status={contract.status} size="medium" />
                        {hasPayment && (
                            <Chip
                                icon={<CheckCircle />}
                                label="Ödeme Girildi"
                                color="success"
                                variant="outlined"
                                size="medium"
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
                <Grid container spacing={0} sx={{ height: isMobile ? 'auto' : '100%' }}>
                    {/* SOL PANEL */}
                    <Grid item xs={12} md={4} sx={{
                        borderRight: isMobile ? 0 : 1,
                        borderBottom: isMobile ? 1 : 0,
                        borderColor: 'divider',
                        bgcolor: 'background.default'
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
                                                {contract.customerCode}
                                            </Typography>
                                        </Box>
                                        <Box>
                                            <Typography variant="caption" color="text.secondary">
                                                Müşteri Adı
                                            </Typography>
                                            <Typography variant="body1" fontWeight="600">
                                                {contract.customerName}
                                            </Typography>
                                        </Box>
                                    </Stack>
                                </CardContent>
                            </Card>

                            {/* Teklif Referansı */}
                            {contract.quoteNumber && (
                                <Card sx={{ mb: 2, boxShadow: 2 }}>
                                    <CardContent>
                                        <Typography variant="overline" color="text.secondary" fontWeight="bold">
                                            📋 TEKLİF REFERANSI
                                        </Typography>
                                        <Divider sx={{ my: 1 }} />
                                        <Alert
                                            severity="info"
                                            variant="outlined"
                                            onClick={() => {
                                                navigate(`/quotes/edit/${contract.quoteId}`);
                                                onClose();
                                            }}
                                            sx={{
                                                cursor: 'pointer',
                                                '&:hover': {
                                                    bgcolor: 'action.hover',
                                                    borderColor: 'primary.main',
                                                    transform: 'translateY(-2px)',
                                                    transition: 'all 0.2s',
                                                    boxShadow: 1
                                                }
                                            }}
                                        >
                                            <Typography variant="body2" fontWeight="bold">
                                                {contract.quoteNumber}
                                            </Typography>
                                            <Typography variant="caption">
                                                Bu sözleşme tekliften oluşturuldu (Detay için tıkla)
                                            </Typography>
                                        </Alert>
                                    </CardContent>
                                </Card>
                            )}

                            {/* Sözleşme Bilgileri */}
                            <Card sx={{ mb: 2, boxShadow: 2 }}>
                                <CardContent>
                                    <Typography variant="overline" color="text.secondary" fontWeight="bold">
                                        📋 SÖZLEŞME BİLGİLERİ
                                    </Typography>
                                    <Divider sx={{ my: 1 }} />
                                    <List dense disablePadding>

                                        <ListItem sx={{ px: 0 }}>
                                            <ListItemText
                                                primary="Sözleşme Tarihi"
                                                secondary={formatDate(contract.contractDate)}
                                            />
                                        </ListItem>
                                        {contract.startDate && (
                                            <ListItem sx={{ px: 0 }}>
                                                <ListItemText
                                                    primary="Başlangıç Tarihi"
                                                    secondary={formatDate(contract.startDate)}
                                                />
                                            </ListItem>
                                        )}
                                        {contract.endDate && (
                                            <ListItem sx={{ px: 0 }}>
                                                <ListItemText
                                                    primary="Bitiş Tarihi"
                                                    secondary={formatDate(contract.endDate)}
                                                />
                                            </ListItem>
                                        )}
                                        <ListItem sx={{ px: 0 }}>
                                            <ListItemText
                                                primary="Para Birimi"
                                                secondary={contract.currencyCode}
                                            />
                                        </ListItem>
                                    </List>
                                </CardContent>
                            </Card>

                            {/* Ödeme Durumu */}
                            <Card sx={{ mb: 2, boxShadow: 2 }}>
                                <CardContent>
                                    <Typography variant="overline" color="text.secondary" fontWeight="bold">
                                        💰 ÖDEME DURUMU
                                    </Typography>
                                    <Divider sx={{ my: 1 }} />
                                    <Stack spacing={1}>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <Typography variant="body2" color="text.secondary">Toplam Tutar:</Typography>
                                            <Typography variant="body2" fontWeight="bold">{formatPrice(contract.totalAmount)} {contract.currencyCode}</Typography>
                                        </Box>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <Typography variant="body2" color="text.secondary">Ödenen:</Typography>
                                            <Typography variant="body2" fontWeight="bold" color="success.main">{formatPrice(contract.paidAmount || 0)} {contract.currencyCode}</Typography>
                                        </Box>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <Typography variant="body2" color="text.secondary">Kalan:</Typography>
                                            <Typography variant="body2" fontWeight="bold" color="error.main">{formatPrice(contract.remainingAmount || contract.totalAmount)} {contract.currencyCode}</Typography>
                                        </Box>
                                        <LinearProgress
                                            variant="determinate"
                                            value={contract.totalAmount > 0 ? Math.min(((contract.paidAmount || 0) / contract.totalAmount) * 100, 100) : 0}
                                            color={contract.paidAmount && contract.paidAmount >= contract.totalAmount ? 'success' : 'primary'}
                                            sx={{ height: 8, borderRadius: 1, mt: 1 }}
                                        />
                                    </Stack>
                                </CardContent>
                            </Card>

                            {/* Sipariş Bilgileri */}
                            {contract.isConvertedToOrder && (
                                <Card sx={{ boxShadow: 2 }}>
                                    <CardContent>
                                        <Alert severity="info" variant="outlined">
                                            <Typography variant="subtitle2" fontWeight="bold">
                                                🛒 Sipariş Durumu
                                            </Typography>
                                            <Typography variant="body2">
                                                {contract.convertedOrderCount} sipariş oluşturuldu
                                            </Typography>
                                        </Alert>
                                    </CardContent>
                                </Card>
                            )}

                            {/* Notlar */}
                            {(contract.description || contract.notes || contract.revisionNote) && (
                                <Card sx={{ mt: 2, boxShadow: 2 }}>
                                    <CardContent>
                                        <Typography variant="overline" color="text.secondary" fontWeight="bold">
                                            💬 NOTLAR
                                        </Typography>
                                        <Divider sx={{ my: 1 }} />
                                        {contract.revisionNote && (
                                            <Alert severity="warning" sx={{ mb: 1 }}>
                                                <Typography variant="subtitle2" fontWeight="bold">
                                                    Revize İsteği:
                                                </Typography>
                                                <Typography variant="body2">
                                                    {contract.revisionNote}
                                                </Typography>
                                            </Alert>
                                        )}
                                        {contract.description && (
                                            <Typography variant="body2" sx={{ mb: 1 }}>
                                                {contract.description}
                                            </Typography>
                                        )}
                                        {contract.notes && (
                                            <Typography variant="body2" color="text.secondary">
                                                {contract.notes}
                                            </Typography>
                                        )}
                                    </CardContent>
                                </Card>
                            )}

                            {/* Revizyon Zaman Çizelgesi */}
                            <Box sx={{ mt: 2 }}>
                                <RevisionTimeline entityId={contract.id} />
                            </Box>
                        </Box>
                    </Grid>

                    {/* SAĞ PANEL */}
                    <Grid item xs={12} md={8}>
                        <Box sx={{ p: isMobile ? 2 : 3 }}>
                            {/* Sözleşme Satırları */}
                            <Card sx={{ mb: 3, boxShadow: 3 }}>
                                <CardContent>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                                        <Typography variant="h6" fontWeight="bold">
                                            📦 Sözleşme Satırları
                                        </Typography>
                                        <Chip
                                            label={`${contract.contractLines.length} Ürün`}
                                            color="primary"
                                            size="small"
                                        />
                                    </Box>

                                    <TableContainer sx={{ maxHeight: '400px', border: 1, borderColor: 'divider', borderRadius: 1 }}>
                                        <Table stickyHeader size="small">
                                            <TableHead>
                                                <TableRow>
                                                    <TableCell sx={{
                                                        fontWeight: 'bold',
                                                        // Yeni tema uyumlu arka plan
                                                        bgcolor: 'action.hover',
                                                        color: 'text.primary' // Metin rengi temadan çekiliyor
                                                    }}>
                                                        #
                                                    </TableCell>
                                                    <TableCell sx={{
                                                        fontWeight: 'bold',
                                                        // Yeni tema uyumlu arka plan
                                                        bgcolor: 'action.hover',
                                                        color: 'text.primary' // Metin rengi temadan çekiliyor
                                                    }}>
                                                        Açıklama
                                                    </TableCell>
                                                    <TableCell sx={{
                                                        fontWeight: 'bold',
                                                        // Yeni tema uyumlu arka plan
                                                        bgcolor: 'action.hover',
                                                        color: 'text.primary' // Metin rengi temadan çekiliyor
                                                    }}>
                                                        Miktar
                                                    </TableCell>
                                                    <TableCell sx={{
                                                        fontWeight: 'bold',
                                                        // Yeni tema uyumlu arka plan
                                                        bgcolor: 'action.hover',
                                                        color: 'text.primary' // Metin rengi temadan çekiliyor
                                                    }}>
                                                        Kalan Miktar
                                                    </TableCell>
                                                    <TableCell sx={{
                                                        fontWeight: 'bold',
                                                        // Yeni tema uyumlu arka plan
                                                        bgcolor: 'action.hover',
                                                        color: 'text.primary' // Metin rengi temadan çekiliyor
                                                    }}>
                                                        Kullanılan Miktar
                                                    </TableCell>
                                                    <TableCell sx={{
                                                        fontWeight: 'bold',
                                                        // Yeni tema uyumlu arka plan
                                                        bgcolor: 'action.hover',
                                                        color: 'text.primary' // Metin rengi temadan çekiliyor
                                                    }}>
                                                        Net Fiyat
                                                    </TableCell>
                                                    <TableCell sx={{
                                                        fontWeight: 'bold',
                                                        // Yeni tema uyumlu arka plan
                                                        bgcolor: 'action.hover',
                                                        color: 'text.primary' // Metin rengi temadan çekiliyor
                                                    }}>
                                                        Toplam
                                                    </TableCell>
                                                </TableRow>
                                            </TableHead>
                                            <TableBody>
                                                {contract.contractLines.map((line) => (
                                                    <TableRow
                                                        key={line.id}
                                                        sx={{
                                                            '&:nth-of-type(odd)': {
                                                                // Önceden: bgcolor: 'grey.50' 
                                                                bgcolor: 'action.hover'
                                                            },
                                                            '&:hover': { bgcolor: 'action.selected' }
                                                        }}
                                                    >
                                                        <TableCell>
                                                            <Chip label={line.lineNumber} size="small" color="default" />
                                                        </TableCell>
                                                        <TableCell>
                                                            <Typography variant="body2">
                                                                {line.productGroupDescription} - {line.modelDescription}
                                                            </Typography>
                                                        </TableCell>
                                                        <TableCell align="right">
                                                            <Typography variant="body2" fontWeight="bold">
                                                                {line.qty}
                                                            </Typography>
                                                        </TableCell>
                                                        <TableCell align="right">
                                                            <Chip
                                                                label={line.remainingQty}
                                                                size="small"
                                                                color={line.remainingQty > 0 ? 'success' : 'default'}
                                                            />
                                                        </TableCell>
                                                        <TableCell align="right">
                                                            <Chip
                                                                label={line.usedQty}
                                                                size="small"
                                                                color={line.usedQty > 0 ? 'info' : 'default'}
                                                            />
                                                        </TableCell>
                                                        <TableCell align="right">
                                                            <Typography variant="body2">
                                                                {formatPrice(line.qty > 0 ? line.netAmount / line.qty : 0)}
                                                            </Typography>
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

                            {/* Tutarlar - Sade ve Profesyonel */}
                            <Card sx={{
                                boxShadow: 3,
                                // Temanın Paper/Card rengini kullanıyoruz
                                bgcolor: 'background.paper',
                                border: 1,
                                borderColor: 'divider'
                            }}>
                                <CardContent sx={{ p: isMobile ? 2 : 4 }}>
                                    <Typography variant="h6" fontWeight="bold" gutterBottom color="text.primary" sx={{ mb: 3 }}>
                                        FİNANSAL ÖZET
                                    </Typography>

                                    <Stack spacing={2} divider={<Divider />}>
                                        {/* Brüt Tutar */}
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <Typography variant="body1" color="text.secondary">
                                                Brüt Tutar
                                            </Typography>
                                            <Typography variant="body1" fontWeight="bold">
                                                {formatPrice(contract.grossAmount)} {contract.currencyCode}
                                            </Typography>
                                        </Box>

                                        {/* İskonto */}
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <Typography variant="body1" color="text.secondary">
                                                Toplam İskonto
                                            </Typography>
                                            <Typography variant="body1" fontWeight="bold" color="error.main">
                                                -{formatPrice(contract.discountAmount)} {contract.currencyCode}
                                            </Typography>
                                        </Box>

                                        {/* Net Tutar */}
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <Typography variant="body1" color="text.secondary">
                                                Net Tutar (KDV Hariç)
                                            </Typography>
                                            <Typography variant="body1" fontWeight="bold" color="info.main">
                                                {formatPrice(contract.netAmount)} {contract.currencyCode}
                                            </Typography>
                                        </Box>

                                        {/* KDV */}
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <Typography variant="body1" color="text.secondary">
                                                KDV Tutarı
                                            </Typography>
                                            <Typography variant="body1" fontWeight="bold" color="warning.main">
                                                +{formatPrice(contract.vatAmount)} {contract.currencyCode}
                                            </Typography>
                                        </Box>

                                        {/* GENEL TOPLAM - Büyük */}
                                        <Box sx={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            p: 2,
                                            mt: 2,
                                            // Başarılı (Yeşil) rengi tema üzerinden çekiyoruz
                                            bgcolor: 'success.dark',
                                            borderRadius: 1
                                        }}>
                                            <Typography variant="h5" fontWeight="bold" sx={{ color: 'white', fontSize: isMobile ? '1.2rem' : '1.5rem' }}>
                                                GENEL TOPLAM
                                            </Typography>
                                            <Typography variant="h5" fontWeight="bold" sx={{ color: 'white', fontSize: isMobile ? '1.2rem' : '1.5rem' }}>
                                                {formatPrice(contract.totalAmount)} {contract.currencyCode}
                                            </Typography>
                                        </Box>
                                    </Stack>
                                </CardContent>
                            </Card>
                        </Box>
                    </Grid>
                </Grid>
            </DialogContent>

            <DialogActions sx={{
                p: 2,
                bgcolor: 'background.default',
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
                        startIcon={<CloseIcon />}
                    >
                        Kapat
                    </Button>

                </Box>

                <Stack direction={isMobile ? "column" : "row"} spacing={2} sx={{ width: isMobile ? '100%' : 'auto' }}>
                    {/* Ödeme evrakı girişi - Sadece Pending durumda */}
                    {isPending && (
                        <PermissionGuard
                            permission="Permissions.Finance.EnterPayment"
                            fallback={null}
                        >
                            <Button
                                variant="contained"
                                color="success"
                                startIcon={<AttachMoney />}
                                onClick={() => onEnterPayment(contract.id)}
                                size={isMobile ? "medium" : "large"}
                                fullWidth={isMobile}
                            >
                                Ödeme Evrakı Gir
                            </Button>
                        </PermissionGuard>
                    )}

                    {/* Ek ödeme girişi - Aktif durumda ve kalan tutar varsa */}
                    {isActive && (contract.remainingAmount ?? 0) > 0 && (
                        <PermissionGuard
                            permission="Permissions.Finance.EnterPayment"
                            fallback={null}
                        >
                            <Button
                                variant="contained"
                                color="success"
                                startIcon={<AttachMoney />}
                                onClick={() => onEnterPayment(contract.id)}
                                size={isMobile ? "medium" : "large"}
                                fullWidth={isMobile}
                            >
                                Ek Ödeme Gir
                            </Button>
                        </PermissionGuard>
                    )}

                    {/* Siparişe çevir - Aktif veya Tamamlanmış durumda (ödeme alınmış) */}
                    {(isActive || isCompleted) && !contract.isConvertedToOrder && !isCancelled && (
                        <PermissionGuard
                            permission="Permissions.Orders.Create"
                            fallback={null}
                        >
                            <Button
                                variant="contained"
                                color="primary"
                                startIcon={<ShoppingCart />}
                                onClick={() => onConvertToOrder(contract.id, contract.contractNumber || '')}
                                size={isMobile ? "medium" : "large"}
                                fullWidth={isMobile}
                            >
                                Siparişe Çevir
                            </Button>
                        </PermissionGuard>
                    )}

                    {/* Revize/İptal butonları - Ödeme sonrası sadece Finans Müdürü */}
                    {hasPayment && !isCancelled && !isCompleted && (
                        <PermissionGuard
                            permission="Permissions.Finance.ReviseAfterPayment"
                            fallback={null}
                        >
                            <Button
                                variant="outlined"
                                color="warning"
                                size={isMobile ? "medium" : "large"}
                                fullWidth={isMobile}
                                startIcon={<EditIcon />}
                                onClick={() => setReviseModalOpen(true)}
                            >
                                Revize Et
                            </Button>
                        </PermissionGuard>
                    )}

                    {/* Teklifi Düzenle butonu - Düzeltme İsteniyor (RevisionRequested) Durumunda */}
                    {isRevisionRequested && contract.quoteId && (
                        <PermissionGuard
                            permission="Permissions.Contracts.Edit"
                            fallback={null}
                        >
                            <Button
                                variant="contained"
                                color="warning"
                                size={isMobile ? "medium" : "large"}
                                fullWidth={isMobile}
                                startIcon={<EditIcon />}
                                onClick={() => {
                                    navigate(`/quotes/edit/${contract.quoteId}`);
                                    onClose();
                                }}
                            >
                                Teklifi Düzenle
                            </Button>
                        </PermissionGuard>
                    )}

                    {/* İptal Butonu */}
                    {hasPayment && !isCancelled && (
                        <PermissionGuard
                            permission="Permissions.Finance.ReviseAfterPayment"
                            fallback={null}
                        >
                            <Button
                                variant="outlined"
                                color="error"
                                size={isMobile ? "medium" : "large"}
                                fullWidth={isMobile}
                                startIcon={<CancelIcon />}
                                onClick={() => setCancelModalOpen(true)}
                            >
                                İptal Et
                            </Button>
                        </PermissionGuard>
                    )}

                    {/* Düzeltme İste Butonu - Beklemede ise ve Yetkili ise */}
                    {isPending && (
                        <PermissionGuard
                            permission="Permissions.Contracts.RequestRevision"
                            fallback={null}
                        >
                            <Button
                                variant="outlined"
                                color="warning"
                                size={isMobile ? "medium" : "large"}
                                fullWidth={isMobile}
                                startIcon={<RevisionIcon />}
                                onClick={() => setRequestRevisionModalOpen(true)}
                            >
                                Düzeltme İste
                            </Button>
                        </PermissionGuard>
                    )}
                </Stack>
            </DialogActions>

            {/* İptal Modalı */}
            <ContractCancelModal
                open={cancelModalOpen}
                onClose={() => setCancelModalOpen(false)}
                contract={contract}
                onSuccess={handleCancelSuccess}
            />

            {/* Revize Modalı */}
            <ContractReviseModal
                open={reviseModalOpen}
                onClose={() => setReviseModalOpen(false)}
                contract={contract}
                onSuccess={handleReviseSuccess}
            />

            {/* Revize İsteği Modalı */}
            <RequestRevisionModal
                open={requestRevisionModalOpen}
                onClose={() => setRequestRevisionModalOpen(false)}
                contractId={contract.id}
                contractNumber={contract.contractNumber}
                onSuccess={handleRequestRevisionSuccess}
            />
        </Dialog >
    );
};

export default ContractDetailModal;

