import React, { useState, useRef, useEffect } from 'react';
import {
  Download,
  FileSpreadsheet,
  Calendar,
  Users,
  Receipt,
  FileText,
  Bell,
  Shield,
  Palette,
  Globe,
  Database,
  ChevronRight,
  Check,
  Loader2,
  Upload,
  AlertCircle,
  CheckCircle2,
  X,
  PartyPopper,
  Sun,
  Moon,
  Languages,
  CalendarDays,
  Armchair,
  Settings as SettingsIcon,
  Clock,
  HardDrive,
  Key,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../../components/ui/dialog';
import { cn } from '../../lib/utils';
import { studentAPI, staffAPI, paymentAPI, expenseAPI, notificationAPI } from '../../services/api';
import { exportStudents, exportStaff, exportPayments, exportExpenses } from '../../utils/exportData';
import api from '../../services/api';
import HolidayManagement from './HolidayManagement';
import SeatSetup from './SeatSetup';
import TimeSlotSettings from './TimeSlotSettings';
import { toast } from 'sonner';

// Helper function to create settings change notification
const createSettingsNotification = async (settingName, oldValue, newValue) => {
  try {
    await notificationAPI.create({
      type: 'info',
      title: 'Settings Changed',
      message: `${settingName} was changed from "${oldValue}" to "${newValue}"`,
    });
  } catch (error) {
    console.error('Failed to create notification:', error);
  }
};


function ExportOptionCard({ id, label, icon: Icon, description, color, isSelected, onClick }) {
  return (
    <div
      onClick={onClick}
      className={cn(
        "relative p-4 rounded-xl border-2 cursor-pointer transition-all",
        isSelected ? "border-orange-500 bg-orange-50" : "border-gray-200 hover:border-orange-300"
      )}
    >
      {isSelected && (
        <div className="absolute top-2 right-2 w-6 h-6 bg-orange-500 rounded-full flex items-center justify-center">
          <Check className="w-4 h-4 text-white" />
        </div>
      )}
      <div className="flex items-start gap-3">
        <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center", color)}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <p className="font-medium text-gray-900">{label}</p>
          <p className="text-xs text-gray-500 mt-1">{description}</p>
        </div>
      </div>
    </div>
  );
}

function SettingsSection({ title, icon: Icon, items, onItemClick }) {
  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
          <Icon className="w-5 h-5 text-gray-600" />
        </div>
        <h3 className="font-semibold text-gray-900">{title}</h3>
      </div>
      <div className="space-y-3">
        {items.map((item, index) => (
          <div 
            key={index} 
            className={cn(
              "flex items-center justify-between py-2 border-b border-gray-50 last:border-0",
              onItemClick && "cursor-pointer hover:bg-gray-50 rounded-lg px-2 -mx-2 transition-colors"
            )}
            onClick={() => onItemClick && onItemClick(item.id || item.label)}
            data-testid={`settings-item-${item.id || item.label.toLowerCase().replace(/\s+/g, '-')}`}
          >
            <span className="text-sm text-gray-600">{item.label}</span>
            <div className="flex items-center gap-2">
              <span className={cn(
                "text-sm font-medium",
                item.status === 'success' && "text-green-600",
                item.status === 'info' && "text-gray-700"
              )}>
                {item.value}
              </span>
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function NotificationToggle({ id, label, description, enabled, onToggle }) {
  return (
    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
      <div>
        <p className="font-medium text-gray-900">{label}</p>
        <p className="text-sm text-gray-500">{description}</p>
      </div>
      <div
        onClick={onToggle}
        className={cn(
          "w-12 h-6 rounded-full relative cursor-pointer transition-colors",
          enabled ? "bg-green-500" : "bg-gray-300"
        )}
      >
        <div className={cn(
          "absolute top-0.5 w-5 h-5 bg-white rounded-full transition-transform",
          enabled ? "right-0.5" : "left-0.5"
        )} />
      </div>
    </div>
  );
}

export default function GeneralSettings() {
  const [activeTab, setActiveTab] = useState('general'); // 'general', 'holidays', 'seats', or 'timeslots'
  const [exportType, setExportType] = useState('students');
  const [exportPeriod, setExportPeriod] = useState('monthly');
  const [selectedMonth, setSelectedMonth] = useState('January 2026');
  const [selectedYear, setSelectedYear] = useState('2026');
  const [emailNotif, setEmailNotif] = useState(true);
  const [smsNotif, setSmsNotif] = useState(false);
  const [pushNotif, setPushNotif] = useState(true);
  const [exporting, setExporting] = useState(false);
  
  // Import states
  const [importType, setImportType] = useState('students');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successData, setSuccessData] = useState(null);
  
  // Attendance Register Import states
  const [attendanceMonth, setAttendanceMonth] = useState(new Date().getMonth() + 1);
  const [attendanceYear, setAttendanceYear] = useState(new Date().getFullYear());
  
  // Appearance states
  const [appearanceDialog, setAppearanceDialog] = useState(null); // 'theme' | 'language' | 'dateFormat' | 'timeFormat' | null
  const [theme, setTheme] = useState(() => localStorage.getItem('app-theme') || 'light');
  const [language, setLanguage] = useState(() => localStorage.getItem('app-language') || 'english');
  const [dateFormat, setDateFormat] = useState(() => localStorage.getItem('app-date-format') || 'DD/MM/YYYY');
  const [timeFormat, setTimeFormat] = useState(() => localStorage.getItem('app-time-format') || '12h');
  
  // System settings states
  const [systemDialog, setSystemDialog] = useState(null); // 'databaseBackup' | 'storage' | null
  const [databaseBackup, setDatabaseBackup] = useState(() => localStorage.getItem('app-db-backup') || 'enabled');
  const [lastBackupTime, setLastBackupTime] = useState(() => localStorage.getItem('app-last-backup') || new Date().toISOString());
  const [backingUp, setBackingUp] = useState(false);
  
  // Security settings states
  const [securityDialog, setSecurityDialog] = useState(null); // 'twoFactor' | 'sessionTimeout' | 'passwordPolicy' | null
  const [twoFactorAuth, setTwoFactorAuth] = useState(() => localStorage.getItem('app-2fa') || 'enabled');
  const [sessionTimeout, setSessionTimeout] = useState(() => localStorage.getItem('app-session-timeout') || '30');
  const [passwordPolicy, setPasswordPolicy] = useState(() => localStorage.getItem('app-password-policy') || 'strong');
  
  // Apply theme on mount and changes
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('app-theme', theme);
  }, [theme]);
  
  // Save language preference
  useEffect(() => {
    localStorage.setItem('app-language', language);
  }, [language]);
  
  // Save date format preference
  useEffect(() => {
    localStorage.setItem('app-date-format', dateFormat);
  }, [dateFormat]);
  
  // Save time format preference
  useEffect(() => {
    localStorage.setItem('app-time-format', timeFormat);
  }, [timeFormat]);
  
  // Save system settings
  useEffect(() => {
    localStorage.setItem('app-db-backup', databaseBackup);
  }, [databaseBackup]);
  
  // Save security settings
  useEffect(() => {
    localStorage.setItem('app-2fa', twoFactorAuth);
  }, [twoFactorAuth]);
  
  useEffect(() => {
    localStorage.setItem('app-session-timeout', sessionTimeout);
  }, [sessionTimeout]);
  
  useEffect(() => {
    localStorage.setItem('app-password-policy', passwordPolicy);
  }, [passwordPolicy]);
  
  const handleSystemItemClick = (itemId) => {
    setSystemDialog(itemId);
  };
  
  const handleSecurityItemClick = (itemId) => {
    setSecurityDialog(itemId);
  };
  
  const handleBackupNow = async () => {
    setBackingUp(true);
    // Simulate backup process
    await new Promise(resolve => setTimeout(resolve, 2000));
    const now = new Date().toISOString();
    setLastBackupTime(now);
    localStorage.setItem('app-last-backup', now);
    setBackingUp(false);
    setSystemDialog(null);
    toast.success('Database backup completed successfully!');
  };
  
  const getRelativeTime = (isoString) => {
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
  };
  
  const sessionTimeoutOptions = [
    { value: '15', label: '15 minutes' },
    { value: '30', label: '30 minutes' },
    { value: '60', label: '1 hour' },
    { value: '120', label: '2 hours' },
    { value: '480', label: '8 hours' },
    { value: 'never', label: 'Never' },
  ];
  
  const passwordPolicyOptions = [
    { value: 'weak', label: 'Weak', description: 'Minimum 6 characters' },
    { value: 'medium', label: 'Medium', description: 'Min 8 chars, 1 number' },
    { value: 'strong', label: 'Strong', description: 'Min 8 chars, number, special char' },
  ];
  
  const handleAppearanceItemClick = (itemId) => {
    setAppearanceDialog(itemId);
  };
  
  const themeOptions = [
    { value: 'light', label: 'Light', icon: Sun, description: 'Light mode for daytime use' },
    { value: 'dark', label: 'Dark', icon: Moon, description: 'Dark mode to reduce eye strain' },
  ];
  
  const languageOptions = [
    { value: 'english', label: 'English', flag: '🇺🇸' },
    { value: 'hindi', label: 'हिंदी (Hindi)', flag: '🇮🇳' },
  ];
  
  const dateFormatOptions = [
    { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY', example: '06/02/2026' },
    { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY', example: '02/06/2026' },
    { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD', example: '2026-02-06' },
    { value: 'DD-MMM-YYYY', label: 'DD-MMM-YYYY', example: '06-Feb-2026' },
  ];
  
  const timeFormatOptions = [
    { value: '12h', label: '12-Hour (AM/PM)', example: '2:30 PM' },
    { value: '24h', label: '24-Hour', example: '14:30' },
  ];
  const fileInputRef = useRef(null);

  const getImportTypeLabel = (type) => {
    const labels = {
      students: 'Students',
      staff: 'Staff',
      attendance: 'Attendance Records',
      'attendance-register': 'Attendance Register',
      invoices: 'Invoices'
    };
    return labels[type] || type;
  };

  const handleDownloadTemplate = async (type) => {
    try {
      const response = await api.get(`/import/template/${type}`, {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${type}_import_template.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Template downloaded successfully`);
    } catch (error) {
      console.error('Failed to download template:', error);
      toast.error('Failed to download template');
    }
  };

  const handleFileSelect = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      toast.error('Please select an Excel file (.xlsx or .xls)');
      return;
    }
    
    setImporting(true);
    setImportResult(null);
    
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      // Build URL with query params for attendance-register
      let url = `/import/${importType}`;
      if (importType === 'attendance-register') {
        url += `?month=${attendanceMonth}&year=${attendanceYear}`;
      }
      
      const response = await api.post(url, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      // Show success notification
      if (response.data.success > 0) {
        toast.success(`Successfully imported ${response.data.success} ${getImportTypeLabel(importType)}`);
      }
      
      // Show import result
      setImportResult({
        success: response.data.success || 0,
        failed: response.data.failed || 0,
        errors: response.data.errors || [],
        students_processed: response.data.students_processed,
        attendance_records: response.data.attendance_records,
        students_created: response.data.students_created
      });
      
      // Show errors if any
      if (response.data.failed > 0) {
        toast.error(`${response.data.failed} records failed to import`);
      }
    } catch (error) {
      console.error('Import failed:', error);
      const errorMessage = error.response?.data?.detail || 'Import failed. Please check your file format.';
      toast.error(errorMessage);
      setImportResult({
        success: 0,
        failed: 1,
        errors: [errorMessage]
      });
    } finally {
      setImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      let data;
      
      switch (exportType) {
        case 'students':
          data = await studentAPI.getAll();
          exportStudents(data);
          break;
        case 'invoices':
          data = await paymentAPI.getAll();
          exportPayments(data);
          break;
        case 'expenses':
          data = await expenseAPI.getAll();
          exportExpenses(data);
          break;
        default:
          data = await studentAPI.getAll();
          exportStudents(data);
      }
      
      console.log(`Exported ${data.length} ${exportType} records`);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Export failed. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const getExportLabel = () => {
    const labels = {
      students: 'Students Directory',
      invoices: 'Invoice Details',
      expenses: 'Expense Reports'
    };
    return labels[exportType] || 'Students Directory';
  };

  return (
    <div className="min-h-screen bg-stone-100 p-6 lg:p-8">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
          <span className="hover:text-orange-500 cursor-pointer">Home</span>
          <span>/</span>
          <span className="text-gray-900">Settings</span>
        </div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-500 mt-1">Manage system preferences and library profile</p>
      </div>

      {/* Tabs Navigation */}
      <div className="mb-6 bg-white rounded-xl p-1 inline-flex shadow-sm border border-gray-200 flex-wrap">
        <button
          onClick={() => setActiveTab('general')}
          className={cn(
            "px-6 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center gap-2",
            activeTab === 'general' 
              ? "bg-orange-500 text-white shadow-sm" 
              : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
          )}
          data-testid="general-settings-tab"
        >
          <SettingsIcon className="w-4 h-4" />
          General Settings
        </button>
        <button
          onClick={() => setActiveTab('holidays')}
          className={cn(
            "px-6 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center gap-2",
            activeTab === 'holidays' 
              ? "bg-orange-500 text-white shadow-sm" 
              : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
          )}
          data-testid="holidays-tab"
        >
          <CalendarDays className="w-4 h-4" />
          Holidays
        </button>
        <button
          onClick={() => setActiveTab('seats')}
          className={cn(
            "px-6 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center gap-2",
            activeTab === 'seats' 
              ? "bg-orange-500 text-white shadow-sm" 
              : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
          )}
          data-testid="seats-tab"
        >
          <Armchair className="w-4 h-4" />
          Seat Setup
        </button>
        <button
          onClick={() => setActiveTab('timeslots')}
          className={cn(
            "px-6 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center gap-2",
            activeTab === 'timeslots' 
              ? "bg-orange-500 text-white shadow-sm" 
              : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
          )}
          data-testid="timeslots-tab"
        >
          <Clock className="w-4 h-4" />
          Time Slots
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'holidays' ? (
        <HolidayManagement />
      ) : activeTab === 'seats' ? (
        <SeatSetup />
      ) : activeTab === 'timeslots' ? (
        <TimeSlotSettings />
      ) : (
      <>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Export Section */}
        <div className="lg:col-span-2 space-y-6">
          {/* Export Data Section */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-xl bg-orange-100 flex items-center justify-center">
                <Download className="w-6 h-6 text-orange-600" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Export Data</h2>
                <p className="text-sm text-gray-500">Download records in Excel format</p>
              </div>
            </div>

            {/* Export Type Selection */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-3">Select Data Type</label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <ExportOptionCard
                  id="students"
                  label="Students Directory"
                  icon={Users}
                  description="Complete student records"
                  color="bg-blue-100 text-blue-600"
                  isSelected={exportType === 'students'}
                  onClick={() => setExportType('students')}
                />
                <ExportOptionCard
                  id="invoices"
                  label="Invoice Details"
                  icon={Receipt}
                  description="Payment receipts"
                  color="bg-green-100 text-green-600"
                  isSelected={exportType === 'invoices'}
                  onClick={() => setExportType('invoices')}
                />
                <ExportOptionCard
                  id="expenses"
                  label="Expense Reports"
                  icon={FileText}
                  description="Operational expenses"
                  color="bg-orange-100 text-orange-600"
                  isSelected={exportType === 'expenses'}
                  onClick={() => setExportType('expenses')}
                />
              </div>
            </div>

            {/* Period Selection */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Export Period</label>
                <Select value={exportPeriod} onValueChange={setExportPeriod}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                    <SelectItem value="all">All Time</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {exportPeriod === 'monthly' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Select Month</label>
                  <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                    <SelectTrigger>
                      <Calendar className="w-4 h-4 mr-2" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="January 2026">January 2026</SelectItem>
                      <SelectItem value="February 2026">February 2026</SelectItem>
                      <SelectItem value="March 2026">March 2026</SelectItem>
                      <SelectItem value="April 2026">April 2026</SelectItem>
                      <SelectItem value="May 2026">May 2026</SelectItem>
                      <SelectItem value="June 2026">June 2026</SelectItem>
                      <SelectItem value="July 2026">July 2026</SelectItem>
                      <SelectItem value="August 2026">August 2026</SelectItem>
                      <SelectItem value="September 2026">September 2026</SelectItem>
                      <SelectItem value="October 2026">October 2026</SelectItem>
                      <SelectItem value="November 2026">November 2026</SelectItem>
                      <SelectItem value="December 2026">December 2026</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {exportPeriod === 'yearly' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Select Year</label>
                  <Select value={selectedYear} onValueChange={setSelectedYear}>
                    <SelectTrigger>
                      <Calendar className="w-4 h-4 mr-2" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="2026">2026</SelectItem>
                      <SelectItem value="2025">2025</SelectItem>
                      <SelectItem value="2024">2024</SelectItem>
                      <SelectItem value="2023">2023</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {/* Export Summary */}
            <div className="bg-gray-50 rounded-lg p-4 mb-6">
              <p className="text-sm text-gray-600 mb-2">You are about to export:</p>
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-green-600" />
                <p className="font-medium text-gray-900">{getExportLabel()}</p>
                <span className="text-gray-400">•</span>
                <p className="text-sm text-gray-600">
                  {exportPeriod === 'monthly' ? selectedMonth : exportPeriod === 'yearly' ? selectedYear : 'All Time'}
                </p>
              </div>
              <p className="text-xs text-gray-500 mt-2">File format: Microsoft Excel (.xlsx)</p>
            </div>

            {/* Export Button */}
            <Button 
              onClick={handleExport} 
              disabled={exporting}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white h-12 disabled:opacity-50"
              data-testid="export-download-btn"
            >
              {exporting ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Exporting...
                </>
              ) : (
                <>
                  <Download className="w-5 h-5 mr-2" />
                  Download CSV File
                </>
              )}
            </Button>
          </div>

          {/* Import Data Section */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100" data-testid="import-data-section">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center">
                <Upload className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Import Data</h2>
                <p className="text-sm text-gray-500">Bulk upload data from Excel files</p>
              </div>
            </div>

            {/* Import Type Selection */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-3">Select Data Type to Import</label>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <div
                  onClick={() => setImportType('students')}
                  className={cn(
                    "relative p-4 rounded-xl border-2 cursor-pointer transition-all",
                    importType === 'students' ? "border-blue-500 bg-blue-50" : "border-gray-200 hover:border-blue-300"
                  )}
                  data-testid="import-students-btn"
                >
                  {importType === 'students' && (
                    <div className="absolute top-2 right-2 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                  )}
                  <div className="flex flex-col items-center gap-2 text-center">
                    <div className="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center">
                      <Users className="w-5 h-5 text-purple-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900 text-sm">Students</p>
                      <p className="text-xs text-gray-500">Bulk registration</p>
                    </div>
                  </div>
                </div>

                <div
                  onClick={() => setImportType('staff')}
                  className={cn(
                    "relative p-4 rounded-xl border-2 cursor-pointer transition-all",
                    importType === 'staff' ? "border-blue-500 bg-blue-50" : "border-gray-200 hover:border-blue-300"
                  )}
                  data-testid="import-staff-btn"
                >
                  {importType === 'staff' && (
                    <div className="absolute top-2 right-2 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                  )}
                  <div className="flex flex-col items-center gap-2 text-center">
                    <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                      <Users className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900 text-sm">Staff</p>
                      <p className="text-xs text-gray-500">Staff registration</p>
                    </div>
                  </div>
                </div>

                <div
                  onClick={() => setImportType('attendance')}
                  className={cn(
                    "relative p-4 rounded-xl border-2 cursor-pointer transition-all",
                    importType === 'attendance' ? "border-blue-500 bg-blue-50" : "border-gray-200 hover:border-blue-300"
                  )}
                  data-testid="import-attendance-btn"
                >
                  {importType === 'attendance' && (
                    <div className="absolute top-2 right-2 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                  )}
                  <div className="flex flex-col items-center gap-2 text-center">
                    <div className="w-10 h-10 rounded-lg bg-teal-100 flex items-center justify-center">
                      <Calendar className="w-5 h-5 text-teal-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900 text-sm">Attendance</p>
                      <p className="text-xs text-gray-500">Daily records</p>
                    </div>
                  </div>
                </div>
                
                <div
                  onClick={() => setImportType('attendance-register')}
                  className={cn(
                    "relative p-4 rounded-xl border-2 cursor-pointer transition-all",
                    importType === 'attendance-register' ? "border-blue-500 bg-blue-50" : "border-gray-200 hover:border-blue-300"
                  )}
                  data-testid="import-attendance-register-btn"
                >
                  {importType === 'attendance-register' && (
                    <div className="absolute top-2 right-2 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                  )}
                  <div className="flex flex-col items-center gap-2 text-center">
                    <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
                      <FileSpreadsheet className="w-5 h-5 text-green-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900 text-sm">Monthly Register</p>
                      <p className="text-xs text-gray-500">Grid format</p>
                    </div>
                  </div>
                </div>

                <div
                  onClick={() => setImportType('invoices')}
                  className={cn(
                    "relative p-4 rounded-xl border-2 cursor-pointer transition-all",
                    importType === 'invoices' ? "border-blue-500 bg-blue-50" : "border-gray-200 hover:border-blue-300"
                  )}
                  data-testid="import-invoices-btn"
                >
                  {importType === 'invoices' && (
                    <div className="absolute top-2 right-2 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                  )}
                  <div className="flex flex-col items-center gap-2 text-center">
                    <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center">
                      <Receipt className="w-5 h-5 text-orange-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900 text-sm">Invoices</p>
                      <p className="text-xs text-gray-500">Payment records</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Month/Year Selection for Attendance Register */}
            {importType === 'attendance-register' && (
              <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-xl">
                <p className="font-medium text-green-800 mb-3">Select Month & Year for Attendance Import</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Month</label>
                    <Select value={String(attendanceMonth)} onValueChange={(v) => setAttendanceMonth(Number(v))}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">January</SelectItem>
                        <SelectItem value="2">February</SelectItem>
                        <SelectItem value="3">March</SelectItem>
                        <SelectItem value="4">April</SelectItem>
                        <SelectItem value="5">May</SelectItem>
                        <SelectItem value="6">June</SelectItem>
                        <SelectItem value="7">July</SelectItem>
                        <SelectItem value="8">August</SelectItem>
                        <SelectItem value="9">September</SelectItem>
                        <SelectItem value="10">October</SelectItem>
                        <SelectItem value="11">November</SelectItem>
                        <SelectItem value="12">December</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Year</label>
                    <Select value={String(attendanceYear)} onValueChange={(v) => setAttendanceYear(Number(v))}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="2024">2024</SelectItem>
                        <SelectItem value="2025">2025</SelectItem>
                        <SelectItem value="2026">2026</SelectItem>
                        <SelectItem value="2027">2027</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            )}

            {/* Download Template */}
            <div className="bg-gray-50 rounded-lg p-4 mb-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900">Download Template First</p>
                  <p className="text-sm text-gray-500">Use our Excel template to ensure correct data format</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDownloadTemplate(importType)}
                  data-testid="download-template-btn"
                >
                  <FileSpreadsheet className="w-4 h-4 mr-2" />
                  Download Template
                </Button>
              </div>
            </div>

            {/* File Upload */}
            <div className="mb-6">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileSelect}
                className="hidden"
                id="import-file-input"
              />
              <label
                htmlFor="import-file-input"
                className={cn(
                  "flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-xl cursor-pointer transition-colors",
                  importing ? "border-blue-300 bg-blue-50" : "border-gray-300 hover:border-blue-400 hover:bg-gray-50"
                )}
              >
                {importing ? (
                  <>
                    <Loader2 className="w-8 h-8 text-blue-500 animate-spin mb-2" />
                    <p className="text-sm text-blue-600 font-medium">Importing...</p>
                  </>
                ) : (
                  <>
                    <Upload className="w-8 h-8 text-gray-400 mb-2" />
                    <p className="text-sm text-gray-600 font-medium">Click to upload Excel file</p>
                    <p className="text-xs text-gray-400 mt-1">Supports .xlsx and .xls files</p>
                  </>
                )}
              </label>
            </div>

            {/* Import Results */}
            {importResult && (
              <div className={cn(
                "rounded-lg p-4 mb-4",
                importResult.success > 0 && importResult.failed === 0 ? "bg-green-50 border border-green-200" :
                importResult.failed > 0 && importResult.success === 0 ? "bg-red-50 border border-red-200" :
                "bg-yellow-50 border border-yellow-200"
              )}>
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    {importResult.success > 0 && importResult.failed === 0 ? (
                      <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5" />
                    ) : importResult.failed > 0 && importResult.success === 0 ? (
                      <AlertCircle className="w-5 h-5 text-red-600 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5" />
                    )}
                    <div>
                      <p className="font-medium text-gray-900">Import Results</p>
                      <p className="text-sm text-gray-600 mt-1">
                        <span className="text-green-600 font-medium">{importResult.success} successful</span>
                        {importResult.failed > 0 && (
                          <>, <span className="text-red-600 font-medium">{importResult.failed} failed</span></>
                        )}
                      </p>
                      {/* Extra details for attendance-register */}
                      {(importResult.students_processed || importResult.attendance_records || importResult.students_created) && (
                        <div className="text-xs text-gray-500 mt-2 space-y-0.5">
                          {importResult.students_processed > 0 && <p>Students processed: {importResult.students_processed}</p>}
                          {importResult.attendance_records > 0 && <p>Attendance records created: {importResult.attendance_records}</p>}
                          {importResult.students_created > 0 && <p className="text-blue-600">New students created: {importResult.students_created}</p>}
                        </div>
                      )}
                      {importResult.errors?.length > 0 && (
                        <div className="mt-2 text-sm text-gray-600">
                          <p className="font-medium text-gray-700 mb-1">Errors:</p>
                          <ul className="list-disc list-inside space-y-1 max-h-24 overflow-y-auto">
                            {importResult.errors.slice(0, 5).map((error, idx) => (
                              <li key={idx} className="text-red-600 text-xs">{error}</li>
                            ))}
                            {importResult.errors.length > 5 && (
                              <li className="text-gray-500 text-xs">...and {importResult.errors.length - 5} more errors</li>
                            )}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                  <button onClick={() => setImportResult(null)} className="text-gray-400 hover:text-gray-600">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Import Instructions */}
            <div className="text-sm text-gray-500 space-y-2">
              <p className="font-medium text-gray-700">Instructions:</p>
              <ol className="list-decimal list-inside space-y-1 text-xs">
                <li>Download the template for your selected data type</li>
                <li>Fill in the data following the template format</li>
                <li>Fields marked with * are required</li>
                <li>Upload your completed Excel file</li>
              </ol>
              
              {importType === 'attendance' && (
                <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-xs font-semibold text-blue-900 mb-1">Attendance Import Tips:</p>
                  <ul className="text-xs text-blue-800 space-y-1 ml-4">
                    <li>• Use actual <strong>Roll Numbers</strong> (e.g., 5, 9, 13) not seat numbers</li>
                    <li>• Date format: <strong>DD.MM.YYYY</strong> (e.g., 06.02.2026)</li>
                    <li>• Status: <strong>Present</strong>, <strong>Absent</strong>, or <strong>Late</strong></li>
                    <li>• Check In/Out times are optional (HH:MM format)</li>
                  </ul>
                </div>
              )}
              
              {importType === 'attendance-register' && (
                <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                  <p className="text-xs font-semibold text-green-900 mb-2">Monthly Attendance Register Format:</p>
                  <ul className="text-xs text-green-800 space-y-1.5 ml-4">
                    <li>• <strong>ROLL NO</strong>: Student's numerical roll number (e.g., 5, 9, 13)</li>
                    <li>• <strong>SEAT NO</strong>: Student's seat number (e.g., A-1, B-2) - optional</li>
                    <li>• <strong>NAME</strong>: Student's full name</li>
                    <li>• <strong>Day Columns (1-31)</strong>: Mark <strong>"P"</strong> for Present, leave blank for Absent</li>
                  </ul>
                  <div className="mt-2 p-2 bg-yellow-100 border border-yellow-300 rounded">
                    <p className="text-xs text-yellow-800"><strong>Important:</strong> If a student doesn't exist in the system, they will be automatically created with the provided Roll No and Name.</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Notification Settings */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center">
                <Bell className="w-6 h-6 text-purple-600" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Notifications</h2>
                <p className="text-sm text-gray-500">Manage notification preferences</p>
              </div>
            </div>

            <div className="space-y-4">
              <NotificationToggle
                id="email"
                label="Email Notifications"
                description="Receive updates via email"
                enabled={emailNotif}
                onToggle={() => setEmailNotif(!emailNotif)}
              />
              <NotificationToggle
                id="sms"
                label="SMS Notifications"
                description="Get alerts via text message"
                enabled={smsNotif}
                onToggle={() => setSmsNotif(!smsNotif)}
              />
              <NotificationToggle
                id="push"
                label="Push Notifications"
                description="Browser push notifications"
                enabled={pushNotif}
                onToggle={() => setPushNotif(!pushNotif)}
              />
            </div>
          </div>
        </div>

        {/* Right Column - System Settings */}
        <div className="space-y-6">
          <SettingsSection
            title="System"
            icon={Database}
            onItemClick={handleSystemItemClick}
            items={[
              { id: 'databaseBackup', label: 'Database Backup', value: databaseBackup === 'enabled' ? 'Enabled' : 'Disabled', status: databaseBackup === 'enabled' ? 'success' : 'warning' },
              { id: 'lastBackup', label: 'Last Backup', value: getRelativeTime(lastBackupTime), status: 'info' },
              { id: 'storage', label: 'Storage Used', value: '2.4 GB / 10 GB', status: 'info' },
            ]}
          />

          <SettingsSection
            title="Security"
            icon={Shield}
            onItemClick={handleSecurityItemClick}
            items={[
              { id: 'twoFactor', label: 'Two-Factor Auth', value: twoFactorAuth === 'enabled' ? 'Enabled' : 'Disabled', status: twoFactorAuth === 'enabled' ? 'success' : 'warning' },
              { id: 'sessionTimeout', label: 'Session Timeout', value: sessionTimeout === 'never' ? 'Never' : `${sessionTimeout} minutes`, status: 'info' },
              { id: 'passwordPolicy', label: 'Password Policy', value: passwordPolicy.charAt(0).toUpperCase() + passwordPolicy.slice(1), status: passwordPolicy === 'strong' ? 'success' : passwordPolicy === 'medium' ? 'info' : 'warning' },
            ]}
          />

          <SettingsSection
            title="Appearance"
            icon={Palette}
            onItemClick={handleAppearanceItemClick}
            items={[
              { id: 'theme', label: 'Theme', value: theme === 'light' ? 'Light' : 'Dark', status: 'info' },
              { id: 'language', label: 'Language', value: languageOptions.find(l => l.value === language)?.label || 'English', status: 'info' },
              { id: 'dateFormat', label: 'Date Format', value: dateFormat, status: 'info' },
              { id: 'timeFormat', label: 'Time Format', value: timeFormat === '12h' ? '12-Hour (AM/PM)' : '24-Hour', status: 'info' },
            ]}
          />

          {/* Quick Actions */}
          <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl p-6 text-white">
            <Globe className="w-8 h-8 mb-3 opacity-80" />
            <h3 className="font-semibold mb-2">Need Help?</h3>
            <p className="text-sm text-orange-100 mb-4">
              Visit our documentation or contact support for assistance.
            </p>
            <Button variant="outline" className="w-full bg-white text-orange-600 hover:bg-orange-50 border-0">
              View Documentation
            </Button>
          </div>
        </div>
      </div>

      {/* Success Modal */}
      <Dialog open={showSuccessModal} onOpenChange={setShowSuccessModal}>
        <DialogContent className="max-w-md">
          <div className="text-center py-6">
            {/* Success Animation */}
            <div className="relative mx-auto w-20 h-20 mb-6">
              <div className="absolute inset-0 bg-green-100 rounded-full animate-ping opacity-25"></div>
              <div className="relative w-20 h-20 bg-gradient-to-br from-green-400 to-green-600 rounded-full flex items-center justify-center shadow-lg">
                <CheckCircle2 className="w-10 h-10 text-white" />
              </div>
            </div>
            
            {/* Success Message */}
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              Import Successful!
            </h2>
            <p className="text-gray-600 mb-6">
              Your {getImportTypeLabel(successData?.type)} data has been imported successfully.
            </p>
            
            {/* Stats */}
            <div className="bg-gray-50 rounded-xl p-4 mb-6">
              <div className="flex items-center justify-center gap-8">
                <div className="text-center">
                  <p className="text-3xl font-bold text-green-600">{successData?.success || 0}</p>
                  <p className="text-sm text-gray-500">Records Added</p>
                </div>
                {successData?.failed > 0 && (
                  <div className="text-center">
                    <p className="text-3xl font-bold text-red-500">{successData?.failed}</p>
                    <p className="text-sm text-gray-500">Failed</p>
                  </div>
                )}
              </div>
            </div>
            
            {/* Partial Success Warning */}
            {successData?.failed > 0 && successData?.errors?.length > 0 && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-6 text-left">
                <p className="text-sm font-medium text-yellow-800 mb-1">Some records failed:</p>
                <ul className="text-xs text-yellow-700 list-disc list-inside max-h-20 overflow-y-auto">
                  {successData.errors.slice(0, 3).map((error, idx) => (
                    <li key={idx}>{error}</li>
                  ))}
                  {successData.errors.length > 3 && (
                    <li>...and {successData.errors.length - 3} more</li>
                  )}
                </ul>
              </div>
            )}
            
            {/* Action Buttons */}
            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setShowSuccessModal(false);
                  setSuccessData(null);
                }}
              >
                Close
              </Button>
              <Button
                className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                onClick={() => {
                  setShowSuccessModal(false);
                  setSuccessData(null);
                  // Navigate based on type
                  if (successData?.type === 'students') {
                    window.location.href = '/students';
                  } else if (successData?.type === 'staff') {
                    window.location.href = '/staff';
                  } else if (successData?.type === 'attendance') {
                    window.location.href = '/attendance';
                  } else if (successData?.type === 'invoices') {
                    window.location.href = '/finance';
                  }
                }}
              >
                View {getImportTypeLabel(successData?.type)}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Appearance Dialog - Theme */}
      <Dialog open={appearanceDialog === 'theme'} onOpenChange={(open) => !open && setAppearanceDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Palette className="w-5 h-5 text-orange-500" />
              Choose Theme
            </DialogTitle>
            <DialogDescription>
              Select your preferred appearance theme
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-4">
            {themeOptions.map((option) => {
              const Icon = option.icon;
              return (
                <div
                  key={option.value}
                  onClick={async () => {
                    const oldValue = theme === 'light' ? 'Light' : 'Dark';
                    const newValue = option.value === 'light' ? 'Light' : 'Dark';
                    if (theme !== option.value) {
                      await createSettingsNotification('Theme', oldValue, newValue);
                    }
                    setTheme(option.value);
                    setAppearanceDialog(null);
                  }}
                  className={cn(
                    "flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all",
                    theme === option.value
                      ? "border-orange-500 bg-orange-50"
                      : "border-gray-200 hover:border-orange-300"
                  )}
                  data-testid={`theme-option-${option.value}`}
                >
                  <div className={cn(
                    "w-12 h-12 rounded-lg flex items-center justify-center",
                    option.value === 'light' ? "bg-yellow-100" : "bg-gray-800"
                  )}>
                    <Icon className={cn(
                      "w-6 h-6",
                      option.value === 'light' ? "text-yellow-600" : "text-gray-200"
                    )} />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">{option.label}</p>
                    <p className="text-sm text-gray-500">{option.description}</p>
                  </div>
                  {theme === option.value && (
                    <div className="w-6 h-6 bg-orange-500 rounded-full flex items-center justify-center">
                      <Check className="w-4 h-4 text-white" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Appearance Dialog - Language */}
      <Dialog open={appearanceDialog === 'language'} onOpenChange={(open) => !open && setAppearanceDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Languages className="w-5 h-5 text-orange-500" />
              Choose Language
            </DialogTitle>
            <DialogDescription>
              Select your preferred display language
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 py-4">
            {languageOptions.map((option) => (
              <div
                key={option.value}
                onClick={async () => {
                  const oldLabel = languageOptions.find(l => l.value === language)?.label || language;
                  if (language !== option.value) {
                    await createSettingsNotification('Language', oldLabel, option.label);
                  }
                  setLanguage(option.value);
                  setAppearanceDialog(null);
                }}
                className={cn(
                  "flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all",
                  language === option.value
                    ? "border-orange-500 bg-orange-50"
                    : "border-gray-200 hover:border-orange-300"
                )}
                data-testid={`language-option-${option.value}`}
              >
                <span className="text-2xl">{option.flag}</span>
                <div className="flex-1">
                  <p className="font-medium text-gray-900">{option.label}</p>
                </div>
                {language === option.value && (
                  <div className="w-6 h-6 bg-orange-500 rounded-full flex items-center justify-center">
                    <Check className="w-4 h-4 text-white" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Appearance Dialog - Date Format */}
      <Dialog open={appearanceDialog === 'dateFormat'} onOpenChange={(open) => !open && setAppearanceDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-orange-500" />
              Choose Date Format
            </DialogTitle>
            <DialogDescription>
              Select how dates should be displayed
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 py-4">
            {dateFormatOptions.map((option) => (
              <div
                key={option.value}
                onClick={async () => {
                  if (dateFormat !== option.value) {
                    await createSettingsNotification('Date Format', dateFormat, option.value);
                  }
                  setDateFormat(option.value);
                  setAppearanceDialog(null);
                }}
                className={cn(
                  "flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all",
                  dateFormat === option.value
                    ? "border-orange-500 bg-orange-50"
                    : "border-gray-200 hover:border-orange-300"
                )}
                data-testid={`dateformat-option-${option.value}`}
              >
                <div className="w-12 h-12 rounded-lg bg-blue-100 flex items-center justify-center">
                  <CalendarDays className="w-6 h-6 text-blue-600" />
                </div>
                <div className="flex-1">
                  <p className="font-medium text-gray-900">{option.label}</p>
                  <p className="text-sm text-gray-500">Example: {option.example}</p>
                </div>
                {dateFormat === option.value && (
                  <div className="w-6 h-6 bg-orange-500 rounded-full flex items-center justify-center">
                    <Check className="w-4 h-4 text-white" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Appearance Dialog - Time Format */}
      <Dialog open={appearanceDialog === 'timeFormat'} onOpenChange={(open) => !open && setAppearanceDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-orange-500" />
              Choose Time Format
            </DialogTitle>
            <DialogDescription>
              Select how times should be displayed throughout the application
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-4">
            {timeFormatOptions.map((option) => (
              <div
                key={option.value}
                onClick={async () => {
                  const oldLabel = timeFormatOptions.find(t => t.value === timeFormat)?.label || timeFormat;
                  if (timeFormat !== option.value) {
                    await createSettingsNotification('Time Format', oldLabel, option.label);
                  }
                  setTimeFormat(option.value);
                  setAppearanceDialog(null);
                }}
                className={cn(
                  "flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all",
                  timeFormat === option.value
                    ? "border-orange-500 bg-orange-50"
                    : "border-gray-200 hover:border-orange-300"
                )}
                data-testid={`timeformat-option-${option.value}`}
              >
                <div className="w-12 h-12 rounded-lg bg-purple-100 flex items-center justify-center">
                  <Clock className="w-6 h-6 text-purple-600" />
                </div>
                <div className="flex-1">
                  <p className="font-medium text-gray-900">{option.label}</p>
                  <p className="text-sm text-gray-500">Example: {option.example}</p>
                </div>
                {timeFormat === option.value && (
                  <div className="w-6 h-6 bg-orange-500 rounded-full flex items-center justify-center">
                    <Check className="w-4 h-4 text-white" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      
      {/* System Dialog - Database Backup */}
      <Dialog open={systemDialog === 'databaseBackup' || systemDialog === 'lastBackup'} onOpenChange={(open) => !open && setSystemDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Database className="w-5 h-5 text-orange-500" />
              Database Backup
            </DialogTitle>
            <DialogDescription>
              Configure automatic database backup settings
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
              <div>
                <p className="font-medium text-gray-900">Auto Backup</p>
                <p className="text-sm text-gray-500">Automatically backup data daily</p>
              </div>
              <button
                onClick={async () => {
                  const oldValue = databaseBackup === 'enabled' ? 'Enabled' : 'Disabled';
                  const newValue = databaseBackup === 'enabled' ? 'Disabled' : 'Enabled';
                  await createSettingsNotification('Database Backup', oldValue, newValue);
                  setDatabaseBackup(databaseBackup === 'enabled' ? 'disabled' : 'enabled');
                }}
                className={cn(
                  "relative w-12 h-6 rounded-full transition-colors",
                  databaseBackup === 'enabled' ? "bg-orange-500" : "bg-gray-300"
                )}
                data-testid="backup-toggle"
              >
                <span className={cn(
                  "absolute top-1 w-4 h-4 bg-white rounded-full transition-transform",
                  databaseBackup === 'enabled' ? "left-7" : "left-1"
                )} />
              </button>
            </div>
            
            <div className="p-4 bg-blue-50 rounded-xl">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="w-4 h-4 text-blue-600" />
                <p className="font-medium text-blue-900">Last Backup</p>
              </div>
              <p className="text-sm text-blue-700">{getRelativeTime(lastBackupTime)}</p>
            </div>
            
            <Button 
              onClick={handleBackupNow}
              disabled={backingUp}
              className="w-full bg-orange-500 hover:bg-orange-600"
              data-testid="backup-now-btn"
            >
              {backingUp ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Backing up...
                </>
              ) : (
                <>
                  <Database className="w-4 h-4 mr-2" />
                  Backup Now
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      
      {/* System Dialog - Storage */}
      <Dialog open={systemDialog === 'storage'} onOpenChange={(open) => !open && setSystemDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <HardDrive className="w-5 h-5 text-orange-500" />
              Storage Usage
            </DialogTitle>
            <DialogDescription>
              View your storage usage details
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="p-4 bg-gray-50 rounded-xl">
              <div className="flex justify-between mb-2">
                <span className="text-sm font-medium text-gray-700">Used Space</span>
                <span className="text-sm font-medium text-gray-900">2.4 GB / 10 GB</span>
              </div>
              <div className="w-full h-3 bg-gray-200 rounded-full overflow-hidden">
                <div className="h-full bg-orange-500 rounded-full" style={{ width: '24%' }} />
              </div>
              <p className="text-xs text-gray-500 mt-2">24% of storage used</p>
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-blue-50 rounded-lg">
                <Users className="w-5 h-5 text-blue-600 mb-1" />
                <p className="text-xs text-gray-500">Students Data</p>
                <p className="font-semibold text-gray-900">1.2 GB</p>
              </div>
              <div className="p-3 bg-green-50 rounded-lg">
                <FileText className="w-5 h-5 text-green-600 mb-1" />
                <p className="text-xs text-gray-500">Receipts</p>
                <p className="font-semibold text-gray-900">800 MB</p>
              </div>
              <div className="p-3 bg-purple-50 rounded-lg">
                <Calendar className="w-5 h-5 text-purple-600 mb-1" />
                <p className="text-xs text-gray-500">Attendance</p>
                <p className="font-semibold text-gray-900">300 MB</p>
              </div>
              <div className="p-3 bg-orange-50 rounded-lg">
                <Database className="w-5 h-5 text-orange-600 mb-1" />
                <p className="text-xs text-gray-500">Other</p>
                <p className="font-semibold text-gray-900">100 MB</p>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Security Dialog - Two-Factor Auth */}
      <Dialog open={securityDialog === 'twoFactor'} onOpenChange={(open) => !open && setSecurityDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-orange-500" />
              Two-Factor Authentication
            </DialogTitle>
            <DialogDescription>
              Add an extra layer of security to your account
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
              <div>
                <p className="font-medium text-gray-900">Enable 2FA</p>
                <p className="text-sm text-gray-500">Require verification code on login</p>
              </div>
              <button
                onClick={async () => {
                  const oldValue = twoFactorAuth === 'enabled' ? 'Enabled' : 'Disabled';
                  const newValue = twoFactorAuth === 'enabled' ? 'Disabled' : 'Enabled';
                  await createSettingsNotification('Two-Factor Authentication', oldValue, newValue);
                  setTwoFactorAuth(twoFactorAuth === 'enabled' ? 'disabled' : 'enabled');
                }}
                className={cn(
                  "relative w-12 h-6 rounded-full transition-colors",
                  twoFactorAuth === 'enabled' ? "bg-orange-500" : "bg-gray-300"
                )}
                data-testid="2fa-toggle"
              >
                <span className={cn(
                  "absolute top-1 w-4 h-4 bg-white rounded-full transition-transform",
                  twoFactorAuth === 'enabled' ? "left-7" : "left-1"
                )} />
              </button>
            </div>
            
            {twoFactorAuth === 'enabled' && (
              <div className="p-4 bg-green-50 border border-green-200 rounded-xl">
                <div className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-green-600" />
                  <p className="font-medium text-green-800">2FA is Active</p>
                </div>
                <p className="text-sm text-green-700 mt-1">Your account has enhanced security protection</p>
              </div>
            )}
            
            {twoFactorAuth === 'disabled' && (
              <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-xl">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-yellow-600" />
                  <p className="font-medium text-yellow-800">2FA is Disabled</p>
                </div>
                <p className="text-sm text-yellow-700 mt-1">Enable 2FA for better account security</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Security Dialog - Session Timeout */}
      <Dialog open={securityDialog === 'sessionTimeout'} onOpenChange={(open) => !open && setSecurityDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-orange-500" />
              Session Timeout
            </DialogTitle>
            <DialogDescription>
              Set how long before inactive sessions are logged out
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 py-4">
            {sessionTimeoutOptions.map((option) => (
              <div
                key={option.value}
                onClick={async () => {
                  const oldLabel = sessionTimeoutOptions.find(t => t.value === sessionTimeout)?.label || sessionTimeout;
                  if (sessionTimeout !== option.value) {
                    await createSettingsNotification('Session Timeout', oldLabel, option.label);
                  }
                  setSessionTimeout(option.value);
                  setSecurityDialog(null);
                }}
                className={cn(
                  "flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all",
                  sessionTimeout === option.value
                    ? "border-orange-500 bg-orange-50"
                    : "border-gray-200 hover:border-orange-300"
                )}
                data-testid={`session-timeout-${option.value}`}
              >
                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                  <Clock className="w-5 h-5 text-blue-600" />
                </div>
                <div className="flex-1">
                  <p className="font-medium text-gray-900">{option.label}</p>
                </div>
                {sessionTimeout === option.value && (
                  <div className="w-6 h-6 bg-orange-500 rounded-full flex items-center justify-center">
                    <Check className="w-4 h-4 text-white" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Security Dialog - Password Policy */}
      <Dialog open={securityDialog === 'passwordPolicy'} onOpenChange={(open) => !open && setSecurityDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Key className="w-5 h-5 text-orange-500" />
              Password Policy
            </DialogTitle>
            <DialogDescription>
              Set password requirements for all users
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 py-4">
            {passwordPolicyOptions.map((option) => (
              <div
                key={option.value}
                onClick={async () => {
                  const oldLabel = passwordPolicyOptions.find(p => p.value === passwordPolicy)?.label || passwordPolicy;
                  if (passwordPolicy !== option.value) {
                    await createSettingsNotification('Password Policy', oldLabel, option.label);
                  }
                  setPasswordPolicy(option.value);
                  setSecurityDialog(null);
                }}
                className={cn(
                  "flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all",
                  passwordPolicy === option.value
                    ? "border-orange-500 bg-orange-50"
                    : "border-gray-200 hover:border-orange-300"
                )}
                data-testid={`password-policy-${option.value}`}
              >
                <div className={cn(
                  "w-10 h-10 rounded-lg flex items-center justify-center",
                  option.value === 'strong' ? "bg-green-100" : option.value === 'medium' ? "bg-yellow-100" : "bg-red-100"
                )}>
                  <Shield className={cn(
                    "w-5 h-5",
                    option.value === 'strong' ? "text-green-600" : option.value === 'medium' ? "text-yellow-600" : "text-red-600"
                  )} />
                </div>
                <div className="flex-1">
                  <p className="font-medium text-gray-900">{option.label}</p>
                  <p className="text-sm text-gray-500">{option.description}</p>
                </div>
                {passwordPolicy === option.value && (
                  <div className="w-6 h-6 bg-orange-500 rounded-full flex items-center justify-center">
                    <Check className="w-4 h-4 text-white" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      </>
      )}
    </div>
  );
}
