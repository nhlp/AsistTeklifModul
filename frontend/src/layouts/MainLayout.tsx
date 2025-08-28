// Dosya Yolu: src/layouts/MainLayout.tsx

import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    AppBar, Box, Toolbar, Typography, Button, CssBaseline, Drawer,
    List, ListItem, ListItemButton, ListItemIcon, ListItemText, Divider
} from '@mui/material';
import { Logout, Dashboard, People, ShoppingCart } from '@mui/icons-material';

const drawerWidth = 240; // Menü genişliği


import apiClient from '../api/apiClient';

interface MainLayoutProps {
    onLogout: () => void;
    children: React.ReactNode;
}

export default function MainLayout({ onLogout, children }: MainLayoutProps) {
    const navigate = useNavigate();
    const location = useLocation(); // Mevcut sayfanın yolunu almak için

    const handleLogout = async () => {
        try {
            await apiClient.post('api/v1/auth/logout');
        } catch (error) {
            console.error("Logout failed:", error);
        } finally {
            onLogout();
            navigate('/login');
        }
    };

    const menuItems = [
        { text: 'Ana Sayfa', path: '/', icon: <Dashboard /> },
        { text: 'Müşteriler', path: '/customers', icon: <People /> },
        { text: 'Siparişler', path: '/orders', icon: <ShoppingCart /> },
    ];

    return (
        <Box sx={{ display: 'flex' }}>
            <CssBaseline />
            <AppBar
                position="fixed"
                sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }} // Menünün üzerinde kalması için
            >
                <Toolbar>
                    <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
                        Renev Yönetim Paneli
                    </Typography>
                    <Button color="inherit" startIcon={<Logout />} onClick={handleLogout}>
                        Çıkış Yap
                    </Button>
                </Toolbar>
            </AppBar>

            <Drawer
                variant="permanent" // Her zaman görünür menü
                sx={{
                    width: drawerWidth,
                    flexShrink: 0,
                    [`& .MuiDrawer-paper`]: { width: drawerWidth, boxSizing: 'border-box' },
                }}
            >
                <Toolbar />
                <Box sx={{ overflow: 'auto' }}>
                    <List>
                        {menuItems.map((item) => (
                            <ListItem key={item.text} disablePadding>
                                <ListItemButton
                                    selected={location.pathname === item.path} // Aktif sayfayı vurgula
                                    onClick={() => navigate(item.path)}
                                >
                                    <ListItemIcon>
                                        {item.icon}
                                    </ListItemIcon>
                                    <ListItemText primary={item.text} />
                                </ListItemButton>
                            </ListItem>
                        ))}
                    </List>
                </Box>
            </Drawer>

            <Box component="main" sx={{ flexGrow: 1, p: 3 }}>
                <Toolbar />
                {children}
            </Box>
        </Box>
    );
}
