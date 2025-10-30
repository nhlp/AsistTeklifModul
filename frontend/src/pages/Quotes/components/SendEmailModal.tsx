import React, { useState, useEffect } from 'react';
import {
    Dialog, DialogTitle, DialogContent, DialogActions, Button,
    TextField, Stack, Alert, CircularProgress, Checkbox, FormControlLabel
} from '@mui/material';
import { Email as EmailIcon } from '@mui/icons-material';
// Hata düzeltmesi: Import yolu güncellendi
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
    
    // ==================== EKLENEN STATE'LER ====================
    // 1. Hatanın çözümü için 'includePaymentPlan' state'i eklendi
    const [includePaymentPlan, setIncludePaymentPlan] = useState(true);
    // 2. 'alert()' yerine kullanılacak 'success' state'i eklendi
    const [success, setSuccess] = useState<string | null>(null);
    // ==========================================================

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Modal her açıldığında/prop'lar değiştiğinde state'leri sıfırla
    useEffect(() => {
        if (open) {
            setToEmail(customerEmail);
            setSubject(`Teklif: ${quoteNumber}`);
            setCcEmail('');
            setCustomMessage('');
            setIncludePaymentPlan(true); // Varsayılan olarak ödeme planı dahil
            setLoading(false);
            setError(null);
            setSuccess(null);
        }
    }, [open, customerEmail, quoteNumber]);


    const handleSend = async () => {
        if (!toEmail || !toEmail.includes('@')) {
            setError('Geçerli bir email adresi giriniz');
            return;
        }

        setLoading(true);
        setError(null);
        setSuccess(null);

        try {
            await quoteApi.sendEmail({
                quoteId,
                toEmail,
                ccEmail: ccEmail || undefined,
                subject: subject || undefined,
                customMessage: customMessage || undefined,
                // 'includePaymentPlan' artık state'den okunuyor
                includePaymentPlan: includePaymentPlan 
            });

            // 'alert()' yerine state'i güncelle
            setSuccess('✅ Email başarıyla gönderildi!');
            
            // Başarı mesajını gösterdikten 2 saniye sonra modalı kapat
            setTimeout(() => {
                onClose();
            }, 2000);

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
                    {/* Hata ve Başarı Mesajları */}
                    {error && (
                        <Alert severity="error" onClose={() => setError(null)}>
                            {error}
                        </Alert>
                    )}
                    {success && (
                        <Alert severity="success">
                            {success}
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
                        disabled={loading} // Yüklenirken formu kilitle
                    />

                    <TextField
                        label="CC (Kopyala)"
                        type="email"
                        value={ccEmail}
                        onChange={(e) => setCcEmail(e.target.value)}
                        placeholder="cc@email.com (opsiyonel)"
                        fullWidth
                        disabled={loading}
                    />

                    <TextField
                        label="Konu"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        fullWidth
                        disabled={loading}
                    />

                    <TextField
                        label="Özel Mesaj"
                        value={customMessage}
                        onChange={(e) => setCustomMessage(e.target.value)}
                        multiline
                        rows={4}
                        placeholder="İsteğe bağlı mesajınız..."
                        fullWidth
                        disabled={loading}
                    />

                    {/* ================== EKLENEN CHECKBOX ================== */}
                    <FormControlLabel
                        control={
                            <Checkbox
                                checked={includePaymentPlan}
                                onChange={(e) => setIncludePaymentPlan(e.target.checked)}
                                disabled={loading}
                            />
                        }
                        label="Ödeme Planını Ekle"
                    />
                    {/* ======================================================== */}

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
                    // Başarılı olunca da butonu kilitle
                    disabled={loading || !toEmail || !!success}
                >
                    {loading ? 'Gönderiliyor...' : 'Gönder'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default SendEmailModal;