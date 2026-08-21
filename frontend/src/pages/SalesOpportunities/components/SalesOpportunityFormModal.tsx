import { useEffect, useState } from 'react';
import {
    Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField, Grid,
    Autocomplete, Alert, CircularProgress, Box
} from '@mui/material';
import {
    SalesOpportunityCategory, SalesOpportunity, SalesOpportunityFormValues, salesOpportunityApi
} from '../../../api/salesOpportunityApi';
import CustomerOrProspectAutocomplete, { CustomerOption } from './CustomerOrProspectAutocomplete';

const DURUM_OPTIONS = ['Teklif Verildi', 'SATILDI', 'İPTAL'];

interface Props {
    open: boolean;
    category: number;
    opportunity: SalesOpportunity | null; // null = yeni kayıt
    onClose: () => void;
    onSaved: () => void;
}

const emptyForm = (category: number): SalesOpportunityFormValues => ({
    category,
    customerId: '',
    teklifTarihi: null,
    firsatTipi: '',
    firsatAciklamasi: '',
    icerik: '',
    il: '',
    teklifRandevuTarihi: null,
    dovizliTeklif: '',
    ilkTeklifBedeli: null,
    nebimExtraBedeli: null,
    sonTeklifBedeli: null,
    sonNebimExtraBedeli: null,
    durum: '',
    yorum: '',
});

const toDateInput = (value?: string | null) => (value ? value.substring(0, 10) : '');

export default function SalesOpportunityFormModal({ open, category, opportunity, onClose, onSaved }: Props) {
    const isGuncelMusteri = category === SalesOpportunityCategory.GuncelMusteri;
    const [form, setForm] = useState<SalesOpportunityFormValues>(emptyForm(category));
    const [customer, setCustomer] = useState<CustomerOption | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [submitAttempted, setSubmitAttempted] = useState(false);

    // İçe aktarımdan gelip sistemdeki hiçbir kayda bağlanamamış fırsatlar (⚠️ işaretli satırlar)
    const isUnresolvedImport = !!opportunity && !opportunity.customerLinked;

    useEffect(() => {
        if (!open) return;
        setError(null);
        setSubmitAttempted(false);
        if (opportunity) {
            setForm({
                category: opportunity.category,
                customerId: opportunity.customerId || '',
                teklifTarihi: toDateInput(opportunity.teklifTarihi),
                firsatTipi: opportunity.firsatTipi || '',
                firsatAciklamasi: opportunity.firsatAciklamasi || '',
                icerik: opportunity.icerik || '',
                il: opportunity.il || '',
                teklifRandevuTarihi: toDateInput(opportunity.teklifRandevuTarihi),
                dovizliTeklif: opportunity.dovizliTeklif || '',
                ilkTeklifBedeli: opportunity.ilkTeklifBedeli ?? null,
                nebimExtraBedeli: opportunity.nebimExtraBedeli ?? null,
                sonTeklifBedeli: opportunity.sonTeklifBedeli ?? null,
                sonNebimExtraBedeli: opportunity.sonNebimExtraBedeli ?? null,
                durum: opportunity.durum || '',
                yorum: opportunity.yorum || '',
            });
            setCustomer(opportunity.customerId ? { id: opportunity.customerId, name: opportunity.musteriAdi } : null);
        } else {
            setForm(emptyForm(category));
            setCustomer(null);
        }
    }, [open, opportunity, category]);

    const setField = <K extends keyof SalesOpportunityFormValues>(key: K, value: SalesOpportunityFormValues[K]) =>
        setForm(prev => ({ ...prev, [key]: value }));

    const handleSave = async () => {
        if (!customer) {
            setError('Lütfen listeden bir müşteri/müşteri adayı seçin ya da yeni kayıt oluşturun.');
            setSubmitAttempted(true);
            return;
        }
        setSaving(true);
        setError(null);
        try {
            const payload: SalesOpportunityFormValues = { ...form, customerId: customer.id };
            if (opportunity) {
                const { category: _omit, ...updatePayload } = payload;
                await salesOpportunityApi.update(opportunity.id, updatePayload);
            } else {
                await salesOpportunityApi.create(payload);
            }
            onSaved();
            onClose();
        } catch (err: any) {
            setError(err?.response?.data?.message || 'Kayıt sırasında bir hata oluştu.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
            <DialogTitle>
                {opportunity ? 'Fırsatı Düzenle' : 'Yeni Fırsat'} — {isGuncelMusteri ? 'Güncel Müşteri' : 'Müşteri Adayı'}
            </DialogTitle>
            <DialogContent>
                {error && <Alert severity="error" sx={{ mb: 2, mt: 1 }}>{error}</Alert>}
                {isUnresolvedImport && !customer && (
                    <Alert severity="warning" sx={{ mb: 1, mt: 1 }}>
                        "{opportunity?.musteriAdi}" içe aktarımda sistemdeki hiçbir müşteri/müşteri adayıyla eşleşmedi.
                        Aşağıdan mevcut bir kayıt seçin ya da bu isimle yeni bir kayıt oluşturun.
                    </Alert>
                )}
                <Box sx={{ mt: 1 }}>
                    <CustomerOrProspectAutocomplete
                        category={category}
                        value={customer}
                        onChange={setCustomer}
                        disabled={saving}
                        initialSearchText={opportunity?.musteriAdi}
                        error={!customer && (submitAttempted || isUnresolvedImport)}
                        helperText={!customer && isUnresolvedImport ? 'Bu isim sistemde kayıtlı değil.' : undefined}
                    />
                </Box>
                <Grid container spacing={2}>
                    {isGuncelMusteri ? (
                        <>
                            <Grid item xs={6}>
                                <TextField label="Teklif Tarihi" type="date" fullWidth margin="normal"
                                    InputLabelProps={{ shrink: true }}
                                    value={form.teklifTarihi || ''} onChange={e => setField('teklifTarihi', e.target.value)} />
                            </Grid>
                            <Grid item xs={6}>
                                <TextField label="Fırsat Tipi" fullWidth margin="normal"
                                    placeholder="V3 / Özel Yazılım..."
                                    value={form.firsatTipi || ''} onChange={e => setField('firsatTipi', e.target.value)} />
                            </Grid>
                            <Grid item xs={12}>
                                <TextField label="Fırsat Açıklaması" fullWidth margin="normal"
                                    value={form.firsatAciklamasi || ''} onChange={e => setField('firsatAciklamasi', e.target.value)} />
                            </Grid>
                            <Grid item xs={6}>
                                <TextField label="İçerik" fullWidth margin="normal"
                                    placeholder="Lisans / Kullanıcı..."
                                    value={form.icerik || ''} onChange={e => setField('icerik', e.target.value)} />
                            </Grid>
                            <Grid item xs={6}>
                                <TextField label="Dövizli Teklif" fullWidth margin="normal"
                                    placeholder="Örn. 1020 USD"
                                    value={form.dovizliTeklif || ''} onChange={e => setField('dovizliTeklif', e.target.value)} />
                            </Grid>
                        </>
                    ) : (
                        <>
                            <Grid item xs={6}>
                                <TextField label="İl" fullWidth margin="normal"
                                    value={form.il || ''} onChange={e => setField('il', e.target.value)} />
                            </Grid>
                            <Grid item xs={6}>
                                <TextField label="Teklif Verilme / Randevu Tarihi" type="date" fullWidth margin="normal"
                                    InputLabelProps={{ shrink: true }}
                                    value={form.teklifRandevuTarihi || ''} onChange={e => setField('teklifRandevuTarihi', e.target.value)} />
                            </Grid>
                            <Grid item xs={12}>
                                <TextField label="Dövizli Teklif" fullWidth margin="normal"
                                    placeholder="Örn. 850 USD"
                                    value={form.dovizliTeklif || ''} onChange={e => setField('dovizliTeklif', e.target.value)} />
                            </Grid>
                        </>
                    )}

                    <Grid item xs={6}>
                        <TextField label="İlk Teklif Bedeli" type="number" fullWidth margin="normal"
                            value={form.ilkTeklifBedeli ?? ''}
                            onChange={e => setField('ilkTeklifBedeli', e.target.value === '' ? null : Number(e.target.value))} />
                    </Grid>
                    <Grid item xs={6}>
                        <TextField label={isGuncelMusteri ? 'NebimExtra Artış Bedeli' : 'İlk NebimExtra Bedeli'} type="number" fullWidth margin="normal"
                            value={form.nebimExtraBedeli ?? ''}
                            onChange={e => setField('nebimExtraBedeli', e.target.value === '' ? null : Number(e.target.value))} />
                    </Grid>
                    <Grid item xs={6}>
                        <TextField label={isGuncelMusteri ? 'Son Teklif Bedeli' : 'Son Teklif'} type="number" fullWidth margin="normal"
                            value={form.sonTeklifBedeli ?? ''}
                            onChange={e => setField('sonTeklifBedeli', e.target.value === '' ? null : Number(e.target.value))} />
                    </Grid>
                    {!isGuncelMusteri && (
                        <Grid item xs={6}>
                            <TextField label="Son NebimExtra Bedeli" type="number" fullWidth margin="normal"
                                value={form.sonNebimExtraBedeli ?? ''}
                                onChange={e => setField('sonNebimExtraBedeli', e.target.value === '' ? null : Number(e.target.value))} />
                        </Grid>
                    )}
                    <Grid item xs={isGuncelMusteri ? 6 : 12}>
                        <Autocomplete
                            freeSolo
                            options={DURUM_OPTIONS}
                            value={form.durum || ''}
                            onInputChange={(_, newValue) => setField('durum', newValue)}
                            renderInput={(params) => <TextField {...params} label="Durum" margin="normal" fullWidth />}
                        />
                    </Grid>
                    <Grid item xs={12}>
                        <TextField label="Yorum" fullWidth multiline minRows={2} margin="normal"
                            value={form.yorum || ''} onChange={e => setField('yorum', e.target.value)} />
                    </Grid>
                </Grid>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} disabled={saving}>Vazgeç</Button>
                <Button onClick={handleSave} variant="contained" disabled={saving}>
                    {saving ? <CircularProgress size={20} /> : 'Kaydet'}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
