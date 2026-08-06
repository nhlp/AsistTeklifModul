import { Typography, Box, Fade } from '@mui/material';
import { useAuth } from '../auth/AuthContext';
import DashboardOverview from '../components/dashboard/DashboardOverview';

function getGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return 'Günaydın';
    if (hour < 18) return 'İyi günler';
    return 'İyi akşamlar';
}

export default function DashboardPage() {
    const { user } = useAuth();

    const today = new Date().toLocaleDateString('tr-TR', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });

    return (
        <Box sx={{ p: 3, maxWidth: '1600px', mx: 'auto' }}>

            {/* Hoş geldin banner */}
            <Fade in timeout={400}>
                <Box sx={{
                    mb: 3,
                    p: 3,
                    borderRadius: 3,
                    background: (theme) => theme.palette.mode === 'dark'
                        ? 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)'
                        : 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)',
                    border: (theme) => `1px solid ${theme.palette.divider}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 1,
                }}>
                    <Box>
                        <Typography variant="h5" fontWeight={700} color="text.primary">
                            {getGreeting()}{user?.userName ? `, ${user.userName}` : ''} 👋
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                            Teklif Yönetim Sistemine hoş geldiniz
                        </Typography>
                    </Box>
                    <Typography variant="body2" color="text.secondary" sx={{ fontStyle: 'italic' }}>
                        {today}
                    </Typography>
                </Box>
            </Fade>

            {/* KPI'lar ve grafikler */}
            <DashboardOverview />
        </Box>
    );
}
