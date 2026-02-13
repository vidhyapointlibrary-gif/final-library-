import React, { useState, useEffect, lazy, Suspense } from "react";
import "./App.css";
import { authAPI, staffAPI, seatHistoryAPI, seatAssignmentAPI, libraryProfileAPI } from "./services/api";
import { Toaster } from 'sonner';
import { DashboardSkeleton, PageSkeleton } from "./components/ui/Skeletons";

// Auth Pages
import Login from "./sections/auth/Login";
import ForgotPassword from "./sections/auth/ForgotPassword";
import AccountRecovery from "./sections/auth/AccountRecovery";
import OwnerRegistration from "./sections/auth/OwnerRegistration";

// Layout Components
import Sidebar from "./components/common/Sidebar";

// Main Sections
import Dashboard from "./sections/dashboard/Dashboard";
import StudentDirectory from "./sections/students/StudentDirectory";
import AttendanceTracking from "./sections/attendance/AttendanceTracking";
import AttendanceRegister from "./sections/attendance/AttendanceRegister";
import StudentAttendanceEntry from "./sections/attendance/StudentAttendanceEntry";
import StaffExpenseManagement from "./sections/staff/StaffExpenseManagement";
import SeatManagement from "./sections/seats/SeatManagement";
import FeesPayments from "./sections/finance/FeesPayments";
import MonthlyNetIncome from "./sections/finance/MonthlyNetIncome";
import FeeReminders from "./sections/finance/FeeReminders";
import RemindersCategories from "./sections/reminders/RemindersCategories";
import RequestManagement from "./sections/reminders/RequestManagement";
import GeneralSettings from "./sections/settings/GeneralSettings";
import LibraryOwnerProfile from "./sections/settings/LibraryOwnerProfile";

// Profile Setup Popups
import { 
  ProfileSetupSuccessPopup, 
  ProfileSetupIncompletePopup, 
  NoProfilePopup 
} from "./components/modals/ProfileSetupPopup";

// Lazy load modals for better initial bundle size
const StudentProfileModal = lazy(() => import("./components/modals/StudentProfileModal"));
const BookSeatModal = lazy(() => import("./components/modals/BookSeatModal"));
const AddReceiptModal = lazy(() => import("./components/modals/AddReceiptModal"));
const BatchInvoiceModal = lazy(() => import("./components/modals/BatchInvoiceModal"));
const OverdueAccountsModal = lazy(() => import("./components/modals/OverdueAccountsModal"));
const PaymentHistoryModal = lazy(() => import("./components/modals/PaymentHistoryModal"));
const SeatAllotmentHistoryModal = lazy(() => import("./components/modals/SeatAllotmentHistoryModal"));
const StudentAttendanceReportModal = lazy(() => import("./components/modals/StudentAttendanceReportModal"));
const NewStudentRegistrationModal = lazy(() => import("./components/modals/NewStudentRegistrationModal"));
const ReceiptDetailsModal = lazy(() => import("./components/modals/ReceiptDetailsModal"));
const AddStaffModal = lazy(() => import("./components/modals/AddStaffModal"));
const StaffProfileModal = lazy(() => import("./components/modals/StaffProfileModal"));
const EditStaffProfileModal = lazy(() => import("./components/modals/EditStaffProfileModal"));
const StaffPasswordVerificationModal = lazy(() => import("./components/modals/StaffPasswordVerificationModal"));
const StaffAttendanceHistoryModal = lazy(() => import("./components/modals/StaffAttendanceHistoryModal"));
const StaffSalaryHistoryModal = lazy(() => import("./components/modals/StaffSalaryHistoryModal"));
const QuickStaffAttendanceModal = lazy(() => import("./components/modals/QuickStaffAttendanceModal"));
const QuickAttendanceModal = lazy(() => import("./components/modals/QuickAttendanceModal"));
const EditReceiptModal = lazy(() => import("./components/modals/EditReceiptModal"));
const LibraryProfileSetup = lazy(() => import("./sections/settings/LibraryProfileSetup"));
const AddReminderModals = lazy(() => import("./components/modals/AddReminderMemberModals"));

// Modal loading fallback
const ModalLoader = () => (
  <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
    <div className="bg-white rounded-lg p-6 shadow-xl">
      <div className="animate-spin h-8 w-8 border-4 border-amber-500 border-t-transparent rounded-full mx-auto"></div>
      <p className="mt-3 text-gray-600">Loading...</p>
    </div>
  </div>
);

function App() {
  // Auth State - Check localStorage for existing token on initial load
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    const token = localStorage.getItem('token');
    return !!token;
  });
  const [authPage, setAuthPage] = useState('login'); // login, forgot, recovery, register

  // Verify token on mount and handle logout
  useEffect(() => {
    const verifyAuth = async () => {
      const token = localStorage.getItem('token');
      if (token) {
        try {
          // Verify token is still valid by calling /auth/me
          await authAPI.getCurrentUser();
          setIsAuthenticated(true);
        } catch (error) {
          // Token is invalid, clear it
          console.log('Token invalid, clearing auth state');
          localStorage.removeItem('token');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('tokenExpiry');
          setIsAuthenticated(false);
        }
      }
    };
    verifyAuth();
  }, []);

  // Navigation State
  const [activePage, setActivePage] = useState('dashboard');

  // New Student Registration Flow State
  const [newlyRegisteredStudent, setNewlyRegisteredStudent] = useState(null);

  // Refresh key for triggering data refetch
  const [paymentsRefreshKey, setPaymentsRefreshKey] = useState(0);

  // Modal States
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [isBookSeatModalOpen, setIsBookSeatModalOpen] = useState(false);
  const [isAddReceiptModalOpen, setIsAddReceiptModalOpen] = useState(false);
  const [isBatchInvoiceModalOpen, setIsBatchInvoiceModalOpen] = useState(false);
  const [receiptStudentData, setReceiptStudentData] = useState(null);
  const [isOverdueModalOpen, setIsOverdueModalOpen] = useState(false);
  
  // New Modal States
  const [isPaymentHistoryModalOpen, setIsPaymentHistoryModalOpen] = useState(false);
  const [isSeatHistoryModalOpen, setIsSeatHistoryModalOpen] = useState(false);
  const [isAttendanceReportModalOpen, setIsAttendanceReportModalOpen] = useState(false);
  const [isNewStudentModalOpen, setIsNewStudentModalOpen] = useState(false);
  const [isReceiptDetailsModalOpen, setIsReceiptDetailsModalOpen] = useState(false);
  const [isAddStaffModalOpen, setIsAddStaffModalOpen] = useState(false);
  const [isStaffProfileModalOpen, setIsStaffProfileModalOpen] = useState(false);
  const [isStaffPasswordModalOpen, setIsStaffPasswordModalOpen] = useState(false);
  const [isEditStaffProfileModalOpen, setIsEditStaffProfileModalOpen] = useState(false);
  const [isStaffAttendanceHistoryModalOpen, setIsStaffAttendanceHistoryModalOpen] = useState(false);
  const [isStaffSalaryHistoryModalOpen, setIsStaffSalaryHistoryModalOpen] = useState(false);
  const [isQuickStaffAttendanceModalOpen, setIsQuickStaffAttendanceModalOpen] = useState(false);
  const [isQuickAttendanceModalOpen, setIsQuickAttendanceModalOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [studentForModal, setStudentForModal] = useState(null);

  // Reminder Modals
  const [isNewAdmissionModalOpen, setIsNewAdmissionModalOpen] = useState(false);
  const [isChangeSeatModalOpen, setIsChangeSeatModalOpen] = useState(false);
  const [isChangeTimeSlotModalOpen, setIsChangeTimeSlotModalOpen] = useState(false);
  const [isWaitingListModalOpen, setIsWaitingListModalOpen] = useState(false);
  const [selectedReminderCategory, setSelectedReminderCategory] = useState(null);

  // Edit Receipt Modal
  const [isEditReceiptModalOpen, setIsEditReceiptModalOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  // Owner data from registration (for auto-fill in Library Profile Setup)
  const [ownerData, setOwnerData] = useState(null);
  // Show Library Profile Setup after signup
  const [showLibraryProfileSetup, setShowLibraryProfileSetup] = useState(false);

  // Profile Setup Popup States
  const [profilePopupType, setProfilePopupType] = useState(null); // 'success', 'incomplete', 'none'
  const [libraryProfile, setLibraryProfile] = useState(null);
  const [profileCompletionPercentage, setProfileCompletionPercentage] = useState(0);
  const [missingProfileFields, setMissingProfileFields] = useState([]);

  // Calculate profile completion
  const calculateProfileCompletion = (profile) => {
    if (!profile) return { percentage: 0, missing: ['All fields'] };
    
    const fieldChecks = [
      { field: 'ownerName', label: 'Owner Name' },
      { field: 'ownerEmail', label: 'Owner Email' },
      { field: 'ownerPhone', label: 'Owner Phone' },
      { field: 'libraryName', label: 'Library Name' },
      { field: 'address', label: 'Street Address' },
      { field: 'city', label: 'City' },
      { field: 'state', label: 'State' },
      { field: 'totalSeats', label: 'Total Seats' },
      { field: 'pincode', label: 'Pincode' },
      { field: 'workingDays', label: 'Working Days' },
    ];
    
    const missing = [];
    let filled = 0;
    
    fieldChecks.forEach(({ field, label }) => {
      const value = profile[field];
      if (value && value.toString().trim() !== '' && value !== 0) {
        filled++;
      } else {
        missing.push(label);
      }
    });
    
    const percentage = Math.round((filled / fieldChecks.length) * 100);
    return { percentage, missing };
  };

  // Check library profile on authentication
  const checkLibraryProfile = async () => {
    try {
      const profile = await libraryProfileAPI.get();
      if (profile) {
        setLibraryProfile(profile);
        
        // Use backend's completion percentage if available, otherwise calculate
        const percentage = profile.completionPercentage ?? calculateProfileCompletion(profile).percentage;
        const { missing } = calculateProfileCompletion(profile);
        
        setProfileCompletionPercentage(percentage);
        setMissingProfileFields(missing);
        
        if (percentage === 100) {
          setProfilePopupType('success');
        } else {
          setProfilePopupType('incomplete');
        }
      } else {
        setLibraryProfile(null);
        setProfilePopupType('none');
      }
    } catch (error) {
      console.log('No library profile found or error:', error);
      setLibraryProfile(null);
      setProfilePopupType('none');
    }
  };

  // Auth Handlers
  const handleLogin = async () => {
    setIsAuthenticated(true);
    setActivePage('dashboard');
    // Check profile after login
    setTimeout(() => {
      checkLibraryProfile();
    }, 500);
  };

  const handleSignup = (ownerInfo) => {
    // After signup, show Library Profile Setup first
    setOwnerData(ownerInfo);
    setIsAuthenticated(true);
    setShowLibraryProfileSetup(true);
  };

  const handleLibraryProfileSave = async (profileData) => {
    // After library profile is saved, show success popup
    setShowLibraryProfileSetup(false);
    
    // Refresh the profile data from server to get updated URLs
    try {
      const updatedProfile = await libraryProfileAPI.get();
      if (updatedProfile) {
        setLibraryProfile(updatedProfile);
        const { percentage } = calculateProfileCompletion(updatedProfile);
        setProfileCompletionPercentage(percentage);
      } else {
        setLibraryProfile(profileData);
        setProfileCompletionPercentage(100);
      }
    } catch (error) {
      setLibraryProfile(profileData);
      setProfileCompletionPercentage(100);
    }
    
    setProfilePopupType('success');
    setActivePage('dashboard');
  };

  const handleSkipLibraryProfile = () => {
    // Allow skipping the setup
    setShowLibraryProfileSetup(false);
    setActivePage('dashboard');
    // Show reminder popup
    setProfilePopupType('none');
  };

  // Profile Popup Handlers
  const handleCloseProfilePopup = () => {
    setProfilePopupType(null);
  };

  const handleViewProfile = () => {
    setProfilePopupType(null);
    setActivePage('profile'); // Navigate to Library Owner Profile page
  };

  const handleSetupProfileNow = () => {
    setProfilePopupType(null);
    setShowLibraryProfileSetup(true);
  };

  const handleLogout = () => {
    // Clear all auth tokens
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('tokenExpiry');
    setIsAuthenticated(false);
    setAuthPage('login');
  };

  // Student Modal Handlers
  const handleViewStudentProfile = (student) => {
    setSelectedStudent(student);
    setIsStudentModalOpen(true);
  };

  const handleCloseStudentModal = () => {
    setIsStudentModalOpen(false);
    setSelectedStudent(null);
  };

  // Seat Modal Handlers
  const handleBookSeat = (seat) => {
    setSelectedSeat(seat);
    setIsBookSeatModalOpen(true);
  };

  const handleCloseBookSeatModal = () => {
    setIsBookSeatModalOpen(false);
    setSelectedSeat(null);
  };

  const handleConfirmBooking = async (bookingData) => {
    try {
      if (!selectedSeat || !bookingData.student) {
        alert('Please select a student');
        return;
      }
      
      if (!bookingData.timeSlot) {
        alert('Please select a time slot');
        return;
      }
      
      // Create seat assignment for the specific time slot
      await seatAssignmentAPI.create({
        seatId: selectedSeat.seatId,
        seatDbId: selectedSeat.id,
        studentId: bookingData.student.id,
        studentName: bookingData.student.name,
        studentRollNo: bookingData.student.rollNo,
        timeSlot: bookingData.timeSlot,
        status: 'active'
      });
      
      // Log seat history
      try {
        await seatHistoryAPI.create({
          seatId: selectedSeat.seatId,
          seatDbId: selectedSeat.id,
          action: 'assigned',
          studentId: bookingData.student.id,
          studentName: bookingData.student.name,
          studentRollNo: bookingData.student.rollNo,
          timeSlot: bookingData.timeSlot,
          notes: `Seat assigned to ${bookingData.student.name} for ${bookingData.timeSlot}`,
          performedBy: 'Admin'
        });
      } catch (historyError) {
        console.error('Failed to log seat history:', historyError);
      }
      
      alert(`Seat ${selectedSeat.seatId} (${bookingData.timeSlot}) booked successfully for ${bookingData.student.name}!`);
      handleCloseBookSeatModal();
      
      // Refresh the page to show updated seat status
      window.location.reload();
    } catch (error) {
      console.error('Failed to book seat:', error);
      alert(error.response?.data?.detail || 'Failed to book seat. Please try again.');
    }
  };

  // Receipt Modal Handlers
  const handleAddReceipt = () => {
    setIsAddReceiptModalOpen(true);
  };

  const handleCloseReceiptModal = () => {
    setIsAddReceiptModalOpen(false);
  };

  // Overdue Modal Handlers
  const handleViewOverdue = () => {
    setIsOverdueModalOpen(true);
  };

  const handleCloseOverdueModal = () => {
    setIsOverdueModalOpen(false);
  };

  // Payment History Modal
  const handleViewPaymentHistory = (student) => {
    setStudentForModal(student);
    setIsPaymentHistoryModalOpen(true);
  };

  // Seat History Modal
  const handleViewSeatHistory = (student) => {
    setStudentForModal(student);
    setIsSeatHistoryModalOpen(true);
  };

  // Render Auth Pages
  if (!isAuthenticated) {
    switch (authPage) {
      case 'forgot':
        return (
          <ForgotPassword
            onBackToLogin={() => setAuthPage('login')}
            onSendResetLink={() => setAuthPage('recovery')}
          />
        );
      case 'recovery':
        return (
          <AccountRecovery
            onBackToLogin={() => setAuthPage('login')}
            onVerify={() => setAuthPage('login')}
          />
        );
      case 'register':
        return (
          <OwnerRegistration
            onRegister={handleSignup}
            onLogin={() => setAuthPage('login')}
          />
        );
      default:
        return (
          <Login
            onLogin={handleLogin}
            onForgotPassword={() => setAuthPage('forgot')}
            onSignUp={() => setAuthPage('register')}
          />
        );
    }
  }

  // Show Library Profile Setup after signup
  if (showLibraryProfileSetup) {
    return (
      <LibraryProfileSetup
        ownerData={ownerData}
        onSave={handleLibraryProfileSave}
        onCancel={handleSkipLibraryProfile}
      />
    );
  }

  // Render Main Section Content
  const renderMainContent = () => {
    switch (activePage) {
      case 'dashboard':
        return (
          <Dashboard 
            onNavigate={setActivePage} 
            onViewStudentProfile={handleViewStudentProfile}
            onNewRegistration={() => setIsNewStudentModalOpen(true)}
            onAddReceipt={() => setIsAddReceiptModalOpen(true)}
          />
        );
      case 'students':
        return (
          <StudentDirectory
            onViewProfile={handleViewStudentProfile}
            onAddStudent={() => setIsNewStudentModalOpen(true)}
            onViewPaymentHistory={handleViewPaymentHistory}
            onViewSeatHistory={handleViewSeatHistory}
            newStudentToShow={newlyRegisteredStudent}
            onNewStudentShown={() => setNewlyRegisteredStudent(null)}
          />
        );
      case 'attendance':
        return (
          <AttendanceTracking
            onNewLogEntry={() => setIsQuickAttendanceModalOpen(true)}
            onViewRegister={() => setActivePage('attendance-register')}
            onStaffAttendance={() => setIsQuickStaffAttendanceModalOpen(true)}
          />
        );
      case 'attendance-register':
        return (
          <AttendanceRegister 
            onBack={() => setActivePage('attendance')}
            onViewStudentReport={(student) => {
              // Open Student Profile Modal instead of directly opening attendance report
              setSelectedStudent(student);
              setIsStudentModalOpen(true);
            }}
          />
        );
      case 'staff':
        return (
          <StaffExpenseManagement 
            onAddStaff={() => setIsAddStaffModalOpen(true)}
            onViewStaffProfile={(staffMember) => {
              setSelectedStaff(staffMember);
              setIsStaffProfileModalOpen(true);
            }}
          />
        );
      case 'seats':
        return <SeatManagement onBookSeat={handleBookSeat} />;
      case 'finance':
        return (
          <FeesPayments
            key={paymentsRefreshKey}
            onAddReceipt={handleAddReceipt}
            onViewOverdue={handleViewOverdue}
            onViewReceiptDetails={(student) => {
              setStudentForModal(student);
              setIsReceiptDetailsModalOpen(true);
            }}
            onViewFeeReminders={() => setActivePage('fee-reminders')}
            onViewNetIncome={() => setActivePage('net-income')}
            onEditReceipt={(receipt) => {
              setSelectedReceipt(receipt);
              setIsEditReceiptModalOpen(true);
            }}
            onBatchInvoice={() => setIsBatchInvoiceModalOpen(true)}
          />
        );
      case 'net-income':
        return <MonthlyNetIncome onBack={() => setActivePage('finance')} />;
      case 'fee-reminders':
        return <FeeReminders onBack={() => setActivePage('finance')} />;
      case 'reminders':
        if (selectedReminderCategory) {
          return (
            <RequestManagement 
              category={selectedReminderCategory}
              onBack={() => setSelectedReminderCategory(null)}
            />
          );
        }
        return (
          <RemindersCategories
            onAddMember={(type) => {
              switch (type) {
                case 'new_admission':
                  setIsNewAdmissionModalOpen(true);
                  break;
                case 'change_seat':
                  setIsChangeSeatModalOpen(true);
                  break;
                case 'change_time':
                  setIsChangeTimeSlotModalOpen(true);
                  break;
                case 'waiting_list':
                  setIsWaitingListModalOpen(true);
                  break;
                default:
                  break;
              }
            }}
            onViewCategory={(type) => setSelectedReminderCategory(type)}
          />
        );
      case 'profile':
        return <LibraryOwnerProfile />;
      case 'settings':
        return <GeneralSettings />;
      default:
        return <Dashboard onNavigate={setActivePage} />;
    }
  };

  return (
    <div className="App flex min-h-screen bg-stone-100">
      <Toaster position="top-right" richColors theme="light" />
      {/* Sidebar */}
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        userName={libraryProfile?.ownerName || "Admin User"}
        userEmail={libraryProfile?.ownerEmail || "admin@librarymanager.com"}
      />

      {/* Main Content - with max-width constraint for large screens */}
      <main className="flex-1 lg:ml-0 pt-16 lg:pt-0 w-full">
        <div className="max-w-[1600px] mx-auto">
          {renderMainContent()}
        </div>
      </main>

      {/* Modals - Wrapped in Suspense for lazy loading */}
      <Suspense fallback={<ModalLoader />}>
        {isStudentModalOpen && (
          <StudentProfileModal
            isOpen={isStudentModalOpen}
            onClose={handleCloseStudentModal}
            student={selectedStudent}
            onViewPaymentHistory={(student) => {
              setStudentForModal(student);
              setIsStudentModalOpen(false);
              setIsPaymentHistoryModalOpen(true);
            }}
            onAddReceipt={(student) => {
              setReceiptStudentData(student);
              setIsStudentModalOpen(false);
              setIsAddReceiptModalOpen(true);
            }}
            onViewSeatHistory={(student) => {
              setStudentForModal(student);
              setIsStudentModalOpen(false);
              setIsSeatHistoryModalOpen(true);
            }}
            onViewAttendanceProfile={(student) => {
              setStudentForModal(student);
              setIsStudentModalOpen(false);
              setIsAttendanceReportModalOpen(true);
            }}
          />
        )}

        {isBookSeatModalOpen && (
          <BookSeatModal
            isOpen={isBookSeatModalOpen}
            onClose={handleCloseBookSeatModal}
            onConfirm={handleConfirmBooking}
            seat={selectedSeat}
          />
        )}

        {isAddReceiptModalOpen && (
          <AddReceiptModal
            isOpen={isAddReceiptModalOpen}
            onClose={() => {
              handleCloseReceiptModal();
              setReceiptStudentData(null);
            }}
            onSuccess={() => {
              handleCloseReceiptModal();
              setReceiptStudentData(null);
              // Trigger payments list refresh
              setPaymentsRefreshKey(prev => prev + 1);
            }}
            prefillStudent={receiptStudentData}
          />
        )}

        {isBatchInvoiceModalOpen && (
          <BatchInvoiceModal
            isOpen={isBatchInvoiceModalOpen}
            onClose={() => setIsBatchInvoiceModalOpen(false)}
            onSuccess={(count) => {
              setIsBatchInvoiceModalOpen(false);
              alert(`Successfully generated ${count} invoice(s)!`);
            }}
          />
        )}

        {isOverdueModalOpen && (
          <OverdueAccountsModal
            isOpen={isOverdueModalOpen}
            onClose={handleCloseOverdueModal}
          />
        )}

        {isPaymentHistoryModalOpen && (
          <PaymentHistoryModal
            isOpen={isPaymentHistoryModalOpen}
            onClose={() => {
              setIsPaymentHistoryModalOpen(false);
              setStudentForModal(null);
            }}
            student={studentForModal}
            onAddReceipt={(student) => {
              setIsPaymentHistoryModalOpen(false);
              setReceiptStudentData(student);
              setIsAddReceiptModalOpen(true);
            }}
          />
        )}

        {isSeatHistoryModalOpen && (
          <SeatAllotmentHistoryModal
            isOpen={isSeatHistoryModalOpen}
            onClose={() => {
              setIsSeatHistoryModalOpen(false);
              setStudentForModal(null);
            }}
            student={studentForModal}
          />
        )}

        {isAttendanceReportModalOpen && (
          <StudentAttendanceReportModal
            isOpen={isAttendanceReportModalOpen}
            onClose={() => {
              setIsAttendanceReportModalOpen(false);
              setStudentForModal(null);
            }}
            student={studentForModal}
          />
        )}

        {isNewStudentModalOpen && (
          <NewStudentRegistrationModal
            isOpen={isNewStudentModalOpen}
            onClose={() => setIsNewStudentModalOpen(false)}
            onSuccess={(newStudent) => {
              setIsNewStudentModalOpen(false);
              // Navigate to Students Directory and show the new student's profile
              setNewlyRegisteredStudent(newStudent);
              setActivePage('students');
            }}
          />
        )}

        {isReceiptDetailsModalOpen && (
          <ReceiptDetailsModal
            isOpen={isReceiptDetailsModalOpen}
            onClose={() => {
              setIsReceiptDetailsModalOpen(false);
              setStudentForModal(null);
            }}
            student={studentForModal}
          />
        )}

        {isAddStaffModalOpen && (
          <AddStaffModal
            isOpen={isAddStaffModalOpen}
            onClose={() => setIsAddStaffModalOpen(false)}
            onSuccess={() => {
              setIsAddStaffModalOpen(false);
            }}
          />
        )}

        {isStaffProfileModalOpen && (
          <StaffProfileModal
            isOpen={isStaffProfileModalOpen}
            onClose={() => {
              setIsStaffProfileModalOpen(false);
              setSelectedStaff(null);
            }}
            staff={selectedStaff}
            onEdit={(staffMember) => {
              setIsStaffProfileModalOpen(false);
              setIsStaffPasswordModalOpen(true);
            }}
            onViewAttendanceHistory={(staffMember) => {
              setIsStaffProfileModalOpen(false);
              setIsStaffAttendanceHistoryModalOpen(true);
            }}
            onViewSalaryHistory={(staffMember) => {
              setIsStaffProfileModalOpen(false);
              setIsStaffSalaryHistoryModalOpen(true);
            }}
            onDelete={async (staffMember) => {
              try {
                await staffAPI.delete(staffMember.id);
                setIsStaffProfileModalOpen(false);
                setSelectedStaff(null);
                // Refresh staff list by triggering re-render
                window.location.reload();
              } catch (error) {
                console.error('Failed to delete staff:', error);
                throw error;
              }
            }}
          />
        )}

        {isStaffAttendanceHistoryModalOpen && (
          <StaffAttendanceHistoryModal
            isOpen={isStaffAttendanceHistoryModalOpen}
            onClose={() => {
              setIsStaffAttendanceHistoryModalOpen(false);
              setSelectedStaff(null);
            }}
            staff={selectedStaff}
          />
        )}

        {isStaffSalaryHistoryModalOpen && (
          <StaffSalaryHistoryModal
            isOpen={isStaffSalaryHistoryModalOpen}
            onClose={() => {
              setIsStaffSalaryHistoryModalOpen(false);
              setSelectedStaff(null);
            }}
            staff={selectedStaff}
          />
        )}

        {isQuickStaffAttendanceModalOpen && (
          <QuickStaffAttendanceModal
            isOpen={isQuickStaffAttendanceModalOpen}
            onClose={() => setIsQuickStaffAttendanceModalOpen(false)}
            onSuccess={() => setIsQuickStaffAttendanceModalOpen(false)}
          />
        )}

        {isQuickAttendanceModalOpen && (
          <QuickAttendanceModal
            isOpen={isQuickAttendanceModalOpen}
            onClose={() => setIsQuickAttendanceModalOpen(false)}
            onSuccess={() => setIsQuickAttendanceModalOpen(false)}
          />
        )}

        {isStaffPasswordModalOpen && (
          <StaffPasswordVerificationModal
            isOpen={isStaffPasswordModalOpen}
            onClose={() => {
              setIsStaffPasswordModalOpen(false);
              setSelectedStaff(null);
            }}
            staff={selectedStaff}
            onVerified={() => {
              setIsStaffPasswordModalOpen(false);
              setIsEditStaffProfileModalOpen(true);
            }}
          />
        )}

        {isEditStaffProfileModalOpen && (
          <EditStaffProfileModal
            isOpen={isEditStaffProfileModalOpen}
            onClose={() => {
              setIsEditStaffProfileModalOpen(false);
              setSelectedStaff(null);
            }}
            staff={selectedStaff}
            onSave={(updatedData) => {
              console.log('Updated staff data:', updatedData);
              setIsEditStaffProfileModalOpen(false);
              setSelectedStaff(null);
            }}
          />
        )}

        {/* Edit Receipt Modal */}
        {isEditReceiptModalOpen && (
          <EditReceiptModal
            isOpen={isEditReceiptModalOpen}
            onClose={() => {
              setIsEditReceiptModalOpen(false);
              setSelectedReceipt(null);
            }}
            receipt={selectedReceipt}
            onSave={(updatedReceipt) => {
              console.log('Updated receipt:', updatedReceipt);
              setIsEditReceiptModalOpen(false);
              setSelectedReceipt(null);
            }}
          />
        )}
      </Suspense>

      {/* Reminder Modals - loaded dynamically */}
      <Suspense fallback={<ModalLoader />}>
        <AddReminderModals
          isNewAdmissionModalOpen={isNewAdmissionModalOpen}
          setIsNewAdmissionModalOpen={setIsNewAdmissionModalOpen}
          isChangeSeatModalOpen={isChangeSeatModalOpen}
          setIsChangeSeatModalOpen={setIsChangeSeatModalOpen}
          isChangeTimeSlotModalOpen={isChangeTimeSlotModalOpen}
          setIsChangeTimeSlotModalOpen={setIsChangeTimeSlotModalOpen}
          isWaitingListModalOpen={isWaitingListModalOpen}
          setIsWaitingListModalOpen={setIsWaitingListModalOpen}
        />
      </Suspense>

      {/* Profile Setup Popups */}
      {profilePopupType === 'success' && (
        <ProfileSetupSuccessPopup
          profile={libraryProfile}
          onClose={handleCloseProfilePopup}
          onViewProfile={handleViewProfile}
        />
      )}

      {profilePopupType === 'incomplete' && (
        <ProfileSetupIncompletePopup
          profile={libraryProfile}
          completionPercentage={profileCompletionPercentage}
          missingFields={missingProfileFields}
          onClose={handleCloseProfilePopup}
          onSetupNow={handleSetupProfileNow}
        />
      )}

      {profilePopupType === 'none' && (
        <NoProfilePopup
          onClose={handleCloseProfilePopup}
          onSetupNow={handleSetupProfileNow}
        />
      )}
    </div>
  );
}

export default App;
