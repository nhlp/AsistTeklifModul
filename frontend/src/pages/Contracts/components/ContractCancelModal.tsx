// ===============================================================================
// src/pages/Contracts/components/ContractCancelModal.tsx
// Sözleşme İptal Onay Modalı
// ===============================================================================

import React, { useState } from 'react';
import {
    Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Typography,
    TextField, Alert, CircularProgress, FormControlLabel, Checkbox
} from '@mui/material';
import { Warning as WarningIcon } from '@mui/icons-material';
import { contractApi, CancelContractDto, ContractDetailDto } from '../../../api/contractApi';

interface ContractCancelModalProps {
    open: boolean;
    onClose: () => void;
    contract: ContractDetailDto | null;
    onSuccess: () => void;
}

const ContractCancelModal: React.FC<ContractCancelModalProps> = ({
    open,
    onClose,
    contract,
    onSuccess
}) => {
    const [reason, setReason] = useState('');
    const [confirmCheck, setConfirmCheck] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleCancel = async () => {
        if (!contract) return;

        if (!reason.trim()) {
            setError('İptal nedeni zorunludur.');
            return;
        }

        if (!confirmCheck) {
            setError('Lütfen iptal işlemini onaylayın.');
            return;
        }

        setLoading(true);
        setError(null);

        try {
            const dto: CancelContractDto = {
                contractId: contract.id,
                cancellationReason: reason.trim(),
                refundPayments: false
            };

            await contractApi.cancelContract(dto);

            // Başarılı
            setReason('');
            setConfirmCheck(false);
            onSuccess();
            onClose();
        } catch (err: any) {
            console.error('Contract cancel error:', err);
            setError(err.response?.data?.message || 'Sözleşme iptal edilirken bir hata oluştu.');
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        if (!loading) {
            setReason('');
            setConfirmCheck(false);
            setError(null);
            onClose();
        }
    };

    if (!contract) return null;

    return (
        <Dialog
            open={open}
            onClose={handleClose}
            maxWidth="sm"
            fullWidth
        >
            <DialogTitle sx={{
                bgcolor: 'error.main',
                color: 'white',
                display: 'flex',
                alignItems: 'center',
                gap: 1
            }}>
                <WarningIcon />
                Sözleşme İptal Et
            </DialogTitle>

            <DialogContent sx={{ pt: 3 }}>
                <Alert severity="warning" sx={{ mb: 3 }}>
                    <Typography variant="subtitle2" fontWeight="bold">
                        DİKKAT: Bu işlem geri alınamaz!
                    </Typography>
                    <Typography variant="body2">
                        Bu sözleşme ve ilişkili teklif iptal durumuna alınacaktır.
                    </Typography>
                </Alert>

                <Box sx={{ mb: 2 }}>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                        Sözleşme No:
                    </Typography>
                    <Typography variant="h6" fontWeight="bold" color="primary">
                        {contract.contractNumber}
                    </Typography>
                </Box>

                <Box sx={{ mb: 2 }}>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                        Müşteri:
                    </Typography>
                    <Typography variant="body1" fontWeight="600">
                        {contract.customerName} ({contract.customerCode})
                    </Typography>
                </Box>

                <Box sx={{ mb: 2 }}>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                        Toplam Tutar:
                    </Typography>
                    <Typography variant="body1" fontWeight="bold" color="error.main">
                        {new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2 }).format(contract.totalAmount)} {contract.currencyCode}
                    </Typography>
                </Box>

                {contract.paidAmount && contract.paidAmount > 0 && (
                    <Alert severity="info" sx={{ mb: 3 }}>
                        <Typography variant="body2">
                            Bu sözleşmede <strong>{new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2 }).format(contract.paidAmount)} {contract.currencyCode}</strong> ödeme kaydı bulunmaktadır.
                        </Typography>
                    </Alert>
                )}

                <TextField
                    label="İptal Nedeni"
                    placeholder="Sözleşmenin iptal edilme nedenini yazınız..."
                    multiline
                    rows={3}
                    fullWidth
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    error={!reason.trim() && error !== null}
                    helperText="* Zorunlu alan"
                    sx={{ mb: 2 }}
                />

                <FormControlLabel
                    control={
                        <Checkbox
                            checked={confirmCheck}
                            onChange={(e) => setConfirmCheck(e.target.checked)}
                            color="error"
                        />
                    }
                    label={
                        <Typography variant="body2" color="error">
                            Bu sözleşmeyi iptal etmek istediğimi onaylıyorum
                        </Typography>
                    }
                />

                {error && (
                    <Alert severity="error" sx={{ mt: 2 }}>
                        {error}
                    </Alert>
                )}
            </DialogContent>

            <DialogActions sx={{ p: 2, bgcolor: 'background.default' }}>
                <Button
                    onClick={handleClose}
                    disabled={loading}
                    variant="outlined"
                >
                    Vazgeç
                </Button>
                <Button
                    onClick={handleCancel}
                    disabled={loading || !reason.trim() || !confirmCheck}
                    variant="contained"
                    color="error"
                    startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <WarningIcon />}
                >
                    {loading ? 'İptal Ediliyor...' : 'Sözleşmeyi İptal Et'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default ContractCancelModal;
