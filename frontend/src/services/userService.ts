import apiClient from '../api/apiClient';

export interface UserDto {
    id: string;
    userName: string;
    email: string;
    isActive: boolean;
    roles: string[]; // Rol isimleri listesi
}

export interface CreateUserDto {
    userName: string;
    email: string;
    password: string;
    roles: string[]; // Seçilen rol ID'leri veya İsimleri (Backend mantığına göre, biz isim göndereceğiz)
}
export interface UpdateUserDto {
    isActive: boolean;
    roles: string[];
}
export const userService = {
    getAllUsers: async () => {
        const response = await apiClient.get<UserDto[]>('/api/Users');
        return response.data;
    },

    createUser: async (data: CreateUserDto) => {
        return apiClient.post('/api/Users', data);
    },
    updateUser: async (id: string, data: UpdateUserDto) => {
        return apiClient.post(`/api/Users/update/${id}`, data);
    },
    // Kullanıcıya rol atama/güncelleme
    updateUserRoles: async (userId: string, roles: string[]) => {
        return apiClient.post(`/api/Users/update/${userId}/roles`, roles);
    },

    toggleActive: async (userId: string) => {
        return apiClient.patch(`/api/Users/${userId}/toggle-active`);
    }
};