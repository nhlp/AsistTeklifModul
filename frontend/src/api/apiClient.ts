import axios from "axios";

// .env dosyasından API'nin temel URL'ini alıyoruz.
// Bu, geliştirme ve production ortamları arasında kolayca geçiş yapmamızı sağlar.
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  //
  // Bu ayar, Axios'a kaynaklar arası (cross-origin) isteklere
  // cookie gibi kimlik bilgilerini eklemesini söyler.
  // Backend'deki CORS politikasında AllowCredentials() true olduğu için bu çalışacaktır.
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// --- API Fonksiyonları ---
// Müşteri verilerini çekmek için bir fonksiyon. Artık sayfa bileşenleri doğrudan
// axios'u değil, bu daha anlamlı fonksiyonu çağıracak.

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
// Login ve Logout için DTO'ları tanımlıyoruz
export interface LoginDto {
  email: string;
  password: string;
}

// Login işlemini apiClient üzerinden yöneten fonksiyon
export const login = async (dto: LoginDto): Promise<void> => {
  // Axios, backend'den gelen cookie'yi otomatik olarak depolayacaktır.
  await apiClient.post("/api/v1/auth/login", dto);
};

// Logout işlemini yöneten fonksiyon
export const logout = async (): Promise<void> => {
  await apiClient.post("/api/v1/auth/logout");
};

export const getCustomers = async (): Promise<CustomerDto[]> => {
  // apiClient instance'ımız baseURL'i zaten bildiği için sadece endpoint'i yazarız.
  const response = await apiClient.get("/api/v1/customers");
  return response.data;
};

export const createCustomer = async (
  customerData: CreateCustomerDto
): Promise<CustomerDto> => {
  const response = await apiClient.post("/api/v1/customers", customerData);
  return response.data;
};

// Diğer tüm API çağrıları için fonksiyonları buraya ekleyeceğiz.
// Örnek: login, logout vb.

export default apiClient;
