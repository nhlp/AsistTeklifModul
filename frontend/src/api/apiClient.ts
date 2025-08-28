// src/api/apiClient.ts
import axios from "axios";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

// ---- Auth
export interface LoginDto {
  email: string;
  password: string;
}

export const apiLogin = (dto: LoginDto) =>
  apiClient.post("/api/auth/login", dto);

export const apiLogout = () => apiClient.post("/api/auth/logout");

export const apiMe = () => apiClient.get("/api/auth/me");

export interface CustomerDto {
  id: string;
  companyName: string;
  contactPerson: string | null;
  email: string | null;
  phoneNumber: string | null;
  address: string | null;
}

export interface CreateCustomerDto {
  companyName: string;
  contactPerson?: string;
  email?: string;
  phoneNumber?: string;
  address?: string;
  taxOffice?: string;
  taxNumber?: string;
}

// // Login işlemini apiClient üzerinden yöneten fonksiyon
// export const login = async (dto: LoginDto): Promise<void> => {
//   // Axios, backend'den gelen cookie'yi otomatik olarak depolayacaktır.
//   await apiClient.post("/api/auth/login", dto);
// };

// // Logout işlemini yöneten fonksiyon
// export const logout = async (): Promise<void> => {
//   await apiClient.post("/api/auth/logout");
// };

export const getCustomers = async (): Promise<CustomerDto[]> => {
  // apiClient instance'ımız baseURL'i zaten bildiği için sadece endpoint'i yazarız.
  const response = await apiClient.get("/api/customers");
  return response.data;
};

export const createCustomer = async (
  customerData: CreateCustomerDto
): Promise<CreateCustomerDto> => {
  const response = await apiClient.post("/api/customers", customerData);
  return response.data;
};

// Diğer tüm API çağrıları için fonksiyonları buraya ekleyeceğiz.
// Örnek: login, logout vb.

export default apiClient;
