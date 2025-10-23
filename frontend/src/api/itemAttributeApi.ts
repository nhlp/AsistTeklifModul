// src/api/itemAttributeApi.ts
import api from './apiClient';

// ==================== INTERFACES ====================

export interface ItemAttributeDto {
  attributeCode: string;
  attributeDescription: string;
}

// ==================== API METHODS ====================

export const itemAttributeApi = {
  /**
   * Ürün Ana Gruplarını getir (AttributeTypeCode = 1)
   */
  getProductGroups: async (): Promise<ItemAttributeDto[]> => {
    const response = await api.get('/api/ItemAttributes/product-groups');
    return response.data;
  },

  /**
   * Modelleri getir (AttributeTypeCode = 5)
   */
  getModels: async (): Promise<ItemAttributeDto[]> => {
    const response = await api.get('/api/ItemAttributes/models');
    return response.data;
  }
};

export default itemAttributeApi;