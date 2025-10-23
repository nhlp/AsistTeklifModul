// ===============================================================================
// DOSYA 2: src/pages/Contracts/components/ContractDetailModal.tsx
// ===============================================================================

import React from 'react';
import {
    Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Typography,
    Grid, Card, CardContent, Divider, Stack, List, ListItem, ListItemText,
    Alert, Chip, Table, TableContainer, TableHead, TableBody, TableRow, TableCell,
    Paper, CircularProgress, LinearProgress
} from '@mui/material';
import {
    Assignment, Event, AttachMoney, ShoppingCart, Email as EmailIcon,
    Description, CheckCircle
} from '@mui/icons-material';
import { ContractDetailDto } from '../../../api/contractApi';
import ContractStatusChip from '../../../components/ContractStatusChip';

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
    if (!contract) return null;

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
                        <Description fontSize="large" />
                        <Box>
                            <Typography variant="h5" fontWeight="bold">
                                Sözleşme Detayları
                            </Typography>
                            <Typography variant="body2" sx={{ opacity: 0.9 }}>
                                {contract.contractNumber}
                            </Typography>
                        </Box>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                        <ContractStatusChip status={contract.status} size="medium" />
                        {contract.isPaymentDocumentEntered && (
                            <Chip
                                icon={<CheckCircle />}
                                label="Ödeme Girildi"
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
                                        <Alert severity="info" variant="outlined">
                                            <Typography variant="body2" fontWeight="bold">
                                                {contract.quoteNumber}
                                            </Typography>
                                            <Typography variant="caption">
                                                Bu sözleşme tekliften oluşturuldu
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
                            {(contract.description || contract.notes) && (
                                <Card sx={{ mt: 2, boxShadow: 2 }}>
                                    <CardContent>
                                        <Typography variant="overline" color="text.secondary" fontWeight="bold">
                                            💬 NOTLAR
                                        </Typography>
                                        <Divider sx={{ my: 1 }} />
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
                        </Box>
                    </Grid>

                    {/* SAĞ PANEL */}
                    <Grid item xs={12} md={8}>
                        <Box sx={{ p: 3 }}>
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
                                                    <TableCell sx={{ fontWeight: 'bold', bgcolor: 'primary.light', color: 'white' }}>
                                                        #
                                                    </TableCell>
                                                    <TableCell sx={{ fontWeight: 'bold', bgcolor: 'primary.light', color: 'white' }}>
                                                        Açıklama
                                                    </TableCell>
                                                    <TableCell align="right" sx={{ fontWeight: 'bold', bgcolor: 'primary.light', color: 'white' }}>
                                                        Miktar
                                                    </TableCell>
                                                    <TableCell align="right" sx={{ fontWeight: 'bold', bgcolor: 'primary.light', color: 'white' }}>
                                                        Kalan
                                                    </TableCell>
                                                    <TableCell align="right" sx={{ fontWeight: 'bold', bgcolor: 'primary.light', color: 'white' }}>
                                                        Kullanılan
                                                    </TableCell>
                                                    <TableCell align="right" sx={{ fontWeight: 'bold', bgcolor: 'primary.light', color: 'white' }}>
                                                        Birim Fiyat
                                                    </TableCell>
                                                    <TableCell align="right" sx={{ fontWeight: 'bold', bgcolor: 'primary.light', color: 'white' }}>
                                                        Toplam
                                                    </TableCell>
                                                </TableRow>
                                            </TableHead>
                                            <TableBody>
                                                {contract.contractLines.map((line) => (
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
                                                                {formatPrice(line.unitPrice)}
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
                                                    {formatPrice(contract.grossAmount)}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">
                                                    {contract.currencyCode}
                                                </Typography>
                                            </Paper>
                                        </Grid>

                                        <Grid item xs={6}>
                                            <Paper sx={{ p: 2, textAlign: 'center', bgcolor: 'rgba(255,255,255,0.9)' }}>
                                                <Typography variant="caption" color="text.secondary" fontWeight="bold">
                                                    İSKONTO
                                                </Typography>
                                                <Typography variant="h5" fontWeight="bold" color="error.main">
                                                    -{formatPrice(contract.discountAmount)}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">
                                                    {contract.currencyCode}
                                                </Typography>
                                            </Paper>
                                        </Grid>

                                        <Grid item xs={6}>
                                            <Paper sx={{ p: 2, textAlign: 'center', bgcolor: 'rgba(255,255,255,0.9)' }}>
                                                <Typography variant="caption" color="text.secondary" fontWeight="bold">
                                                    NET TUTAR
                                                </Typography>
                                                <Typography variant="h5" fontWeight="bold" color="info.main">
                                                    {formatPrice(contract.netAmount)}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">
                                                    {contract.currencyCode}
                                                </Typography>
                                            </Paper>
                                        </Grid>

                                        <Grid item xs={6}>
                                            <Paper sx={{ p: 2, textAlign: 'center', bgcolor: 'rgba(255,255,255,0.9)' }}>
                                                <Typography variant="caption" color="text.secondary" fontWeight="bold">
                                                    KDV
                                                </Typography>
                                                <Typography variant="h5" fontWeight="bold" color="warning.main">
                                                    {formatPrice(contract.vatAmount)}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">
                                                    {contract.currencyCode}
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
                                                    {formatPrice(contract.totalAmount)} {contract.currencyCode}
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
                    {contract.status === 1 && !contract.isPaymentDocumentEntered && (
                        <Button
                            variant="contained"
                            color="success"
                            startIcon={<AttachMoney />}
                            onClick={() => onEnterPayment(contract.id)}
                            size="large"
                        >
                            Ödeme Evrakı Gir
                        </Button>
                        
                    )}

                    {contract.status === 0 && contract.isPaymentDocumentEntered && (
                        <Button
                            variant="contained"
                            color="primary"
                            startIcon={<ShoppingCart />}
                            onClick={() => onConvertToOrder(contract.id, contract.contractNumber)}
                            size="large"
                        >
                            Siparişe Çevir
                        </Button>
                    )}
                </Stack>
            </DialogActions>
        </Dialog>
    );
};

export default ContractDetailModal;

