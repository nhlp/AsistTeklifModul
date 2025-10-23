// src/layouts/MainLayout.tsx
import React, { useState } from 'react';
import ListAltIcon from '@mui/icons-material/ListAlt';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    AppBar, Box, Toolbar, Typography, Button, CssBaseline, Drawer,
    List, ListItem, ListItemButton, ListItemIcon, ListItemText,
    IconButton, Collapse, Divider, Tooltip
} from '@mui/material';
import {
    Logout, Dashboard, People, ShoppingCart, Menu as MenuIcon,
    ExpandLess, ExpandMore, Person, PersonAdd, Group,
    ShoppingBag, LocalShipping, Assessment, Inventory,
    Settings, AccountCircle, Security, Notifications,
    LightMode, DarkMode,
    Print,
    Money,
    CalendarMonth,
    Approval, Assignment,Description,
    Save
} from '@mui/icons-material';
import { useAuth } from '../auth/AuthContext';
import { useTheme } from '../contexts/ThemeContext'; // YENİ

const drawerWidth = 240;
const collapsedDrawerWidth = 64;

interface SubMenuItem {
    text: string;
    path: string;
    icon?: React.ReactElement;
}

interface MenuItem {
    text: string;
    path?: string;
    icon: React.ReactElement;
    subItems?: SubMenuItem[];
}

export default function MainLayout({ children }: { children: React.ReactNode }) {
    const navigate = useNavigate();
    const location = useLocation();
    const { logout, user } = useAuth();
    const { mode, toggleTheme } = useTheme(); // YENİ

    const [drawerOpen, setDrawerOpen] = useState(true);
    const [expandedMenus, setExpandedMenus] = useState<{ [key: string]: boolean }>({});

    const handleDrawerToggle = () => {
        setDrawerOpen(!drawerOpen);
        // Panel kapandığında tüm alt menüleri kapat
        if (drawerOpen) {
            setExpandedMenus({});
        }
    };

    const handleMenuExpand = (menuText: string) => {
        setExpandedMenus(prev => ({
            ...prev,
            [menuText]: !prev[menuText]
        }));
    };

    const handleLogout = async () => {
        try {
            await logout();
        } finally {
            navigate('/login');
        }
    };

    const menuItems: MenuItem[] = [
             {
            text: 'Audit Loglar',
            path: '/audit-logs',
            icon: <ListAltIcon />
        },
        {
            text: 'Ana Sayfa',
            path: '/',
            icon: <Dashboard />
        },
        {
            text: 'Müşteriler',
            icon: <People />,
            subItems: [
                { text: 'Müşteri Listesi', path: '/customers', icon: <Group /> },
                { text: 'Yeni Müşteri', path: '/customers/create', icon: <PersonAdd /> },
                { text: 'Yeni Müşteri Adayı', path: '/customers/prospects/create', icon: <PersonAdd /> },

                { text: 'Müşteri Profilleri', path: '/customers/profiles', icon: <Person /> },
                { text: 'Müşteri Raporları', path: '/customers/reports', icon: <Assessment /> }
            ]
        },
            {
        text: 'Teklifler',
        icon: <Assignment />, 
         subItems: [
                { text: 'Teklif Listesi',  path: '/quotes', icon: <ShoppingBag /> },
                { text: 'Teklif Oluştur', path: '/orders/new', icon: <ShoppingCart /> },

            ]
       
    },
    {
        text: 'Sözleşmeler',
        icon: <Description />, 
                 subItems: [
                { text: 'Sözleşme Listesi',       path: '/contracts', icon: <ShoppingBag /> },


            ]
   
    },
        {
            text: 'Siparişler',
            icon: <ShoppingCart />,
            subItems: [
                { text: 'Sipariş Listesi', path: '/orders', icon: <ShoppingBag /> },
                { text: 'Sipariş Oluştur', path: '/orders/new', icon: <ShoppingCart /> },
                { text: 'Sipariş Yazdır', path: '/orders/new', icon: <Print /> },
                { text: 'Sipariş Raporları', path: '/orders/reports', icon: <Assessment /> },
                { text: 'Kargo Takibi', path: '/orders/shipping', icon: <LocalShipping /> }
            ]
        },
        {
            text: 'Tahsilat',
            icon: <Inventory />,
            subItems: [
                { text: 'Ödeme Al', path: '/inventory/products', icon: <Money /> },
                { text: 'Ödeme Listesi', path: '/inventory/stock', icon: <CalendarMonth /> },
                { text: 'Ödeme Onayla', path: '/inventory/categories', icon: <Save /> }
            ]
        },
        {
            text: 'Kullanıcı',
            icon: <Settings />,
            subItems: [
                { text: 'Kullanıcı Oluştur', path: '/settings/user', icon: <AccountCircle /> },
                { text: 'Yetki', path: '/settings/security', icon: <Security /> },
            ]
        }
    ];

    const isMenuItemActive = (item: MenuItem): boolean => {
        if (item.path) {
            return location.pathname === item.path;
        }
        if (item.subItems) {
            return item.subItems.some(subItem => location.pathname === subItem.path);
        }
        return false;
    };

    const isSubMenuItemActive = (path: string): boolean => {
        return location.pathname === path;
    };

    return (
        <Box sx={{ display: 'flex' }}>
            <AppBar
                position="fixed"
                sx={{
                    zIndex: (theme) => theme.zIndex.drawer + 1,
                    ml: drawerOpen ? `${drawerWidth}px` : `${collapsedDrawerWidth}px`,
                    width: drawerOpen
                        ? `calc(100% - ${drawerWidth}px)`
                        : `calc(100% - ${collapsedDrawerWidth}px)`,
                    transition: (theme) => theme.transitions.create(['width', 'margin'], {
                        easing: theme.transitions.easing.sharp,
                        duration: theme.transitions.duration.leavingScreen,
                    })
                }}
            >
                <Toolbar>
                    <IconButton
                        color="inherit"
                        aria-label="toggle drawer"
                        onClick={handleDrawerToggle}
                        edge="start"
                        sx={{ mr: 2 }}
                    >
                        <MenuIcon />
                    </IconButton>

                    <Typography variant="h6" sx={{ flexGrow: 1 }}>
                        Renev Yönetim Paneli
                    </Typography>

                    {user && (
                        <Box sx={{ textAlign: 'right', mr: 2 }}>
                            <Typography variant="subtitle1" sx={{ lineHeight: 1.2 }}>
                                {user.userName}
                            </Typography>
                            <Typography variant="caption" sx={{ color: 'rgba(255, 255, 255, 0.7)', textTransform: 'capitalize' }}>
                                {user.roles?.join(', ')}
                            </Typography>
                        </Box>
                    )}
                    <Button color="inherit" startIcon={<Logout />} onClick={handleLogout}>
                        Çıkış Yap
                    </Button>
                </Toolbar>
            </AppBar>

            <Drawer
                variant="permanent"
                open={drawerOpen}
                sx={{
                    width: drawerOpen ? drawerWidth : collapsedDrawerWidth,
                    flexShrink: 0,
                    whiteSpace: 'nowrap',
                    boxSizing: 'border-box',
                    [`& .MuiDrawer-paper`]: {
                        width: drawerOpen ? drawerWidth : collapsedDrawerWidth,
                        boxSizing: 'border-box',
                        overflowX: 'hidden',
                        transition: (theme) => theme.transitions.create('width', {
                            easing: theme.transitions.easing.sharp,
                            duration: theme.transitions.duration.enteringScreen,
                        })
                    }
                }}
            >
                {/* Sol üst köşeye Dark/Light Mode Toggle Butonu */}
                <Box sx={{
                    height: 64, // Toolbar yüksekliği kadar
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: drawerOpen ? 'flex-end' : 'center',
                    px: drawerOpen ? 2 : 1,
                    borderBottom: '1px solid',
                    borderColor: 'divider'
                }}>
                    <Tooltip title={mode === 'light' ? 'Karanlık Moda Geç' : 'Açık Moda Geç'}>
                        <IconButton
                            onClick={toggleTheme}
                            size="small"
                            sx={{
                                transition: 'all 0.3s ease-in-out',
                                '&:hover': {
                                    transform: 'rotate(180deg)'
                                }
                            }}
                        >
                            {mode === 'light' ? <DarkMode /> : <LightMode />}
                        </IconButton>
                    </Tooltip>
                </Box>
                <Box sx={{ overflow: 'auto' }}>
                    <List>
                        {menuItems.map((item) => (
                            <React.Fragment key={item.text}>
                                <ListItem disablePadding>

                                    <ListItemButton
                                        selected={isMenuItemActive(item)}
                                        onClick={() => {
                                            if (item.path) {
                                                navigate(item.path);
                                            } else if (item.subItems && drawerOpen) {
                                                handleMenuExpand(item.text);
                                            } else if (item.subItems && !drawerOpen) {
                                                // Panel kapalıysa önce paneli aç
                                                setDrawerOpen(true);
                                                setTimeout(() => {
                                                    handleMenuExpand(item.text);
                                                }, 200);
                                            }
                                        }}
                                        sx={{
                                            minHeight: 48,
                                            justifyContent: drawerOpen ? 'initial' : 'center',
                                            px: 2.5,
                                        }}
                                    >
                                        <ListItemIcon
                                            sx={{
                                                minWidth: 0,
                                                mr: drawerOpen ? 3 : 'auto',
                                                justifyContent: 'center',
                                            }}
                                        >
                                            {item.icon}
                                        </ListItemIcon>
                                        <ListItemText
                                            primary={item.text}
                                            sx={{ opacity: drawerOpen ? 1 : 0 }}
                                        />
                                        {item.subItems && drawerOpen && (
                                            expandedMenus[item.text] ? <ExpandLess /> : <ExpandMore />
                                        )}
                                    </ListItemButton>
                                </ListItem>

                                {item.subItems && drawerOpen && (
                                    <Collapse in={expandedMenus[item.text]} timeout="auto" unmountOnExit>
                                        <List component="div" disablePadding>
                                            {item.subItems.map((subItem) => (
                                                <ListItemButton
                                                    key={subItem.text}
                                                    selected={isSubMenuItemActive(subItem.path)}
                                                    onClick={() => navigate(subItem.path)}
                                                    sx={{ pl: 4 }}
                                                >
                                                    <ListItemIcon sx={{ minWidth: 40 }}>
                                                        {subItem.icon}
                                                    </ListItemIcon>
                                                    <ListItemText primary={subItem.text} />
                                                </ListItemButton>
                                            ))}
                                        </List>
                                    </Collapse>
                                )}
                            </React.Fragment>
                        ))}
                    </List>
                </Box>
            </Drawer>

            <Box
                component="main"
                sx={{
                    flexGrow: 1,
                    p: 3,
                    transition: (theme) => theme.transitions.create('margin', {
                        easing: theme.transitions.easing.sharp,
                        duration: theme.transitions.duration.leavingScreen,
                    })
                }}
            >
                <Toolbar />
                {children}
            </Box>
        </Box>
    );
}