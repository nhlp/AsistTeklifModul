import apiClient from '../api/apiClient';

export interface RoleDto {
    id: string;
    name: string;
    permissions: string[];
}

export interface CreateRoleDto {
    name: string;
    permissions: string[];
}

export const roleService = {
    getAllRoles: async () => {
        // DÜZELTME: Başına /api eklendi
        const response = await apiClient.get<RoleDto[]>('/api/Roles');
        return response.data;
    },
    
    getAllPermissions: async () => {
        // DÜZELTME: Başına /api eklendi
        const response = await apiClient.get<string[]>('/api/Roles/permissions');
        return response.data;
    },

    createRole: async (data: CreateRoleDto) => {
        // DÜZELTME: Başına /api eklendi
        return apiClient.post('/api/Roles', data);
    },

    updateRole: async (id: string, data: CreateRoleDto) => {
        return apiClient.put(`/api/Roles/${id}`, data);
    },

    deleteRole: async (id: string) => {
        return apiClient.delete(`/api/Roles/${id}`);
    }
};