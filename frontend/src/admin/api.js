import axios from 'axios';

const API_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8001';
const API_BASE = `${API_URL}/api`;

// Admin token storage
const ADMIN_TOKEN_KEY = 'admin_token';

// Create axios instance for admin API
const adminApi = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Token management
export const adminTokenManager = {
  getToken: () => localStorage.getItem(ADMIN_TOKEN_KEY),
  setToken: (token) => localStorage.setItem(ADMIN_TOKEN_KEY, token),
  clearToken: () => localStorage.removeItem(ADMIN_TOKEN_KEY),
};

// Add token to requests
adminApi.interceptors.request.use((config) => {
  const token = adminTokenManager.getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 errors
adminApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      adminTokenManager.clearToken();
      window.location.href = '/admin';
    }
    return Promise.reject(error);
  }
);

// Admin API endpoints
export const adminAuthAPI = {
  login: async (email, password) => {
    const response = await adminApi.post('/admin/login', { email, password });
    if (response.data.token) {
      adminTokenManager.setToken(response.data.token);
    }
    return response.data;
  },
  
  getCurrentAdmin: async () => {
    const response = await adminApi.get('/admin/me');
    return response.data;
  },
  
  logout: () => {
    adminTokenManager.clearToken();
  },
};

export const adminDashboardAPI = {
  getStats: async () => {
    const response = await adminApi.get('/admin/dashboard');
    return response.data;
  },
  getOnboardingMetrics: async () => {
    const response = await adminApi.get('/admin/onboarding-metrics');
    return response.data;
  },
};

export const adminManagersAPI = {
  getAll: async (params = {}) => {
    const response = await adminApi.get('/admin/managers', { params });
    return response.data;
  },
  
  getById: async (managerId) => {
    const response = await adminApi.get(`/admin/managers/${managerId}`);
    return response.data;
  },
  
  updateStatus: async (managerId, status) => {
    const response = await adminApi.patch(`/admin/managers/${managerId}/status`, null, {
      params: { status }
    });
    return response.data;
  },
  
  delete: async (managerId) => {
    const response = await adminApi.delete(`/admin/managers/${managerId}`);
    return response.data;
  },
  
  exportCSV: async (params = {}) => {
    const response = await adminApi.get('/admin/managers/export/csv', {
      params,
      responseType: 'blob'
    });
    
    // Create download link
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    
    // Get filename from response header or use default
    const contentDisposition = response.headers['content-disposition'];
    let filename = 'library_managers.csv';
    if (contentDisposition) {
      const match = contentDisposition.match(/filename=(.+)/);
      if (match) filename = match[1];
    }
    
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
  
  getActivity: async (managerId, params = {}) => {
    const response = await adminApi.get(`/admin/managers/${managerId}/activity`, { params });
    return response.data;
  },
};

export const adminActivityAPI = {
  getLogs: async (params = {}) => {
    const response = await adminApi.get('/admin/activity-logs', { params });
    return response.data;
  },
};

export default adminApi;
