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
        // IIS/WebDAV 405 hatasını aşmak için PUT yerine POST kullanıyoruz
        return apiClient.post(`/api/Roles/update/${id}`, data);
    },

    deleteRole: async (id: string) => {
        // IIS/WebDAV 405 hatasını aşmak için DELETE yerine POST kullanıyoruz (Soft Delete)
        return apiClient.post(`/api/Roles/delete/${id}`);
    }
};