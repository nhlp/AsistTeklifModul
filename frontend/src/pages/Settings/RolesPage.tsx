import React, { useEffect, useState } from 'react';
import {
    Box, Button, Card, CardContent, Checkbox, Chip, Dialog, DialogActions,
    DialogContent, DialogTitle, Divider, FormControlLabel, Grid, IconButton,
    Paper, Stack, TextField, Typography
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import SecurityIcon from '@mui/icons-material/Security';
import { roleService, RoleDto } from '../../services/roleService';
import { getPermissionLabel, getPermissionDesc, GROUP_TRANSLATIONS } from '../../constants/permissionTranslations';

const groupPermissions = (perms: string[]) => {
    const groups: { [key: string]: string[] } = {};
    perms.forEach(p => {
        const parts = p.split('.');
        const groupName = parts.length > 2 ? parts[1] : 'General';
        if (!groups[groupName]) groups[groupName] = [];
        groups[groupName].push(p);
    });
    return groups;
};

export default function RolesPage() {
    const [roles, setRoles] = useState<RoleDto[]>([]);
    const [allPermissions, setAllPermissions] = useState<string[]>([]);
    const [open, setOpen] = useState(false);

    const [editingRole, setEditingRole] = useState<RoleDto | null>(null);
    const [roleName, setRoleName] = useState('');
    const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
    const [expandedRoleIds, setExpandedRoleIds] = useState<string[]>([]);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const [rolesData, permsData] = await Promise.all([
                roleService.getAllRoles(),
                roleService.getAllPermissions()
            ]);
            setRoles(rolesData);

            // Backend'den gelmeyen ama frontend'de yönetmek istediğimiz yetkileri ekleyelim
            const extraPermissions = [
                "Permissions.Products.Search"
            ];
            const combinedPerms = Array.from(new Set([...permsData, ...extraPermissions]));
            setAllPermissions(combinedPerms);
        } catch (error) {
            console.error("Roller yüklenirken hata oluştu", error);
        }
    };

    const handleOpen = (role?: RoleDto) => {
        if (role) {
            setEditingRole(role);
            setRoleName(role.name);
            setSelectedPerms(role.permissions);
        } else {
            setEditingRole(null);
            setRoleName('');
            setSelectedPerms([]);
        }
        setOpen(true);
    };

    const handleClose = () => setOpen(false);

    const handleSave = async () => {
        try {
            const dto = { name: roleName, permissions: selectedPerms };
            if (editingRole) {
                await roleService.updateRole(editingRole.id, dto);
            } else {
                await roleService.createRole(dto);
            }
            setOpen(false);
            fetchData();
        } catch (error: any) {
            console.error("Rol kaydetme hatası:", error);
            const msg = error.response?.data || error.message || 'İşlem başarısız oldu.';
            alert(typeof msg === 'string' ? msg : JSON.stringify(msg));
        }
    };

    const handleDelete = async (id: string) => {
        if (window.confirm('Bu rolü silmek istediğinize emin misiniz?')) {
            try {
                await roleService.deleteRole(id);
                fetchData();
            } catch (error) {
                alert('Silinemedi.');
            }
        }
    };

    const togglePermission = (perm: string) => {
        setSelectedPerms(prev =>
            prev.includes(perm) ? prev.filter(p => p !== perm) : [...prev, perm]
        );
    };

    const toggleExpand = (roleId: string) => {
        setExpandedRoleIds(prev =>
            prev.includes(roleId) ? prev.filter(id => id !== roleId) : [...prev, roleId]
        );
    };

    const groupedPermissions = groupPermissions(allPermissions);

    return (
        <Box sx={{ p: 3 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
                <Typography variant="h5" fontWeight="bold">Rol ve Yetki Yönetimi</Typography>
                <Button variant="contained" startIcon={<AddIcon />} onClick={() => handleOpen()}>
                    Yeni Rol Ekle
                </Button>
            </Stack>

            <Grid container spacing={3}>
                {roles.map((role) => {
                    const isExpanded = expandedRoleIds.includes(role.id);
                    const visiblePerms = isExpanded ? role.permissions : role.permissions.slice(0, 5);
                    const remainingCount = role.permissions.length - 5;

                    return (
                        <Grid item xs={12} md={6} lg={4} key={role.id}>
                            <Card elevation={3} sx={{ borderRadius: 3, height: '100%', display: 'flex', flexDirection: 'column' }}>
                                <CardContent sx={{ flexGrow: 1 }}>
                                    <Stack direction="row" alignItems="center" spacing={1} mb={2}>
                                        <SecurityIcon color="primary" />
                                        <Typography variant="h6">{role.name}</Typography>
                                    </Stack>
                                    <Divider sx={{ mb: 2 }} />
                                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mb: 2 }}>
                                        {visiblePerms.length > 0 ? (
                                            visiblePerms.map(p => (
                                                <Chip key={p} label={getPermissionLabel(p)} size="small" variant="outlined" />
                                            ))
                                        ) : (
                                            <Typography variant="caption" color="text.secondary">Yetki yok</Typography>
                                        )}

                                        {role.permissions.length > 5 && (
                                            <Chip
                                                label={isExpanded ? "Daha az" : `+${remainingCount} daha`}
                                                size="small"
                                                color="primary"
                                                onClick={() => toggleExpand(role.id)}
                                                sx={{ cursor: 'pointer', fontWeight: 'bold' }}
                                            />
                                        )}
                                    </Box>
                                </CardContent>
                                <CardContent sx={{ pt: 0 }}>
                                    <Stack direction="row" justifyContent="flex-end" spacing={1}>
                                        <IconButton size="small" onClick={() => handleOpen(role)}><EditIcon /></IconButton>
                                        {role.name !== 'Admin' && (
                                            <IconButton size="small" color="error" onClick={() => handleDelete(role.id)}><DeleteIcon /></IconButton>
                                        )}
                                    </Stack>
                                </CardContent>
                            </Card>
                        </Grid>
                    );
                })}
            </Grid>

            {/* Dialog */}
            <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
                <DialogTitle>{editingRole ? 'Rolü Düzenle' : 'Yeni Rol Oluştur'}</DialogTitle>
                <DialogContent dividers>
                    <TextField
                        autoFocus
                        margin="dense"
                        label="Rol Adı"
                        fullWidth
                        value={roleName}
                        onChange={(e) => setRoleName(e.target.value)}
                        disabled={editingRole?.name === 'Admin'}
                        sx={{ mb: 3 }}
                    />
                    <Typography variant="subtitle1" gutterBottom fontWeight="bold">Yetkiler</Typography>
                    <Grid container spacing={2}>
                        {Object.keys(groupedPermissions).map(group => (
                            <Grid item xs={12} sm={6} key={group}>
                                <Paper variant="outlined" sx={{ p: 2 }}>
                                    <Typography variant="caption" color="primary" fontWeight="bold">
                                        {GROUP_TRANSLATIONS[group.toUpperCase()] || group.toUpperCase()}
                                    </Typography>
                                    <Stack>

                                        {groupedPermissions[group].map(perm => (
                                            <FormControlLabel
                                                key={perm}
                                                control={
                                                    <Checkbox
                                                        checked={selectedPerms.includes(perm)}
                                                        onChange={() => togglePermission(perm)}
                                                        size="small"
                                                    />
                                                }
                                                label={
                                                    <Box>
                                                        <Typography variant="body2" fontWeight="500">
                                                            {getPermissionLabel(perm)} {/* Türkçe İsim */}
                                                        </Typography>
                                                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                                            {getPermissionDesc(perm)} {/* Açıklama */}
                                                        </Typography>
                                                    </Box>
                                                }
                                                sx={{ alignItems: 'flex-start', mb: 1 }} // Hizalama ayarı
                                            />
                                        ))}
                                    </Stack>
                                </Paper>
                            </Grid>
                        ))}
                    </Grid>
                </DialogContent>
                <DialogActions>
                    <Button onClick={handleClose}>İptal</Button>
                    <Button onClick={handleSave} variant="contained">Kaydet</Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}