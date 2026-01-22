import React from 'react';
import { Card, CardActionArea, Typography, Box, Fade } from '@mui/material';
import {
    PeopleAlt, PersonAdd, Receipt, AddShoppingCart, Payment,
    CheckCircle, Print, MonetizationOn, ListAlt, Inventory, VerifiedUser, Search,
    LocalShipping, AccountBalance, CreditCard, Article, Assessment, Assignment
} from '@mui/icons-material';
import { Link as RouterLink } from 'react-router-dom';

// Senin orijinal renk paletin
const colorPalette = [
    { gradient: 'linear-gradient(135deg, #f15c05ff 0%, #f0b7a2ff 100%)', shadow: '#6366f140' },
    { gradient: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)', shadow: '#6366f140' },
    { gradient: 'linear-gradient(135deg, #ec4899 0%, #f97316 100%)', shadow: '#ec489940' },
    { gradient: 'linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)', shadow: '#06b6d440' },
    { gradient: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', shadow: '#10b98140' },
    { gradient: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', shadow: '#f59e0b40' },
    { gradient: 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)', shadow: '#8b5cf640' },
    { gradient: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)', shadow: '#ef444440' },
    { gradient: 'linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)', shadow: '#06b6d440' },
    { gradient: 'linear-gradient(135deg, #84cc16 0%, #65a30d 100%)', shadow: '#84cc1640' },
    { gradient: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)', shadow: '#6366f140' },
    { gradient: 'linear-gradient(135deg, #14b8a6 0%, #0d9488 100%)', shadow: '#14b8a640' },
    { gradient: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', shadow: '#f9731640' },
    { gradient: 'linear-gradient(135deg, #a855f7 0%, #9333ea 100%)', shadow: '#a855f740' },
    { gradient: 'linear-gradient(135deg, #64748b 0%, #475569 100%)', shadow: '#64748b40' },
];

const menuItems = [
    { text: 'Müşteri Adayı Oluştur', icon: <PersonAdd sx={{ fontSize: 32 }} />, path: '/customers/prospects/create' },
    { text: 'Müşteri Oluştur', icon: <PersonAdd sx={{ fontSize: 32 }} />, path: '/customers/create' },
    { text: 'Müşteri Listesi', icon: <PeopleAlt sx={{ fontSize: 32 }} />, path: '/customers' },

    { text: 'Ürün Arama', icon: <Search sx={{ fontSize: 32 }} />, path: '/products' },

    { text: 'Teklif Oluştur', icon: <Print sx={{ fontSize: 32 }} />, path: '/quotes/new' },
    { text: 'Teklif Listesi', icon: <Payment sx={{ fontSize: 32 }} />, path: '/quotes' },
    { text: 'Sözleşme Listesi', icon: <ListAlt sx={{ fontSize: 32 }} />, path: '/contracts' },

    { text: 'Sipariş Oluştur', icon: <AddShoppingCart sx={{ fontSize: 32 }} />, path: '/orders/new' },
    { text: 'Sipariş Listesi', icon: <ListAlt sx={{ fontSize: 32 }} />, path: '/orders' },

    { text: 'İrsaliye Oluştur', icon: <LocalShipping sx={{ fontSize: 32 }} />, path: '/waybills/create' },
    { text: 'İrsaliye Listesi', icon: <ListAlt sx={{ fontSize: 32 }} />, path: '/waybills/all' },
    { text: 'Toptan İrsaliye Oluştur', icon: <LocalShipping sx={{ fontSize: 32 }} />, path: '/waybills/wholesale/create' },
    { text: 'Toptan İrsaliye Listesi', icon: <Inventory sx={{ fontSize: 32 }} />, path: '/waybills/wholesale' },

    { text: 'Sevkiyat Yönetimi', icon: <Assignment sx={{ fontSize: 32 }} />, path: '/delivery/admin' },
    { text: 'Kurye Ekranı', icon: <LocalShipping sx={{ fontSize: 32 }} />, path: '/courier' },

    { text: 'Finans Paneli', icon: <AccountBalance sx={{ fontSize: 32 }} />, path: '/finance' },
    { text: 'Ödeme Girişi', icon: <CreditCard sx={{ fontSize: 32 }} />, path: '/finance/payments/new' },
    { text: 'Ödeme Listesi', icon: <ListAlt sx={{ fontSize: 32 }} />, path: '/finance/payments' },
    { text: 'Finansal Raporlar', icon: <Assessment sx={{ fontSize: 32 }} />, path: '/finance/reports' },

    { text: 'Audit Loglar', icon: <Article sx={{ fontSize: 32 }} />, path: '/audit-logs' },
    { text: 'Kullanıcı Yönetimi', icon: <PersonAdd sx={{ fontSize: 32 }} />, path: '/settings/users' },
    { text: 'Rol Yönetimi', icon: <VerifiedUser sx={{ fontSize: 32 }} />, path: '/settings/roles' },
];

export default function DashboardPage() {
    return (
        <Box sx={{
            minHeight: '100vh',
            // background: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)', // Layout arkaplanı zaten var, burayı silebiliriz ama senin isteğinle kalsın.
            p: 3
        }}>


            <Box
                sx={{
                    display: 'grid',
                    gridTemplateColumns: {
                        xs: '1fr',
                        sm: 'repeat(2, 1fr)',
                        md: 'repeat(3, 1fr)',
                        lg: 'repeat(4, 1fr)',
                        xl: 'repeat(5, 1fr)',
                    },
                    gap: 3,
                    maxWidth: '1600px',
                    mx: 'auto',
                    gridAutoRows: 'minmax(120px, auto)',
                }}
            >
                {menuItems.map((item, index) => {
                    const colors = colorPalette[index % colorPalette.length];

                    const cardContent = (
                        <CardActionArea
                            sx={{
                                height: '100%',
                                minHeight: '120px',
                                position: 'relative',
                                zIndex: 2,
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'center',
                                alignItems: 'center',
                                p: 2.5,
                                color: 'white'
                            }}
                        >
                            <Box
                                sx={{
                                    mb: 1.5,
                                    p: 1.5,
                                    borderRadius: '50%',
                                    background: 'rgba(255,255,255,0.2)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    transition: 'transform 0.3s ease',
                                    '&:hover': { transform: 'scale(1.1)' }
                                }}
                            >
                                {item.icon}
                            </Box>
                            <Typography
                                variant="subtitle1"
                                sx={{
                                    fontWeight: 600,
                                    textAlign: 'center',
                                    textShadow: '0 2px 4px rgba(0,0,0,0.3)',
                                }}
                            >
                                {item.text}
                            </Typography>
                        </CardActionArea>
                    );

                    return (
                        <Fade in timeout={500} key={index}>
                            <Card
                                elevation={0}
                                sx={{
                                    borderRadius: 3,
                                    background: colors.gradient,
                                    position: 'relative',
                                    overflow: 'hidden',
                                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                                    cursor: 'pointer',
                                    border: '1px solid rgba(255,255,255,0.2)',
                                    '&:hover': {
                                        transform: 'translateY(-4px)',
                                        boxShadow: `0 12px 24px ${colors.shadow}`,
                                    },
                                    '&:before': {
                                        content: '""',
                                        position: 'absolute',
                                        top: 0, left: 0, right: 0, bottom: 0,
                                        background: 'rgba(255,255,255,0.15)',
                                        backdropFilter: 'blur(20px)',
                                        zIndex: 1
                                    }
                                }}
                            >
                                {item.path ? (
                                    <RouterLink to={item.path} style={{ textDecoration: 'none', height: '100%' }}>
                                        {cardContent}
                                    </RouterLink>
                                ) : (
                                    cardContent
                                )}
                                {/* Dekoratif top */}
                                <Box sx={{
                                    position: 'absolute', top: -10, right: -10, width: 40, height: 40,
                                    background: 'rgba(255,255,255,0.1)', borderRadius: '50%', zIndex: 1
                                }} />
                            </Card>
                        </Fade>
                    );
                })}
            </Box>

            <Box sx={{ mt: 6, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">
                    Renev Yönetim Sistemi - Toplam {menuItems.length} İşlem
                </Typography>
            </Box>
        </Box>
    );
}