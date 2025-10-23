// ===============================================================================
// DOSYA 3: src/pages/Quotes/components/SendEmailModal.tsx
// ===============================================================================

import React, { useState } from 'react';
import {
    Dialog, DialogTitle, DialogContent, DialogActions, Button,
    TextField, Stack, Alert, CircularProgress
} from '@mui/material';
import { Email as EmailIcon } from '@mui/icons-material';
import { quoteApi } from '../../../api/quoteApi';

interface SendEmailModalProps {
    open: boolean;
    onClose: () => void;
    quoteId: string;
    quoteNumber: string;
    customerEmail?: string;
}

const SendEmailModal: React.FC<SendEmailModalProps> = ({
    open,
    onClose,
    quoteId,
    quoteNumber,
    customerEmail = ''
}) => {
    const [toEmail, setToEmail] = useState(customerEmail);
    const [ccEmail, setCcEmail] = useState('');
    const [subject, setSubject] = useState(`Teklif: ${quoteNumber}`);
    const [customMessage, setCustomMessage] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSend = async () => {
        if (!toEmail || !toEmail.includes('@')) {
            setError('Geçerli bir email adresi giriniz');
            return;
        }

        setLoading(true);
        setError(null);

        try {
            await quoteApi.sendEmail({
                quoteId,
                toEmail,
                ccEmail: ccEmail || undefined,
                subject: subject || undefined,
                customMessage: customMessage || undefined
            });

            alert('✅ Email başarıyla gönderildi!');
            onClose();
        } catch (err: any) {
            setError('Email gönderilemedi: ' + (err.response?.data?.message || err.message));
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
            <DialogTitle>
                <Stack direction="row" spacing={1} alignItems="center">
                    <EmailIcon />
                    <span>Teklifi Email ile Gönder</span>
                </Stack>
            </DialogTitle>

            <DialogContent>
                <Stack spacing={2} sx={{ mt: 2 }}>
                    {error && (
                        <Alert severity="error" onClose={() => setError(null)}>
                            {error}
                        </Alert>
                    )}

                    <TextField
                        label="Alıcı Email *"
                        type="email"
                        value={toEmail}
                        onChange={(e) => setToEmail(e.target.value)}
                        placeholder="ornek@email.com"
                        required
                        fullWidth
                    />

                    <TextField
                        label="CC (Kopyala)"
                        type="email"
                        value={ccEmail}
                        onChange={(e) => setCcEmail(e.target.value)}
                        placeholder="cc@email.com (opsiyonel)"
                        fullWidth
                    />

                    <TextField
                        label="Konu"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        fullWidth
                    />

                    <TextField
                        label="Özel Mesaj"
                        value={customMessage}
                        onChange={(e) => setCustomMessage(e.target.value)}
                        multiline
                        rows={4}
                        placeholder="İsteğe bağlı mesajınız..."
                        fullWidth
                    />
                </Stack>
            </DialogContent>

            <DialogActions>
                <Button onClick={onClose} disabled={loading}>
                    İptal
                </Button>
                <Button
                    onClick={handleSend}
                    variant="contained"
                    startIcon={loading ? <CircularProgress size={20} /> : <EmailIcon />}
                    disabled={loading || !toEmail}
                >
                    {loading ? 'Gönderiliyor...' : 'Gönder'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default SendEmailModal;