import { useState, useEffect, FormEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    Box, Typography, TextField, Button, CircularProgress, Paper, Alert,
    IconButton, Stack, Select, MenuItem, InputLabel, FormControl, Divider
} from '@mui/material';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import SaveIcon from '@mui/icons-material/Save';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import apiClient from '../../api/apiClient';
import { leadApi, LeadAddress, LeadContact, LeadCommunication, CommunicationType, CommunicationTypeLabels, LeadStatus, LeadStatusLabels } from '../../api/leadApi';
import { toLocalDateString } from '../../utils/dateUtils';

interface FormState {
    currAccDescription: string;
    addresses: LeadAddress[];
    contacts: LeadContact[];
    communications: LeadCommunication[];
    not: string;
    sorumluKullaniciId: string;
    kaynak: string;
    onayDurumu: string;
    sonDurum: string;
    leadStatus: number;
    adayOnayTarihi: string; // YYYY-MM-DD, boşsa henüz onay tarihi girilmemiş
}

// "Kazanıldı" bu ekrandan seçilemez — gerçek müşteriye dönüşüm için müşteri tipi seçimi gerekir,
// bu yüzden liste sayfasındaki özel "Kazanıldı" aksiyonu kullanılmalı.
const editableLeadStatusOptions = Object.entries(LeadStatusLabels)
    .filter(([value]) => Number(value) !== LeadStatus.Kazanildi);

interface UserOption {
    id: string;
    userName: string;
}

const emptyForm: FormState = {
    currAccDescription: '',
    addresses: [{ address: '', cityCode: '', districtCode: '' }],
    contacts: [{ name: '', phone: '' }],
    communications: [{ commAddress: '', communicationType: CommunicationType.EPosta }],
    not: '',
    sorumluKullaniciId: '',
    kaynak: '',
    onayDurumu: '',
    sonDurum: '',
    leadStatus: LeadStatus.Aday,
    adayOnayTarihi: '',
};

export default function LeadFormPage() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const isEditMode = Boolean(id);

    const [form, setForm] = useState<FormState>(emptyForm);
    const [users, setUsers] = useState<UserOption[]>([]);
    const [loading, setLoading] = useState(isEditMode);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        apiClient.get('/api/Users').then(res => setUsers(res.data || [])).catch(() => setUsers([]));
    }, []);

    useEffect(() => {
        if (!isEditMode) return;
        (async () => {
            try {
                setLoading(true);
                const lead = await leadApi.get(id!);
                setForm({
                    currAccDescription: lead.currAccDescription,
                    addresses: lead.addresses.length ? lead.addresses.map(a => ({ address: a.address, cityCode: a.cityCode || '', districtCode: a.districtCode || '' })) : [{ address: '', cityCode: '', districtCode: '' }],
                    contacts: lead.contacts.length ? lead.contacts.map(c => ({ name: c.name || '', phone: c.phone || '' })) : [{ name: '', phone: '' }],
                    communications: lead.communications.length ? lead.communications.map(cm => ({ commAddress: cm.commAddress, communicationType: cm.communicationType })) : [{ commAddress: '', communicationType: CommunicationType.EPosta }],
                    not: lead.not || '',
                    sorumluKullaniciId: lead.sorumluKullaniciId || '',
                    kaynak: lead.kaynak || '',
                    onayDurumu: lead.onayDurumu || '',
                    sonDurum: lead.sonDurum || '',
                    leadStatus: lead.leadStatus,
                    adayOnayTarihi: lead.adayOnayTarihi ? toLocalDateString(new Date(lead.adayOnayTarihi)) : '',
                });
            } catch (err) {
                setError('Müşteri adayı yüklenemedi.');
            } finally {
                setLoading(false);
            }
        })();
    }, [id, isEditMode]);

    const updateAddress = (index: number, field: keyof LeadAddress, value: string) => {
        setForm(prev => ({ ...prev, addresses: prev.addresses.map((a, i) => i === index ? { ...a, [field]: value } : a) }));
    };
    const addAddress = () => setForm(prev => ({ ...prev, addresses: [...prev.addresses, { address: '', cityCode: '', districtCode: '' }] }));
    const removeAddress = (index: number) => setForm(prev => ({ ...prev, addresses: prev.addresses.filter((_, i) => i !== index) }));

    const updateContact = (index: number, field: keyof LeadContact, value: string) => {
        setForm(prev => ({ ...prev, contacts: prev.contacts.map((c, i) => i === index ? { ...c, [field]: value } : c) }));
    };
    const addContact = () => setForm(prev => ({ ...prev, contacts: [...prev.contacts, { name: '', phone: '' }] }));
    const removeContact = (index: number) => setForm(prev => ({ ...prev, contacts: prev.contacts.filter((_, i) => i !== index) }));

    const updateCommunication = (index: number, field: keyof LeadCommunication, value: string | number) => {
        setForm(prev => ({ ...prev, communications: prev.communications.map((c, i) => i === index ? { ...c, [field]: value } : c) }));
    };
    const addCommunication = () => setForm(prev => ({ ...prev, communications: [...prev.communications, { commAddress: '', communicationType: CommunicationType.Telefon }] }));
    const removeCommunication = (index: number) => setForm(prev => ({ ...prev, communications: prev.communications.filter((_, i) => i !== index) }));

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!form.currAccDescription.trim()) {
            setError('Firma adı zorunludur.');
            return;
        }
        setSaving(true);
        setError(null);
        try {
            const payload = {
                currAccDescription: form.currAccDescription.trim(),
                addresses: form.addresses.filter(a => a.address?.trim()),
                contacts: form.contacts.filter(c => c.name?.trim() || c.phone?.trim()),
                communications: form.communications.filter(c => c.commAddress?.trim()),
                not: form.not?.trim() || null,
                sorumluKullaniciId: form.sorumluKullaniciId || null,
                kaynak: form.kaynak?.trim() || null,
                onayDurumu: form.onayDurumu?.trim() || null,
                sonDurum: form.sonDurum?.trim() || null,
            };
            if (isEditMode) {
                await leadApi.update(id!, { ...payload, leadStatus: form.leadStatus, adayOnayTarihi: form.adayOnayTarihi || null });
            } else {
                await leadApi.create(payload);
            }
            navigate('/leads');
        } catch (err: any) {
            setError(err.response?.data?.message || 'Kayıt sırasında hata oluştu.');
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '400px' }}><CircularProgress /></Box>;

    return (
        <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 800, mx: 'auto' }}>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 3 }}>
                <IconButton onClick={() => navigate('/leads')}><ArrowBackIcon /></IconButton>
                <Typography variant="h4" fontWeight="bold">{isEditMode ? 'Müşteri Adayını Düzenle' : 'Yeni Müşteri Adayı'}</Typography>
            </Stack>

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

            <Paper sx={{ p: 3 }} component="form" onSubmit={handleSubmit}>
                <TextField
                    label="Firma Adı"
                    value={form.currAccDescription}
                    onChange={(e) => setForm(prev => ({ ...prev, currAccDescription: e.target.value }))}
                    fullWidth
                    required
                    sx={{ mb: 3 }}
                />

                <FormControl fullWidth sx={{ mb: 3 }}>
                    <InputLabel>Sorumlu Kullanıcı</InputLabel>
                    <Select
                        value={form.sorumluKullaniciId}
                        label="Sorumlu Kullanıcı"
                        onChange={(e) => setForm(prev => ({ ...prev, sorumluKullaniciId: e.target.value as string }))}
                    >
                        <MenuItem value="">Seçilmedi</MenuItem>
                        {users.map(u => <MenuItem key={u.id} value={u.id}>{u.userName}</MenuItem>)}
                    </Select>
                </FormControl>

                {isEditMode && (
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 1 }} alignItems="flex-start">
                        <FormControl fullWidth>
                            <InputLabel>Durum</InputLabel>
                            <Select
                                value={form.leadStatus}
                                label="Durum"
                                onChange={(e) => setForm(prev => ({ ...prev, leadStatus: Number(e.target.value) }))}
                            >
                                {editableLeadStatusOptions.map(([value, label]) => (
                                    <MenuItem key={value} value={Number(value)}>{label}</MenuItem>
                                ))}
                            </Select>
                            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, ml: 1.5 }}>
                                "Kazanıldı" durumuna geçirmek için liste sayfasındaki "Kazanıldı" aksiyonunu kullanın (müşteri tipi seçimi gerekir).
                            </Typography>
                        </FormControl>
                        <TextField
                            type="date"
                            label="Onay Tarihi"
                            value={form.adayOnayTarihi}
                            onChange={(e) => setForm(prev => ({ ...prev, adayOnayTarihi: e.target.value }))}
                            fullWidth
                            InputLabelProps={{ shrink: true }}
                            helperText="Dolu ise (veya Fırsat Açılış Tarihi girilmişse) aday otomatik 'Onaylandı' görünür."
                        />
                    </Stack>
                )}
                <Box sx={{ mb: 3 }} />

                <Divider sx={{ my: 2 }} />
                <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 1.5 }}>Aday Takip Bilgileri</Typography>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 3 }}>
                    <TextField
                        label="Kaynak"
                        value={form.kaynak}
                        onChange={(e) => setForm(prev => ({ ...prev, kaynak: e.target.value }))}
                        fullWidth
                        size="small"
                        helperText="Aday hangi kanaldan/kişiden geldi (örn. Telemarketing, kişi adı)"
                    />
                    <TextField
                        label="Onay Durumu"
                        value={form.onayDurumu}
                        onChange={(e) => setForm(prev => ({ ...prev, onayDurumu: e.target.value }))}
                        fullWidth
                        size="small"
                    />
                    <TextField
                        label="Son Durum"
                        value={form.sonDurum}
                        onChange={(e) => setForm(prev => ({ ...prev, sonDurum: e.target.value }))}
                        fullWidth
                        size="small"
                        helperText="Serbest metin; sistemin Durum akışını değiştirmez"
                    />
                </Stack>

                <Divider sx={{ my: 2 }} />
                <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 1.5 }}>Adres</Typography>
                {form.addresses.map((addr, i) => (
                    <Stack key={i} direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 1.5 }}>
                        <TextField label="Adres" value={addr.address} onChange={(e) => updateAddress(i, 'address', e.target.value)} fullWidth size="small" />
                        <TextField label="İl" value={addr.cityCode} onChange={(e) => updateAddress(i, 'cityCode', e.target.value)} size="small" sx={{ minWidth: 140 }} />
                        <TextField label="İlçe" value={addr.districtCode} onChange={(e) => updateAddress(i, 'districtCode', e.target.value)} size="small" sx={{ minWidth: 140 }} />
                        <IconButton onClick={() => removeAddress(i)} disabled={form.addresses.length === 1}><RemoveCircleOutlineIcon /></IconButton>
                    </Stack>
                ))}
                <Button startIcon={<AddCircleOutlineIcon />} onClick={addAddress} size="small">Adres Ekle</Button>

                <Divider sx={{ my: 2 }} />
                <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 1.5 }}>İletişim Bilgileri (E-Posta, Telefon vb.)</Typography>
                {form.communications.map((comm, i) => (
                    <Stack key={i} direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 1.5 }}>
                        <FormControl size="small" sx={{ minWidth: 180 }}>
                            <InputLabel>Tür</InputLabel>
                            <Select
                                label="Tür"
                                value={comm.communicationType}
                                onChange={(e) => updateCommunication(i, 'communicationType', Number(e.target.value))}
                            >
                                {Object.entries(CommunicationTypeLabels).map(([value, label]) => (
                                    <MenuItem key={value} value={Number(value)}>{label}</MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                        <TextField label="Değer" value={comm.commAddress} onChange={(e) => updateCommunication(i, 'commAddress', e.target.value)} fullWidth size="small" />
                        <IconButton onClick={() => removeCommunication(i)} disabled={form.communications.length === 1}><RemoveCircleOutlineIcon /></IconButton>
                    </Stack>
                ))}
                <Button startIcon={<AddCircleOutlineIcon />} onClick={addCommunication} size="small">İletişim Bilgisi Ekle</Button>

                <Divider sx={{ my: 2 }} />
                <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 1.5 }}>Bağlantı / Kontak Kişi</Typography>
                {form.contacts.map((contact, i) => (
                    <Stack key={i} direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 1.5 }}>
                        <TextField label="Ad Soyad" value={contact.name} onChange={(e) => updateContact(i, 'name', e.target.value)} fullWidth size="small" />
                        <TextField label="Telefon" value={contact.phone} onChange={(e) => updateContact(i, 'phone', e.target.value)} size="small" sx={{ minWidth: 200 }} />
                        <IconButton onClick={() => removeContact(i)} disabled={form.contacts.length === 1}><RemoveCircleOutlineIcon /></IconButton>
                    </Stack>
                ))}
                <Button startIcon={<AddCircleOutlineIcon />} onClick={addContact} size="small">Kontak Ekle</Button>

                <Divider sx={{ my: 2 }} />
                <TextField
                    label="Not"
                    value={form.not}
                    onChange={(e) => setForm(prev => ({ ...prev, not: e.target.value }))}
                    fullWidth
                    multiline
                    minRows={3}
                    sx={{ mb: 3 }}
                />

                <Stack direction="row" spacing={2} justifyContent="flex-end">
                    <Button onClick={() => navigate('/leads')}>İptal</Button>
                    <Button type="submit" variant="contained" startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />} disabled={saving}>
                        Kaydet
                    </Button>
                </Stack>
            </Paper>
        </Box>
    );
}
