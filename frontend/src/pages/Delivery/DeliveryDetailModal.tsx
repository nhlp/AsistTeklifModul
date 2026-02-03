import React, { useEffect, useState } from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    Typography,
    Box,
    Stepper,
    Step,
    StepLabel,
    StepContent,
    Divider,
    List,
    ListItem,
    ListItemText,
    CircularProgress,
    Chip,
    Grid,
    Paper,
    Alert
} from '@mui/material';
import { DeliveryDetailDto, deliveryService } from '../../services/deliveryService';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import PersonIcon from '@mui/icons-material/Person';
import AccessTimeIcon from '@mui/icons-material/AccessTime';

interface Props {
    open: boolean;
    onClose: () => void;
    shipmentId: string | null;
}

export default function DeliveryDetailModal({ open, onClose, shipmentId }: Props) {
    const [detail, setDetail] = useState<DeliveryDetailDto | null>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open && shipmentId) {
            loadDetail(shipmentId);
        } else {
            setDetail(null);
        }
    }, [open, shipmentId]);

    const loadDetail = async (id: string) => {
        setLoading(true);
        try {
            const data = await deliveryService.getDeliveryDetail(id);
            setDetail(data);
        } catch (error) {
            console.error("Detay yüklenemedi", error);
        } finally {
            setLoading(false);
        }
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

    if (!open) return null;

    return (
        <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
            <DialogTitle sx={{ bgcolor: 'primary.main', color: 'white' }}>
                Sevkiyat Detayı
                {detail && <Typography variant="caption" sx={{ display: 'block', mt: 1 }}>İrsaliye No: {detail.waybillNumber}</Typography>}
            </DialogTitle>
            <DialogContent dividers>
                {loading || !detail ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                        <CircularProgress />
                    </Box>
                ) : (
                    <Grid container spacing={3}>
                        {/* Sol Taraf: Bilgiler ve Ürünler */}
                        <Grid item xs={12} md={7}>
                            <Box sx={{ mb: 3 }}>
                                <Typography variant="h6" gutterBottom color="primary">Müşteri Bilgileri</Typography>
                                <Paper sx={{ p: 2 }} variant="outlined">
                                    <Typography variant="subtitle1" fontWeight="bold">{detail.customerName}</Typography>
                                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                                        <PersonIcon fontSize="inherit" sx={{ mr: 0.5, verticalAlign: 'middle' }} />
                                        {detail.addressText}
                                    </Typography>
                                    <Box sx={{ mt: 2 }}>
                                        <Chip label={detail.sourceType === 'Waybill' ? 'Sipariş' : 'Toptan'} size="small" />
                                        <Chip label={statusMap[detail.status] || detail.status} color="primary" variant="outlined" sx={{ ml: 1 }} />
                                    </Box>
                                    {detail.failureReason && (
                                        <Alert severity="error" sx={{ mt: 2 }}>
                                            <Typography variant="subtitle2" fontWeight="bold">Teslim Edilemedi:</Typography>
                                            {detail.failureReason}
                                        </Alert>
                                    )}
                                </Paper>
                            </Box>

                            <Box>
                                <Typography variant="h6" gutterBottom color="primary">Ürünler ({detail.items.length})</Typography>
                                <Paper variant="outlined" sx={{ maxHeight: 300, overflow: 'auto' }}>
                                    <List dense>
                                        {detail.items.map((item, index) => (
                                            <React.Fragment key={index}>
                                                <ListItem>
                                                    <ListItemText
                                                        primary={item.productName}
                                                        secondary={
                                                            <>
                                                                <Typography component="span" variant="body2" color="text.primary">
                                                                    Kod: {item.productCode}
                                                                </Typography>
                                                                {item.serialNumber && ` — Seri No: ${item.serialNumber}`}
                                                            </>
                                                        }
                                                    />
                                                    <Chip label={`x${item.quantity}`} size="small" />
                                                </ListItem>
                                                {index < detail.items.length - 1 && <Divider component="li" />}
                                            </React.Fragment>
                                        ))}
                                    </List>
                                </Paper>
                            </Box>
                        </Grid>

                        {/* Sağ Taraf: Timeline */}
                        <Grid item xs={12} md={5}>
                            <Typography variant="h6" gutterBottom color="primary">Süreç Geçmişi</Typography>
                            <Box sx={{ maxHeight: 500, overflow: 'auto' }}>
                                <Stepper orientation="vertical" activeStep={detail.timeline.length}>
                                    {detail.timeline.map((event, index) => (
                                        <Step key={index} active={true}>
                                            <StepLabel
                                                StepIconComponent={() => <LocalShippingIcon color="action" fontSize="small" />}
                                            >
                                                {event.status}
                                            </StepLabel>
                                            <StepContent>
                                                <Typography variant="body2">{event.description}</Typography>
                                                <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
                                                    <PersonIcon fontSize="small" />
                                                    <Typography variant="caption">{event.user}</Typography>
                                                </Box>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
                                                    <AccessTimeIcon fontSize="small" />
                                                    <Typography variant="caption">
                                                        {new Date(event.timestamp).toLocaleString('tr-TR')}
                                                    </Typography>
                                                </Box>
                                            </StepContent>
                                        </Step>
                                    ))}
                                </Stepper>
                                {detail.timeline.length === 0 && (
                                    <Typography color="text.secondary" align="center" sx={{ mt: 2 }}>
                                        Henüz bir işlem kaydı yok.
                                    </Typography>
                                )}
                            </Box>
                        </Grid>
                    </Grid>
                )}
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} variant="contained">Kapat</Button>
            </DialogActions>
        </Dialog>
    );
}
