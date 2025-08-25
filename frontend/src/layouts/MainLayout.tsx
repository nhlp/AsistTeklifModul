import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AppBar, Box, Toolbar, Typography, Button, CssBaseline } from '@mui/material';
import axios from 'axios';
import {

    Logout
} from '@mui/icons-material';

const api = axios.create({
    baseURL: 'http://localhost:8080',
    withCredentials: true,
});

// MainLayout artık 'onLogout' ve 'children' prop'larını kabul ediyor.
interface MainLayoutProps {
    onLogout: () => void;
    children: React.ReactNode;
}

export default function MainLayout({ onLogout, children }: MainLayoutProps) {
    const navigate = useNavigate();

    const handleLogout = async () => {
        try {
            await api.post('/api/auth/logout');
        } finally {
            onLogout(); // App.tsx'teki state'i güncelle
            navigate('/login');
        }
    };

    return (
        <Box sx={{ display: 'flex' }}>
            <CssBaseline />
            <AppBar position="fixed">
                <Toolbar>
                    <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
                        Renev Yönetim Paneli
                    </Typography>
                    <Button color="inherit" startIcon={<Logout />} onClick={handleLogout}>
                        Çıkış Yap
                    </Button>
                </Toolbar>
            </AppBar>
            <Box component="main" sx={{ flexGrow: 1, p: 3, width: '100%' }}>
                <Toolbar />
                {/* Children'a onLogout fonksiyonunu aktarıyoruz */}
                {React.cloneElement(children as React.ReactElement,)}
            </Box>
        </Box>
    );
}
