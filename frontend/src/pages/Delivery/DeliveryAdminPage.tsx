import React, { useEffect, useState } from 'react';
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
    Chip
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

    const statusMap: Record<string, string> = {
        'ReadyForShipment': 'Hazır',
        'Assigned': 'Atandı',
        'InCustody': 'Zimmette',
        'Delivered': 'Teslim Edildi',
        'DeliveryFailed': 'Teslim Edilemedi',
        'Returned': 'İade'
    };

    const getStatusColor = (status: string): "default" | "primary" | "secondary" | "error" | "info" | "success" | "warning" => {
        switch (status) {
            case 'ReadyForShipment': return 'info';
            case 'Assigned': return 'warning';
            case 'InCustody': return 'primary';
            case 'Delivered': return 'success';
            case 'DeliveryFailed': return 'error';
            case 'Returned': return 'error';
            default: return 'default';
        }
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
                    {(params.row.status === 'ReadyForShipment' || params.row.status === 'Assigned') && (
                        <Button
                            size="small"
                            variant="contained"
                            color={params.row.status === 'Assigned' ? 'warning' : 'info'}
                            sx={{ minWidth: '30px', px: 1, py: 0.2, fontSize: '0.7rem' }}
                            onClick={(e) => {
                                e.stopPropagation();
                                setSingleAssignId(params.row.id);
                                setOpenAssignModal(true);
                            }}
                        >
                            {params.row.status === 'Assigned' ? 'Değiştir' : 'Kurye Ata'}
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

    return (
        <Box sx={{
            height: 600,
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
