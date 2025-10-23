// src/pages/Contracts/components/PaymentDocumentModal.tsx

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Stack,
  Alert,
  CircularProgress,
  Box,
  Typography,
  Divider,
  Tabs,
  Tab
} from '@mui/material';
import { AttachMoney, History } from '@mui/icons-material';
import {
  contractApi,
  ContractListItemDto,
  PaymentHistoryDto
} from '../../../api/contractApi';
import FileUploader from '../../../components/FileUploader';
import PaymentHistoryList from './PaymentHistoryList';

interface PaymentDocumentModalProps {
  open: boolean;
  onClose: () => void;
  contract: ContractListItemDto;
  onSuccess: () => void;
}

const formatPrice = (price: number) => {
  return new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(price);
};

const PaymentDocumentModal: React.FC<PaymentDocumentModalProps> = ({
  open,
  onClose,
  contract,
  onSuccess
}) => {
  const [activeTab, setActiveTab] = useState(0);
  
  // Form state
  const [paymentDocumentNumber, setPaymentDocumentNumber] = useState('');
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [notes, setNotes] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  
  // UI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Payment history state
  const [paymentHistory, setPaymentHistory] = useState<PaymentHistoryDto | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Modal açıldığında ödeme geçmişini yükle ve kalan tutarı set et
  useEffect(() => {
    if (open) {
      loadPaymentHistory();
      // Kalan tutarı default olarak set et
      setPaidAmount(contract.remainingAmount);
      // Otomatik ödeme numarası öner
      generatePaymentNumber();
    } else {
      // Modal kapandığında form'u temizle
      resetForm();
    }
  }, [open, contract.id]);

  const loadPaymentHistory = async () => {
    setLoadingHistory(true);
    try {
      const history = await contractApi.getPaymentHistory(contract.id);
      setPaymentHistory(history);
    } catch (err: any) {
      console.error('Ödeme geçmişi yüklenirken hata:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const generatePaymentNumber = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const random = Math.floor(Math.random() * 10000).toString().padStart(5, '0');
    setPaymentDocumentNumber(`ÖD-${year}-${month}-${random}`);
  };

  const resetForm = () => {
    setPaymentDocumentNumber('');
    setPaidAmount(0);
    setNotes('');
    setSelectedFiles([]);
    setError(null);
    setActiveTab(0);
  };

  const handleSubmit = async () => {
    // Validasyonlar
    if (!paymentDocumentNumber.trim()) {
      setError('Ödeme evrakı numarası giriniz');
      return;
    }

    if (paidAmount <= 0) {
      setError('Ödenen tutar 0\'dan büyük olmalı');
      return;
    }

    const currentRemaining = paymentHistory?.remainingAmount ?? contract.remainingAmount;
    
    if (paidAmount > currentRemaining) {
      setError(`Ödenen tutar kalan tutardan (${formatPrice(currentRemaining)} ${contract.currencyCode}) fazla olamaz`);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Ödeme kaydı + dosyalar (tek seferde)
      await contractApi.createPaymentWithFiles(
        contract.id,
        {
          paymentDocumentNumber: paymentDocumentNumber.trim(),
          paidAmount: paidAmount,
          notes: notes.trim() || undefined
        },
        selectedFiles
      );

      onSuccess();
      onClose();
    } catch (err: any) {
      setError('Ödeme kaydedilemedi: ' + (err.response?.data?.message || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleFilesChange = (files: File[]) => {
    setSelectedFiles(files);
  };

  const newRemainingAmount = (paymentHistory?.remainingAmount ?? contract.remainingAmount) - paidAmount;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Stack direction="row" spacing={1} alignItems="center">
          <AttachMoney />
          <span>Ödeme Evrakı Girişi</span>
        </Stack>
      </DialogTitle>

      <Tabs
        value={activeTab}
        onChange={(_, newValue) => setActiveTab(newValue)}
        sx={{ borderBottom: 1, borderColor: 'divider', px: 3 }}
      >
        <Tab label="Yeni Ödeme" />
        <Tab 
          label={`Ödeme Geçmişi (${paymentHistory?.paymentCount ?? 0})`}
          icon={<History />}
          iconPosition="start"
        />
      </Tabs>

      <DialogContent>
        {activeTab === 0 ? (
          // YENİ ÖDEME TAB
          <Stack spacing={2} sx={{ mt: 2 }}>
            {error && (
              <Alert severity="error" onClose={() => setError(null)}>
                {error}
              </Alert>
            )}

            {/* Sözleşme Bilgileri */}
            <Box sx={{ p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                Sözleşme Bilgileri
              </Typography>
              <Typography variant="body2">
                <strong>Sözleşme No:</strong> {contract.contractNumber}
              </Typography>
              <Typography variant="body2">
                <strong>Müşteri:</strong> {contract.customerCode} - {contract.customerName}
              </Typography>
              <Divider sx={{ my: 1 }} />
              <Typography variant="body2">
                <strong>Toplam Tutar:</strong> {formatPrice(contract.totalAmount)} {contract.currencyCode}
              </Typography>
              <Typography variant="body2" color="success.main">
                <strong>Ödenen:</strong> {formatPrice(paymentHistory?.totalPaid ?? contract.paidAmount)} {contract.currencyCode}
              </Typography>
              <Typography variant="body2" color="error.main">
                <strong>Kalan:</strong> {formatPrice(paymentHistory?.remainingAmount ?? contract.remainingAmount)} {contract.currencyCode}
              </Typography>
            </Box>

            <TextField
              label="Ödeme Evrakı Numarası *"
              value={paymentDocumentNumber}
              onChange={(e) => setPaymentDocumentNumber(e.target.value)}
              placeholder="Örn: ÖD-2025-00123"
              required
              fullWidth
              autoFocus
            />

            <TextField
              label="Ödenen Tutar *"
              type="number"
              value={paidAmount}
              onChange={(e) => setPaidAmount(parseFloat(e.target.value) || 0)}
              required
              fullWidth
              inputProps={{
                min: 0,
                max: paymentHistory?.remainingAmount ?? contract.remainingAmount,
                step: 0.01
              }}
              helperText={`Maksimum: ${formatPrice(paymentHistory?.remainingAmount ?? contract.remainingAmount)} ${contract.currencyCode}`}
            />

            {/* Kalan Tutar Gösterimi */}
            {paidAmount > 0 && (
              <Alert 
                severity={newRemainingAmount === 0 ? 'success' : 'info'}
                variant="outlined"
              >
                <Typography variant="body2">
                  <strong>Yeni Kalan Tutar:</strong> {formatPrice(newRemainingAmount)} {contract.currencyCode}
                </Typography>
                {newRemainingAmount === 0 && (
                  <Typography variant="caption">
                    ✅ Ödeme tam olarak tamamlanacak
                  </Typography>
                )}
              </Alert>
            )}

            <TextField
              label="Notlar"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              multiline
              rows={3}
              placeholder="İsteğe bağlı notlar..."
              fullWidth
            />

            <Divider />

            {/* Dosya Yükleme */}
            <Box>
              <Typography variant="subtitle2" gutterBottom>
                Ödeme Belgeleri (Opsiyonel)
              </Typography>
              <FileUploader
                maxFiles={5}
                maxFileSize={10}
                onFilesChange={handleFilesChange}
                disabled={loading}
              />
            </Box>
          </Stack>
        ) : (
          // ÖDEME GEÇMİŞİ TAB
          <Box sx={{ mt: 2 }}>
            {loadingHistory ? (
              <Box display="flex" justifyContent="center" p={3}>
                <CircularProgress />
              </Box>
            ) : paymentHistory ? (
              <PaymentHistoryList 
                history={paymentHistory}
                currencyCode={contract.currencyCode}
                onUpdate={loadPaymentHistory}
              />
            ) : (
              <Alert severity="info">Henüz ödeme kaydı yok</Alert>
            )}
          </Box>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} disabled={loading}>
          İptal
        </Button>
        {activeTab === 0 && (
          <Button
            onClick={handleSubmit}
            variant="contained"
            color="success"
            startIcon={loading ? <CircularProgress size={20} /> : <AttachMoney />}
            disabled={loading || !paymentDocumentNumber.trim() || paidAmount <= 0}
          >
            {loading ? 'Kaydediliyor...' : 'Ödemeyi Kaydet'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default PaymentDocumentModal;