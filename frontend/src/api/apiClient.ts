// src/services/apiClient.ts - DÜZELTİLMİŞ VERSİYON
import axios, { AxiosError, type InternalAxiosRequestConfig, type AxiosResponse } from 'axios';

// DÜZELTME: IIS Reverse Proxy kullanıldığı için boş baseURL kullanıyoruz.
// Frontend IIS sitesi (port 3000) /api isteklerini otomatik olarak backend'e (port 8088) yönlendiriyor.
// Bu sayede hem localhost hem de dış IP üzerinden sorunsuz çalışır.
export const API_BASE_URL = '';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000, 
  headers: { 
    "Content-Type": "application/json",
    "Accept": "application/json"
  },
  withCredentials: false
});

// --- Token Manager (Aynen Kalıyor) ---
const TokenManager = {
  getToken: (): string | null => localStorage.getItem('access_token'),
  setToken: (token: string): void => localStorage.setItem('access_token', token),
  removeToken: (): void => localStorage.removeItem('access_token'),
  isTokenPresent: (): boolean => !!localStorage.getItem('access_token')
};

// --- Interceptors (Hata Vermemesi İçin Güncelledim) ---
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = TokenManager.getToken();
    if (token && config.headers) {
       config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response: AxiosResponse): AxiosResponse => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      TokenManager.removeToken();
      // Sonsuz döngüye girmemesi için kontrol
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// --- Auth Service (Aynen Kalıyor) ---
export const authService = {
  login: async (email: string, password: string) => {
    // Burada zaten /api... ile başlıyor. BaseURL boş olmalı.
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
  },
  changePassword: async (data: any) => {
    return apiClient.post("/api/auth/change-password", data);
  }
};

export default apiClient;