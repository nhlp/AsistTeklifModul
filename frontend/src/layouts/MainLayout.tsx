import React, { useState, useMemo } from 'react';
import { Link, useNavigate, useLocation, Outlet } from 'react-router-dom';
import {
    AppBar, Box, Toolbar, Typography, Button, Drawer,
    List, ListItem, ListItemButton, ListItemIcon, ListItemText,
    IconButton, Collapse, Tooltip, useMediaQuery
} from '@mui/material';
import { useTheme as useMuiTheme } from '@mui/material/styles';
import {
    Logout, Dashboard, People, ShoppingCart, Menu as MenuIcon,
    ExpandLess, ExpandMore, PersonAdd, Group, ShoppingBag,
    Assignment, Description, Settings, AccountCircle, Security,
    LightMode, DarkMode, ListAlt as ListAltIcon, ChevronLeft,
    LocalShipping, AccountBalance, CreditCard, Assessment,
    Inventory, Search, AttachMoney, TrackChanges, TrendingUp
} from '@mui/icons-material';
import { useAuth } from '../auth/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import NotificationBell from '../components/NotificationBell';

const drawerWidth = 240;
const collapsedDrawerWidth = 65; // Kapalıyken genişlik

// Menü konfigürasyonu
const MENU_ITEMS_CONFIG = [
    { text: 'Ana Sayfa', path: '/', icon: <Dashboard />, permission: '' },
    { text: 'Audit Loglar', path: '/audit-logs', icon: <ListAltIcon />, permission: 'Permissions.Auth.ViewLogs' },
    {
        text: 'Müşteriler', icon: <People />, permission: 'Permissions.Customers.View',
        subItems: [
            { text: 'Müşteri Listesi', path: '/customers', icon: <Group />, permission: 'Permissions.Customers.View' },
            { text: 'Yeni Müşteri', path: '/customers/create', icon: <PersonAdd />, permission: 'Permissions.Customers.Create' },
            { text: 'Yeni Müşteri Adayı', path: '/customers/prospects/create', icon: <PersonAdd />, permission: 'Permissions.Customers.Create' }
        ]
    },
    {
        text: 'Müşteri Adayları', icon: <TrackChanges />, permission: 'Permissions.Customers.View',
        subItems: [
            { text: 'Aday Listesi', path: '/leads', icon: <TrackChanges />, permission: 'Permissions.Customers.View' },
            { text: 'Yeni Aday', path: '/leads/create', icon: <PersonAdd />, permission: 'Permissions.Customers.PospectsCreate' }
        ]
    },
    {
        text: 'Satış Fırsatları', icon: <TrendingUp />, permission: 'Permissions.SalesOpportunities.View',
        subItems: [
            { text: 'Güncel Müşteri Fırsatları', path: '/sales-opportunities/current', icon: <TrendingUp />, permission: 'Permissions.SalesOpportunities.View' },
            { text: 'Müşteri Adayı Fırsatları', path: '/sales-opportunities/prospects', icon: <TrendingUp />, permission: 'Permissions.SalesOpportunities.View' }
        ]
    },
    {
        text: 'Teklifler', icon: <Assignment />, permission: 'Permissions.Quotes.View',
        subItems: [
            { text: 'Teklif Listesi', path: '/quotes', icon: <ShoppingBag />, permission: 'Permissions.Quotes.View' },
            { text: 'Teklif Oluştur', path: '/quotes/new', icon: <ShoppingCart />, permission: 'Permissions.Quotes.Create' },
        ]
    },
    {
        text: 'Sözleşmeler', icon: <Description />, permission: 'Permissions.Contracts.View',
        subItems: [
            { text: 'Sözleşme Listesi', path: '/contracts', icon: <ShoppingBag />, permission: 'Permissions.Contracts.View' },
        ]
    },
    {
        text: 'Ürünler', icon: <Inventory />, permission: '',
        subItems: [
            { text: 'Ürün Arama', path: '/products', icon: <Search />, permission: '' },
        ]
    },
    {
        text: 'Siparişler', icon: <ShoppingCart />, permission: 'Permissions.Orders.View',
        subItems: [
            { text: 'Sipariş Listesi', path: '/orders', icon: <ShoppingBag />, permission: 'Permissions.Orders.View' },
            { text: 'Sipariş Oluştur', path: '/orders/new', icon: <ShoppingCart />, permission: 'Permissions.Orders.Create' },
        ]
    },
    // {
    //     text: 'İrsaliye', icon: <LocalShipping />, permission: 'Permissions.Waybills.Create',
    //     subItems: [
    //         { text: 'Tüm İrsaliyeler', path: '/waybills/all', icon: <ListAltIcon />, permission: 'Permissions.Waybills.View' },
    //         { text: 'İrsaliye Oluştur', path: '/waybills/create', icon: <LocalShipping />, permission: 'Permissions.Waybills.Create' },
    //         { text: 'Toptan İrsaliye', path: '/waybills/wholesale/create', icon: <LocalShipping />, permission: 'Permissions.Waybills.Create' },
    //     ]
    // },
    // {
    //     text: 'Sevkiyat', icon: <LocalShipping />, permission: '',
    //     subItems: [
    //         { text: 'Yönetim Paneli', path: '/delivery/admin', icon: <Assignment />, permission: 'Permissions.Delivery.Admin' },
    //         { text: 'Kurye Ekranı', path: '/courier', icon: <LocalShipping />, permission: 'Permissions.Delivery.CourierScreen' },
    //     ]
    // },
    // {
    //     text: 'Finans', icon: <AccountBalance />, permission: 'Permissions.Finance.EnterPayment',
    //     subItems: [
    //         { text: 'Finans Paneli', path: '/finance', icon: <Dashboard />, permission: 'Permissions.Finance.EnterPayment' },
    //         { text: 'Ödeme Girişi', path: '/finance/payments/new', icon: <CreditCard />, permission: 'Permissions.Finance.EnterPayment' },
    //         { text: 'Ödeme Listesi', path: '/finance/payments', icon: <ListAltIcon />, permission: 'Permissions.Finance.EnterPayment' },
    //         { text: 'Raporlar', path: '/finance/reports', icon: <Assessment />, permission: 'Permissions.Finance.EnterPayment' }
    //     ]
    // },
    {
        text: 'Ayarlar', icon: <Settings />, permission: 'Permissions.Auth.ViewRoles',
        subItems: [
            { text: 'Profil', path: '/profile', icon: <AccountCircle />, permission: '' },
            { text: 'Kullanıcılar', path: '/settings/users', icon: <AccountCircle />, permission: 'Permissions.Auth.ManageUsers' },
            { text: 'Roller', path: '/settings/roles', icon: <Security />, permission: 'Permissions.Auth.ViewRoles' },
            { text: 'Fiyat Listesi Yükleme', path: '/settings/pricelist-upload', icon: <AttachMoney />, permission: 'Permissions.Products.ManagePrices' }
        ]
    }
];

export default function MainLayout({ children }: { children?: React.ReactNode }) {
    const navigate = useNavigate();
    const location = useLocation();
    const muiTheme = useMuiTheme();
    const { logout, user } = useAuth();
    const { mode, toggleTheme } = useTheme(); // ThemeContext

    // Masaüstü için açık/kapalı state
    const [open, setOpen] = useState(true);
    const [expandedMenus, setExpandedMenus] = useState<{ [key: string]: boolean }>({});

    // Media Query: Mobilde drawer davranışı farklı olacak
    const isMobile = useMediaQuery(muiTheme.breakpoints.down('md'));

    const toggleDrawer = () => {
        setOpen(!open);
        if (!open) setExpandedMenus({}); // Kapanırken alt menüleri de kapat
    };

    const handleMenuExpand = (menuText: string) => {
        // Eğer menü kapalıysa (ikon modundaysa) önce aç, sonra alt menüyü aç
        if (!open) setOpen(true);

        setExpandedMenus(prev => ({ ...prev, [menuText]: !prev[menuText] }));
    };

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    const hasPermission = (permission?: string) => {
        if (!permission) return true;
        if (!user) return false;
        if (user.userName === 'admin' || user.roles?.includes('Admin')) return true;
        return user.permissions?.includes(permission);
    };

    // Kurye Kontrolü: Admin değilse ve rolü 'Courier' veya 'Kurye' ise
    const isCourier = useMemo(() => {
        if (!user) return false;
        if (user.userName === 'admin' || user.roles?.includes('Admin')) return false;
        return user.roles?.some(r => r === 'Courier' || r === 'Kurye');
    }, [user]);

    // Menü İçeriği
    const drawerContent = (
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            {/* Drawer Header */}
            <Box sx={{
                display: 'flex', alignItems: 'center', justifyContent: open ? 'space-between' : 'center',
                p: 2, minHeight: 64
            }}>
                {open && (
                    <Typography variant="h6" fontWeight="bold" color="primary">
                        ASİST YAZILIM
                    </Typography>
                )}
                {!isMobile && (
                    <IconButton onClick={toggleDrawer}>
                        {open ? <ChevronLeft /> : <MenuIcon />}
                    </IconButton>
                )}
            </Box>

            <Box sx={{ overflowX: 'hidden', overflowY: 'auto', flex: 1 }}>
                <List>
                    {MENU_ITEMS_CONFIG.map((item) => {
                        // KURYE KISITLAMASI:
                        // Eğer kullanıcı Kurye ise, sadece "Sevkiyat" (veya allowed) menüleri görebilir.
                        // Diğerlerini (Ana Sayfa, Ürünler vs.) görmesin.
                        if (isCourier) {
                            const allowedMenus = ['Sevkiyat'];
                            if (!allowedMenus.includes(item.text)) {
                                return null;
                            }
                        }

                        if (!hasPermission(item.permission)) return null;

                        return (
                            <React.Fragment key={item.text}>
                                <ListItem disablePadding sx={{ display: 'block' }}>
                                    <ListItemButton
                                        component={item.path ? Link : 'div'}
                                        to={item.path ? item.path : undefined}
                                        selected={item.path ? location.pathname === item.path : false}
                                        onClick={() => item.subItems ? handleMenuExpand(item.text) : undefined}
                                        sx={{
                                            minHeight: 48,
                                            justifyContent: open ? 'initial' : 'center',
                                            px: 2.5,
                                        }}
                                    >
                                        <ListItemIcon sx={{
                                            minWidth: 0,
                                            mr: open ? 3 : 'auto',
                                            justifyContent: 'center',
                                            color: location.pathname === item.path ? 'primary.main' : 'inherit'
                                        }}>
                                            {item.icon}
                                        </ListItemIcon>

                                        <ListItemText primary={item.text} sx={{ opacity: open ? 1 : 0 }} />

                                        {item.subItems && open && (
                                            expandedMenus[item.text] ? <ExpandLess /> : <ExpandMore />
                                        )}
                                    </ListItemButton>
                                </ListItem>

                                {item.subItems && (
                                    <Collapse in={expandedMenus[item.text] && open} timeout="auto" unmountOnExit>
                                        <List component="div" disablePadding>
                                            {item.subItems.map((subItem) => {
                                                if (!hasPermission(subItem.permission)) return null;
                                                return (
                                                    <ListItemButton
                                                        key={subItem.text}
                                                        component={Link}
                                                        to={subItem.path}
                                                        selected={location.pathname === subItem.path}
                                                        sx={{ pl: 9, py: 1 }}
                                                    >
                                                        <ListItemText primary={subItem.text} primaryTypographyProps={{ fontSize: '0.9rem' }} />
                                                    </ListItemButton>
                                                );
                                            })}
                                        </List>
                                    </Collapse>
                                )}
                            </React.Fragment>
                        );
                    })}
                </List>
            </Box>
        </Box>
    );

    return (
        <Box sx={{ display: 'flex' }}>
            {/* APP BAR */}
            <AppBar
                position="fixed"
                sx={{
                    zIndex: (theme) => theme.zIndex.drawer + 1,
                    width: isMobile ? '100%' : `calc(100% - ${open ? drawerWidth : collapsedDrawerWidth}px)`,
                    ml: isMobile ? 0 : `${open ? drawerWidth : collapsedDrawerWidth}px`,
                    transition: muiTheme.transitions.create(['width', 'margin'], {
                        easing: muiTheme.transitions.easing.sharp,
                        duration: muiTheme.transitions.duration.leavingScreen,
                    }),
                }}
            >
                <Toolbar>
                    {isMobile && (
                        <IconButton
                            color="inherit"
                            aria-label="open drawer"
                            edge="start"
                            onClick={() => setOpen(!open)}
                            sx={{ mr: 2 }}
                        >
                            <MenuIcon />
                        </IconButton>
                    )}

                    <Typography variant="h6" noWrap component="div" sx={{ flexGrow: 1 }}>
                        Teklif Yönetim Sistemi
                    </Typography>

                    {/* SAĞ ÜST İŞLEVLER */}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {/* Theme Toggle Button - Header'a taşındı */}
                        <Tooltip title={mode === 'light' ? "Karanlık Mod" : "Aydınlık Mod"}>
                            <IconButton onClick={toggleTheme} color="inherit">
                                {mode === 'light' ? <DarkMode /> : <LightMode />}
                            </IconButton>
                        </Tooltip>

                        {user && (
                            <Box sx={{ display: 'flex', alignItems: 'center', ml: 1 }}>
                                <NotificationBell />

                                <Tooltip title="Profilim">
                                    <Box
                                        onClick={() => navigate('/profile')}
                                        sx={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            ml: 2,
                                            mr: 2,
                                            cursor: 'pointer',
                                            '&:hover': { opacity: 0.8 }
                                        }}
                                    >
                                        <AccountCircle sx={{ mr: 1 }} />
                                        <Typography variant="body2" sx={{ display: { xs: 'none', sm: 'block' }, fontWeight: 'medium' }}>
                                            {user.userName}
                                        </Typography>
                                    </Box>
                                </Tooltip>
                                <Button color="inherit" onClick={handleLogout} startIcon={<Logout />}>
                                    Çıkış
                                </Button>
                            </Box>
                        )}
                    </Box>
                </Toolbar>
            </AppBar>

            {/* DRAWER (MENÜ) */}
            <Drawer
                variant={isMobile ? "temporary" : "permanent"}
                open={open}
                onClose={() => setOpen(false)}
                sx={{
                    width: open ? drawerWidth : collapsedDrawerWidth,
                    flexShrink: 0,
                    [`& .MuiDrawer-paper`]: {
                        width: open ? drawerWidth : collapsedDrawerWidth,
                        boxSizing: 'border-box',
                        transition: muiTheme.transitions.create('width', {
                            easing: muiTheme.transitions.easing.sharp,
                            duration: muiTheme.transitions.duration.enteringScreen,
                        }),
                        overflowX: 'hidden'
                    },
                }}
            >
                {drawerContent}
            </Drawer>

            {/* ANA İÇERİK ALANI */}
            <Box component="main" sx={{
                flexGrow: 1,
                p: 3,
                width: { sm: `calc(100% - ${open ? drawerWidth : collapsedDrawerWidth}px)` },
                ml: { sm: `${open ? 0 : 0}px` }, // Margin handled by flex layout naturally if not absolute
                overflowX: 'hidden'
            }}>
                <Toolbar /> {/* AppBar altı boşluk */}
                {children || <Outlet />}
            </Box>
        </Box>
    );
}