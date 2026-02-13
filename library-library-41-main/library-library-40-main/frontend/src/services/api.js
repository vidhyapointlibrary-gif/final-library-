import axios from 'axios';

const API_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8001';
const API_BASE = `${API_URL}/api`;

// Token storage keys
const TOKEN_KEY = 'token';
const REFRESH_TOKEN_KEY = 'refreshToken';
const TOKEN_EXPIRY_KEY = 'tokenExpiry';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Token management utilities
const tokenManager = {
  getAccessToken: () => localStorage.getItem(TOKEN_KEY),
  getRefreshToken: () => localStorage.getItem(REFRESH_TOKEN_KEY),
  getTokenExpiry: () => localStorage.getItem(TOKEN_EXPIRY_KEY),
  
  setTokens: (accessToken, refreshToken, expiresIn) => {
    localStorage.setItem(TOKEN_KEY, accessToken);
    if (refreshToken) {
      localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    }
    if (expiresIn) {
      // Store expiry time as timestamp
      const expiryTime = Date.now() + (expiresIn * 1000);
      localStorage.setItem(TOKEN_EXPIRY_KEY, expiryTime.toString());
    }
  },
  
  clearTokens: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(TOKEN_EXPIRY_KEY);
  },
  
  isTokenExpiringSoon: () => {
    const expiry = localStorage.getItem(TOKEN_EXPIRY_KEY);
    if (!expiry) return false;
    // Check if token expires in less than 2 minutes
    return Date.now() > (parseInt(expiry) - 120000);
  },
  
  hasRefreshToken: () => !!localStorage.getItem(REFRESH_TOKEN_KEY),
};

// Flag to prevent multiple simultaneous refresh requests
let isRefreshing = false;
let refreshSubscribers = [];

const subscribeToTokenRefresh = (callback) => {
  refreshSubscribers.push(callback);
};

const onTokenRefreshed = (newToken) => {
  refreshSubscribers.forEach(callback => callback(newToken));
  refreshSubscribers = [];
};

// Refresh token function
const refreshAccessToken = async () => {
  const refreshToken = tokenManager.getRefreshToken();
  if (!refreshToken) {
    throw new Error('No refresh token available');
  }
  
  const response = await axios.post(`${API_BASE}/auth/refresh`, {
    refreshToken: refreshToken
  });
  
  const { token, refreshToken: newRefreshToken, expiresIn } = response.data;
  tokenManager.setTokens(token, newRefreshToken, expiresIn);
  
  return token;
};

// Add token to requests
api.interceptors.request.use(async (config) => {
  let token = tokenManager.getAccessToken();
  
  // Check if token is expiring soon and we have a refresh token
  if (tokenManager.isTokenExpiringSoon() && tokenManager.hasRefreshToken()) {
    if (!isRefreshing) {
      isRefreshing = true;
      try {
        token = await refreshAccessToken();
        onTokenRefreshed(token);
      } catch (error) {
        console.error('Token refresh failed:', error);
        tokenManager.clearTokens();
      } finally {
        isRefreshing = false;
      }
    } else {
      // Wait for the ongoing refresh to complete
      token = await new Promise(resolve => {
        subscribeToTokenRefresh(newToken => {
          resolve(newToken);
        });
      });
    }
  }
  
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 errors with automatic retry after refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    if (error.response?.status === 401 && !originalRequest._retry) {
      // Don't redirect for library-profile - it might just not exist yet
      const url = originalRequest?.url || '';
      if (url.includes('library-profile')) {
        return Promise.reject(error);
      }
      
      // Try to refresh token if we have a refresh token
      if (tokenManager.hasRefreshToken()) {
        originalRequest._retry = true;
        
        if (!isRefreshing) {
          isRefreshing = true;
          try {
            const newToken = await refreshAccessToken();
            onTokenRefreshed(newToken);
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return api(originalRequest);
          } catch (refreshError) {
            console.error('Token refresh failed:', refreshError);
            tokenManager.clearTokens();
            window.location.href = '/';
            return Promise.reject(refreshError);
          } finally {
            isRefreshing = false;
          }
        } else {
          // Wait for ongoing refresh
          return new Promise(resolve => {
            subscribeToTokenRefresh(newToken => {
              originalRequest.headers.Authorization = `Bearer ${newToken}`;
              resolve(api(originalRequest));
            });
          });
        }
      }
      
      // No refresh token, clear and redirect
      tokenManager.clearTokens();
      window.location.href = '/';
    }
    return Promise.reject(error);
  }
);

// ==================== AUTH API ====================

export const authAPI = {
  login: async (email, password, rememberMe = false) => {
    const response = await api.post('/auth/login', { email, password, rememberMe });
    if (response.data.token) {
      tokenManager.setTokens(
        response.data.token,
        response.data.refreshToken,
        response.data.expiresIn
      );
    }
    return response.data;
  },
  
  register: async (userData) => {
    const response = await api.post('/auth/register', userData);
    if (response.data.token) {
      tokenManager.setTokens(
        response.data.token,
        response.data.refreshToken,
        response.data.expiresIn
      );
    }
    return response.data;
  },
  
  forgotPassword: async (email) => {
    const response = await api.post('/auth/forgot-password', { email });
    return response.data;
  },
  
  getCurrentUser: async () => {
    const response = await api.get('/auth/me');
    return response.data;
  },
  
  logout: () => {
    tokenManager.clearTokens();
  },
  
  // Check if user has valid session (for auto-login)
  hasValidSession: () => {
    const token = tokenManager.getAccessToken();
    const refreshToken = tokenManager.getRefreshToken();
    return !!(token || refreshToken);
  },
  
  // Manually refresh token
  refreshToken: async () => {
    const newToken = await refreshAccessToken();
    return newToken;
  },
  
  // Change password
  changePassword: async (currentPassword, newPassword) => {
    const response = await api.post('/auth/change-password', { currentPassword, newPassword });
    return response.data;
  },
  
  // Deactivate account
  deactivateAccount: async (password, reason = null) => {
    const response = await api.post('/auth/deactivate-account', { password, reason });
    return response.data;
  },
};

// ==================== STUDENT API ====================

export const studentAPI = {
  getAll: async (filters) => {
    const params = new URLSearchParams();
    if (filters?.status) params.append('status', filters.status);
    if (filters?.search) params.append('search', filters.search);
    
    const queryString = params.toString();
    const response = await api.get(`/students${queryString ? `?${queryString}` : ''}`);
    return response.data;
  },
  
  getById: async (id) => {
    const response = await api.get(`/students/${id}`);
    return response.data;
  },
  
  getProfile: async (studentId) => {
    const response = await api.get(`/students/${studentId}/profile`);
    return response.data;
  },
  
  updateProfile: async (studentId, data) => {
    const response = await api.put(`/students/${studentId}/profile`, data);
    return response.data;
  },
  
  create: async (student) => {
    const response = await api.post('/students', student);
    return response.data;
  },
  
  update: async (id, student) => {
    const response = await api.put(`/students/${id}`, student);
    return response.data;
  },
  
  updateStatus: async (id, status) => {
    const response = await api.patch(`/students/${id}/status?status=${status}`);
    return response.data;
  },
  
  delete: async (id) => {
    await api.delete(`/students/${id}`);
  },
};

// ==================== STAFF API ====================

export const staffAPI = {
  getAll: async () => {
    const response = await api.get('/staff');
    return response.data;
  },
  
  getById: async (id) => {
    const response = await api.get(`/staff/${id}`);
    return response.data;
  },
  
  create: async (staff) => {
    const response = await api.post('/staff', staff);
    return response.data;
  },
  
  update: async (id, staff) => {
    const response = await api.put(`/staff/${id}`, staff);
    return response.data;
  },
  
  delete: async (id) => {
    await api.delete(`/staff/${id}`);
  },
  
  verifyPassword: async (staffId, password) => {
    const response = await api.post('/staff/verify-password', { staffId, password });
    return response.data;
  },
  
  getAttendance: async (staffId) => {
    const response = await api.get(`/staff-attendance?staff_id=${staffId}`);
    return response.data;
  },
  
  getAttendanceSummary: async (staffId, month, year) => {
    const params = new URLSearchParams();
    if (staffId) params.append('staff_id', staffId);
    if (month) params.append('month', month);
    if (year) params.append('year', year);
    const response = await api.get(`/staff-attendance/summary?${params.toString()}`);
    return response.data;
  },
  
  disburseSalary: async (data) => {
    const response = await api.post('/staff/disburse-salary', data);
    return response.data;
  },
  
  getSalaryPayments: async (staffId) => {
    const params = staffId ? `?staff_id=${staffId}` : '';
    const response = await api.get(`/staff/salary-payments${params}`);
    return response.data;
  },
};

// ==================== SEAT API ====================

export const seatAPI = {
  getAll: async (status) => {
    const params = status ? `?status=${status}` : '';
    const response = await api.get(`/seats${params}`);
    return response.data;
  },
  
  getById: async (id) => {
    const response = await api.get(`/seats/${id}`);
    return response.data;
  },
  
  getByHall: async (hallId) => {
    const response = await api.get(`/halls/${hallId}/seats`);
    return response.data;
  },
  
  create: async (seat) => {
    const response = await api.post('/seats', seat);
    return response.data;
  },
  
  update: async (id, seat) => {
    const response = await api.put(`/seats/${id}`, seat);
    return response.data;
  },
  
  delete: async (id) => {
    await api.delete(`/seats/${id}`);
  },
  
  getRecommendations: async (preferences) => {
    const params = new URLSearchParams();
    if (preferences.preferredSlot) params.append('preferred_slot', preferences.preferredSlot);
    if (preferences.preferredStartTime) params.append('preferred_start_time', preferences.preferredStartTime);
    if (preferences.preferredEndTime) params.append('preferred_end_time', preferences.preferredEndTime);
    if (preferences.hallId) params.append('hall_id', preferences.hallId);
    const response = await api.get(`/seats/recommendations?${params.toString()}`);
    return response.data;
  },
};

// ==================== HALL API ====================

export const hallAPI = {
  getAll: async () => {
    const response = await api.get('/halls');
    return response.data;
  },
  
  getById: async (id) => {
    const response = await api.get(`/halls/${id}`);
    return response.data;
  },
  
  create: async (hall) => {
    const response = await api.post('/halls', hall);
    return response.data;
  },
  
  update: async (id, hall) => {
    const response = await api.put(`/halls/${id}`, hall);
    return response.data;
  },
  
  delete: async (id) => {
    await api.delete(`/halls/${id}`);
  },
  
  getSeats: async (hallId) => {
    const response = await api.get(`/halls/${hallId}/seats`);
    return response.data;
  },
};

// ==================== SEAT HISTORY API ====================

export const seatHistoryAPI = {
  getAll: async (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.seatId) params.append('seat_id', filters.seatId);
    if (filters.studentId) params.append('student_id', filters.studentId);
    if (filters.action) params.append('action', filters.action);
    if (filters.limit) params.append('limit', filters.limit);
    
    const response = await api.get(`/seat-history?${params.toString()}`);
    return response.data;
  },
  
  getBySeat: async (seatId, limit = 20) => {
    const response = await api.get(`/seat-history/seat/${seatId}?limit=${limit}`);
    return response.data;
  },
  
  getByStudent: async (studentId, limit = 20) => {
    const response = await api.get(`/seat-history/student/${studentId}?limit=${limit}`);
    return response.data;
  },
  
  create: async (historyEntry) => {
    const response = await api.post('/seat-history', historyEntry);
    return response.data;
  },
};

// ==================== SEAT ASSIGNMENT API ====================

export const seatAssignmentAPI = {
  getAll: async (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.seatId) params.append('seat_id', filters.seatId);
    if (filters.studentId) params.append('student_id', filters.studentId);
    if (filters.timeSlot) params.append('time_slot', filters.timeSlot);
    if (filters.status) params.append('status', filters.status);
    
    const response = await api.get(`/seat-assignments?${params.toString()}`);
    return response.data;
  },
  
  getBySeat: async (seatId) => {
    const response = await api.get(`/seat-assignments/seat/${seatId}`);
    return response.data;
  },
  
  getAvailableSlots: async (seatId) => {
    const response = await api.get(`/seat-assignments/available-slots/${seatId}`);
    return response.data;
  },
  
  create: async (assignment) => {
    const response = await api.post('/seat-assignments', assignment);
    return response.data;
  },
  
  update: async (id, data) => {
    const response = await api.put(`/seat-assignments/${id}`, data);
    return response.data;
  },
  
  delete: async (id) => {
    const response = await api.delete(`/seat-assignments/${id}`);
    return response.data;
  },
  
  getSuggestedStudents: async (seatId, timeSlot = null) => {
    const params = new URLSearchParams();
    if (timeSlot) params.append('time_slot', timeSlot);
    const response = await api.get(`/seats/${seatId}/suggested-students?${params.toString()}`);
    return response.data;
  },
};

// ==================== WAITLIST API ====================

export const waitlistAPI = {
  getAll: async (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.seatId) params.append('seat_id', filters.seatId);
    if (filters.studentId) params.append('student_id', filters.studentId);
    if (filters.status) params.append('status', filters.status || 'waiting');
    
    const response = await api.get(`/waitlist?${params.toString()}`);
    return response.data;
  },
  
  add: async (data) => {
    const response = await api.post('/waitlist', data);
    return response.data;
  },
  
  updateStatus: async (entryId, status) => {
    const response = await api.patch(`/waitlist/${entryId}/status?status=${status}`);
    return response.data;
  },
  
  remove: async (entryId) => {
    const response = await api.delete(`/waitlist/${entryId}`);
    return response.data;
  },
};

// ==================== PAYMENT API ====================

export const paymentAPI = {
  getAll: async (filters) => {
    const params = new URLSearchParams();
    if (filters?.studentId) params.append('student_id', filters.studentId);
    if (filters?.status) params.append('status', filters.status);
    
    const response = await api.get(`/payments?${params.toString()}`);
    return response.data;
  },
  
  create: async (payment) => {
    const response = await api.post('/payments', payment);
    return response.data;
  },
  
  update: async (id, payment) => {
    const response = await api.put(`/payments/${id}`, payment);
    return response.data;
  },
  
  delete: async (id) => {
    await api.delete(`/payments/${id}`);
  },
};

// ==================== EXPENSE API ====================

export const expenseAPI = {
  getAll: async () => {
    const response = await api.get('/expenses');
    return response.data;
  },
  
  getTrend: async () => {
    const response = await api.get('/expenses/trend');
    return response.data;
  },
  
  create: async (expense) => {
    const response = await api.post('/expenses', expense);
    return response.data;
  },
  
  update: async (id, expense) => {
    const response = await api.put(`/expenses/${id}`, expense);
    return response.data;
  },
};

// ==================== WIFI MANAGEMENT API ====================

export const wifiAPI = {
  // Plans
  getPlans: async (status) => {
    const params = status ? `?status=${status}` : '';
    const response = await api.get(`/wifi-plans${params}`);
    return response.data;
  },
  
  getPlan: async (id) => {
    const response = await api.get(`/wifi-plans/${id}`);
    return response.data;
  },
  
  createPlan: async (plan) => {
    const response = await api.post('/wifi-plans', plan);
    return response.data;
  },
  
  updatePlan: async (id, plan) => {
    const response = await api.put(`/wifi-plans/${id}`, plan);
    return response.data;
  },
  
  deletePlan: async (id) => {
    await api.delete(`/wifi-plans/${id}`);
  },
  
  // Expenses
  getExpenses: async (planId, status) => {
    const params = new URLSearchParams();
    if (planId) params.append('plan_id', planId);
    if (status) params.append('status', status);
    const response = await api.get(`/wifi-expenses?${params.toString()}`);
    return response.data;
  },
  
  createExpense: async (expense) => {
    const response = await api.post('/wifi-expenses', expense);
    return response.data;
  },
  
  updateExpense: async (id, expense) => {
    const response = await api.put(`/wifi-expenses/${id}`, expense);
    return response.data;
  },
  
  markExpensePaid: async (id, paymentMode, transactionId) => {
    const params = new URLSearchParams({ payment_mode: paymentMode });
    if (transactionId) params.append('transaction_id', transactionId);
    const response = await api.patch(`/wifi-expenses/${id}/mark-paid?${params.toString()}`);
    return response.data;
  },
  
  deleteExpense: async (id) => {
    await api.delete(`/wifi-expenses/${id}`);
  },
  
  // Summary
  getSummary: async () => {
    const response = await api.get('/wifi-summary');
    return response.data;
  },
};

// ==================== REMINDER API ====================

export const reminderAPI = {
  getAll: async (filters) => {
    const params = new URLSearchParams();
    if (filters?.type) params.append('type', filters.type);
    if (filters?.status) params.append('status', filters.status);
    
    const response = await api.get(`/reminders?${params.toString()}`);
    return response.data;
  },
  
  create: async (reminder) => {
    const response = await api.post('/reminders', reminder);
    return response.data;
  },
  
  update: async (id, reminder) => {
    const response = await api.put(`/reminders/${id}`, reminder);
    return response.data;
  },
  
  updateStatus: async (id, status) => {
    const response = await api.patch(`/reminders/${id}/status?status=${status}`);
    return response.data;
  },
  
  delete: async (id) => {
    await api.delete(`/reminders/${id}`);
  },
  
  bulkAction: async (action, reminderIds) => {
    const response = await api.post(`/reminders/bulk-action?action=${action}`, reminderIds);
    return response.data;
  },
  
  // Check if a request can be approved (seat/slot available)
  checkAvailability: async (id) => {
    const response = await api.get(`/reminders/${id}/check-availability`);
    return response.data;
  },
  
  // Time slot change
  approveTimeChange: async (id) => {
    const response = await api.post(`/reminders/${id}/approve-time-change`);
    return response.data;
  },
  
  rejectTimeChange: async (id, reason) => {
    const params = reason ? `?reason=${encodeURIComponent(reason)}` : '';
    const response = await api.post(`/reminders/${id}/reject-time-change${params}`);
    return response.data;
  },
  
  // Seat change
  approveSeatChange: async (id) => {
    const response = await api.post(`/reminders/${id}/approve-seat-change`);
    return response.data;
  },
  
  rejectSeatChange: async (id, reason) => {
    const params = reason ? `?reason=${encodeURIComponent(reason)}` : '';
    const response = await api.post(`/reminders/${id}/reject-seat-change${params}`);
    return response.data;
  },
  
  // Waiting list
  approveWaitingList: async (id) => {
    const response = await api.post(`/reminders/${id}/approve-waiting-list`);
    return response.data;
  },
  
  rejectWaitingList: async (id, reason) => {
    const params = reason ? `?reason=${encodeURIComponent(reason)}` : '';
    const response = await api.post(`/reminders/${id}/reject-waiting-list${params}`);
    return response.data;
  },
  
  // New admission
  approveNewAdmission: async (id) => {
    const response = await api.post(`/reminders/${id}/approve-new-admission`);
    return response.data;
  },
  
  rejectNewAdmission: async (id, reason) => {
    const params = reason ? `?reason=${encodeURIComponent(reason)}` : '';
    const response = await api.post(`/reminders/${id}/reject-new-admission${params}`);
    return response.data;
  },
  
  // Auto-approval methods
  getAutoApprovalCandidates: async () => {
    const response = await api.get('/reminders/auto-approval-candidates');
    return response.data;
  },
  
  autoApprove: async (id) => {
    const response = await api.post(`/reminders/auto-approve/${id}`);
    return response.data;
  },
  
  autoApproveAll: async () => {
    const response = await api.post('/reminders/auto-approve-all');
    return response.data;
  },
};

// ==================== ACTIVITY LOG API ====================

export const activityLogAPI = {
  getAll: async (filters) => {
    const params = new URLSearchParams();
    if (filters?.category) params.append('category', filters.category);
    if (filters?.type) params.append('type', filters.type);
    if (filters?.limit) params.append('limit', filters.limit);
    if (filters?.skip) params.append('skip', filters.skip);
    
    const response = await api.get(`/activity-logs?${params.toString()}`);
    return response.data;
  },
  
  getRecent: async (limit = 10) => {
    const response = await api.get(`/activity-logs/recent?limit=${limit}`);
    return response.data;
  },
  
  create: async (log) => {
    const response = await api.post('/activity-logs', log);
    return response.data;
  },
};

// ==================== BULK SEAT PROCESSING API ====================

export const bulkSeatAPI = {
  processChanges: async (requests) => {
    const response = await api.post('/seat-assignments/bulk-process', requests);
    return response.data;
  },
};

// ==================== LIBRARY PROFILE API ====================

export const libraryProfileAPI = {
  get: async () => {
    const response = await api.get('/library-profile');
    return response.data;
  },
  
  create: async (profile) => {
    const response = await api.post('/library-profile', profile);
    return response.data;
  },
  
  update: async (profile) => {
    const response = await api.put('/library-profile', profile);
    return response.data;
  },
  
  // Lightweight partial update
  patch: async (fields) => {
    const response = await api.patch('/library-profile', fields);
    return response.data;
  },
  
  exists: async () => {
    const response = await api.get('/library-profile/exists');
    return response.data;
  },
  
  getAdmissionForm: async () => {
    const response = await api.get('/library-profile');
    const profile = response.data;
    return profile?.admissionFormUrls || [];
  },
  
  uploadAdmissionForm: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post('/library-profile/admission-form', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return response.data;
  },
  
  deleteAdmissionForm: async (fileUrl) => {
    const response = await api.delete('/library-profile/admission-form', {
      data: { fileUrl }
    });
    return response.data;
  },
  
  uploadImage: async (file, imageType) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('imageType', imageType); // 'owner_photo' or 'library_logo'
    const response = await api.post('/library-profile/upload-image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return response.data;
  },
};

// ==================== DASHBOARD API ====================

export const dashboardAPI = {
  getStats: async () => {
    const response = await api.get('/dashboard/stats');
    return response.data;
  },
  
  getTraffic: async (days = 15, compare = true) => {
    const response = await api.get(`/dashboard/traffic?days=${days}&compare=${compare}`);
    return response.data;
  },
  
  getFeeTrends: async (days = 30, groupBy = 'day') => {
    const response = await api.get(`/dashboard/fee-trends?days=${days}&group_by=${groupBy}`);
    return response.data;
  },
  
  getMonthlyOperations: async (month, year, period = 'monthly') => {
    const params = new URLSearchParams();
    if (month) params.append('month', month);
    if (year) params.append('year', year);
    params.append('period', period);
    const response = await api.get(`/dashboard/monthly-operations?${params.toString()}`);
    return response.data;
  },
};

// ==================== ATTENDANCE API ====================

export const attendanceAPI = {
  getAll: async (filters) => {
    const params = new URLSearchParams();
    if (filters?.studentId) params.append('student_id', filters.studentId);
    if (filters?.date) params.append('date', filters.date);
    
    const response = await api.get(`/attendance?${params.toString()}`);
    return response.data;
  },
  
  create: async (attendance) => {
    const response = await api.post('/attendance', attendance);
    return response.data;
  },
  
  update: async (id, attendance) => {
    const response = await api.put(`/attendance/${id}`, attendance);
    return response.data;
  },
  
  bulkCreate: async (records) => {
    const response = await api.post('/attendance/bulk', records);
    return response.data;
  },
  
  getToday: async () => {
    const response = await api.get('/attendance/today');
    return response.data;
  },
  
  getByDate: async (date) => {
    const response = await api.get(`/attendance/by-date?date=${date}`);
    return response.data;
  },
  
  export: async (startDate, endDate, format = 'json') => {
    const response = await api.get(`/attendance/export?start_date=${startDate}&end_date=${endDate}&format=${format}`);
    return response.data;
  },
  
  // Get student attendance records
  getStudentAttendance: async (studentId, startDate, endDate) => {
    const params = new URLSearchParams();
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);
    
    const response = await api.get(`/attendance/student/${studentId}?${params.toString()}`);
    return response.data;
  },
  
  // Get 6-month attendance trend for a student
  getStudentTrend: async (studentId, months = 6) => {
    const response = await api.get(`/attendance/student/${studentId}/trend?months=${months}`);
    return response.data;
  },
  
  // Get complete monthly attendance register for all students
  getRegister: async (month, year, page = 1, limit = 50, search = '') => {
    const params = new URLSearchParams({
      month: month.toString(),
      year: year.toString(),
      page: page.toString(),
      limit: limit.toString()
    });
    if (search) {
      params.append('search', search);
    }
    const response = await api.get(`/attendance/register?${params.toString()}`);
    return response.data;
  },
  
  // Check for students who should be auto-deactivated due to continuous absence
  checkAutoInactive: async (daysThreshold = 15) => {
    const response = await api.post(`/attendance/check-auto-inactive?days_threshold=${daysThreshold}`);
    return response.data;
  },
  
  // Auto-deactivate absent students and release their seats
  autoDeactivate: async (daysThreshold = 15) => {
    const response = await api.post(`/attendance/auto-deactivate?days_threshold=${daysThreshold}`);
    return response.data;
  },

  // Get cross-month continuous absent streaks
  getContinuousAbsentStreaks: async () => {
    const response = await api.get('/attendance/continuous-absent-streaks');
    return response.data;
  },

  // Rusticate a single student
  rusticateStudent: async (studentId) => {
    const response = await api.post(`/attendance/rusticate-student/${studentId}`);
    return response.data;
  },
};

// ==================== STAFF ATTENDANCE API ====================

export const staffAttendanceAPI = {
  getAll: async (filters) => {
    const params = new URLSearchParams();
    if (filters?.staffId) params.append('staff_id', filters.staffId);
    if (filters?.date) params.append('date', filters.date);
    
    const response = await api.get(`/staff-attendance?${params.toString()}`);
    return response.data;
  },
  
  create: async (attendance) => {
    const response = await api.post('/staff-attendance', attendance);
    return response.data;
  },
  
  bulkCreate: async (records) => {
    const response = await api.post('/staff-attendance/bulk', records);
    return response.data;
  },
  
  getToday: async () => {
    const response = await api.get('/staff-attendance/today');
    return response.data;
  },
  
  getSummary: async (days = 30) => {
    const response = await api.get(`/staff-attendance/summary?days=${days}`);
    return response.data;
  },
};

// ==================== FEE REMINDERS API ====================

export const feeReminderAPI = {
  getAll: async (filters) => {
    const params = new URLSearchParams();
    if (filters?.status) params.append('status', filters.status);
    if (filters?.studentId) params.append('student_id', filters.studentId);
    
    const response = await api.get(`/fee-reminders?${params.toString()}`);
    return response.data;
  },
  
  create: async (reminder) => {
    const response = await api.post('/fee-reminders', reminder);
    return response.data;
  },
  
  send: async (reminderId) => {
    const response = await api.post(`/fee-reminders/${reminderId}/send`);
    return response.data;
  },
  
  sendBulk: async (reminderIds) => {
    const response = await api.post('/fee-reminders/send-bulk', reminderIds);
    return response.data;
  },
  
  getOverdueStudents: async () => {
    const response = await api.get('/fee-reminders/overdue-students');
    return response.data;
  },
  
  generateForOverdue: async (reminderType = 'email', autoSend = false) => {
    const response = await api.post(`/fee-reminders/generate-for-overdue?reminder_type=${reminderType}&auto_send=${autoSend}`);
    return response.data;
  },
  
  getStats: async () => {
    const response = await api.get('/fee-reminders/stats');
    return response.data;
  },
  
  delete: async (reminderId) => {
    await api.delete(`/fee-reminders/${reminderId}`);
  },
};

// ==================== NOTIFICATION API ====================

export const notificationAPI = {
  getAll: async () => {
    const response = await api.get('/notifications');
    return response.data;
  },

  create: async (data) => {
    const response = await api.post('/notifications', data);
    return response.data;
  },

  markRead: async (id) => {
    const response = await api.patch(`/notifications/${id}/read`);
    return response.data;
  },

  markAllRead: async () => {
    const response = await api.patch('/notifications/read-all');
    return response.data;
  },

  dismiss: async (id) => {
    await api.delete(`/notifications/${id}`);
  },
};

// ==================== UPLOAD API ====================

export const uploadAPI = {
  // Upload photo for student or staff
  uploadPhoto: async (entityType, entityId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    
    const response = await api.post(`/upload/photo/${entityType}/${entityId}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },
  
  // Upload signature
  uploadSignature: async (entityType, entityId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    
    const response = await api.post(`/upload/signature/${entityType}/${entityId}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },
  
  // Upload document (address proof front/back)
  uploadDocument: async (entityType, entityId, docType, file) => {
    const formData = new FormData();
    formData.append('file', file);
    
    const response = await api.post(`/upload/document/${entityType}/${entityId}?doc_type=${docType}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },
  
  // Delete uploaded file
  deleteFile: async (fileType, filename) => {
    await api.delete(`/upload/${fileType}/${filename}`);
  },
  
  // Get full URL for uploaded file
  getFileUrl: (relativePath) => {
    if (!relativePath) return null;
    if (relativePath.startsWith('http')) return relativePath;
    return `${API_URL}${relativePath}`;
  },
};

// ==================== TIME SLOT SETTINGS API ====================

export const timeSlotSettingsAPI = {
  get: async () => {
    const response = await api.get('/time-slot-settings');
    return response.data;
  },
  
  save: async (settings) => {
    const response = await api.post('/time-slot-settings', settings);
    return response.data;
  },
};

export default api;
