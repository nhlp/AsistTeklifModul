import { Box, Tooltip, Typography, useTheme } from '@mui/material';

export interface ChartSeries {
    name: string;
    color: string;
    values: number[];
}

interface ColumnChartProps {
    labels: string[];
    series: ChartSeries[];
    height?: number;
    valueFormatter?: (v: number) => string;
}

/** Eksende temiz görünecek üst sınır: 1/2/2.5/5 × 10^n */
function niceMax(max: number): number {
    if (max <= 0) return 4;
    const pow = Math.pow(10, Math.floor(Math.log10(max)));
    const n = max / pow;
    const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    return nice * pow;
}

const GRID_DIVISIONS = 4;

export default function ColumnChart({ labels, series, height = 220, valueFormatter }: ColumnChartProps) {
    const theme = useTheme();
    const dark = theme.palette.mode === 'dark';

    const gridColor = dark ? '#2c2c2a' : '#e1e0d9';
    const baselineColor = dark ? '#383835' : '#c3c2b7';
    const mutedColor = '#898781';

    const format = valueFormatter ?? ((v: number) => v.toLocaleString('tr-TR'));

    const rawMax = Math.max(...series.flatMap(s => s.values), 0);
    const max = niceMax(rawMax);
    const ticks = Array.from({ length: GRID_DIVISIONS + 1 }, (_, i) => (max / GRID_DIVISIONS) * i);

    return (
        <Box>
            {series.length > 1 && (
                <Box sx={{ display: 'flex', gap: 2, mb: 1.5, flexWrap: 'wrap' }}>
                    {series.map(s => (
                        <Box key={s.name} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                            <Box sx={{ width: 10, height: 10, borderRadius: '3px', backgroundColor: s.color }} />
                            <Typography variant="caption" color="text.secondary">{s.name}</Typography>
                        </Box>
                    ))}
                </Box>
            )}

            <Box sx={{ display: 'flex', gap: 1 }}>
                {/* Y ekseni etiketleri */}
                <Box sx={{
                    display: 'flex', flexDirection: 'column-reverse', justifyContent: 'space-between',
                    height, textAlign: 'right', pb: '1px',
                }}>
                    {ticks.map(t => (
                        <Typography key={t} variant="caption" sx={{ color: mutedColor, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
                            {format(t)}
                        </Typography>
                    ))}
                </Box>

                {/* Çizim alanı */}
                <Box sx={{ flex: 1, position: 'relative', height, minWidth: 0 }}>
                    {/* Gridline'lar (taban çizgisi hariç) */}
                    {ticks.slice(1).map(t => (
                        <Box key={t} sx={{
                            position: 'absolute', left: 0, right: 0,
                            bottom: `${(t / max) * 100}%`,
                            borderBottom: `1px solid ${gridColor}`,
                        }} />
                    ))}
                    {/* Taban çizgisi */}
                    <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, borderBottom: `1px solid ${baselineColor}` }} />

                    <Box sx={{ display: 'flex', height: '100%' }}>
                        {labels.map((label, i) => (
                            <Tooltip
                                key={label}
                                title={
                                    <Box sx={{ py: 0.25 }}>
                                        <Typography variant="caption" sx={{ fontWeight: 600, display: 'block' }}>{label}</Typography>
                                        {series.map(s => (
                                            <Typography key={s.name} variant="caption" sx={{ display: 'block' }}>
                                                {s.name}: {format(s.values[i] ?? 0)}
                                            </Typography>
                                        ))}
                                    </Box>
                                }
                                placement="top"
                                arrow
                            >
                                <Box sx={{
                                    flex: 1, minWidth: 0, height: '100%',
                                    display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: '2px',
                                    px: 0.5, position: 'relative', zIndex: 1, cursor: 'default',
                                    '&:hover': { backgroundColor: dark ? 'rgba(255,255,255,0.04)' : 'rgba(11,11,11,0.04)' },
                                }}>
                                    {series.map(s => {
                                        const v = s.values[i] ?? 0;
                                        return (
                                            <Box key={s.name} sx={{
                                                width: series.length > 1 ? 12 : 16,
                                                maxWidth: 24,
                                                height: `${(v / max) * 100}%`,
                                                minHeight: v > 0 ? 2 : 0,
                                                backgroundColor: s.color,
                                                borderRadius: '4px 4px 0 0',
                                            }} />
                                        );
                                    })}
                                </Box>
                            </Tooltip>
                        ))}
                    </Box>
                </Box>
            </Box>

            {/* X ekseni etiketleri */}
            <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
                <Box sx={{ visibility: 'hidden' }}>
                    <Typography variant="caption" sx={{ fontVariantNumeric: 'tabular-nums' }}>{format(max)}</Typography>
                </Box>
                <Box sx={{ flex: 1, display: 'flex' }}>
                    {labels.map(label => (
                        <Typography key={label} variant="caption" sx={{ flex: 1, textAlign: 'center', color: mutedColor }}>
                            {label}
                        </Typography>
                    ))}
                </Box>
            </Box>
        </Box>
    );
}
