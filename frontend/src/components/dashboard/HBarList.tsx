import { Box, Typography, useTheme } from '@mui/material';

export interface HBarItem {
    label: string;
    value: number;
    /** Değerin yanında gösterilecek ikincil metin (ör. tutar) */
    secondary?: string;
}

interface HBarListProps {
    items: HBarItem[];
    color: string;
    valueFormatter?: (v: number) => string;
}

/**
 * Yatay çubuk listesi — kategori adı + orantılı dolgu + değer.
 * Tek seri olduğu için legend yok; değerler doğrudan çubuk ucunda.
 */
export default function HBarList({ items, color, valueFormatter }: HBarListProps) {
    const theme = useTheme();
    const dark = theme.palette.mode === 'dark';
    const trackColor = dark ? '#2c2c2a' : '#f0efec';

    const format = valueFormatter ?? ((v: number) => v.toLocaleString('tr-TR'));
    const max = Math.max(...items.map(i => i.value), 1);

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
            {items.map(item => (
                <Box key={item.label} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                    <Typography variant="caption" color="text.secondary" noWrap sx={{ width: 150, flexShrink: 0 }}>
                        {item.label}
                    </Typography>
                    <Box sx={{ flex: 1, height: 14, backgroundColor: trackColor, borderRadius: '4px', overflow: 'hidden' }}>
                        <Box sx={{
                            width: `${(item.value / max) * 100}%`,
                            height: '100%',
                            backgroundColor: color,
                            borderRadius: '0 4px 4px 0',
                        }} />
                    </Box>
                    <Typography variant="caption" color="text.primary" sx={{ fontWeight: 600, width: 64, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }} noWrap>
                        {format(item.value)}
                    </Typography>
                    {item.secondary !== undefined && (
                        <Typography variant="caption" color="text.secondary" sx={{ width: 80, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }} noWrap>
                            {item.secondary}
                        </Typography>
                    )}
                </Box>
            ))}
        </Box>
    );
}
