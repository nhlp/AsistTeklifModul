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
  getFileIcon
} from '../../../api/contractApi';

interface PaymentHistoryListProps {
  history: PaymentHistoryDto;
  currencyCode: string;
  onUpdate: () => void;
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

  const toggleExpand = (paymentId: string) => {
    const newExpanded = new Set(expandedPayments);
    if (newExpanded.has(paymentId)) {
      newExpanded.delete(paymentId);
    } else {
      newExpanded.add(paymentId);
    }
    setExpandedPayments(newExpanded);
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

      {/* Özet Bilgiler */}
      <Paper variant="outlined" sx={{ p: 2, mb: 2, bgcolor: 'primary.50' }}>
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
                bgcolor: 'grey.50',
                '&:hover': { bgcolor: 'grey.100' },
                cursor: payment.files.length > 0 ? 'pointer' : 'default'
              }}
              onClick={() => payment.files.length > 0 && toggleExpand(payment.id)}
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
    </Box>
  );
};

export default PaymentHistoryList;