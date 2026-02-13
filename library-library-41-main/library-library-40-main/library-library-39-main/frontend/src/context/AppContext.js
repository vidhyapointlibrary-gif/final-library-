import React, { createContext, useContext, useState, useCallback } from 'react';

// Create the context
const AppContext = createContext(null);

// Modal types enum
export const MODAL_TYPES = {
  STUDENT_PROFILE: 'studentProfile',
  BOOK_SEAT: 'bookSeat',
  ADD_RECEIPT: 'addReceipt',
  OVERDUE_ACCOUNTS: 'overdueAccounts',
  PAYMENT_HISTORY: 'paymentHistory',
  SEAT_HISTORY: 'seatHistory',
  ATTENDANCE_REPORT: 'attendanceReport',
  NEW_STUDENT: 'newStudent',
  RECEIPT_DETAILS: 'receiptDetails',
  ADD_STAFF: 'addStaff',
  STAFF_PROFILE: 'staffProfile',
  STAFF_PASSWORD: 'staffPassword',
  EDIT_STAFF_PROFILE: 'editStaffProfile',
  NEW_ADMISSION: 'newAdmission',
  CHANGE_SEAT: 'changeSeat',
  CHANGE_TIME_SLOT: 'changeTimeSlot',
  WAITING_LIST: 'waitingList',
};

// Provider component
export function AppProvider({ children }) {
  // Auth State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [isProfileSetupComplete, setIsProfileSetupComplete] = useState(true);

  // Modal State - single source of truth
  const [activeModal, setActiveModal] = useState(null);
  const [modalData, setModalData] = useState(null);

  // Selected Items
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [selectedReminderCategory, setSelectedReminderCategory] = useState(null);

  // Auth Actions
  const login = useCallback((userData) => {
    setIsAuthenticated(true);
    setUser(userData);
    localStorage.setItem('token', userData?.token || 'demo-token');
  }, []);

  const logout = useCallback(() => {
    setIsAuthenticated(false);
    setUser(null);
    localStorage.removeItem('token');
  }, []);

  const completeProfileSetup = useCallback(() => {
    setIsProfileSetupComplete(true);
  }, []);

  // Modal Actions
  const openModal = useCallback((modalType, data = null) => {
    setActiveModal(modalType);
    setModalData(data);
  }, []);

  const closeModal = useCallback(() => {
    setActiveModal(null);
    setModalData(null);
  }, []);

  // Helper functions for specific modals
  const openStudentProfile = useCallback((student) => {
    setSelectedStudent(student);
    openModal(MODAL_TYPES.STUDENT_PROFILE, student);
  }, [openModal]);

  const openStaffProfile = useCallback((staff) => {
    setSelectedStaff(staff);
    openModal(MODAL_TYPES.STAFF_PROFILE, staff);
  }, [openModal]);

  const openBookSeat = useCallback((seat) => {
    setSelectedSeat(seat);
    openModal(MODAL_TYPES.BOOK_SEAT, seat);
  }, [openModal]);

  const value = {
    // Auth
    isAuthenticated,
    user,
    isProfileSetupComplete,
    login,
    logout,
    completeProfileSetup,
    setIsProfileSetupComplete,

    // Modals
    activeModal,
    modalData,
    openModal,
    closeModal,

    // Selected Items
    selectedStudent,
    setSelectedStudent,
    selectedStaff,
    setSelectedStaff,
    selectedSeat,
    setSelectedSeat,
    selectedReminderCategory,
    setSelectedReminderCategory,

    // Helper functions
    openStudentProfile,
    openStaffProfile,
    openBookSeat,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

// Custom hook to use the context
export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}

// Export the context for testing
export { AppContext };
