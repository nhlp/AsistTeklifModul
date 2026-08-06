import { Box, Typography, useTheme } from '@mui/material';
import { ArrowUpward, ArrowDownward } from '@mui/icons-material';
import type { ReactNode } from 'react';

interface StatTileProps {
    label: string;
    value: string;
    /** Geçen aya göre fark (adet ya da tutar); undefined ise delta satırı gösterilmez */
    delta?: number;
    deltaFormatter?: (v: number) => string;
    /** Delta yerine gösterilecek serbest alt metin */
    subText?: string;
    icon?: ReactNode;
    iconColor?: string;
}

export default function StatTile({ label, value, delta, deltaFormatter, subText, icon, iconColor }: StatTileProps) {
    const theme = useTheme();
    const dark = theme.palette.mode === 'dark';

    const upColor = dark ? '#0ca30c' : '#006300';
    const downColor = '#d03b3b';

    const formatDelta = deltaFormatter ?? ((v: number) => Math.abs(v).toLocaleString('tr-TR'));

    return (
        <Box
            sx={{
                p: 2,
                borderRadius: 3,
                border: `1px solid ${theme.palette.divider}`,
                backgroundColor: theme.palette.background.paper,
                display: 'flex',
                flexDirection: 'column',
                gap: 0.5,
                minWidth: 0,
            }}
        >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {icon && (
                    <Box sx={{
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        width: 28, height: 28, borderRadius: '50%',
                        backgroundColor: (iconColor ?? theme.palette.primary.main) + '1a',
                        color: iconColor ?? theme.palette.primary.main,
                        '& svg': { fontSize: 16 },
                    }}>
                        {icon}
                    </Box>
                )}
                <Typography variant="body2" color="text.secondary" noWrap>
                    {label}
                </Typography>
            </Box>

            <Typography variant="h5" fontWeight={600} color="text.primary">
                {value}
            </Typography>

            {delta !== undefined ? (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    {delta !== 0 && (
                        delta > 0
                            ? <ArrowUpward sx={{ fontSize: 14, color: upColor }} />
                            : <ArrowDownward sx={{ fontSize: 14, color: downColor }} />
                    )}
                    <Typography variant="caption" sx={{ color: delta === 0 ? 'text.secondary' : (delta > 0 ? upColor : downColor), fontWeight: 600 }}>
                        {delta === 0 ? 'Değişim yok' : `${delta > 0 ? '+' : '-'}${formatDelta(delta)}`}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                        geçen aya göre
                    </Typography>
                </Box>
            ) : subText ? (
                <Typography variant="caption" color="text.secondary">{subText}</Typography>
            ) : null}
        </Box>
    );
}
