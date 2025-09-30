// src/services/apiClient.ts - Profesyonel Token Yönetimi
import axios, { AxiosError, type InternalAxiosRequestConfig, type AxiosResponse } from 'axios';

// Environment'tan base URL al, yoksa default kullan
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5183" || "http://localhost:8088";

// Ana API client instance
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000, // 30 saniye timeoutghgfhjgfj ghfdg 
  headers: { 
    "Content-Type": "application/json",
    "Accept": "application/json"
  },
  withCredentials: false // JWT kullanıyoruz, cookie değil
});

// Token yönetim fonksiyonları
const TokenManager = {
  getToken: (): string | null => localStorage.getItem('access_token'),
  setToken: (token: string): void => localStorage.setItem('access_token', token),
  removeToken: (): void => localStorage.removeItem('access_token'),
  isTokenPresent: (): boolean => !!localStorage.getItem('access_token')
};

// Request Interceptor - Her isteğe token ekle
apiClient.interceptors.request.use(
  // 1. Parametre tipini 'InternalAxiosRequestConfig' olarak değiştirin.
  (config: InternalAxiosRequestConfig) => {
    const token = TokenManager.getToken();
    
    if (token) {
      // 2. 'config.headers' artık tanımsız olamaz. Doğrudan atama yapın.
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor - Hata yönetimi
apiClient.interceptors.response.use(
  (response: AxiosResponse): AxiosResponse => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      TokenManager.removeToken();
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Tip tanımları
export interface CustomerDto {
  id: string;
  currAccCode?: string | null;
  currAccDescription: string;
  customerType: number;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  communications: CustomerCommunicationDto[];
}

export interface CustomerCommunicationDto {
  commAddress: string;
  communicationType: number;
}

export interface CreateCustomerDto {
  currAccDescription: string;
  customerType: number;
  firstName?: string;
  lastName?: string;
  identityNum?: string;
  taxOffice?: string;
  taxNumber?: string;
  mersisNum?: string;
  creditLimit: number;
  addresses: AddressDto[];
  communications: CustomerCommunicationDto[];
}

export interface AddressDto {
  address: string;
  addressTypeCode?: string;
  cityCode?: string;
  countryCode?: string;
  stateCode?: string;
  districtCode?: string;
}

// Auth endpoint'leri
export const authService = {
  login: async (email: string, password: string) => {
    const response = await apiClient.post("/api/auth/login", { email, password });
    if (response.data.token) {
      TokenManager.setToken(response.data.token);
    }
    return response.data;
  },
  logout: async () => {
    try {
      await apiClient.post("/api/auth/logout");
    } finally {
      TokenManager.removeToken();
    }
  },
  me: async () => {
    const response = await apiClient.get("/api/auth/me");
    return response.data;
  }
};

// ✅ Default export
export default apiClient;
