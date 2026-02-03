import React, { useEffect, useState, useMemo } from 'react';
import { DataGrid, GridColDef, GridRowSelectionModel, GridRenderCellParams } from '@mui/x-data-grid';
import {
    Button,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Box,
    Alert,
    Snackbar,
    Stack,
    Typography,
    Chip,
    Grid,
    Card,
    CardContent
} from '@mui/material';
import { deliveryService, DeliveryShipmentDto } from '../../services/deliveryService';
import { userService, UserDto } from '../../services/userService';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import PersonIcon from '@mui/icons-material/Person';

import DeliveryDetailModal from './DeliveryDetailModal';

export default function DeliveryAdminPage() {
    const [deliveries, setDeliveries] = useState<DeliveryShipmentDto[]>([]);
    const [couriers, setCouriers] = useState<UserDto[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectionModel, setSelectionModel] = useState<GridRowSelectionModel>([]);
    const [openAssignModal, setOpenAssignModal] = useState(false);
    const [selectedCourierId, setSelectedCourierId] = useState<string>('');

    // Detail Modal State
    const [detailModalOpen, setDetailModalOpen] = useState(false);
    const [selectedDetailId, setSelectedDetailId] = useState<string | null>(null);

    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

    const [singleAssignId, setSingleAssignId] = useState<string | null>(null);

    const [paginationModel, setPaginationModel] = useState({
        pageSize: 10,
        page: 0,
    });

    const statusMap: Record<string | number, string> = {
        'ReadyForShipment': 'Hazır',
        'Assigned': 'Atandı',
        'InCustody': 'Zimmette',
        'Delivered': 'Teslim Edildi',
        'DeliveryFailed': 'Teslim Edilemedi',
        'Returned': 'İade',
        10: 'Hazır',
        20: 'Atandı',
        30: 'Zimmette',
        40: 'Teslim Edildi',
        50: 'Teslim Edilemedi',
        60: 'İade'
    };

    const getStatusColor = (status: string | number): "default" | "primary" | "secondary" | "error" | "info" | "success" | "warning" => {
        // Handle both string and number status
        if (status === 'ReadyForShipment' || status === 10) return 'info';
        if (status === 'Assigned' || status === 20) return 'warning';
        if (status === 'InCustody' || status === 30) return 'primary';
        if (status === 'Delivered' || status === 40) return 'success';
        if (status === 'DeliveryFailed' || status === 'Returned' || status === 50 || status === 60) return 'error';
        return 'default';
    };

    const columns: GridColDef[] = [
        {
            field: 'waybillNumber',
            headerName: 'İrsaliye No',
            width: 150,
            valueGetter: (value, row) => row.waybillNumber || row.wholesaleWaybillNumber || value
        },
        {
            field: 'courierName',
            headerName: 'Kurye',
            width: 150,
            renderCell: (params: GridRenderCellParams) => (
                params.value ? (
                    <Chip
                        label={params.value}
                        size="small"
                        variant="outlined"
                        icon={<PersonIcon />}
                    />
                ) : <span style={{ color: '#ccc' }}>-</span>
            )
        },
        // ... (other columns remain same until status)
        { field: 'customerName', headerName: 'Müşteri', flex: 1, minWidth: 150 },
        { field: 'deliveryAddress', headerName: 'Adres', flex: 1.5, minWidth: 200 },
        {
            field: 'sourceType',
            headerName: 'Kaynak',
            width: 150,
            renderCell: (params: GridRenderCellParams) => (
                <Chip
                    label={params.value === 'Waybill' ? 'Sipariş' : 'Toptan'}
                    color={params.value === 'Waybill' ? 'primary' : 'secondary'}
                    variant="outlined"
                    size="small"
                />
            )
        },
        {
            field: 'status',
            headerName: 'Durum',
            width: 140,
            valueGetter: (value, row) => statusMap[row.status] || row.status,
            renderCell: (params: GridRenderCellParams) => (
                <Chip
                    label={params.value as string}
                    color={getStatusColor(params.row.status)}
                    variant="filled"
                    size="small"
                    sx={{ fontWeight: 'bold' }}
                />
            )
        },
        {
            field: 'date',
            headerName: 'Tarih',
            width: 150,
            valueGetter: (value, row) => {
                const dateVal = row?.createdAt || row?.date || value;
                if (!dateVal) return '';
                return new Date(dateVal).toLocaleString('tr-TR');
            }
        },


        {
            field: 'actions',
            headerName: 'İşlemler',
            width: 160,
            sortable: false,
            align: 'center',
            headerAlign: 'center',
            renderCell: (params: GridRenderCellParams) => (
                <Stack direction="row" spacing={0.5} justifyContent="center" alignItems="center" width="100%" height="100%">
                    {((params.row.status === 'ReadyForShipment' || params.row.status === 10) || (params.row.status === 'Assigned' || params.row.status === 20)) && (
                        <Button
                            size="small"
                            variant="contained"
                            color={(params.row.status === 'Assigned' || params.row.status === 20) ? 'warning' : 'info'}
                            sx={{ minWidth: '30px', px: 1, py: 0.2, fontSize: '0.7rem' }}
                            onClick={(e) => {
                                e.stopPropagation();
                                setSingleAssignId(params.row.id);
                                setOpenAssignModal(true);
                            }}
                        >
                            {(params.row.status === 'Assigned' || params.row.status === 20) ? 'Değiştir' : 'Kurye Ata'}
                        </Button>
                    )}
                    <Button
                        size="small"
                        variant="outlined"
                        color="inherit"
                        sx={{ minWidth: '30px', px: 1, py: 0.2, fontSize: '0.7rem' }}
                        onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDetailId(params.row.id);
                            setDetailModalOpen(true);
                        }}
                    >
                        Detay
                    </Button>
                </Stack>
            )
        }
    ];



    const loadData = async () => {
        setLoading(true);
        try {
            const data = await deliveryService.getAllShipments();
            // Validate unique IDs
            const ids = new Set();
            const validData = data.filter(item => {
                if (!item.id) return false;
                if (ids.has(item.id)) return false;
                ids.add(item.id);
                return true;
            });
            setDeliveries(validData);
        } catch (error) {
            console.error(error);
            setMessage({ type: 'error', text: 'Veriler yüklenirken hata oluştu.' });
        } finally {
            setLoading(false);
        }
    };

    const loadCouriers = async () => {
        try {
            const data = await userService.getAllUsers();
            setCouriers(data);
        } catch (error) {
            console.error("Kuryeler yüklenemedi", error);
        }
    };

    useEffect(() => {
        loadData();
        loadCouriers();
    }, []);

    const handleAssignClick = () => {
        if (selectionModel.length === 0) return;
        setSingleAssignId(null); // Ensure bulk mode
        setOpenAssignModal(true);
    };

    const handleAssignSubmit = async () => {
        if (!selectedCourierId) return;

        // Determine which items to assign: Single or Bulk
        const idsToAssign = singleAssignId ? [singleAssignId] : (selectionModel as string[]);

        const itemsToAssign = idsToAssign.map(id => {
            const row = deliveries.find(d => d.id === id);
            if (!row) return null;
            return {
                id: row.id,
                isWholesale: row.sourceType === 'WholesaleWaybill'
            };
        }).filter(item => item !== null) as { id: string; isWholesale: boolean }[];

        try {
            await deliveryService.assignCourier({
                items: itemsToAssign,
                courierId: selectedCourierId
            });
            setMessage({ type: 'success', text: 'Atama başarıyla yapıldı.' });
            setOpenAssignModal(false);
            setSingleAssignId(null);
            setSelectionModel([]);
            loadData();
        } catch (error: any) {
            console.error(error);
            const errorText = error.response?.data?.detail || error.response?.data?.message || 'Atama sırasında hata oluştu.';
            setMessage({ type: 'error', text: errorText });
        }
    };

    const stats = useMemo(() => ({
        ready: deliveries.filter(d => d.status === 'ReadyForShipment').length,
        assigned: deliveries.filter(d => d.status === 'Assigned').length,
        inCustody: deliveries.filter(d => d.status === 'InCustody').length,
        delivered: deliveries.filter(d => d.status === 'Delivered').length,
        failed: deliveries.filter(d => ['DeliveryFailed', 'Returned'].includes(d.status)).length
    }), [deliveries]);

    return (
        <Box sx={{
            height: 'calc(100vh - 120px)',
            display: 'flex',
            flexDirection: 'column',
            width: '100%',
            p: 2,
            // Custom styles for row colors
            '& .wholesale-row': {
                bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(144, 202, 249, 0.08)' : '#e3f2fd',
                '&:hover': {
                    bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(144, 202, 249, 0.16)' : '#bbdefb',
                }
            },
            '& .order-row': {
                bgcolor: 'transparent',
            }
        }}>
            <Stack direction="row" spacing={2} sx={{ mb: 2 }} alignItems="center" justifyContent="space-between">
                <Typography variant="h5">Sevkiyat Yönetimi</Typography>
                <Button
                    variant="contained"
                    startIcon={<LocalShippingIcon />}
                    disabled={selectionModel.length === 0}
                    onClick={handleAssignClick}
                >
                    Seçilenleri Kuryeye Ata ({selectionModel.length})
                </Button>
            </Stack>

            <Grid container spacing={2} sx={{ mb: 2 }}>
                {[
                    { label: 'Hazır', val: stats.ready, color: 'info.main' },
                    { label: 'Atandı', val: stats.assigned, color: 'warning.main' },
                    { label: 'Zimmette', val: stats.inCustody, color: 'primary.main' },
                    { label: 'Teslim Edildi', val: stats.delivered, color: 'success.main' },
                    { label: 'Sorunlu', val: stats.failed, color: 'error.main' }
                ].map((s, i) => (
                    <Grid item xs={6} sm={4} md={2.4} key={i}>
                        <Card>
                            <CardContent sx={{ textAlign: 'center', py: 1.5, '&:last-child': { pb: 1.5 } }}>
                                <Typography variant="h5" sx={{ color: s.color, fontWeight: 'bold' }}>{s.val}</Typography>
                                <Typography variant="caption" color="text.secondary">{s.label}</Typography>
                            </CardContent>
                        </Card>
                    </Grid>
                ))}
            </Grid>

            <Box sx={{ flexGrow: 1, width: '100%' }}>
                <DataGrid
                    rows={deliveries}
                    columns={columns}
                    checkboxSelection
                    onRowSelectionModelChange={(newSelection) => setSelectionModel(newSelection)}
                    rowSelectionModel={selectionModel}
                    loading={loading}
                    disableRowSelectionOnClick
                    pageSizeOptions={[5, 10, 25]}
                    paginationModel={paginationModel}
                    onPaginationModelChange={setPaginationModel}
                    getRowId={(row) => row.id}
                    getRowClassName={(params) =>
                        params.row.sourceType === 'WholesaleWaybill' ? 'wholesale-row' : 'order-row'
                    }
                />
            </Box>

            {/* Assign Modal */}
            <Dialog open={openAssignModal} onClose={() => setOpenAssignModal(false)} fullWidth maxWidth="sm">
                <DialogTitle>Kurye Seçimi</DialogTitle>
                <DialogContent>
                    <FormControl fullWidth sx={{ mt: 2 }}>
                        <InputLabel>Kurye</InputLabel>
                        <Select
                            value={selectedCourierId}
                            label="Kurye"
                            onChange={(e) => setSelectedCourierId(e.target.value)}
                        >
                            {couriers.map((user) => (
                                <MenuItem key={user.id} value={user.id}>
                                    {user.userName} ({user.email})
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOpenAssignModal(false)}>İptal</Button>
                    <Button onClick={handleAssignSubmit} variant="contained" disabled={!selectedCourierId}>
                        Ata
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar open={!!message} autoHideDuration={6000} onClose={() => setMessage(null)}>
                <Alert severity={message?.type || 'info'} onClose={() => setMessage(null)}>
                    {message?.text}
                </Alert>
            </Snackbar>

            {/* Detail Modal */}
            <DeliveryDetailModal
                open={detailModalOpen}
                onClose={() => setDetailModalOpen(false)}
                shipmentId={selectedDetailId}
            />
        </Box>
    );
}
