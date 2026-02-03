import apiClient from '../api/apiClient';

export interface DeliveryShipmentDto {
    id: string; // Changed to string (Guid)
    waybillNumber: string | null;
    wholesaleWaybillNumber?: string | null;
    customerName: string;
    deliveryAddress: string;
    status: 'ReadyForShipment' | 'Assigned' | 'InCustody' | 'Delivered' | 'DeliveryFailed' | number; // Updated enums to match backend
    sourceType: 'Waybill' | 'WholesaleWaybill';
    courierId?: string; // Guid is string
    assignedDatetTime?: string;
    custodyDateTime?: string;
    deliveryDateTime?: string;
}

export interface AssignCourierDto {
    items: { id: string; isWholesale: boolean }[];
    courierId: string;
}

export interface FailDeliveryDto {
    deliveryShipmentId: string; // Changed name to match backend request if needed? No, backend request uses DeliveryShipmentId property.
    // Wait, backend FailDeliveryRequest has DeliveryShipmentId.
    // So usually we pass object matching.
    reason: string;
    latitude?: string;
    longitude?: string;
}

export interface VerifyOtpDto {
    deliveryShipmentId: string;
    otpCode: string;
}

export interface TakeCustodyRequest {
    deliveryShipmentIds: string[];
}

export interface DeliveryTimelineEventDto {
    status: string;
    timestamp: string;
    description: string;
    user: string;
    isCompleted: boolean;
}

export interface DeliveryItemDto {
    productCode: string;
    productName: string;
    quantity: number;
    serialNumber: string;
}

export interface DeliveryDetailDto {
    id: string;
    waybillNumber: string;
    customerName: string;
    addressText: string;
    sourceType: string;
    status: string | number; // DeliveryStatus enum string or number
    timeline: DeliveryTimelineEventDto[];
    items: DeliveryItemDto[];
    failureReason?: string;
}

export const deliveryService = {
    getPendingDeliveries: async () => {
        const response = await apiClient.get<DeliveryShipmentDto[]>('/api/deliveries/pending');
        return response.data;
    },

    getAllShipments: async () => {
        const response = await apiClient.get<DeliveryShipmentDto[]>('/api/deliveries/all');
        return response.data;
    },

    assignCourier: async (data: AssignCourierDto) => {
        return apiClient.post('/api/deliveries/assign', data);
    },

    getMyJobs: async () => {
        const response = await apiClient.get<DeliveryShipmentDto[]>('/api/deliveries/my-deliveries');
        return response.data;
    },

    getDeliveryDetail: async (id: string) => {
        const response = await apiClient.get<DeliveryDetailDto>(`/api/deliveries/${id}`);
        return response.data;
    },

    takeCustody: async (deliveryIds: string[]) => {
        return apiClient.post('/api/deliveries/take-custody', { deliveryShipmentIds: deliveryIds });
    },

    verifyOtp: async (data: VerifyOtpDto) => {
        return apiClient.post('/api/deliveries/complete', data);
    },

    initiateDelivery: async (id: string) => {
        return apiClient.post(`/api/deliveries/initiate/${id}`);
    },

    failDelivery: async (data: FailDeliveryDto) => {
        return apiClient.post('/api/deliveries/fail', data);
    }
};
