import { useEffect, useState } from 'react';
import {
    Box, Button, Dialog, DialogActions, DialogContent, DialogTitle,
    IconButton, Paper, Table, TableBody, TableCell, TableContainer,
    TableHead, TableRow, TextField, Typography, Chip, MenuItem, Select,
    FormControl, InputLabel, OutlinedInput, Stack, Switch, FormControlLabel,
    Alert, useTheme, useMediaQuery, Card, CardContent, Divider, CardActions
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import { userService, UserDto } from '../../services/userService';
import { roleService, RoleDto } from '../../services/roleService';

// Başlangıç form verisi
const initialFormState = {
    userName: '',
    email: '',
    password: '',
    roles: [] as string[],
    isActive: true
};

export default function UsersPage() {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));

    const [users, setUsers] = useState<UserDto[]>([]);
    const [roles, setRoles] = useState<RoleDto[]>([]);
    const [open, setOpen] = useState(false);

    // Düzenleme modu için state (null ise yeni kayıt demektir)
    const [editingUser, setEditingUser] = useState<UserDto | null>(null);

    const [formData, setFormData] = useState(initialFormState);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const [usersData, rolesData] = await Promise.all([
                userService.getAllUsers(),
                roleService.getAllRoles()
            ]);
            setUsers(usersData);
            setRoles(rolesData);
        } catch (error) {
            console.error("Veri çekme hatası:", error);
        }
    };

    // Modal açma (Yeni Ekleme veya Düzenleme)
    const handleOpen = (user?: UserDto) => {
        if (user) {
            // Düzenleme Modu
            setEditingUser(user);
            setFormData({
                userName: user.userName,
                email: user.email,
                password: '', // Şifre düzenlemede boş gelir, gösterilmez
                roles: user.roles || [],
                isActive: user.isActive
            });
        } else {
            // Yeni Ekleme Modu
            setEditingUser(null);
            setFormData(initialFormState);
        }
        setOpen(true);
    };

    const handleSave = async () => {
        try {
            if (editingUser) {
                // GÜNCELLEME İŞLEMİ
                await userService.updateUser(editingUser.id, {
                    isActive: formData.isActive,
                    roles: formData.roles
                });
                alert('Kullanıcı güncellendi.');
            } else {
                // YENİ EKLEME İŞLEMİ
                if (!formData.password) {
                    alert('Şifre belirlemelisiniz.');
                    return;
                }
                await userService.createUser({
                    userName: formData.userName,
                    email: formData.email,
                    password: formData.password,
                    roles: formData.roles
                });
                alert('Kullanıcı oluşturuldu.');
            }

            setOpen(false);
            fetchData(); // Listeyi yenile
        } catch (error: any) {
            alert('İşlem başarısız: ' + (error.response?.data?.message || error.message));
        }
    };

    return (
        <Box sx={{ p: { xs: 2, md: 3 }, overflowX: 'hidden' }}>
            <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" mb={3} alignItems={{ xs: 'flex-start', md: 'center' }} spacing={2}>
                <Box>
                    <Typography variant="h5" fontWeight="bold">Kullanıcı Yönetimi</Typography>
                    <Typography variant="body2" color="text.secondary">Sistem kullanıcılarını ve rollerini yönetin</Typography>
                </Box>
                <Button variant="contained" startIcon={<AddIcon />} onClick={() => handleOpen()} sx={{ display: { xs: 'none', sm: 'flex' } }}>
                    Yeni Kullanıcı
                </Button>
            </Stack>

            {isMobile ? (
                // --- MOBİL GÖRÜNÜM (CARD) ---
                <Box>
                    {users.map((user) => (
                        <Card key={user.id} sx={{ mb: 2 }}>
                            <CardContent>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                                    <Typography variant="h6" fontSize="1rem" fontWeight="bold">{user.userName}</Typography>
                                    <Chip
                                        label={user.isActive ? "Aktif" : "Pasif"}
                                        color={user.isActive ? "success" : "default"}
                                        size="small"
                                    />
                                </Box>
                                <Typography variant="body2" color="text.secondary" gutterBottom>{user.email}</Typography>

                                <Box sx={{ mt: 1 }}>
                                    {user.roles && user.roles.length > 0 ? (
                                        user.roles.map(r => (
                                            <Chip key={r} label={r} size="small" sx={{ mr: 0.5 }} color="primary" variant="outlined" />
                                        ))
                                    ) : (
                                        <Typography variant="caption" color="text.secondary">Rol yok</Typography>
                                    )}
                                </Box>
                            </CardContent>
                            <Divider />
                            <CardActions sx={{ justifyContent: 'flex-end' }}>
                                <Button size="small" startIcon={<EditIcon />} onClick={() => handleOpen(user)}>
                                    Düzenle
                                </Button>
                            </CardActions>
                        </Card>
                    ))}
                </Box>
            ) : (
                // --- MASAÜSTÜ GÖRÜNÜM (TABLE) ---
                <TableContainer component={Paper} elevation={2} sx={{ borderRadius: 3 }}>
                    <Table>
                        <TableHead sx={{ bgcolor: 'background.default' }}>
                            <TableRow>
                                <TableCell>#</TableCell>
                                <TableCell>Kullanıcı Adı</TableCell>
                                <TableCell>Email</TableCell>
                                <TableCell>Roller</TableCell>
                                <TableCell>Durum</TableCell>
                                <TableCell align="right">İşlemler</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {users.map((user) => (
                                <TableRow
                                    key={user.id}
                                    hover
                                    onClick={() => handleOpen(user)}
                                    sx={{ cursor: 'pointer' }}
                                >
                                    <TableCell>
                                        <Typography variant="body2" color="text.secondary">
                                            {users.indexOf(user) + 1}
                                        </Typography>
                                    </TableCell>
                                    <TableCell >{user.userName}</TableCell>
                                    <TableCell>{user.email}</TableCell>
                                    <TableCell>
                                        {user.roles && user.roles.length > 0 ? (
                                            user.roles.map(r => (
                                                <Chip key={r} label={r} size="small" sx={{ mr: 0.5 }} color="primary" variant="outlined" />
                                            ))
                                        ) : (
                                            <Typography variant="caption" color="text.secondary">Rol yok</Typography>
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        <Chip
                                            label={user.isActive ? "Aktif" : "Pasif"}
                                            color={user.isActive ? "success" : "default"}
                                            size="small"
                                        />
                                    </TableCell>
                                    <TableCell align="right">

                                        <IconButton size="small" color="primary" onClick={(e) => { e.stopPropagation(); handleOpen(user); }}>
                                            <EditIcon />
                                        </IconButton>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}

            {/* Kullanıcı Dialog (Ekle & Düzenle) */}
            <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>
                    {editingUser ? `Kullanıcı Düzenle: ${editingUser.userName}` : 'Yeni Kullanıcı Oluştur'}
                </DialogTitle>
                <DialogContent dividers>

                    {/* Düzenleme modunda Kullanıcı Adı ve Email readonly olsun */}
                    <TextField
                        margin="dense" label="Kullanıcı Adı" fullWidth
                        value={formData.userName}
                        disabled={!!editingUser}
                        onChange={(e) => setFormData({ ...formData, userName: e.target.value })}
                    />
                    <TextField
                        margin="dense" label="E-posta" fullWidth type="email"
                        value={formData.email}
                        disabled={!!editingUser}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    />

                    {/* Şifre sadece Yeni Ekleme modunda görünsün */}
                    {!editingUser && (
                        <TextField
                            margin="dense" label="Şifre" fullWidth type="password"
                            value={formData.password}
                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        />
                    )}

                    <FormControl fullWidth margin="dense" sx={{ mt: 2 }}>
                        <InputLabel>Roller</InputLabel>
                        <Select
                            multiple
                            value={formData.roles}
                            onChange={(e) => setFormData({ ...formData, roles: typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value })}
                            input={<OutlinedInput label="Roller" />}
                            renderValue={(selected) => (
                                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                                    {selected.map((value) => (
                                        <Chip key={value} label={value} size="small" />
                                    ))}
                                </Box>
                            )}
                        >
                            {roles.map((role) => (
                                <MenuItem key={role.id} value={role.name}>
                                    {role.name}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>

                    {/* Aktif/Pasif Durumu */}
                    <Box sx={{ mt: 2 }}>
                        <FormControlLabel
                            control={
                                <Switch
                                    checked={formData.isActive}
                                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                                    color="success"
                                />
                            }
                            label={formData.isActive ? "Kullanıcı Aktif" : "Kullanıcı Pasif (Giriş Yapamaz)"}
                        />
                    </Box>

                    {editingUser && (
                        <Alert severity="info" sx={{ mt: 2 }}>
                            Not: Kullanıcı adı ve şifre değiştirme işlemi profil ayarlarından yapılmalıdır. Buradan sadece rol ve durum yönetimi yapılır.
                        </Alert>
                    )}

                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOpen(false)}>İptal</Button>
                    <Button variant="contained" onClick={handleSave}>
                        {editingUser ? 'Güncelle' : 'Oluştur'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}