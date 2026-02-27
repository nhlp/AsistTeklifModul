import React, { useState } from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    TextField,
    Typography,
    Alert,
    Box,
    CircularProgress
} from '@mui/material';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import contractApi, { RequestRevisionDto } from '../../../api/contractApi';

interface RequestRevisionModalProps {
    open: boolean;
    onClose: () => void;
    onSuccess: () => void;
    contractId: string;
    contractNumber: string;
}

const RequestRevisionModal: React.FC<RequestRevisionModalProps> = ({
    open,
    onClose,
    onSuccess,
    contractId,
    contractNumber
}) => {
    const [error, setError] = useState<string | null>(null);

    const formik = useFormik({
        initialValues: {
            revisionNote: ''
        },
        validationSchema: Yup.object({
            revisionNote: Yup.string()
                .required('Lütfen düzeltme nedenini/notunu giriniz.')
                .min(10, 'Düzeltme nedeni en az 10 karakter olmalıdır.')
        }),
        onSubmit: async (values) => {
            try {
                setError(null);
                const dto: RequestRevisionDto = {
                    contractId: contractId,
                    revisionNote: values.revisionNote
                };
                await contractApi.requestRevision(dto);
                onSuccess();
                onClose();
                formik.resetForm();
            } catch (err: any) {
                console.error('Revize isteği sırasında hata:', err);
                setError(err.response?.data?.message || 'Bir hata oluştu. Lütfen tekrar deneyiniz.');
            }
        }
    });

    const handleClose = () => {
        formik.resetForm();
        setError(null);
        onClose();
    };

    return (
        <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
            <DialogTitle>
                Sözleşme Düzeltme İsteği
                <Typography variant="subtitle2" color="text.secondary">
                    {contractNumber}
                </Typography>
            </DialogTitle>
            <form onSubmit={formik.handleSubmit}>
                <DialogContent dividers>
                    <Box sx={{ mb: 2 }}>
                        <Alert severity="info" sx={{ mb: 2 }}>
                            Bu işlem sözleşmeyi iptal etmez, ancak durumunu "Düzeltme İsteniyor" olarak değiştirir.
                            Sözleşmeyi oluşturan kullanıcıya bildirim gidecektir.
                        </Alert>

                        {error && (
                            <Alert severity="error" sx={{ mb: 2 }}>
                                {error}
                            </Alert>
                        )}

                        <TextField
                            fullWidth
                            id="revisionNote"
                            name="revisionNote"
                            label="Düzeltme Nedeni / Notlar"
                            multiline
                            rows={4}
                            value={formik.values.revisionNote}
                            onChange={formik.handleChange}
                            onBlur={formik.handleBlur}
                            error={formik.touched.revisionNote && Boolean(formik.errors.revisionNote)}
                            helperText={formik.touched.revisionNote && formik.errors.revisionNote}
                            placeholder="Lütfen istenen düzeltmeleri detaylı bir şekilde açıklayınız..."
                        />
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={handleClose} color="inherit">
                        Vazgeç
                    </Button>
                    <Button
                        type="submit"
                        variant="contained"
                        color="warning"
                        disabled={formik.isSubmitting}
                        startIcon={formik.isSubmitting && <CircularProgress size={20} />}
                    >
                        Düzeltme İste
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
};

export default RequestRevisionModal;
