// src/layouts/MainLayout.tsx
import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    AppBar, Box, Toolbar, Typography, Button, CssBaseline, Drawer,
    List, ListItem, ListItemButton, ListItemIcon, ListItemText
} from '@mui/material';
import { Logout, Dashboard, People, ShoppingCart } from '@mui/icons-material';
// Update the import path below if your AuthContext is located elsewhere
import { useAuth } from '../auth/AuthContext'; // YENİ

const drawerWidth = 240;

export default function MainLayout({ children }: { children: React.ReactNode }) {
    const navigate = useNavigate();
    const location = useLocation();
    const { logout } = useAuth(); // YENİ

    const handleLogout = async () => {
        try {
            await logout(); // context logout, cookie server’da silinir
        } finally {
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
            <AppBar position="fixed" sx={{ zIndex: (t) => t.zIndex.drawer + 1 }}>
                <Toolbar>
                    <Typography variant="h6" sx={{ flexGrow: 1 }}>Renev Yönetim Paneli</Typography>
                    <Button color="inherit" startIcon={<Logout />} onClick={handleLogout}>
                        Çıkış Yap
                    </Button>
                </Toolbar>
            </AppBar>

            <Drawer variant="permanent" sx={{
                width: drawerWidth, flexShrink: 0,
                [`& .MuiDrawer-paper`]: { width: drawerWidth, boxSizing: 'border-box' },
            }}>
                <Toolbar />
                <Box sx={{ overflow: 'auto' }}>
                    <List>
                        {menuItems.map((item) => (
                            <ListItem key={item.text} disablePadding>
                                <ListItemButton
                                    selected={location.pathname === item.path}
                                    onClick={() => navigate(item.path)}
                                >
                                    <ListItemIcon>{item.icon}</ListItemIcon>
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
