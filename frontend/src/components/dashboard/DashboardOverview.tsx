import { useEffect, useState } from 'react';
import { Box, Skeleton, Typography, useTheme } from '@mui/material';
import {
    RequestQuote, PersonAddAlt1, HourglassTop, Payments, TrendingUp
} from '@mui/icons-material';
import { dashboardApi } from '../../api/dashboardApi';
import type { DashboardSummaryDto } from '../../api/dashboardApi';
import StatTile from './StatTile';
import ColumnChart from './ColumnChart';
import HBarList from './HBarList';

const compactTry = new Intl.NumberFormat('tr-TR', { notation: 'compact', maximumFractionDigits: 1 });
const formatTry = (v: number) => `₺${compactTry.format(v)}`;

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
    const theme = useTheme();
    return (
        <Box sx={{
            p: 2.5,
            borderRadius: 3,
            border: `1px solid ${theme.palette.divider}`,
            backgroundColor: theme.palette.background.paper,
            minWidth: 0,
        }}>
            <Typography variant="subtitle2" fontWeight={600} color="text.primary" sx={{ mb: 2 }}>
                {title}
            </Typography>
            {children}
        </Box>
    );
}

export default function DashboardOverview() {
    const theme = useTheme();
    const dark = theme.palette.mode === 'dark';

    // Doğrulanmış görselleştirme paleti — slot 1 (mavi) ve slot 2 (yeşil)
    const seriesBlue = dark ? '#3987e5' : '#2a78d6';
    const seriesGreen = '#008300';

    const [data, setData] = useState<DashboardSummaryDto | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    useEffect(() => {
        let cancelled = false;
        dashboardApi.getSummary(6)
            .then(d => { if (!cancelled) setData(d); })
            .catch(() => { if (!cancelled) setError(true); })
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, []);

    if (loading) {
        return (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(5, 1fr)' }, gap: 2 }}>
                {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} variant="rounded" height={100} sx={{ borderRadius: 3 }} />
                ))}
                <Skeleton variant="rounded" height={300} sx={{ borderRadius: 3, gridColumn: { xs: 'span 2', md: 'span 3' } }} />
                <Skeleton variant="rounded" height={300} sx={{ borderRadius: 3, gridColumn: { xs: 'span 2', md: 'span 2' } }} />
            </Box>
        );
    }

    if (error || !data) {
        return (
            <Typography variant="body2" color="text.secondary">
                Özet veriler yüklenemedi.
            </Typography>
        );
    }

    const { kpis, monthlyTrend, statusDistribution, topCustomers } = data;
    const labels = monthlyTrend.map(m => m.label);

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* KPI satırı */}
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)', md: 'repeat(5, 1fr)' }, gap: 2 }}>
                <StatTile
                    label="Bu Ay Teklif"
                    value={kpis.quotesThisMonth.toLocaleString('tr-TR')}
                    delta={kpis.quotesThisMonth - kpis.quotesPrevMonth}
                    icon={<RequestQuote />}
                    iconColor={seriesBlue}
                />
                <StatTile
                    label="Bu Ay Yeni Müşteri"
                    value={kpis.newCustomersThisMonth.toLocaleString('tr-TR')}
                    delta={kpis.newCustomersThisMonth - kpis.newCustomersPrevMonth}
                    icon={<PersonAddAlt1 />}
                    iconColor={seriesGreen}
                />
                <StatTile
                    label="Onay Bekleyen Teklif"
                    value={kpis.pendingApprovalCount.toLocaleString('tr-TR')}
                    subText="şu an onay sürecinde"
                    icon={<HourglassTop />}
                    iconColor="#eda100"
                />
                <StatTile
                    label="Bu Ay Teklif Tutarı"
                    value={formatTry(kpis.quoteAmountThisMonth)}
                    delta={kpis.quoteAmountThisMonth - kpis.quoteAmountPrevMonth}
                    deltaFormatter={v => formatTry(Math.abs(v))}
                    icon={<Payments />}
                    iconColor={seriesBlue}
                />
                <StatTile
                    label="Sözleşmeye Dönüşüm"
                    value={`%${kpis.conversionRatePercent.toLocaleString('tr-TR')}`}
                    subText="son 6 ayın teklifleri"
                    icon={<TrendingUp />}
                    iconColor={seriesGreen}
                />
            </Box>

            {/* Grafikler */}
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '3fr 2fr' }, gap: 2 }}>
                <ChartCard title="Aylık Teklif ve Yeni Müşteri Sayısı">
                    <ColumnChart
                        labels={labels}
                        series={[
                            { name: 'Teklif', color: seriesBlue, values: monthlyTrend.map(m => m.quoteCount) },
                            { name: 'Yeni Müşteri', color: seriesGreen, values: monthlyTrend.map(m => m.newCustomerCount) },
                        ]}
                    />
                </ChartCard>

                <ChartCard title="Teklif Durum Dağılımı">
                    <HBarList
                        items={statusDistribution.map(s => ({ label: s.statusName, value: s.count }))}
                        color={seriesBlue}
                    />
                </ChartCard>

                <ChartCard title="Aylık Teklif Tutarı">
                    <ColumnChart
                        labels={labels}
                        series={[{ name: 'Teklif Tutarı', color: seriesBlue, values: monthlyTrend.map(m => m.quoteAmount) }]}
                        valueFormatter={formatTry}
                    />
                </ChartCard>

                <ChartCard title="En Çok Teklif Verilen Müşteriler (Son 6 Ay)">
                    {topCustomers.length === 0 ? (
                        <Typography variant="body2" color="text.secondary">Henüz teklif verisi yok.</Typography>
                    ) : (
                        <HBarList
                            items={topCustomers.map(c => ({
                                label: c.customerName || c.customerCode,
                                value: c.totalAmount,
                                secondary: `${c.quoteCount} teklif`,
                            }))}
                            color={seriesBlue}
                            valueFormatter={formatTry}
                        />
                    )}
                </ChartCard>
            </Box>
        </Box>
    );
}
