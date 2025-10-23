import { Card, CardActionArea, CardContent, Typography, Box } from '@mui/material';
import {
    PeopleAlt,
    PersonAdd,
    Receipt,
    AddShoppingCart,
    Payment,
    CheckCircle,
    Print,
    MonetizationOn,
    ListAlt,
    Inventory,
    VerifiedUser,
     Search, 

} from '@mui/icons-material';
import { Link as RouterLink } from 'react-router-dom';
// Harmonik renk paleti - Material Design 3 inspired
const colorPalette = [
    { gradient: 'linear-gradient(135deg, #f15c05ff 0%, #f0b7a2ff 100%)', shadow: '#6366f140' }, // İndigo-Violet

    { gradient: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)', shadow: '#6366f140' }, // İndigo-Violet
    { gradient: 'linear-gradient(135deg, #ec4899 0%, #f97316 100%)', shadow: '#ec489940' }, // Pink-Orange
    { gradient: 'linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)', shadow: '#06b6d440' }, // Cyan-Blue
    { gradient: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', shadow: '#10b98140' }, // Emerald
    { gradient: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', shadow: '#f59e0b40' }, // Amber
    { gradient: 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)', shadow: '#8b5cf640' }, // Violet
    { gradient: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)', shadow: '#ef444440' }, // Red
    { gradient: 'linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)', shadow: '#06b6d440' }, // Cyan
    { gradient: 'linear-gradient(135deg, #84cc16 0%, #65a30d 100%)', shadow: '#84cc1640' }, // Lime
    { gradient: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)', shadow: '#6366f140' }, // Indigo
    { gradient: 'linear-gradient(135deg, #14b8a6 0%, #0d9488 100%)', shadow: '#14b8a640' }, // Teal
    { gradient: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', shadow: '#f9731640' }, // Orange
    { gradient: 'linear-gradient(135deg, #a855f7 0%, #9333ea 100%)', shadow: '#a855f740' }, // Purple
    { gradient: 'linear-gradient(135deg, #64748b 0%, #475569 100%)', shadow: '#64748b40' }, // Slate
    { gradient: 'linear-gradient(135deg, #64748b 0%, #475569 100%)', shadow: '#64748b40' }, // Slate

];

const menuItems = [
    { text: 'Müşteri Adayı Oluştur', icon: <PersonAdd sx={{ fontSize: 40 }} />, path: '/customers/prospects/create' },
    { text: 'Müşteri Oluştur', icon: <PersonAdd sx={{ fontSize: 40 }} />, path: '/customers/create' },
    { text: 'Müşteri Listesi', icon: <PeopleAlt sx={{ fontSize: 40 }} />, path: '/customers' },
    { text: 'Müşteri Ekstresi', icon: <Receipt sx={{ fontSize: 40 }} /> },
    { text: 'Ürün Arama', icon: <Search sx={{ fontSize: 40 }} />, path: '/products' },
    { text: 'Teklif Oluştur', icon: <Print sx={{ fontSize: 40 }} />,path: '/quotes/new' },
    { text: 'Teklif Listesi', icon: <Payment sx={{ fontSize: 40 }} /> ,path:'/quotes'},
    { text: 'Sözleşme Listesi', icon: <ListAlt sx={{ fontSize: 40 }} />,path: '/contracts' },

    { text: 'Sipariş Oluştur', icon: <AddShoppingCart sx={{ fontSize: 40 }} />,path: '/orders/new'  },
    { text: 'Sipariş Listesi', icon: <ListAlt sx={{ fontSize: 40 }} />,path: '/orders'  },

    { text: 'Ödeme Onayla', icon: <MonetizationOn sx={{ fontSize: 40 }} /> },

    { text: 'Onaylanan Ödemeler', icon: <VerifiedUser sx={{ fontSize: 40 }} /> },
    { text: 'Sayım', icon: <Inventory sx={{ fontSize: 40 }} /> },
    { text: 'Kullanıcı Oluştur', icon: <PersonAdd sx={{ fontSize: 40 }} /> },
    { text: 'Yetki', icon: <VerifiedUser sx={{ fontSize: 40 }} /> },
];



export default function DashboardPage() {
    return (
        <Box sx={{
            minHeight: '100vh',
            background: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)',
            p: 3
        }}>
            {/* Başlık */}
            <Box sx={{ mb: 4, textAlign: 'center' }}>



                <Typography variant="h6" color="text.secondary" sx={{ fontWeight: 300 }}>
                    İşlemlerinizi seçin ve başlayın
                </Typography>
            </Box>

            {/* Dinamik Grid Container */}
            <Box
                sx={{
                    display: 'grid',
                    gridTemplateColumns: {
                        xs: '1fr', // 1 sütun (mobile)
                        sm: 'repeat(2, 1fr)', // 2 sütun (tablet)
                        md: 'repeat(3, 1fr)', // 3 sütun (laptop) 
                        lg: 'repeat(4, 1fr)', // 4 sütun (desktop)
                        xl: 'repeat(5, 1fr)', // 5 sütun (large desktop)
                    },
                    gap: 3,
                    maxWidth: '1600px',
                    mx: 'auto',
                    // Grid öğelerinin otomatik boyutlandırması
                    gridAutoRows: 'minmax(160px, auto)',
                }}
            >
                {menuItems.map((item, index) => {
                    const colors = colorPalette[index % colorPalette.length];
                    // Kartın içeriğini bir değişkene alalım
                    const cardContent = (<CardActionArea
                        sx={{
                            height: '100%',
                            minHeight: '160px',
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
                        {/* İkon container */}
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
                                '&:hover': {
                                    transform: 'scale(1.1)'
                                }
                            }}
                        >
                            {item.icon}
                        </Box>

                        {/* Metin */}
                        <Typography
                            variant="subtitle1"
                            sx={{
                                fontWeight: 600,
                                textAlign: 'center',
                                fontSize: {
                                    xs: '0.875rem',
                                    sm: '0.9rem',
                                    md: '1rem'
                                },
                                lineHeight: 1.2,
                                textShadow: '0 2px 4px rgba(0,0,0,0.3)',
                                // Uzun metinler için
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden'
                            }}
                        >
                            {item.text}
                        </Typography>
                    </CardActionArea>
                    );
                    return (
                        <Card
                            key={index}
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
                                // Glassmorphism efekti
                                '&:before': {
                                    content: '""',
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    right: 0,
                                    bottom: 0,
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


                            {/* Dekoratif elementler */}
                            <Box
                                sx={{
                                    position: 'absolute',
                                    top: -10,
                                    right: -10,
                                    width: 40,
                                    height: 40,
                                    background: 'rgba(255,255,255,0.1)',
                                    borderRadius: '50%',
                                    zIndex: 1
                                }}
                            />
                        </Card>
                    );
                })}
            </Box>

            {/* Alt bilgi */}
            <Box sx={{ mt: 6, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">
                    Renev Yönetim Sistemi - Toplam {menuItems.length} İşlem
                </Typography>
            </Box>
        </Box>
    );
}