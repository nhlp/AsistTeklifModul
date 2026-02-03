// ===============================================================================
// src/pages/Contracts/components/ContractReviseModal.tsx
// Sözleşme Revize Onay Modalı
// ===============================================================================

import React, { useState } from 'react';
import {
    Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Typography,
    TextField, Alert, CircularProgress, FormControlLabel, Checkbox
} from '@mui/material';
import { Edit as EditIcon, Info as InfoIcon } from '@mui/icons-material';
import { contractApi, ReviseContractDto, ContractDetailDto } from '../../../api/contractApi';

interface ContractReviseModalProps {
    open: boolean;
    onClose: () => void;
    contract: ContractDetailDto | null;
    onSuccess: () => void;
}

const ContractReviseModal: React.FC<ContractReviseModalProps> = ({
    open,
    onClose,
    contract,
    onSuccess
}) => {
    const [reason, setReason] = useState('');
    const [confirmCheck, setConfirmCheck] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleRevise = async () => {
        if (!contract) return;

        if (!reason.trim()) {
            setError('Revize nedeni zorunludur.');
            return;
        }

        if (!confirmCheck) {
            setError('Lütfen revize işlemini onaylayın.');
            return;
        }

        setLoading(true);
        setError(null);

        try {
            const dto: ReviseContractDto = {
                contractId: contract.id,
                revisionReason: reason.trim()
            };

            await contractApi.reviseContract(dto);

            // Başarılı
            setReason('');
            setConfirmCheck(false);
            onSuccess();
            onClose();
        } catch (err: any) {
            console.error('Contract revise error:', err);
            setError(err.response?.data?.message || 'Sözleşme revize edilirken bir hata oluştu.');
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
                bgcolor: 'warning.main',
                color: 'warning.contrastText',
                display: 'flex',
                alignItems: 'center',
                gap: 1
            }}>
                <EditIcon />
                Sözleşme Revize Et
            </DialogTitle>

            <DialogContent sx={{ pt: 3 }}>
                <Alert severity="info" icon={<InfoIcon />} sx={{ mb: 3 }}>
                    <Typography variant="subtitle2" fontWeight="bold">
                        Revize İşlemi Hakkında
                    </Typography>
                    <Typography variant="body2">
                        Bu işlem sözleşmeyi silecek ve ilişkili teklifi <strong>Taslak</strong> durumuna döndürecektir.
                        Teklif üzerinde değişiklik yapıp yeniden onay sürecine gönderebilirsiniz.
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

                {contract.quoteNumber && (
                    <Box sx={{ mb: 2 }}>
                        <Typography variant="body2" color="text.secondary" gutterBottom>
                            İlişkili Teklif:
                        </Typography>
                        <Typography variant="body1" fontWeight="bold" color="info.main">
                            {contract.quoteNumber}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                            Bu teklif Taslak durumuna döndürülecek
                        </Typography>
                    </Box>
                )}

                {contract.paidAmount && contract.paidAmount > 0 && (
                    <Alert severity="warning" sx={{ mb: 3 }}>
                        <Typography variant="body2">
                            <strong>Uyarı:</strong> Bu sözleşmede {new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2 }).format(contract.paidAmount)} {contract.currencyCode} ödeme kaydı bulunmaktadır.
                            Revize işlemi sonrası ödeme kayıtları geçersiz sayılacaktır.
                        </Typography>
                    </Alert>
                )}

                <TextField
                    label="Revize Nedeni"
                    placeholder="Sözleşmenin revize edilme nedenini yazınız..."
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
                            color="warning"
                        />
                    }
                    label={
                        <Typography variant="body2" color="warning.main">
                            Bu sözleşmeyi revize etmek istediğimi onaylıyorum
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
                    onClick={handleRevise}
                    disabled={loading || !reason.trim() || !confirmCheck}
                    variant="contained"
                    color="warning"
                    startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <EditIcon />}
                >
                    {loading ? 'Revize Ediliyor...' : 'Sözleşmeyi Revize Et'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default ContractReviseModal;
