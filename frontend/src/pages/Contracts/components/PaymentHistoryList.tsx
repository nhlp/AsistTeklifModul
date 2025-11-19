// src/pages/Contracts/components/PaymentHistoryList.tsx

import React, { useState } from 'react';
import {
  Box,
  Typography,
  List,
  ListItem,
  Paper,
  Stack,
  Chip,
  IconButton,
  Divider,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Tooltip,
  Collapse,
  Grid
} from '@mui/material';
import {
  Download,
  Delete,
  AttachFile,
  ExpandMore,
  ExpandLess,
  Description,
  DeleteOutline,PersonOutline
} from '@mui/icons-material';

import {
  PaymentHistoryDto,
  PaymentDocumentDto,
  contractApi,
  formatFileSize,
  getFileIcon,
  PaymentMethodType
} from '../../../api/contractApi';


interface PaymentHistoryListProps {
  history: PaymentHistoryDto;
  currencyCode: string;
  onUpdate: () => void;
}
interface PaymentDetailModalProps {
  open: boolean;
  onClose: () => void;
  payment: PaymentDocumentDto | null;
  currencyCode: string;
}



const formatPrice = (price: number) => {
  return new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(price);
};

const formatDateTime = (dateString: string) => {
  return new Date(dateString).toLocaleString('tr-TR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
};
const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString('tr-TR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
};

const getPaymentMethodName = (method: PaymentMethodType): string => {
  const names: Record<PaymentMethodType, string> = {
    [PaymentMethodType.Cash]: 'Nakit',
    [PaymentMethodType.CreditCard]: 'Kredi Kartı',
    [PaymentMethodType.BankTransfer]: 'Havale/EFT',
    [PaymentMethodType.Check]: 'Çek',
    [PaymentMethodType.PromissoryNote]: 'Senet'
  };
  return names[method] || 'Bilinmeyen';
};




const PaymentDetailModal: React.FC<PaymentDetailModalProps> = ({ 
  open, 
  onClose, 
  payment,
  currencyCode 
}) => {
  if (!payment) return null;

  // İlgili ödeme tipine göre başlık ve emoji belirleme
  const getPaymentHeader = (method: PaymentMethodType) => {
    switch (method) {
      case PaymentMethodType.Cash:
        return { emoji: '💵', title: 'Nakit Ödeme Detayları' };
      case PaymentMethodType.CreditCard:
        return { emoji: '💳', title: 'Kredi Kartı Detayları' };
      case PaymentMethodType.BankTransfer:
        return { emoji: '🏦', title: 'Havale/EFT Detayları' };
      case PaymentMethodType.Check:
        return { emoji: '📜', title: 'Çek Detayları' };
      case PaymentMethodType.PromissoryNote:
        return { emoji: '✍️', title: 'Senet Detayları' };
      default:
        return { emoji: '💰', title: 'Ödeme Detayları' };
    }
  };

  const paymentHeader = getPaymentHeader(payment.paymentMethod);
  
  // Detay gösterme yardımcı bileşeni
  const DetailItem: React.FC<{ label: string; value: string | number | undefined | null }> = ({ label, value }) => {
    if (!value && value !== 0) return null; // Değer null, undefined veya boş string ise gösterme
    return (
      <Grid item xs={12} sm={6}>
        <Typography variant="body2">
          <strong>{label}:</strong> {value}
        </Typography>
      </Grid>
    );
  };


  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ 
        backgroundColor: 'primary.main', 
        color: 'white',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <span>{paymentHeader.emoji} {paymentHeader.title} - {payment.paymentDocumentNumber}</span>
        <Chip 
          label={getPaymentMethodName(payment.paymentMethod)}
          sx={{ backgroundColor: 'white', color: 'primary.main' }}
          size="small"
        />
      </DialogTitle>
      <DialogContent>
        <Grid container spacing={2} sx={{ mt: 1 }}>
          
          {/* Genel Bilgiler */}
          <Grid item xs={12}>
            <Typography variant="subtitle2" color="primary" sx={{ fontWeight: 'bold' }}>
              📋 Temel Bilgiler
            </Typography>
            <Divider sx={{ mb: 2 }} />
          </Grid>
          
          {/* Temel alanlar */}
          <DetailItem label="Belge No" value={payment.paymentDocumentNumber} />
          <Grid item xs={12} sm={6}>
            <Typography variant="body2">
              <strong>Tutar:</strong> 
              <Chip 
                label={`${formatPrice(payment.paidAmount)} ${currencyCode}`}
                color="success" 
                size="small" 
                sx={{ ml: 1 }}
              />
            </Typography>
          </Grid>
          <DetailItem label="Ödeme Tarihi" value={formatDateTime(payment.paymentDate)} />
          <DetailItem label="Oluşturma Tarihi" value={formatDateTime(payment.createdAt)} />
          <DetailItem label="Oluşturan Kullanıcı" value={payment.createdByName || payment.createdBy} />
          <DetailItem label="Nebim Referans No" value={payment.nebimDocumentNumber} />



          {/* Ödeme Tipine Özel Detaylar */}
          <Grid item xs={12} sx={{ mt: 2 }}>
            <Typography variant="subtitle2" color="primary" sx={{ fontWeight: 'bold' }}>
              ⚙️ Finansal Detaylar
            </Typography>
            <Divider sx={{ mb: 2 }} />
          </Grid>

          {/* Ortak Finansal Alanlar */}
          <DetailItem label="Ofis Kodu" value={payment.officeCode} />
          <DetailItem label="Cari Hesap Kodu" value={payment.currAccCode} />
          <DetailItem label="Belge Para Birimi" value={payment.docCurrencyCode} />

          {/* 💵 Nakit Ödeme Detayları */}
          {payment.paymentMethod === PaymentMethodType.Cash && (
            <>
              <DetailItem label="Kasa Hesap Kodu" value={payment.cashAccountCode} />
            </>
          )}

          {/* 💳 Kredi Kartı Detayları */}
          {payment.paymentMethod === PaymentMethodType.CreditCard && (
            <>
              <DetailItem label="Kart Tipi Kodu" value={payment.creditCardTypeCode} />
              <DetailItem label="POS Bankası Kodu" value={payment.acquirerBankCode} />
              <DetailItem label="Kart Bankası Kodu" value={payment.issuerBankCode} />
            </>
          )}

          {/* 🏦 Havale/EFT Detayları */}
          {payment.paymentMethod === PaymentMethodType.BankTransfer && (
            <>
              <DetailItem label="Banka Hsp. Kodu" value={payment.bankCurrAccCode} />
              <DetailItem label="IBAN" value={payment.iban} />
              <DetailItem label="Transfer Vade Tarihi" value={payment.transferDueDate ? formatDate(payment.transferDueDate) : undefined} />
            </>
          )}

          {/* 📜 Çek Detayları */}
          {payment.paymentMethod === PaymentMethodType.Check && (
            <>
              <DetailItem label="Bankası Kodu" value={payment.bankCode} />
              <DetailItem label="Şube Kodu" value={payment.bankBranchCode} />
              <DetailItem label="Vade Tarihi" value={payment.dueDate ? formatDate(payment.dueDate) : undefined} />
              <DetailItem label="Nebim Çek ID" value={payment.nebimChequeId} />
            </>
          )}

          {/* ✍️ Senet Detayları */}
          {payment.paymentMethod === PaymentMethodType.PromissoryNote && (
            <>
              <DetailItem label="Vade Tarihi" value={payment.dueDate ? formatDate(payment.dueDate) : undefined} />
              <DetailItem label="Nebim Senet ID" value={payment.nebimChequeId} />
            </>
          )}

          {/* Notlar */}
          {payment.notes && (
            <Grid item xs={12}>
              <Alert severity="info" icon={false} sx={{ mt: 1 }}>
                <strong>Notlar:</strong> {payment.notes}
              </Alert>
            </Grid>
          )}

          {/* Dosyalar Bölümü */}
          {payment.files && payment.files.length > 0 && (
            <Grid item xs={12} sx={{ mt: 2 }}>
              <Typography variant="subtitle2" color="primary" sx={{ fontWeight: 'bold' }}>
                📎 Ekli Belgeler ({payment.files.length})
              </Typography>
              <Divider sx={{ mb: 1 }} />
              <List dense>
                {payment.files.map((file) => (
                  <ListItem key={file.id} disablePadding sx={{ py: 0.5 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography fontSize="1rem">{getFileIcon(file.contentType)}</Typography>
                      <Typography variant="body2" fontWeight="medium">
                        {file.originalFileName} 
                      </Typography>
                      <Chip label={formatFileSize(file.fileSize)} size="small" variant="outlined" />
                      <Typography variant="caption" color="text.secondary">
                        ({file.uploadedByName} - {formatDate(file.uploadedAt)})
                      </Typography>
                    </Stack>
                  </ListItem>
                ))}
              </List>
            </Grid>
          )}
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} variant="contained">Kapat</Button>
      </DialogActions>
    </Dialog>
  );
};


const PaymentHistoryList: React.FC<PaymentHistoryListProps> = ({
  history,
  currencyCode,
  onUpdate
}) => {
  const [expandedPayments, setExpandedPayments] = useState<Set<string>>(new Set());
  const [deleteDialog, setDeleteDialog] = useState<{
    open: boolean;
    type: 'payment' | 'file';
    id: string;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

   const [selectedPayment, setSelectedPayment] = useState<PaymentDocumentDto | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);

  const toggleExpand = (paymentId: string) => {
    const newExpanded = new Set(expandedPayments);
    if (newExpanded.has(paymentId)) {
      newExpanded.delete(paymentId);
    } else {
      newExpanded.add(paymentId);
    }
    setExpandedPayments(newExpanded);
  };
  const handleShowDetails = (payment: PaymentDocumentDto) => {
    setSelectedPayment(payment);
    setDetailModalOpen(true);
  };
  const handleDownloadFile = async (fileId: string, fileName: string) => {
    try {
      setError(null);
      await contractApi.downloadPaymentFile(fileId);
    } catch (err: any) {
      setError(`Dosya indirilemedi: ${err.message}`);
    }
  };

  const handleDeleteClick = (type: 'payment' | 'file', id: string, name: string) => {
    setDeleteDialog({ open: true, type, id, name });
  };

  const handleDeleteConfirm = async () => {
    if (!deleteDialog) return;

    setDeleting(true);
    setError(null);

    try {
      if (deleteDialog.type === 'payment') {
        await contractApi.deletePayment(deleteDialog.id);
      } else {
        await contractApi.deletePaymentFile(deleteDialog.id);
      }

      setDeleteDialog(null);
      onUpdate();
    } catch (err: any) {
      setError(
        `Silme işlemi başarısız: ${err.response?.data?.message || err.message}`
      );
      setDeleteDialog(null);
    } finally {
      setDeleting(false);
    }
  };

  if (history.payments.length === 0) {
    return (
      <Alert severity="info">
        Henüz ödeme kaydı bulunmuyor.
      </Alert>
    );
  }

  return (
    <Box>
      {error && (
        <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
    <Alert severity="info" sx={{ mb: 2 }}>
        💡 Ödeme detaylarını görmek için ödeme kaydına <strong>çift tıklayın</strong>
      </Alert>
      {/* Özet Bilgiler */}
     <Paper variant="outlined" sx={{ 
    p: 2, 
    mb: 2, 
  
    bgcolor: 'background.default' 
}}>
        <Stack direction="row" spacing={3} justifyContent="space-around">
          <Box textAlign="center">
            <Typography variant="caption" color="text.secondary">
              Toplam Ödenen
            </Typography>
            <Typography variant="h6" color="success.main">
              {formatPrice(history.totalPaid)} {currencyCode}
            </Typography>
          </Box>
          <Divider orientation="vertical" flexItem />
          <Box textAlign="center">
            <Typography variant="caption" color="text.secondary">
              Kalan Tutar
            </Typography>
            <Typography variant="h6" color="error.main">
              {formatPrice(history.remainingAmount)} {currencyCode}
            </Typography>
          </Box>
          <Divider orientation="vertical" flexItem />
          <Box textAlign="center">
            <Typography variant="caption" color="text.secondary">
              Ödeme Sayısı
            </Typography>
            <Typography variant="h6" color="primary.main">
              {history.paymentCount}
            </Typography>
          </Box>
        </Stack>
      </Paper>

      {/* Ödeme Listesi */}
      <List disablePadding>
        {history.payments.map((payment, index) => (
          <Paper
            key={payment.id}
            variant="outlined"
            sx={{ mb: 2, overflow: 'hidden' }}
          >
            {/* Ödeme Header */}
        <ListItem
    sx={{
        // ✨ Düzeltme: Temaya uyumlu arka plan
        bgcolor: 'background.default',
        '&:hover': { bgcolor: 'action.hover' },
        cursor: payment.files.length > 0 ? 'pointer' : 'default'
    }}
    onDoubleClick={() => handleShowDetails(payment)}
    onClick={() => payment.files.length > 0 && toggleExpand(payment.id)}
    style={{ cursor: 'pointer' }}
>
              <Stack spacing={1} flex={1}>
                <Stack direction="row" spacing={2} alignItems="center">
                  <Chip
                    label={`#${index + 1}`}
                    size="small"
                    color="primary"
                    variant="outlined"
                  />
                  <Typography variant="subtitle1" fontWeight="bold">
                    {payment.paymentDocumentNumber}
                  </Typography>
                  <Chip
                    label={`${formatPrice(payment.paidAmount)} ${currencyCode}`}
                    color="success"
                    size="small"
                  />
                  {payment.files.length > 0 && (
                    <Chip
                      icon={<AttachFile />}
                      label={`${payment.files.length} dosya`}
                      size="small"
                      variant="outlined"
                    />
                  )}
                </Stack>

                <Stack direction="row" spacing={2} alignItems="center">
                  <Typography variant="caption" color="text.secondary">
                    📅 {formatDateTime(payment.paymentDate)}
                  </Typography>
<Typography variant="caption" color="text.secondary" sx={{ display: 'inline-flex', alignItems: 'center' }}>
                    <PersonOutline sx={{ fontSize: '1rem', mr: 0.5 }} /> 
                    {payment.createdByName || payment.createdBy} {/* Önce ismi, yoksa ID'yi göster */}
                  </Typography>
                </Stack>

                {payment.notes && (
                  <Typography variant="body2" color="text.secondary">
                    💬 {payment.notes}
                  </Typography>
                )}
              </Stack>

              <Stack direction="row" spacing={1}>
                {payment.files.length > 0 && (
                  <IconButton size="small">
                    {expandedPayments.has(payment.id) ? (
                      <ExpandLess />
                    ) : (
                      <ExpandMore />
                    )}
                  </IconButton>
                )}
                <Tooltip title="Ödeme kaydını sil">
                  <IconButton
                    size="small"
                    color="error"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteClick('payment', payment.id, payment.paymentDocumentNumber);
                    }}
                  >
                    <DeleteOutline />
                  </IconButton>
                </Tooltip>
              </Stack>
            </ListItem>

            {/* Dosya Listesi (Genişletilebilir) */}
            {payment.files.length > 0 && (
              <Collapse in={expandedPayments.has(payment.id)}>
                <Box sx={{ p: 2, bgcolor: 'background.paper' }}>
                  <Typography variant="subtitle2" gutterBottom>
                    📎 Eklenen Dosyalar
                  </Typography>
                  <List dense disablePadding>
                    {payment.files.map((file) => (
                      <Paper
                        key={file.id}
                        variant="outlined"
                        sx={{ mb: 1, p: 1.5 }}
                      >
                        <Stack
                          direction="row"
                          spacing={2}
                          alignItems="center"
                          justifyContent="space-between"
                        >
                          <Stack direction="row" spacing={1.5} alignItems="center" flex={1}>
                            <Typography fontSize="1.5rem">
                              {getFileIcon(file.contentType)}
                            </Typography>
                            <Box flex={1}>
                              <Typography variant="body2" fontWeight="medium">
                                {file.originalFileName}
                              </Typography>
                              <Stack direction="row" spacing={2}>
                                <Typography variant="caption" color="text.secondary">
                                  {formatFileSize(file.fileSize)}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                  {formatDateTime(file.uploadedAt)}
                                </Typography>
<Typography variant="caption" color="text.secondary" sx={{ display: 'inline-flex', alignItems: 'center' }}>
                                    <PersonOutline sx={{ fontSize: '1rem', mr: 0.5 }} />
                                    {file.uploadedByName || file.uploadedBy} 
                                </Typography>
                              </Stack>
                              {file.description && (
                                <Typography variant="caption" color="text.secondary">
                                  💬 {file.description}
                                </Typography>
                              )}
                            </Box>
                          </Stack>

                          <Stack direction="row" spacing={1}>
                            <Tooltip title="İndir">
                              <IconButton
                                size="small"
                                color="primary"
                                onClick={() =>
                                  handleDownloadFile(file.id, file.originalFileName)
                                }
                              >
                                <Download />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Sil">
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() =>
                                  handleDeleteClick('file', file.id, file.originalFileName)
                                }
                              >
                                <Delete />
                              </IconButton>
                            </Tooltip>
                          </Stack>
                        </Stack>
                      </Paper>
                    ))}
                  </List>
                </Box>
              </Collapse>
            )}
          </Paper>
        ))}
      </List>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteDialog?.open || false}
        onClose={() => !deleting && setDeleteDialog(null)}
      >
        <DialogTitle>
          {deleteDialog?.type === 'payment' ? 'Ödeme Kaydını Sil' : 'Dosyayı Sil'}
        </DialogTitle>
        <DialogContent>
          <Typography>
            {deleteDialog?.type === 'payment'
              ? `"${deleteDialog.name}" ödeme kaydını silmek istediğinize emin misiniz? Bu işlem geri alınamaz ve ödemeye ait tüm dosyalar da silinecektir.`
              : `"${deleteDialog?.name}" dosyasını silmek istediğinize emin misiniz?`}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialog(null)} disabled={deleting}>
            İptal
          </Button>
          <Button
            onClick={handleDeleteConfirm}
            color="error"
            variant="contained"
            disabled={deleting}
            startIcon={deleting ? <Typography>...</Typography> : <Delete />}
          >
            {deleting ? 'Siliniyor...' : 'Sil'}
          </Button>
        </DialogActions>
      </Dialog>
            <PaymentDetailModal
        open={detailModalOpen}
        onClose={() => {
          setDetailModalOpen(false);
          setSelectedPayment(null);
        }}
        payment={selectedPayment}
        currencyCode={currencyCode}
      />
    </Box>
    
  );
  
};

export default PaymentHistoryList;