import api from './apiClient';

export interface ProductGroupPriceDto {
    id: string;
    productGroupCode: string;
    price: number;
    currencyCode: string;
    createdAt: string;
    updatedAt?: string;
}

export interface SetPriceRequestDto {
    productGroupCode: string;
    price: number;
    currencyCode: string;
}

export const productGroupPriceApi = {
    getAll: async (): Promise<ProductGroupPriceDto[]> => {
        const response = await api.get<ProductGroupPriceDto[]>('/api/ProductGroupPrices');
        return response.data;
    },

    getByCode: async (groupCode: string): Promise<ProductGroupPriceDto> => {
        const response = await api.get<ProductGroupPriceDto>(`/api/ProductGroupPrices/${groupCode}`);
        return response.data;
    },

    setPrice: async (data: SetPriceRequestDto): Promise<ProductGroupPriceDto> => {
        const response = await api.post<ProductGroupPriceDto>('/api/ProductGroupPrices', data);
        return response.data;
    },

    delete: async (groupCode: string): Promise<void> => {
        await api.delete(`/api/ProductGroupPrices/${groupCode}`);
    }
};
