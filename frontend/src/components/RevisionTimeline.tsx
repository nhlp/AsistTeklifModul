import React, { useEffect, useState } from 'react';
import {
    Box,
    Typography,
    Paper,
    CircularProgress,
    Divider
} from '@mui/material';
import {
    Timeline,
    TimelineItem,
    TimelineSeparator,
    TimelineConnector,
    TimelineContent,
    TimelineDot,
    TimelineOppositeContent
} from '@mui/lab';
import { History as HistoryIcon, Edit as EditIcon, Person as PersonIcon } from '@mui/icons-material';
import api from '../api/apiClient';

interface RevisionHistoryItem {
    id: string;
    revisionNote: string;
    requestedBy: string;
    requestedByName: string;
    createdAt: string;
}

interface Props {
    entityId: string;
}

const RevisionTimeline: React.FC<Props> = ({ entityId }) => {
    const [history, setHistory] = useState<RevisionHistoryItem[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchHistory = async () => {
            try {
                const response = await api.get(`/api/contracts/${entityId}/revisions`);
                setHistory(response.data);
            } catch (error) {
                console.error('Revizyon geçmişi yüklenemedi:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchHistory();
    }, [entityId]);

    if (loading) return <CircularProgress size={24} sx={{ m: 2 }} />;
    if (history.length === 0) return null;

    return (
        <Paper elevation={0} sx={{ p: 2, bgcolor: 'rgba(0,0,0,0.02)', borderRadius: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2, gap: 1 }}>
                <HistoryIcon color="primary" />
                <Typography variant="subtitle1" fontWeight="bold">
                    Revizyon Zaman Çizelgesi
                </Typography>
            </Box>
            <Divider sx={{ mb: 2 }} />

            <Timeline position="right" sx={{ p: 0 }}>
                {history.map((item, index) => (
                    <TimelineItem key={item.id}>
                        <TimelineOppositeContent sx={{ flex: 0.2, fontSize: '0.75rem', color: 'text.secondary', pt: 1.5 }}>
                            {new Date(item.createdAt).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </TimelineOppositeContent>

                        <TimelineSeparator>
                            <TimelineDot color="primary" variant={index === 0 ? "filled" : "outlined"}>
                                <EditIcon sx={{ fontSize: 16 }} />
                            </TimelineDot>
                            {index < history.length - 1 && <TimelineConnector />}
                        </TimelineSeparator>

                        <TimelineContent sx={{ py: '12px', px: 2 }}>
                            <Box sx={{
                                p: 1.5,
                                borderRadius: 2,
                                bgcolor: 'background.paper',
                                border: '1px solid',
                                borderColor: 'divider',
                                boxShadow: index === 0 ? '0 2px 8px rgba(0,0,0,0.05)' : 'none'
                            }}>
                                <Typography variant="caption" color="primary" fontWeight="bold" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                    <PersonIcon sx={{ fontSize: 12 }} />
                                    {item.requestedByName || item.requestedBy}
                                </Typography>
                                <Typography variant="body2" sx={{ mt: 0.5, color: 'text.primary', fontStyle: 'italic' }}>
                                    "{item.revisionNote}"
                                </Typography>
                                {index === 0 && (
                                    <Typography variant="caption" sx={{ mt: 1, display: 'block', color: 'success.main', fontWeight: 'bold' }}>
                                        Son Revizyon
                                    </Typography>
                                )}
                            </Box>
                        </TimelineContent>
                    </TimelineItem>
                ))}
            </Timeline>
        </Paper>
    );
};

export default RevisionTimeline;
