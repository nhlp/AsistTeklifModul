import React, { useState } from 'react';
import {
    Box, Paper, Typography, TextField, Button, Grid, Avatar,
    Tabs, Tab, Alert, InputAdornment, IconButton, Divider, Chip, Stack,
    useTheme, Collapse
} from '@mui/material';
import {
    Person as PersonIcon, Lock as LockIcon, Visibility, VisibilityOff,
    Security as SecurityIcon, Email as EmailIcon, Badge as BadgeIcon,
    ExpandMore, ExpandLess
} from '@mui/icons-material';
import { useAuth } from '../../auth/AuthContext';
import { authService } from '../../api/apiClient';
import { getPermissionLabel } from '../../constants/permissionTranslations'; // Türkçe çeviriler varsa

interface TabPanelProps {
    children?: React.ReactNode;
    index: number;
    value: number;
}

function TabPanel(props: TabPanelProps) {
    const { children, value, index, ...other } = props;
    return (
        <div role="tabpanel" hidden={value !== index} {...other}>
            {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
        </div>
    );
}

export default function ProfilePage() {
    const { user } = useAuth();
    const theme = useTheme(); // Tema erişimi
    const [tabValue, setTabValue] = useState(0);
    
    // Yetkileri Göster/Gizle State'i
    const [showAllPerms, setShowAllPerms] = useState(false);

    // Password State
    const [passwords, setPasswords] = useState({
        currentPassword: '',
        newPassword: '',
        confirmNewPassword: ''
    });
    const [showPassword, setShowPassword] = useState({
        current: false,
        new: false,
        confirm: false
    });
    const [status, setStatus] = useState<{ type: 'success' | 'error' | null, message: string }>({ type: null, message: '' });
    const [loading, setLoading] = useState(false);

    const handleTabChange = (_: React.SyntheticEvent, newValue: number) => {
        setTabValue(newValue);
        setStatus({ type: null, message: '' });
    };

    const handlePasswordChange = (prop: keyof typeof passwords) => (event: React.ChangeEvent<HTMLInputElement>) => {
        setPasswords({ ...passwords, [prop]: event.target.value });
    };

    const toggleShowPassword = (prop: keyof typeof showPassword) => {
        setShowPassword({ ...showPassword, [prop]: !showPassword[prop] });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (passwords.newPassword !== passwords.confirmNewPassword) {
            setStatus({ type: 'error', message: 'Yeni şifreler birbiriyle uyuşmuyor.' });
            return;
        }

        if (passwords.newPassword.length < 6) {
            setStatus({ type: 'error', message: 'Yeni şifre en az 6 karakter olmalıdır.' });
            return;
        }

        setLoading(true);
        setStatus({ type: null, message: '' });

        try {
            await authService.changePassword({
                currentPassword: passwords.currentPassword,
                newPassword: passwords.newPassword,
                confirmNewPassword: passwords.confirmNewPassword
            });
            setStatus({ type: 'success', message: 'Şifreniz başarıyla güncellendi.' });
            setPasswords({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
        } catch (error: any) {
            console.error(error);
            setStatus({ 
                type: 'error', 
                message: error.response?.data?.message || error.response?.data?.title || 'Şifre değiştirilemedi. Mevcut şifrenizi kontrol edin.' 
            });
        } finally {
            setLoading(false);
        }
    };

    if (!user) return null;

    // Dark mode uyumlu arka plan rengi
    const infoBoxStyle = {
        p: 1.5,
        borderRadius: 1,
        border: '1px solid',
        borderColor: 'divider',
        // Dark mode ise transparan beyaz, light mode ise gri
        bgcolor: theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'grey.50'
    };

    // Görüntülenecek yetkiler
    const permissionsToShow = showAllPerms 
        ? user.permissions 
        : user.permissions?.slice(0, 10);
        
    const remainingCount = (user.permissions?.length || 0) - 10;

    return (
        <Box sx={{ p: 3, maxWidth: 800, mx: 'auto' }}>
            <Typography variant="h4" fontWeight="bold" mb={3}>Profilim</Typography>

            <Paper elevation={2} sx={{ borderRadius: 2, overflow: 'hidden' }}>
                <Box sx={{ borderBottom: 1, borderColor: 'divider', bgcolor: theme.palette.mode === 'dark' ? 'background.paper' : 'grey.50' }}>
                    <Tabs value={tabValue} onChange={handleTabChange}>
                        <Tab icon={<PersonIcon />} iconPosition="start" label="Kişisel Bilgiler" />
                        <Tab icon={<LockIcon />} iconPosition="start" label="Güvenlik & Şifre" />
                    </Tabs>
                </Box>

                {/* TAB 1: KİŞİSEL BİLGİLER */}
                <TabPanel value={tabValue} index={0}>
                    <Grid container spacing={4} alignItems="flex-start">
                        <Grid item xs={12} md={4} sx={{ textAlign: 'center' }}>
                            <Avatar 
                                sx={{ width: 120, height: 120, mx: 'auto', mb: 2, bgcolor: 'primary.main', fontSize: '3rem' }}
                            >
                                {user.userName.charAt(0).toUpperCase()}
                            </Avatar>
                            <Typography variant="h6" fontWeight="bold">{user.userName}</Typography>
                            <Chip label={user.roles?.join(', ') || 'Rol Yok'} color="primary" size="small" sx={{ mt: 1 }} />
                        </Grid>
                        
                        <Grid item xs={12} md={8}>
                            <Stack spacing={3}>
                                <Box>
                                    <Stack direction="row" alignItems="center" spacing={1} mb={1}>
                                        <BadgeIcon color="action" />
                                        <Typography variant="subtitle2" color="text.secondary">Kullanıcı Adı</Typography>
                                    </Stack>
                                    <Typography variant="body1" sx={infoBoxStyle}>
                                        {user.userName}
                                    </Typography>
                                </Box>

                                <Box>
                                    <Stack direction="row" alignItems="center" spacing={1} mb={1}>
                                        <EmailIcon color="action" />
                                        <Typography variant="subtitle2" color="text.secondary">E-posta Adresi</Typography>
                                    </Stack>
                                    <Typography variant="body1" sx={infoBoxStyle}>
                                        {user.email}
                                    </Typography>
                                </Box>

                                <Box>
                                    <Stack direction="row" alignItems="center" spacing={1} mb={1}>
                                        <SecurityIcon color="action" />
                                        <Typography variant="subtitle2" color="text.secondary">
                                            Yetkiler ({user.permissions?.length || 0})
                                        </Typography>
                                    </Stack>
                                    
                                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                                        {permissionsToShow?.map(perm => (
                                            <Chip 
                                                key={perm} 
                                                // Eğer çeviri dosyası varsa çevrilmiş halini göster, yoksa ham halini
                                                label={typeof getPermissionLabel === 'function' ? getPermissionLabel(perm) : perm.split('.').pop()} 
                                                size="small" 
                                                variant="outlined" 
                                            />
                                        ))}
                                        
                                        {/* +X Diğer Butonu (Tıklanabilir) */}
                                        {!showAllPerms && remainingCount > 0 && (
                                            <Chip 
                                                label={`+${remainingCount} diğer`} 
                                                size="small" 
                                                color="primary"
                                                onClick={() => setShowAllPerms(true)}
                                                icon={<ExpandMore />}
                                                clickable
                                            />
                                        )}

                                        {/* Gizle Butonu */}
                                        {showAllPerms && (user.permissions?.length || 0) > 10 && (
                                            <Chip 
                                                label="Daha Az Göster" 
                                                size="small" 
                                                variant="filled"
                                                onClick={() => setShowAllPerms(false)}
                                                icon={<ExpandLess />}
                                                clickable
                                            />
                                        )}
                                    </Box>
                                </Box>
                            </Stack>
                        </Grid>
                    </Grid>
                </TabPanel>

                {/* TAB 2: ŞİFRE DEĞİŞTİRME */}
                <TabPanel value={tabValue} index={1}>
                    <Box component="form" onSubmit={handleSubmit} maxWidth={500} mx="auto">
                        <Typography variant="h6" gutterBottom>Şifre Değiştir</Typography>
                        <Typography variant="body2" color="text.secondary" mb={3}>
                            Hesap güvenliğiniz için güçlü bir şifre kullanmanızı öneririz.
                        </Typography>

                        {status.type && (
                            <Alert severity={status.type} sx={{ mb: 3 }}>
                                {status.message}
                            </Alert>
                        )}

                        <Stack spacing={3}>
                            <TextField
                                label="Mevcut Şifre"
                                type={showPassword.current ? 'text' : 'password'}
                                value={passwords.currentPassword}
                                onChange={handlePasswordChange('currentPassword')}
                                required
                                fullWidth
                                InputProps={{
                                    endAdornment: (
                                        <InputAdornment position="end">
                                            <IconButton onClick={() => toggleShowPassword('current')}>
                                                {showPassword.current ? <VisibilityOff /> : <Visibility />}
                                            </IconButton>
                                        </InputAdornment>
                                    )
                                }}
                            />

                            <Divider />

                            <TextField
                                label="Yeni Şifre"
                                type={showPassword.new ? 'text' : 'password'}
                                value={passwords.newPassword}
                                onChange={handlePasswordChange('newPassword')}
                                required
                                fullWidth
                                helperText="En az 6 karakter"
                                InputProps={{
                                    endAdornment: (
                                        <InputAdornment position="end">
                                            <IconButton onClick={() => toggleShowPassword('new')}>
                                                {showPassword.new ? <VisibilityOff /> : <Visibility />}
                                            </IconButton>
                                        </InputAdornment>
                                    )
                                }}
                            />

                            <TextField
                                label="Yeni Şifre (Tekrar)"
                                type={showPassword.confirm ? 'text' : 'password'}
                                value={passwords.confirmNewPassword}
                                onChange={handlePasswordChange('confirmNewPassword')}
                                required
                                fullWidth
                                error={passwords.confirmNewPassword !== '' && passwords.newPassword !== passwords.confirmNewPassword}
                                InputProps={{
                                    endAdornment: (
                                        <InputAdornment position="end">
                                            <IconButton onClick={() => toggleShowPassword('confirm')}>
                                                {showPassword.confirm ? <VisibilityOff /> : <Visibility />}
                                            </IconButton>
                                        </InputAdornment>
                                    )
                                }}
                            />

                            <Button 
                                type="submit" 
                                variant="contained" 
                                size="large" 
                                disabled={loading}
                                startIcon={<LockIcon />}
                            >
                                {loading ? 'Güncelleniyor...' : 'Şifreyi Güncelle'}
                            </Button>
                        </Stack>
                    </Box>
                </TabPanel>
            </Paper>
        </Box>
    );
}