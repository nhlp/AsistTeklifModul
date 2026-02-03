import React, { useEffect, useState } from 'react';
import {
    Box,
    Typography,
    Card,
    CardContent,
    CardActions,
    Button,
    Chip,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    Stack,
    Divider,
    CircularProgress,
    Snackbar,
    Alert
} from '@mui/material';
import { deliveryService, DeliveryShipmentDto } from '../../services/deliveryService';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';

import ErrorIcon from '@mui/icons-material/Error';
import DeliveryDetailModal from './DeliveryDetailModal';

export default function CourierPage() {
    const [jobs, setJobs] = useState<DeliveryShipmentDto[]>([]);
    const [loading, setLoading] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);

    // Modal states
    const [deliveryModalOpen, setDeliveryModalOpen] = useState(false);
    const [failModalOpen, setFailModalOpen] = useState(false);
    const [selectedJob, setSelectedJob] = useState<DeliveryShipmentDto | null>(null);

    // Inputs
    const [otpCode, setOtpCode] = useState('');
    const [failReason, setFailReason] = useState('');

    // Detail Modal State
    const [detailModalOpen, setDetailModalOpen] = useState(false);
    const [selectedDetailId, setSelectedDetailId] = useState<string | null>(null);

    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

    const loadJobs = async () => {
        setLoading(true);
        try {
            const data = await deliveryService.getMyJobs();
            setJobs(data);
        } catch (error: any) {
            console.error(error);
            const errorText = error.response?.data?.detail || error.response?.data?.message || 'İş listesi yüklenemedi.';
            setMessage({ type: 'error', text: errorText });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadJobs();
    }, []);

    const handleTakeCustody = async (job: DeliveryShipmentDto) => {
        setActionLoading(true);
        try {
            await deliveryService.takeCustody([job.id]);
            setMessage({ type: 'success', text: 'Zimmete alındı.' });
            loadJobs();
        } catch (error) {
            setMessage({ type: 'error', text: 'İşlem başarısız.' });
        } finally {
            setActionLoading(false);
        }
    };

    const openDeliveryModal = (job: DeliveryShipmentDto) => {
        setSelectedJob(job);
        setOtpCode('');
        setDeliveryModalOpen(true);
    };

    const handleVerifyOtp = async () => {
        if (!selectedJob || !otpCode) return;

        setActionLoading(true);
        try {
            await deliveryService.verifyOtp({ deliveryShipmentId: selectedJob.id, otpCode });
            setMessage({ type: 'success', text: 'Teslimat başarıyla tamamlandı!' });
            setDeliveryModalOpen(false);
            loadJobs();
        } catch (error) {
            setMessage({ type: 'error', text: 'OTP Doğrulama başarısız veya hata oluştu.' });
        } finally {
            setActionLoading(false);
        }
    };

    const handleFailDelivery = async () => {
        if (!selectedJob || !failReason) return;

        setActionLoading(true);
        try {
            await deliveryService.failDelivery({ deliveryShipmentId: selectedJob.id, reason: failReason });
            setMessage({ type: 'success', text: 'Teslimat başarısız olarak işaretlendi.' });
            setFailModalOpen(false);
            loadJobs();
        } catch (error) {
            setMessage({ type: 'error', text: 'İşlem başarısız.' });
        } finally {
            setActionLoading(false);
        }
    };

    const switchToFailModal = () => {
        setDeliveryModalOpen(false);
        setFailReason('');
        setFailModalOpen(true);
    };

    const statusMap: Record<string | number, string> = {
        'ReadyForShipment': 'Hazır',
        'Assigned': 'Atandı',
        'InCustody': 'Zimmette',
        'Delivered': 'Teslim Edildi',
        'DeliveryFailed': 'Teslim Edilemedi',
        'Returned': 'İade',
        10: 'Hazır',
        20: 'Atandı',
        30: 'Zimmette',
        40: 'Teslim Edildi',
        50: 'Teslim Edilemedi',
        60: 'İade'
    };

    const renderActionButtons = (job: DeliveryShipmentDto) => {
        // Status can be string or integer (20 = Assigned, 30 = InCustody, 40 = Delivered)
        if (job.status === 'Assigned' || job.status === 20) {
            return (
                <Button
                    variant="contained"
                    color="primary"
                    fullWidth
                    startIcon={<LocalShippingIcon />}
                    onClick={() => handleTakeCustody(job)}
                    disabled={actionLoading}
                >
                    Zimmetime Al
                </Button>
            );
        }
        if (job.status === 'InCustody' || job.status === 30) {
            return (
                <Button
                    variant="contained"
                    color="success"
                    fullWidth
                    startIcon={<CheckCircleIcon />}
                    onClick={() => openDeliveryModal(job)}
                    disabled={actionLoading}
                >
                    Teslimatı Tamamla
                </Button>
            );
        }
        if (job.status === 'Delivered' || job.status === 40) {
            return (
                <Chip
                    icon={<CheckCircleIcon />}
                    label="Teslim Edildi"
                    color="success"
                    variant="filled"
                    sx={{ width: '100%' }}
                />
            );
        }
        return <Chip label={statusMap[job.status] || job.status} />;
    };

    return (
        <Box sx={{ p: 2, maxWidth: 600, mx: 'auto' }}>
            <Typography variant="h5" gutterBottom>İş Listem</Typography>

            {loading && <CircularProgress />}

            {!loading && jobs.length === 0 && (
                <Alert severity="info">Üzerinizde atanmış iş bulunmamaktadır.</Alert>
            )}

            <Stack spacing={2}>
                {jobs.map((job) => (
                    <Card key={job.id} elevation={3}>
                        <CardContent>
                            <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                                <Chip label={job.sourceType === 'Waybill' ? 'Sipariş' : 'Toptan'} size="small" variant="outlined" />
                                <Typography variant="caption" color="text.secondary">#{job.waybillNumber || job.wholesaleWaybillNumber}</Typography>
                            </Stack>
                            <Typography variant="h6" component="div">
                                {job.customerName}
                            </Typography>
                            <Typography sx={{ mb: 1.5 }} color="text.secondary">
                                {job.deliveryAddress}
                            </Typography>
                            <Divider sx={{ my: 1 }} />
                            <CardActions sx={{ p: 0, mt: 1, display: 'flex', gap: 1 }}>
                                {renderActionButtons(job)}
                                <Button
                                    size="small"
                                    variant="outlined"
                                    onClick={() => {
                                        setSelectedDetailId(job.id);
                                        setDetailModalOpen(true);
                                    }}
                                >
                                    Detay
                                </Button>
                            </CardActions>
                        </CardContent>
                    </Card>
                ))}
            </Stack>

            {/* OTP Verification Modal */}
            <Dialog open={deliveryModalOpen} onClose={() => setDeliveryModalOpen(false)} fullWidth maxWidth="xs">
                <DialogTitle>Teslimat Doğrulama</DialogTitle>
                <DialogContent>
                    <Typography variant="body2" gutterBottom>
                        Müşteriye gönderilen 6 haneli kodu giriniz.
                    </Typography>
                    <TextField
                        autoFocus
                        margin="dense"
                        label="OTP Kodu"
                        fullWidth
                        variant="outlined"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        inputProps={{ maxLength: 6 }}
                    />
                </DialogContent>
                <DialogActions sx={{ flexDirection: 'column', gap: 1, p: 2 }}>
                    <Button
                        onClick={async () => {
                            if (!selectedJob) return;
                            try {
                                setActionLoading(true);
                                await deliveryService.initiateDelivery(selectedJob.id);
                                setMessage({ type: 'success', text: 'Doğrulama kodu gönderildi.' });
                            } catch (e: any) {
                                const err = e.response?.data?.detail || 'Kod gönderilemedi.';
                                setMessage({ type: 'error', text: err });
                            } finally {
                                setActionLoading(false);
                            }
                        }}
                        variant="outlined"
                        fullWidth
                        disabled={actionLoading}
                    >
                        Doğrulama Kodu Gönder
                    </Button>
                    <Button
                        onClick={handleVerifyOtp}
                        variant="contained"
                        fullWidth
                        size="large"
                        startIcon={<VerifiedUserIcon />}
                        disabled={otpCode.length < 4 || actionLoading}
                    >
                        Doğrula ve Bitir
                    </Button>
                    <Button
                        onClick={switchToFailModal}
                        color="error"
                        fullWidth
                        startIcon={<ErrorIcon />}
                    >
                        Teslim Edilemedi
                    </Button>
                    <Button onClick={() => setDeliveryModalOpen(false)} fullWidth sx={{ mt: 1 }}>
                        İptal
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Fail Logic Modal */}
            <Dialog open={failModalOpen} onClose={() => setFailModalOpen(false)} fullWidth maxWidth="xs">
                <DialogTitle>Teslimat Başarısız</DialogTitle>
                <DialogContent>
                    <TextField
                        autoFocus
                        margin="dense"
                        label="Neden Teslim Edilemedi?"
                        fullWidth
                        multiline
                        rows={3}
                        variant="outlined"
                        value={failReason}
                        onChange={(e) => setFailReason(e.target.value)}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setFailModalOpen(false)}>İptal</Button>
                    <Button onClick={handleFailDelivery} color="error" variant="contained" disabled={!failReason}>
                        Kaydet
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar open={!!message} autoHideDuration={6000} onClose={() => setMessage(null)}>
                <Alert severity={message?.type || 'info'} onClose={() => setMessage(null)}>
                    {message?.text}
                </Alert>
            </Snackbar>

            {/* Detail Modal */}
            <DeliveryDetailModal
                open={detailModalOpen}
                onClose={() => setDetailModalOpen(false)}
                shipmentId={selectedDetailId}
            />
        </Box>
    );
}
