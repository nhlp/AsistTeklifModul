// src/components/RevisionDiffPanel.tsx
import React, { useEffect, useState } from 'react';
import { quoteApi } from '../api/quoteApi';

export interface RevisionLineDiffDto {
    modelCode: string;
    modelDescription: string;
    productGroupDescription: string;
    changeType: 'Added' | 'Removed' | 'Changed' | 'Unchanged';
    oldQty?: number;
    newQty?: number;
    oldUnitPrice?: number;
    newUnitPrice?: number;
    oldNetPrice?: number;
    newNetPrice?: number;
    oldCurrencyCode?: string;
    newCurrencyCode?: string;
}

export interface RevisionDiffDto {
    quoteId: string;
    revisionNote: string;
    requestedByName: string;
    requestedAt: string;
    lines: RevisionLineDiffDto[];
    hasChanges: boolean;
    oldValidUntil?: string;
    newValidUntil?: string;
}

interface Props {
    quoteId: string;
}

const fmt = (val?: number) =>
    val !== undefined && val !== null
        ? new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(val)
        : '—';

const badge = (type: string) => {
    const styles: Record<string, React.CSSProperties> = {
        Added: { background: '#d1fae5', color: '#065f46', border: '1px solid #6ee7b7' },
        Removed: { background: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5' },
        Changed: { background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d' },
        Unchanged: { background: '#f3f4f6', color: '#6b7280', border: '1px solid #e5e7eb' },
    };
    const labels: Record<string, string> = {
        Added: '+ Eklendi', Removed: '– Silindi', Changed: '~ Değişti', Unchanged: '= Aynı',
    };
    return (
        <span style={{
            ...styles[type],
            padding: '2px 8px',
            borderRadius: '999px',
            fontSize: '11px',
            fontWeight: 600,
            whiteSpace: 'nowrap',
        }}>
            {labels[type] ?? type}
        </span>
    );
};

const DiffValue: React.FC<{ old?: number; nw?: number }> = ({ old: oldVal, nw: newVal }) => {
    if (oldVal === undefined && newVal === undefined) return <span>—</span>;
    if (oldVal === undefined) return <span style={{ color: '#065f46' }}>{fmt(newVal)}</span>;
    if (newVal === undefined) return <span style={{ color: '#991b1b' }}><s>{fmt(oldVal)}</s></span>;
    if (Math.abs(oldVal - newVal) < 0.001) return <span>{fmt(newVal)}</span>;
    return (
        <span>
            <s style={{ color: '#991b1b', marginRight: 4 }}>{fmt(oldVal)}</s>
            <span style={{ color: '#065f46' }}>{fmt(newVal)}</span>
        </span>
    );
};

const RevisionDiffPanel: React.FC<Props> = ({ quoteId }) => {
    const [diff, setDiff] = useState<RevisionDiffDto | null>(null);
    const [loading, setLoading] = useState(true);
    const [open, setOpen] = useState(true);

    useEffect(() => {
        quoteApi.getRevisionDiff(quoteId)
            .then(setDiff)
            .catch(() => setDiff(null))
            .finally(() => setLoading(false));
    }, [quoteId]);

    if (loading) return null;
    if (!diff) return null;

    const visibleLines = diff.lines.filter(l => l.changeType !== 'Unchanged');

    return (
        <div style={{
            background: '#fffbeb',
            border: '1.5px solid #f59e0b',
            borderRadius: '12px',
            marginBottom: '20px',
            overflow: 'hidden',
            boxShadow: '0 2px 8px rgba(245,158,11,0.15)',
        }}>
            {/* Header */}
            <div
                onClick={() => setOpen(o => !o)}
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '14px 18px',
                    cursor: 'pointer',
                    background: '#fef3c7',
                    borderBottom: open ? '1px solid #fcd34d' : 'none',
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 20 }}>⚠️</span>
                    <div>
                        <div style={{ fontWeight: 700, fontSize: 14, color: '#92400e' }}>
                            Revize İsteği — {diff.requestedByName}
                        </div>
                        <div style={{ fontSize: 12, color: '#b45309', marginTop: 2 }}>
                            {new Date(diff.requestedAt).toLocaleString('tr-TR')} · "{diff.revisionNote}"
                        </div>
                    </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {diff.hasChanges && (
                        <span style={{
                            background: '#f59e0b',
                            color: 'white',
                            borderRadius: '999px',
                            fontSize: 11,
                            fontWeight: 700,
                            padding: '2px 10px',
                        }}>
                            {visibleLines.length} değişiklik
                        </span>
                    )}
                    <span style={{ fontSize: 18, color: '#92400e' }}>{open ? '▲' : '▼'}</span>
                </div>
            </div>

            {/* Body */}
            {open && (
                <div style={{ padding: '12px 18px 16px' }}>
                    {/* Metadata Changes (e.g. Validity Date) */}
                    {(diff.oldValidUntil || diff.newValidUntil) && (diff.oldValidUntil !== diff.newValidUntil) && (
                        <div style={{
                            marginBottom: '16px',
                            padding: '10px 14px',
                            background: 'rgba(245,158,11,0.08)',
                            borderRadius: '8px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            fontSize: '13px',
                            border: '1px dashed #fcd34d'
                        }}>
                            <span style={{ fontWeight: 700, color: '#92400e' }}>📅 Tarih Değişikliği:</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                {diff.oldValidUntil ? (
                                    <span style={{ color: '#991b1b', textDecoration: 'line-through' }}>
                                        {new Date(diff.oldValidUntil).toLocaleDateString('tr-TR')}
                                    </span>
                                ) : (
                                    <span style={{ color: '#6b7280' }}>Belirlenmemiş</span>
                                )}
                                <span style={{ color: '#92400e' }}>➔</span>
                                {diff.newValidUntil ? (
                                    <span style={{ color: '#065f46', fontWeight: 700 }}>
                                        {new Date(diff.newValidUntil).toLocaleDateString('tr-TR')}
                                    </span>
                                ) : (
                                    <span style={{ color: '#991b1b' }}>Kaldırıldı</span>
                                )}
                            </div>
                        </div>
                    )}

                    {visibleLines.length === 0 ? (
                        <p style={{ color: '#6b7280', fontSize: 13, margin: 0 }}>
                            Henüz değişiklik yapılmamış — satırları düzenledikçe farklar burada görünür.
                        </p>
                    ) : (
                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                                <thead>
                                    <tr>
                                        {['Durum', 'Ürün Grubu', 'Model', 'Miktar', 'Birim Fiyat', 'Net Fiyat'].map(h => (
                                            <th key={h} style={{
                                                padding: '8px 10px', textAlign: 'left', borderBottom: '1.5px solid #fcd34d',
                                                fontWeight: 600, color: '#92400e', whiteSpace: 'nowrap', fontSize: 12,
                                            }}>{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {visibleLines.map((line, i) => (
                                        <tr key={i} style={{
                                            background: i % 2 === 0 ? 'transparent' : 'rgba(245,158,11,0.04)',
                                        }}>
                                            <td style={{ padding: '8px 10px' }}>{badge(line.changeType)}</td>
                                            <td style={{ padding: '8px 10px', color: '#374151' }}>{line.productGroupDescription}</td>
                                            <td style={{ padding: '8px 10px', color: '#374151', fontWeight: 500 }}>{line.modelDescription || line.modelCode}</td>
                                            <td style={{ padding: '8px 10px' }}><DiffValue old={line.oldQty} nw={line.newQty} /></td>
                                            <td style={{ padding: '8px 10px' }}><DiffValue old={line.oldUnitPrice} nw={line.newUnitPrice} /></td>
                                            <td style={{ padding: '8px 10px' }}><DiffValue old={line.oldNetPrice} nw={line.newNetPrice} /></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default RevisionDiffPanel;
