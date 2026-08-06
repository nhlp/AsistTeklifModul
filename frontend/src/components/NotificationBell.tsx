import React, { useState, useEffect, useRef } from 'react';
import {
    Badge,
    IconButton,
    Popover,
    List,
    ListItem,
    ListItemText,
    Typography,
    Box,
    Button,
    Divider,
    CircularProgress,
    Snackbar,
    Alert
} from '@mui/material';
import { Notifications as NotificationsIcon, OpenInNew as OpenInNewIcon } from '@mui/icons-material';
import { notificationApi, NotificationDto } from '../api/notificationApi';
import { useAuth } from '../auth/AuthContext';
import { HubConnectionBuilder, LogLevel, HubConnectionState } from '@microsoft/signalr';
import { useNavigate } from 'react-router-dom';

import { API_BASE_URL } from '../api/apiClient';

// Badge sayacını güncel tutmak için polling aralığı
const POLL_INTERVAL_MS = 30_000; // 30 saniye

export default function NotificationBell() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null);
    const [notifications, setNotifications] = useState<NotificationDto[]>([]);
    // Badge için ayrı state — SignalR'dan veya polling'den anlık güncellenir
    const [unreadCount, setUnreadCount] = useState(0);
    const [loading, setLoading] = useState(false);
    const connectionRef = useRef<ReturnType<typeof HubConnectionBuilder.prototype.build> | null>(null);
    const [syncSnackbar, setSyncSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({ open: false, message: '', severity: 'success' });
    // Token localStorage'dan okunur (AuthContext'te saklanmıyor)
    const getToken = () => localStorage.getItem('access_token') ?? '';

    const open = Boolean(anchorEl);
    const id = open ? 'notification-popover' : undefined;

    // Okunmamış bildirimleri DB'den çek ve state'i güncelle
    const fetchNotifications = async () => {
        if (!user) return;
        try {
            setLoading(true);
            const data = await notificationApi.getUnread();
            setNotifications(data);
            setUnreadCount(data.length);
        } catch (error) {
            console.error('Failed to fetch notifications', error);
        } finally {
            setLoading(false);
        }
    };

    // Ses çalma fonksiyonu
    const playNotificationSound = () => {
        try {
            const playOscillatorBeep = () => {
                const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
                if (!AudioContext) return;
                const context = new AudioContext();
                const oscillator = context.createOscillator();
                const gainNode = context.createGain();

                oscillator.type = 'sine';
                oscillator.frequency.setValueAtTime(880, context.currentTime);
                oscillator.frequency.exponentialRampToValueAtTime(1760, context.currentTime + 0.1);

                gainNode.gain.setValueAtTime(0, context.currentTime);
                gainNode.gain.linearRampToValueAtTime(0.3, context.currentTime + 0.05);
                gainNode.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.4);

                oscillator.connect(gainNode);
                gainNode.connect(context.destination);

                oscillator.start(context.currentTime);
                oscillator.stop(context.currentTime + 0.4);
            };
            playOscillatorBeep();
        } catch (err) {
            console.warn('Ses çalınamadı:', err);
        }
    };

    // SignalR bağlantısı + periyodik polling
    useEffect(() => {
        const currentToken = getToken();
        if (!user || !currentToken) {
            // Kullanıcı çıkış yaptıysa bağlantıyı kapat
            if (connectionRef.current) {
                connectionRef.current.stop();
                connectionRef.current = null;
            }
            return;
        }

        // İlk yüklemede bildirimleri çek
        fetchNotifications();

        // --- SignalR Bağlantısı ---
        const newConnection = new HubConnectionBuilder()
            .withUrl(`${API_BASE_URL}/hubs/notifications`, {
                accessTokenFactory: () => getToken()
            })
            .configureLogging(LogLevel.Warning)
            .withAutomaticReconnect([0, 2000, 5000, 10000, 15000]) // yeniden bağlanma stratejisi
            .build();

        connectionRef.current = newConnection;

        newConnection.on('CustomerSyncFailed', (_customerId: string, errorMsg: string) => {
            setSyncSnackbar({ open: true, message: `Nebim aktarım hatası: ${errorMsg}`, severity: 'error' });
        });

        newConnection.on('CustomerSynced', (_customerId: string, currAccCode: string) => {
            setSyncSnackbar({ open: true, message: `Müşteri Nebim'e aktarıldı (Kod: ${currAccCode})`, severity: 'success' });
        });

        newConnection.on('ReceiveNotification', (notification: NotificationDto) => {
            console.log('[SignalR] Yeni bildirim:', notification);

            // Ses çal
            playNotificationSound();

            // Badge sayacını ANINDA artır (DB sorgusu beklemeden)
            setUnreadCount(prev => prev + 1);

            // Bildirimi listeye ekle (popover açıksa görünsün)
            setNotifications(prev => {
                if (prev.some(n => n.id === notification.id)) return prev;
                return [notification, ...prev];
            });
        });

        newConnection.onreconnected(() => {
            console.log('[SignalR] Yeniden bağlandı, bildirimler yenileniyor...');
            fetchNotifications();
        });

        newConnection.start()
            .then(() => {
                console.log('[SignalR] Notification Hub bağlantısı kuruldu ✓');
            })
            .catch(err => console.error('[SignalR] Bağlantı hatası:', err));

        // --- Periyodik Polling (Fallback) ---
        // SignalR mesajı gelmese bile badge her zaman güncel kalır
        const pollTimer = setInterval(() => {
            if (connectionRef.current?.state === HubConnectionState.Connected) {
                // SignalR bağlıysa sadece sayacı güncelle (fazla yük olmadan)
                notificationApi.getUnread()
                    .then(data => setUnreadCount(data.length))
                    .catch(() => { }); // Sessizce hata yut
            } else {
                // SignalR bağlı değilse tam fetch yap
                fetchNotifications();
            }
        }, POLL_INTERVAL_MS);

        return () => {
            clearInterval(pollTimer);
            newConnection.stop();
            connectionRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user]);


    const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
        setAnchorEl(event.currentTarget);
        // Popover açılınca tam listeyi DB'den çek (güncel veri için)
        fetchNotifications();
    };

    const handleClose = () => {
        setAnchorEl(null);
    };

    const handleMarkAsRead = async (notif: NotificationDto) => {
        try {
            await notificationApi.markAsRead(notif.id);
            setNotifications(prev => prev.filter(n => n.id !== notif.id));
            setUnreadCount(prev => Math.max(0, prev - 1));
            // Deep link yönlendirmesi
            if (notif.link) {
                handleClose();
                navigate(notif.link);
            }
        } catch (error) {
            console.error('Failed to mark notification as read', error);
        }
    };

    const handleMarkAllAsRead = async () => {
        try {
            await notificationApi.markAllAsRead();
            setNotifications([]);
            setUnreadCount(0);
            handleClose();
        } catch (error) {
            console.error('Failed to mark all as read', error);
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleString('tr-TR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    return (
        <React.Fragment>
            <IconButton color="inherit" onClick={handleClick}>
                <Badge badgeContent={unreadCount} color="error">
                    <NotificationsIcon />
                </Badge>
            </IconButton>

            <Popover
                id={id}
                open={open}
                anchorEl={anchorEl}
                onClose={handleClose}
                anchorOrigin={{
                    vertical: 'bottom',
                    horizontal: 'right',
                }}
                transformOrigin={{
                    vertical: 'top',
                    horizontal: 'right',
                }}
                slotProps={{
                    paper: {
                        sx: { width: 350, maxHeight: 400, display: 'flex', flexDirection: 'column' }
                    }
                }}
            >
                <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="h6">Bildirimler</Typography>
                    {unreadCount > 0 && (
                        <Button size="small" onClick={handleMarkAllAsRead}>
                            Tümünü Temizle
                        </Button>
                    )}
                </Box>
                <Divider />

                <List sx={{ flexGrow: 1, overflowY: 'auto', p: 0 }}>
                    {loading && notifications.length === 0 ? (
                        <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
                            <CircularProgress size={24} />
                        </Box>
                    ) : unreadCount === 0 ? (
                        <Box sx={{ p: 3, textAlign: 'center' }}>
                            <Typography variant="body2" color="text.secondary">
                                Okunmamış bildiriminiz bulunmuyor.
                            </Typography>
                        </Box>
                    ) : (
                        notifications.map((notif) => (
                            <React.Fragment key={notif.id}>
                                <ListItem
                                    alignItems="flex-start"
                                    sx={{
                                        cursor: 'pointer',
                                        '&:hover': { backgroundColor: 'action.hover' },
                                        // Deep link varsa hafif vurgu
                                        ...(notif.link ? { borderLeft: 3, borderColor: 'primary.main' } : {})
                                    }}
                                    onClick={() => handleMarkAsRead(notif)}
                                >
                                    <ListItemText
                                        primary={
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                <Typography variant="subtitle2" fontWeight="bold" sx={{ flex: 1 }}>
                                                    {notif.title}
                                                </Typography>
                                                {notif.link && (
                                                    <OpenInNewIcon sx={{ fontSize: 14, color: 'primary.main', opacity: 0.7 }} />
                                                )}
                                            </Box>
                                        }
                                        secondary={
                                            <React.Fragment>
                                                <Typography variant="body2" color="text.primary" sx={{ display: 'block', my: 0.5 }}>
                                                    {notif.message}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">
                                                    {formatDate(notif.createdAt)}
                                                </Typography>
                                            </React.Fragment>
                                        }
                                    />
                                </ListItem>
                                <Divider component="li" />
                            </React.Fragment>
                        ))
                    )}
                </List>
            </Popover>

            <Snackbar
                open={syncSnackbar.open}
                autoHideDuration={8000}
                onClose={() => setSyncSnackbar(prev => ({ ...prev, open: false }))}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <Alert
                    severity={syncSnackbar.severity}
                    onClose={() => setSyncSnackbar(prev => ({ ...prev, open: false }))}
                    sx={{ maxWidth: 480 }}
                >
                    {syncSnackbar.message}
                </Alert>
            </Snackbar>
        </React.Fragment>
    );
}
