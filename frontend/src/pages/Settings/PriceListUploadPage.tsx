import React, { useState, useEffect } from 'react';
import {
    Box, Typography, Button, CircularProgress,
    Alert, Card, CardContent, Grid,
    IconButton, List, ListItem, ListItemIcon, ListItemText, Divider,
    Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions
} from '@mui/material';
import {
    CloudUpload as CloudUploadIcon,
    Delete as DeleteIcon,
    CheckCircle as CheckCircleIcon,
    History as HistoryIcon,
    FilePresent as FileIcon
} from '@mui/icons-material';
import apiClient from '../../api/apiClient';

interface PriceListVersion {
    id: string;
    name: string;
    createdAt: string;
}

const PriceListUploadPage: React.FC = () => {
    const [file, setFile] = useState<File | null>(null);
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
    const [versions, setVersions] = useState<PriceListVersion[]>([]);
    const [deleteTarget, setDeleteTarget] = useState<PriceListVersion | null>(null);
    const [deleting, setDeleting] = useState(false);

    useEffect(() => {
        fetchVersions();
    }, []);

    const fetchVersions = async () => {
        setLoading(true);
        try {
            const response = await apiClient.get('/api/pricelist/versions');
            setVersions(response.data);
        } catch (err) {
            console.error('Versiyonlar çekilemedi:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (event.target.files && event.target.files[0]) {
            setFile(event.target.files[0]);
            setMessage(null);
        }
    };

    const handleUpload = async () => {
        if (!file) return;

        setUploading(true);
        setMessage(null);

        const formData = new FormData();
        formData.append('file', file);

        try {
            const response = await apiClient.post('/api/pricelist/upload', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            setMessage({ type: 'success', text: response.data.message });
            setFile(null);
            fetchVersions();
        } catch (err: any) {
            setMessage({
                type: 'error',
                text: err.response?.data || 'Dosya yüklenirken bir hata oluştu.'
            });
        } finally {
            setUploading(false);
        }
    };

    const handleDeleteConfirm = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            await apiClient.delete(`/api/pricelist/versions/${deleteTarget.id}`);
            setMessage({ type: 'success', text: `'${deleteTarget.name}' başarıyla silindi.` });
            fetchVersions();
        } catch (err: any) {
            setMessage({ type: 'error', text: err.response?.data || 'Silme işlemi başarısız.' });
        } finally {
            setDeleting(false);
            setDeleteTarget(null);
        }
    };

    const handleDeleteAll = async () => {
        setDeleting(true);
        try {
            await Promise.all(versions.map(v => apiClient.delete(`/api/pricelist/versions/${v.id}`)));
            setMessage({ type: 'success', text: 'Tüm fiyat listeleri silindi.' });
            fetchVersions();
        } catch (err: any) {
            setMessage({ type: 'error', text: 'Bazı listeler silinemedi.' });
        } finally {
            setDeleting(false);
            setDeleteTarget(null);
        }
    };

    return (
        <>
        <Box sx={{ p: 4, maxWidth: 1200, margin: '0 auto' }}>
            <Typography variant="h4" fontWeight="bold" gutterBottom sx={{ mb: 4, color: 'primary.main' }}>
                Fiyat Listesi Yönetimi
            </Typography>

            <Grid container spacing={4}>
                {/* Sol Taraf: Yükleme Alanı */}
                <Grid item xs={12} md={7}>
                    <Card sx={{
                        borderRadius: 4,
                        boxShadow: '0 8px 32px rgba(0,0,0,0.1)',
                        background: 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)',
                        overflow: 'hidden'
                    }}>
                        <CardContent sx={{ p: 4 }}>
                            <Typography variant="h6" fontWeight="600" gutterBottom>
                                Yeni Fiyat Listesi Yükle
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
                                Standart veya Kurumsal sürüm Excel dosyasını seçerek sisteme aktarabilirsiniz.
                                Dosya başlığındaki isim otomatik olarak versiyon adı olarak kullanılacaktır.
                            </Typography>

                            <Box
                                sx={{
                                    border: '2px dashed',
                                    borderColor: file ? 'primary.main' : 'divider',
                                    borderRadius: 3,
                                    p: 6,
                                    textAlign: 'center',
                                    transition: 'all 0.3s ease',
                                    bgcolor: file ? 'rgba(25, 118, 210, 0.05)' : 'transparent',
                                    '&:hover': {
                                        borderColor: 'primary.main',
                                        bgcolor: 'rgba(25, 118, 210, 0.02)'
                                    },
                                    cursor: 'pointer',
                                    position: 'relative'
                                }}
                                onClick={() => document.getElementById('excel-upload')?.click()}
                            >
                                <input
                                    type="file"
                                    id="excel-upload"
                                    hidden
                                    accept=".xlsx, .xls"
                                    onChange={handleFileChange}
                                />

                                <CloudUploadIcon sx={{ fontSize: 64, color: file ? 'primary.main' : 'text.disabled', mb: 2 }} />

                                {file ? (
                                    <Box>
                                        <Typography variant="subtitle1" fontWeight="bold" color="primary">
                                            {file.name}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            {(file.size / 1024).toFixed(1)} KB
                                        </Typography>
                                    </Box>
                                ) : (
                                    <Box>
                                        <Typography variant="subtitle1" fontWeight="medium">
                                            Excel dosyasını buraya bırakın veya tıklayın
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            Desteklenen formatlar: .xlsx, .xls
                                        </Typography>
                                    </Box>
                                )}
                            </Box>

                            {message && (
                                <Alert
                                    severity={message.type}
                                    sx={{ mt: 3, borderRadius: 2 }}
                                    onClose={() => setMessage(null)}
                                >
                                    {message.text}
                                </Alert>
                            )}

                            <Box sx={{ mt: 4, display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
                                {file && (
                                    <Button
                                        variant="outlined"
                                        color="inherit"
                                        onClick={() => setFile(null)}
                                        disabled={uploading}
                                    >
                                        Vazgeç
                                    </Button>
                                )}
                                <Button
                                    variant="contained"
                                    size="large"
                                    startIcon={uploading ? <CircularProgress size={20} color="inherit" /> : <CloudUploadIcon />}
                                    disabled={!file || uploading}
                                    onClick={handleUpload}
                                    sx={{
                                        borderRadius: 2,
                                        px: 4,
                                        boxShadow: '0 4px 12px rgba(25, 118, 210, 0.3)'
                                    }}
                                >
                                    {uploading ? 'Yükleniyor...' : 'Sisteme Aktar'}
                                </Button>
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>

                {/* Sağ Taraf: Geçmiş / Mevcut Versiyonlar */}
                <Grid item xs={12} md={5}>
                    <Card sx={{ borderRadius: 4, height: '100%' }}>
                        <CardContent>
                            <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                                <HistoryIcon sx={{ mr: 1, color: 'primary.main' }} />
                                <Typography variant="h6" fontWeight="600" sx={{ flexGrow: 1 }}>
                                    Yüklü Listeler
                                </Typography>
                                {versions.length > 1 && (
                                    <Button
                                        size="small"
                                        color="error"
                                        startIcon={<DeleteIcon />}
                                        onClick={() => setDeleteTarget({ id: 'all', name: 'Tümü', createdAt: '' })}
                                    >
                                        Tümünü Sil
                                    </Button>
                                )}
                            </Box>

                            {loading ? (
                                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                                    <CircularProgress />
                                </Box>
                            ) : versions.length > 0 ? (
                                <List sx={{ width: '100%' }}>
                                    {versions.map((v, index) => (
                                        <React.Fragment key={v.id}>
                                            <ListItem
                                                sx={{
                                                    py: 2,
                                                    borderRadius: 2,
                                                    '&:hover': { bgcolor: 'rgba(0,0,0,0.02)' }
                                                }}
                                                secondaryAction={
                                                    <IconButton
                                                        edge="end"
                                                        color="error"
                                                        size="small"
                                                        onClick={() => setDeleteTarget(v)}
                                                    >
                                                        <DeleteIcon fontSize="small" />
                                                    </IconButton>
                                                }
                                            >
                                                <ListItemIcon>
                                                    <CheckCircleIcon color="success" />
                                                </ListItemIcon>
                                                <ListItemText
                                                    primary={v.name}
                                                    secondary={new Date(v.createdAt).toLocaleString('tr-TR')}
                                                    primaryTypographyProps={{ fontWeight: '600' }}
                                                />
                                            </ListItem>
                                            {index < versions.length - 1 && <Divider component="li" />}
                                        </React.Fragment>
                                    ))}
                                </List>
                            ) : (
                                <Box sx={{ textAlign: 'center', py: 6 }}>
                                    <FileIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 2, opacity: 0.5 }} />
                                    <Typography variant="body2" color="text.secondary">
                                        Henüz fiyat listesi yüklenmemiş.
                                    </Typography>
                                </Box>
                            )}
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>
        </Box>

            <Dialog open={!!deleteTarget} onClose={() => !deleting && setDeleteTarget(null)}>
                <DialogTitle>
                    {deleteTarget?.id === 'all' ? 'Tüm Listeleri Sil' : 'Fiyat Listesini Sil'}
                </DialogTitle>
                <DialogContent>
                    <DialogContentText>
                        {deleteTarget?.id === 'all'
                            ? `Tüm ${versions.length} fiyat listesi kalıcı olarak silinecek. Bu işlem geri alınamaz.`
                            : `"${deleteTarget?.name}" listesi kalıcı olarak silinecek. Bu işlem geri alınamaz.`}
                    </DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeleteTarget(null)} disabled={deleting}>
                        İptal
                    </Button>
                    <Button
                        color="error"
                        variant="contained"
                        onClick={deleteTarget?.id === 'all' ? handleDeleteAll : handleDeleteConfirm}
                        disabled={deleting}
                        startIcon={deleting ? <CircularProgress size={16} color="inherit" /> : <DeleteIcon />}
                    >
                        {deleting ? 'Siliniyor...' : 'Sil'}
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
};

export default PriceListUploadPage;
