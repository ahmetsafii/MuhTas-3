// src/server/apiClient.ts
import axios from 'axios';
import { clearTokens, getTokens, saveTokens } from '../utils/storage';

// Your live backend URL
const BASE_URL = 'https://ahmetsafi.com/api';

// 1. Create the base Axios instance
export const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 2. REQUEST INTERCEPTOR: Attach the Access Token to every request
apiClient.interceptors.request.use(
  async (config) => {
    const { accessToken } = await getTokens();
    if (accessToken && config.headers) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// 3. RESPONSE INTERCEPTOR: Handle expired tokens automatically
apiClient.interceptors.response.use(
  (response) => response, // If the request succeeds, just return it
  async (error) => {
    const originalRequest = error.config;

    // If the server returns a 401/403 (Unauthorized/Forbidden) AND we haven't retried yet
    if ((error.response?.status === 401 || error.response?.status === 403) && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const { refreshToken } = await getTokens();
        
        if (!refreshToken) {
          throw new Error('No refresh token available');
        }

        // Call your backend's refresh token endpoint
        // NOTE: We use standard axios here to avoid an infinite loop in the interceptor
        const response = await axios.post(`${BASE_URL}/auth/refresh-token`, {
          requestToken: refreshToken,
        });

        const { accessToken: newAccessToken, refreshToken: newRefreshToken } = response.data;

        // Save the new tokens securely
        await saveTokens(newAccessToken, newRefreshToken);

        // Update the header of the failed request and try it again!
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return apiClient(originalRequest);
        
      } catch (refreshError) {
        // If the refresh token itself is expired or invalid, we must log the user out
        await clearTokens();
        console.error('Refresh token expired, user logged out.');
        // NOTE: Your AuthContext will need to detect this and redirect to login
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export const api = {
  auth: {
    googleLogin: async (idToken: string) => {
      const response = await apiClient.post('/auth/google', { idToken });
      return response.data;
    },
    // --- NEW: Fetch user data using the stored Access Token ---
    getMe: async () => {
      const response = await apiClient.get('/auth/me');
      return response.data;
    }
  },
users: {
    registerFcmToken: async (token: string, deviceInfo: string) => {
      const response = await apiClient.post('/users/fcm-token', { token, deviceInfo });
      return response.data;
    },
    savePushToken: async (data: { token: string }) => {
    // Make sure you have this route in your backend! (e.g., POST /api/users/fcm-token)
    const response = await apiClient.post('/users/fcm-token', data);
    return response.data;
  },
  },

  home: {
    getDashboard: async () => {
      const response = await apiClient.get('/home');
      return response.data;
    },
    selectMainHub: async (deviceId: number) => {
      const response = await apiClient.post('/home/hub', { deviceId });
      return response.data;
    },
    addRelayToHome: async (deviceId: number) => {
      const response = await apiClient.post('/home/relay', { deviceId, pinned: true });
      return response.data;
    },
    removeRelayFromHome: async (deviceId: number) => {
      const response = await apiClient.delete(`/home/relay/${deviceId}`);
      return response.data;
    }
  },

devices: {
    getMyDevices: async () => {
      const response = await apiClient.get('/devices');
      return response.data;
    },
    getDeviceDetails: async (id: string | number) => {
      const response = await apiClient.get(`/devices/${id}`);
      return response.data;
    },
    addDevice: async (deviceData: any) => {
      const response = await apiClient.post('/devices', deviceData);
      return response.data;
    },
    // For toggling ON/OFF or brightness (PATCH /api/devices/{id}/state)
    updateDeviceState: async (id: number, state: any) => {
      const response = await apiClient.patch(`/devices/${id}/state`, state);
      return response.data;
    },
    // For name/room/icon changes (PUT /api/devices/{id})
    updateDeviceInfo: async (id: number, info: any) => {
      const response = await apiClient.put(`/devices/${id}`, info);
      return response.data;
    },
    deleteDevice: async (id: number) => {
      const response = await apiClient.delete(`/devices/${id}`);
      return response.data;
    }
  },

  rooms: {
    getMyRooms: async () => {
      const response = await apiClient.get('/rooms');
      return response.data;
    },
    createRoom: async (name: string, icon: string) => {
      const response = await apiClient.post('/rooms', { name, icon });
      return response.data;
    },
    updateRoom: async (id: number, name: string, icon: string) => {
      const response = await apiClient.put(`/rooms/${id}`, { name, icon });
      return response.data;
    },
    deleteRoom: async (id: number) => {
      const response = await apiClient.delete(`/rooms/${id}`);
      return response.data;
    }
  },

  security: {
    getSettings: async () => {
      const response = await apiClient.get('/security/settings');
      return response.data;
    },
    updateSettings: async (updates: any) => {
      // CHANGED TO PATCH
      const response = await apiClient.patch('/security/settings', updates); 
      return response.data;
    },
    setArmState: async (state: 'DISARMED' | 'ARMED_HOME' | 'ARMED_AWAY') => {
      // CHANGED TO PATCH
      const response = await apiClient.patch('/security/arm', { state }); 
      return response.data;
    },
    getEvents: async () => {
      const response = await apiClient.get('/security/events');
      return response.data;
    },
    getLatestEvent: async () => {
      const response = await apiClient.get('/security/events/latest');
      return response.data;
    },
    getPendingAiEvents: async () => {
      const response = await apiClient.get('/security/ai-events/pending');
      return response.data;
    },
    
    // UPDATED: Now accepts the suggested label
    submitAiFeedback: async (id: number, is_correct: boolean, user_suggested_label?: string | null) => {
      const response = await apiClient.post(`/security/ai-events/${id}/feedback`, { 
        is_correct, 
        user_suggested_label 
      });
      return response.data;
    },

    getDeviceMotion: async (deviceId: number) => {
      const response = await apiClient.get(`/security/motion/device/${deviceId}`);
      return response.data;
    },

    getBreaches: async () => {
      const response = await apiClient.get('/security/breaches');
      return response.data;
    },

    clearBreaches: async (category: 'ALL' | 'MOTION' | 'SOUND') => {
      const response = await apiClient.delete(`/security/breaches/${category}`);
      return response.data;
    },
  },

  automations: {
    getAll: async () => {
      const response = await apiClient.get('/automations');
      return response.data;
    },
    create: async (data: any) => {
      const response = await apiClient.post('/automations', data);
      return response.data;
    },
    toggle: async (id: number, is_enabled: boolean) => {
      const response = await apiClient.patch(`/automations/${id}/toggle`, { is_enabled });
      return response.data;
    },
    delete: async (id: number) => {
      const response = await apiClient.delete(`/automations/${id}`);
      return response.data;
    }
  },

  notifications: {
    getRules: async () => {
      const response = await apiClient.get('/notifications/rules');
      return response.data;
    },
    createRule: async (data: any) => {
      const response = await apiClient.post('/notifications/rules', data);
      return response.data;
    },
    toggleRule: async (id: number, is_enabled: boolean) => {
      const response = await apiClient.patch(`/notifications/rules/${id}/toggle`, { is_enabled });
      return response.data;
    },
    deleteRule: async (id: number) => {
      const response = await apiClient.delete(`/notifications/rules/${id}`);
      return response.data;
    },
    getHistory: async () => {
      const response = await apiClient.get('/notifications/history');
      return response.data;
    },
    markAsRead: async (id: number) => {
      const response = await apiClient.patch(`/notifications/history/${id}/read`);
      return response.data;
    },
    clearHistory: async () => {
      const response = await apiClient.delete('/notifications/history');
      return response.data;
    },
  },
  
support: {
    // Feedback
    submitFeedback: async (data: { category: string; rating?: number; subject?: string; message: string }) => {
      const response = await apiClient.post('/support/feedback', data);
      return response.data;
    },

    // Support Tickets
    getTickets: async () => {
      const response = await apiClient.get('/support/tickets');
      return response.data;
    },
    getTicketDetails: async (id: number | string) => {
      const response = await apiClient.get(`/support/tickets/${id}`);
      return response.data;
    },
    createTicket: async (data: { 
      device_id?: number; 
      subject: string; 
      description: string; 
      category: string; 
      priority?: string 
    }) => {
      const response = await apiClient.post('/support/tickets', data);
      return response.data;
    },
    replyToTicket: async (id: number | string, message: string) => {
      const response = await apiClient.post(`/support/tickets/${id}/messages`, { message });
      return response.data;
    }
  },

  telemetry: {
    getHistory: async (deviceId: number, period: 'hourly' | 'daily' = 'hourly', timeframe?: number) => {
      // Build query string safely
      let query = `?period=${period}`;
      if (timeframe) query += `&timeframe=${timeframe}`;
      
      const response = await apiClient.get(`/telemetry/${deviceId}${query}`);
      return response.data;
    },
    getLatest: async (deviceId: number) => {
      const response = await apiClient.get(`/telemetry/${deviceId}/latest`);
      return response.data;
    },
    getHomeEnergy: async () => {
      const response = await apiClient.get('/telemetry/home/energy');
      return response.data;
    }
  },

  
  payments: {
    subscribe: async (plan: 'monthly' | 'yearly') => {
      const response = await apiClient.post('/payments/subscribe', { plan });
      return response.data;
    },
    cancelSubscription: async (cancelType: 'immediate' | 'period_end') => {
      const response = await apiClient.post('/payments/cancel', { cancelType });
      return response.data;
    },
    updateSubscription: async (newPlan: 'monthly' | 'yearly') => {
      const response = await apiClient.post('/payments/update', { newPlan });
      return response.data;
    },
    getSubscriptionStatus: async () => {
      const response = await apiClient.get('/payments/status');
      return response.data;
    }
  },


};