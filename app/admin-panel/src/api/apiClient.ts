import axios from 'axios';

// Make sure this matches your actual backend URL!
const BASE_URL = 'https://ahmetsafi.com/api'; 

export const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// --- REQUEST INTERCEPTOR ---
// This attaches the token to outgoing requests
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// --- RESPONSE INTERCEPTOR (NEW) ---
// This listens for responses coming back from the server
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Login endpoint'inin 401'ini interceptor'a yakalatma —
    // form kendi hata mesajını gösterecek.
    const isLoginRequest = error.config?.url?.includes('/admin/login');

    if (error.response?.status === 401 && !isLoginRequest) {
      console.warn("Token expired or invalid. Redirecting to login...");
      localStorage.removeItem('accessToken');
      window.location.href = '/login';
    }

    return Promise.reject(error);
  }
);

export const api = {
  auth: {
    adminLogin: async (email: string, password: string) => {
      const response = await apiClient.post('/admin/login', { email, password });
      return response.data; 
    }
  },
  dashboard: {
    getStats: async () => {
      const response = await apiClient.get('/admin/dashboard');
      return response.data;
    }
  },
  users: {
    getAll: async () => {
      const response = await apiClient.get('/admin/users');
      return response.data;
    }
  },
  devices: {
    getAll: async () => {
      const response = await apiClient.get('/admin/devices');
      return response.data;
    },
    addDevice: async (data: { serial_number: string; model_number: string; device_type: string }) => {
      const response = await apiClient.post('/admin/devices', data);
      return response.data;
    }
  },
  support: {
    getFeedback: async () => {
      const response = await apiClient.get('/admin/feedback');
      return response.data;
    },
    markFeedbackReviewed: async (id: number | string) => {
      const response = await apiClient.patch(`/admin/feedback/${id}/review`);
      return response.data;
    },
    getTickets: async () => {
      const response = await apiClient.get('/admin/tickets');
      return response.data;
    },
    getTicketDetails: async (id: number | string) => {
      const response = await apiClient.get(`/admin/tickets/${id}`);
      return response.data;
    },
    replyToTicket: async (id: number | string, message: string, status?: string) => {
      const response = await apiClient.post(`/admin/tickets/${id}/reply`, { message, status });
      return response.data;
    }
  },
  ai: {
    getRatedEvents: async () => {
      const response = await apiClient.get('/admin/ai-events');
      return response.data;
    }
  }
};