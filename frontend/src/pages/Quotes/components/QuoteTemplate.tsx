import React from 'react';
import { Box, Typography, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Divider } from '@mui/material';

interface ExtraDiscount {
    name: string;
    type: 'percent' | 'amount';
    value: number;
}

interface QuoteTemplateProps {
    customer: any;
    items: any[];
    totals: {
        listTotal: number;
        extraDiscountResults: Array<{ amount: number; afterTotal: number }>;
        finalTotal: number;
    };
    versionName: string;
    extraDiscounts: ExtraDiscount[];
}

const QuoteTemplate: React.FC<QuoteTemplateProps> = ({
    customer,
    items,
    totals,
    versionName,
    extraDiscounts,
}) => {
    const today = new Date().toLocaleDateString('tr-TR');

    return (
        <Box sx={{ p: 6, bgcolor: 'white', color: 'black', minHeight: '29.7cm', width: '21cm', margin: '0 auto', boxShadow: 'none' }}>
            {/* Header / Logo Section */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 4, alignItems: 'flex-start' }}>
                <Box>
                    <Typography variant="h5" fontWeight="bold" color="primary">ASİST YAZILIM AŞ.</Typography>
                    <Typography variant="caption" display="block">Nebim Çözüm Ortağı</Typography>
                </Box>
                <Box sx={{ textAlign: 'right' }}>
                    <Typography variant="body2">{today}</Typography>
                </Box>
            </Box>

            {/* Letter Content */}
            <Box sx={{ mb: 4 }}>
                <Typography variant="h6" fontWeight="bold" sx={{ mb: 1 }}>{customer?.currAccDescription || 'Sayın Yetkili'}</Typography>
                <Typography variant="subtitle1" fontWeight="bold" gutterBottom>Nebim V3 Lisans, Uyarlama, Bakım ve Destek Teklifi</Typography>

                <Typography variant="body2" sx={{ mt: 2, textAlign: 'justify', lineHeight: 1.6 }}>
                    Sayın Yetkili,
                </Typography>
                <Typography variant="body2" sx={{ mt: 1, textAlign: 'justify', lineHeight: 1.6 }}>
                    Sizinle gerçekleştirdiğimiz görüşmeler neticesinde <strong>{customer?.currAccDescription}</strong> "Nebim V3"
                    çözümünü sunma fırsatının tanınmış olmasından dolayı büyük bir memnuniyet duymaktayız.
                </Typography>
                <Typography variant="body2" sx={{ mt: 1, textAlign: 'justify', lineHeight: 1.6 }}>
                    {customer?.currAccDescription} için önerdiğimiz Nebim V3 yazılımı ile ilgili lisans ve proje
                    çalışmalarının kapsamını ve bedelini içeren teklifimizi ekte ilgi ve değerlendirmenize sunuyoruz. Gereksinim
                    duyacağınız ilave bilgileri memnuniyetle sağlayacağımızı belirtir ve teklif ile ilgili sorularınız için iletişime
                    geçmenizi rica ederiz.
                </Typography>
                <Typography variant="body2" sx={{ mt: 1, textAlign: 'justify', lineHeight: 1.6 }}>
                    Nebim Çözüm Ortağı Asist Yazılım' a göstermiş olduğunuz güvene teşekkür ederiz.
                </Typography>

                <Box sx={{ mt: 3 }}>
                    <Typography variant="body2" fontWeight="bold">Saygılarımızla,</Typography>
                    <Typography variant="body2">Yeşim Cengiz</Typography>
                    <Typography variant="body2">Satış ve Pazarlama Müdürü</Typography>
                </Box>
            </Box>

            <Divider sx={{ my: 4 }} />

            {/* Proposal Details Title */}
            <Typography variant="h6" fontWeight="bold" align="center" gutterBottom>
                {customer?.currAccDescription} için Nebim V3 Teklifi
            </Typography>
            <Box sx={{ ml: 4, mb: 4 }}>
                <Typography variant="body2">• Lisans ve Uyarlama Projesi</Typography>
                <Typography variant="body2">• NebimExtra (Versiyon Güncelleme ve Destek Anlaşması)</Typography>
            </Box>

            {/* 1. Lisans ve Uyarlama Section */}
            <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 1 }}>1. Lisans ve Uyarlama Projesi</Typography>
            <Typography variant="body2" sx={{ mb: 2, fontSize: '0.8rem', fontStyle: 'italic' }}>
                Aşağıda, Nebim Asist Yazılım'ın {customer?.currAccDescription} için önerdiği yazılım lisansının kapsamı, bu
                kapsamdaki lisansların kullanım hakkının ve ilgili uyarlama projesi hizmetlerinin, Nebim 'in "{versionName}" fiyat listesine göre bedelleri ve Nebim 'in {customer?.currAccDescription} 'ye özel
                olarak bu teklifte sunduğu indirim uygulanmış bedelleri belirtilmiştir.
            </Typography>

            {/* Table */}
            <TableContainer component={Box} sx={{ mb: 4 }}>
                <Table size="small" sx={{ border: '1px solid #ddd' }}>
                    <TableHead>
                        <TableRow sx={{ bgcolor: '#f5f5f5' }}>
                            <TableCell sx={{ fontWeight: 'bold', border: '1px solid #ddd' }}>Açıklama</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 'bold', border: '1px solid #ddd' }}>Birim Fiyatı</TableCell>
                            <TableCell align="center" sx={{ fontWeight: 'bold', border: '1px solid #ddd' }}>Adet</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 'bold', border: '1px solid #ddd' }}>Fiyat</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {items.map((item, index) => (
                            <TableRow key={index}>
                                <TableCell sx={{ border: '1px solid #ddd', py: 0.5 }}>{item.itemName}</TableCell>
                                <TableCell align="right" sx={{ border: '1px solid #ddd', py: 0.5 }}>
                                    {item.unitPrice > 0 ? `${item.unitPrice.toLocaleString('tr-TR')} TL` : '-'}
                                </TableCell>
                                <TableCell align="center" sx={{ border: '1px solid #ddd', py: 0.5 }}>{item.qty}</TableCell>
                                <TableCell align="right" sx={{ border: '1px solid #ddd', py: 0.5 }}>{item.total.toLocaleString('tr-TR')} TL</TableCell>
                            </TableRow>
                        ))}

                        {/* Liste Toplamı */}
                        <TableRow>
                            <TableCell colSpan={3} align="right" sx={{ fontWeight: 'bold', border: '1px solid #ddd' }}>Liste fiyatına göre toplam bedel:</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 'bold', border: '1px solid #ddd' }}>{totals.listTotal.toLocaleString('tr-TR')} TL</TableCell>
                        </TableRow>

                        {/* Dinamik indirim satırları */}
                        {extraDiscounts.map((discount, index) => {
                            const result = totals.extraDiscountResults[index];
                            if (!result || result.amount <= 0) return null;
                            return (
                                <TableRow key={index}>
                                    <TableCell colSpan={3} align="right" sx={{ border: '1px solid #ddd' }}>
                                        {discount.name}{discount.type === 'percent' ? ` (%${discount.value})` : ''}:
                                    </TableCell>
                                    <TableCell align="right" sx={{ border: '1px solid #ddd', color: 'error.main' }}>
                                        -{result.amount.toLocaleString('tr-TR')} TL
                                    </TableCell>
                                </TableRow>
                            );
                        })}

                        {/* Özel İndirimli Teklif Bedeli */}
                        <TableRow sx={{ bgcolor: 'primary.light', color: 'white' }}>
                            <TableCell colSpan={3} align="right" sx={{ fontWeight: 'bold', border: '1px solid #ddd', color: 'inherit' }}>Özel İndirimli Teklif Bedeli:</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 'bold', border: '1px solid #ddd', fontSize: '1.1rem', color: 'inherit' }}>
                                {totals.finalTotal.toLocaleString('tr-TR')} TL
                            </TableCell>
                        </TableRow>
                    </TableBody>
                </Table>
            </TableContainer>

            {/* Footer / Contact */}
            <Box sx={{ mt: 'auto', pt: 4, borderTop: '1px solid #eee', fontSize: '0.7rem', color: 'text.secondary' }}>
                <Typography variant="caption" display="block" align="center">
                    İstanbul Ofis: Mimar Sinan Mah. Çavuşbaşı Cad. Özge Sok. Zin-D İş Merkezi No:14 Çekmeköy – İSTANBUL
                </Typography>
                <Typography variant="caption" display="block" align="center">
                    Tel: 0850 767 2 767 / info@asistyazilim.com.tr / www.asistyazilim.com.tr
                </Typography>
            </Box>
        </Box>
    );
};

export default QuoteTemplate;
