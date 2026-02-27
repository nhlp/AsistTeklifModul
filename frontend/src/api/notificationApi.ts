import apiClient from './apiClient';

export interface NotificationDto {
    id: string;
    title: string;
    message: string;
    isRead: boolean;
    createdAt: string;
    link?: string; // Deep link URL (e.g. /quotes/{id}, /contracts/{id})
}

export const notificationApi = {
    getUnread: async (): Promise<NotificationDto[]> => {
        const response = await apiClient.get('/api/notifications/unread');
        return response.data;
    },

    markAsRead: async (id: string): Promise<void> => {
        await apiClient.post(`/api/notifications/${id}/read`);
    },

    markAllAsRead: async (): Promise<void> => {
        await apiClient.post('/api/notifications/read-all');
    }
};
