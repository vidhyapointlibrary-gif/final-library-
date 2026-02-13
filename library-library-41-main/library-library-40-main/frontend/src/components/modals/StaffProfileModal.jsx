import React, { useState, useEffect } from 'react';
import { 
  X, 
  User, 
  Phone, 
  Clock, 
  ChevronRight, 
  Image as ImageIcon,
  Mail,
  MapPin,
  Shield,
  IndianRupee,
  Calendar,
  CheckCircle2,
  XCircle,
  Briefcase,
  CreditCard,
  TrendingUp,
  Edit3,
  Trash2,
  AlertTriangle,
  Loader2
} from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';
import { cn } from '../../lib/utils';
import ImageUpload from '../common/ImageUpload';
import { staffAPI, expenseAPI } from '../../services/api';

const getPaymentStatusStyle = (status) => {
  switch (status) {
    case 'Paid':
      return 'bg-green-100 text-green-700';
    case 'Pending':
      return 'bg-yellow-100 text-yellow-700';
    default:
      return 'bg-gray-100 text-gray-700';
  }
};

const getPaymentModeStyle = (mode) => {
  switch (mode) {
    case 'Bank Transfer':
      return 'bg-blue-100 text-blue-700';
    case 'Cash':
      return 'bg-gray-100 text-gray-700';
    case 'UPI':
      return 'bg-purple-100 text-purple-700';
    default:
      return 'bg-gray-100 text-gray-500';
  }
};

export default function StaffProfileModal({ isOpen, onClose, staff, onEdit, onViewAttendanceHistory, onViewSalaryHistory, onDelete }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [staffData, setStaffData] = useState(null);
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [salaryHistory, setSalaryHistory] = useState([]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Fetch real data when modal opens
  useEffect(() => {
    const fetchStaffData = async () => {
      if (isOpen && staff) {
        setStaffData(staff);
        
        try {
          // Fetch attendance data
          const staffId = staff.id || staff.employeeId;
          const attendanceData = await staffAPI.getAttendance(staffId);
          
          // Group attendance by month
          const monthlyAttendance = {};
          const now = new Date();
          
          // Initialize last 3 months
          for (let i = 0; i < 3; i++) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const key = `${d.getFullYear()}-${d.getMonth()}`;
            const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
            monthlyAttendance[key] = {
              month: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
              presentDays: 0,
              totalDays: daysInMonth,
              status: i === 0 ? 'Current' : 'Completed'
            };
          }
          
          // Count present days from attendance data
          (attendanceData || []).forEach(record => {
            const date = new Date(record.date);
            const key = `${date.getFullYear()}-${date.getMonth()}`;
            if (monthlyAttendance[key] && record.status === 'Present') {
              monthlyAttendance[key].presentDays++;
            }
          });
          
          setAttendanceHistory(Object.values(monthlyAttendance));
          
          // Fetch salary payments data from salary_payments API
          const { staffAPI } = await import('../../services/api');
          const salaryPayments = await staffAPI.getSalaryPayments(staff.id);
          
          // Generate salary history for last 4 months
          const salaryData = [];
          for (let i = 0; i < 4; i++) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const monthName = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
            
            // Find matching payment from salary_payments
            const paidRecord = salaryPayments.find(p => {
              const paymentMonth = p.month || '';
              return paymentMonth.toLowerCase().includes(d.toLocaleDateString('en-US', { month: 'long' }).toLowerCase()) && 
                     paymentMonth.includes(d.getFullYear().toString());
            });
            
            salaryData.push({
              id: paidRecord?.id || `SAL-${i}`,
              month: monthName,
              amount: paidRecord?.amount || staff.monthlySalary || 15000,
              date: paidRecord ? new Date(paidRecord.paymentDate).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) : '-',
              status: paidRecord ? 'Paid' : 'Pending',
              mode: paidRecord?.paymentMode || '-'
            });
          }
          setSalaryHistory(salaryData);
          
        } catch (error) {
          console.error('Failed to fetch staff data:', error);
          setAttendanceHistory([]);
          setSalaryHistory([]);
        }
      }
    };
    
    fetchStaffData();
  }, [isOpen, staff]);

  // Early return if modal is closed
  if (!isOpen) return null;

  // Use staff prop or default data
  const displayData = staffData || staff || {
    id: 'EMP001',
    name: 'Staff Member',
    email: 'staff@library.com',
    phone: '+91 98765 43210',
    role: 'Staff',
    monthlySalary: 15000,
    status: 'Active',
    dateOfJoining: null,
  };

  // Format date of registration
  const formatDate = (dateStr) => {
    if (!dateStr) return 'Not specified';
    try {
      return new Date(dateStr).toLocaleDateString('en-US', { 
        day: '2-digit', 
        month: 'short', 
        year: 'numeric' 
      });
    } catch {
      return dateStr;
    }
  };

  // Calculate stats from real data
  const totalSalaryPaid = salaryHistory.filter(s => s.status === 'Paid').reduce((sum, s) => sum + s.amount, 0);
  const pendingSalary = salaryHistory.filter(s => s.status === 'Pending').reduce((sum, s) => sum + s.amount, 0);
  const avgAttendance = attendanceHistory.length > 0 
    ? Math.round(attendanceHistory.reduce((sum, a) => sum + (a.presentDays / a.totalDays * 100), 0) / attendanceHistory.length)
    : 0;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="!max-w-[1100px] w-[98vw] max-h-[90vh] overflow-hidden p-0 gap-0">
        <VisuallyHidden.Root>
          <DialogTitle>Staff Profile - {displayData.name}</DialogTitle>
        </VisuallyHidden.Root>
        
        {/* Header with gradient */}
        <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white px-6 py-5">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center overflow-hidden border-2 border-white/30">
                <User className="w-10 h-10 text-white/80" />
              </div>
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <h2 className="text-2xl font-bold">{displayData.name}</h2>
                  <Badge className={cn(
                    "text-xs font-medium",
                    displayData.todayStatus 
                      ? "bg-green-400 text-green-900" 
                      : "bg-red-400 text-red-900"
                  )}>
                    {displayData.todayStatus ? 'Present Today' : 'Absent Today'}
                  </Badge>
                </div>
                <div className="flex items-center gap-2 text-white/80 text-sm">
                  <Shield className="w-4 h-4" />
                  <span>{displayData.role}</span>
                  <span className="mx-2">•</span>
                  <span>ID: {displayData.id}</span>
                </div>
                <p className="text-white/60 text-sm mt-1">
                  <Calendar className="w-3.5 h-3.5 inline mr-1" />
                  Date of Registration: {formatDate(displayData.dateOfJoining)}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-white/80 hover:text-white rounded-full p-1.5 hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-4 gap-4 mt-5">
            <div className="bg-white/10 backdrop-blur rounded-xl p-3">
              <p className="text-white/70 text-xs mb-1">Monthly Salary</p>
              <p className="text-xl font-bold">₹{displayData.monthlySalary?.toLocaleString()}</p>
            </div>
            <div className="bg-white/10 backdrop-blur rounded-xl p-3">
              <p className="text-white/70 text-xs mb-1">This Month Attendance</p>
              <p className="text-xl font-bold">{displayData.presentDays}/{displayData.totalDays} days</p>
            </div>
            <div className="bg-white/10 backdrop-blur rounded-xl p-3">
              <p className="text-white/70 text-xs mb-1">Avg. Attendance</p>
              <p className="text-xl font-bold">{avgAttendance}%</p>
            </div>
            <div className="bg-white/10 backdrop-blur rounded-xl p-3">
              <p className="text-white/70 text-xs mb-1">Total Salary Paid</p>
              <p className="text-xl font-bold">₹{totalSalaryPaid.toLocaleString()}</p>
            </div>
          </div>
        </div>

        {/* 3-Column Content */}
        <div className="flex overflow-x-auto overflow-y-auto max-h-[calc(90vh-280px)]">
          {/* Left Column - Photo, Signature, Documents */}
          <div className="w-[220px] flex-shrink-0 p-4 border-r border-gray-200 bg-gray-50/50">
            {/* Profile Photo */}
            <ImageUpload
              type="photo"
              entityType="staff"
              entityId={displayData.id}
              currentUrl={displayData.photoUrl}
              onUploadSuccess={(response) => {
                setStaffData(prev => ({ ...prev, photoUrl: response.photoUrl }));
              }}
              className="mb-6"
            />

            {/* Signature */}
            <ImageUpload
              type="signature"
              entityType="staff"
              entityId={displayData.id}
              currentUrl={displayData.signatureUrl}
              onUploadSuccess={(response) => {
                setStaffData(prev => ({ ...prev, signatureUrl: response.signatureUrl }));
              }}
              className="mb-6"
            />

            {/* Address Proof */}
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">Address Proof</p>
              <div className="flex gap-3">
                <ImageUpload
                  type="document"
                  entityType="staff"
                  entityId={displayData.id}
                  docType="addressProofFront"
                  currentUrl={displayData.addressProofFrontUrl}
                  onUploadSuccess={(response) => {
                    setStaffData(prev => ({ ...prev, addressProofFrontUrl: response.documentUrl }));
                  }}
                  size="small"
                  showLabel={false}
                  className="flex-1"
                />
                <ImageUpload
                  type="document"
                  entityType="staff"
                  entityId={displayData.id}
                  docType="addressProofBack"
                  currentUrl={displayData.addressProofBackUrl}
                  onUploadSuccess={(response) => {
                    setStaffData(prev => ({ ...prev, addressProofBackUrl: response.documentUrl }));
                  }}
                  size="small"
                  showLabel={false}
                  className="flex-1"
                />
              </div>
            </div>
          </div>

          {/* Middle Column - Personal Details, Contact Info */}
          <div className="flex-1 p-4 border-r border-gray-200 min-w-[300px]">
            {/* Personal Details */}
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <User className="w-4 h-4 text-orange-500" />
                <h3 className="text-sm font-semibold text-gray-900">Personal Details</h3>
              </div>
              
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Full Name</p>
                  <p className="text-sm font-medium text-gray-900">{displayData.name}</p>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Father's/Husband's Name</p>
                    <p className="text-sm font-medium text-gray-900">{displayData.fatherOrHusbandName}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Mother's Name</p>
                    <p className="text-sm font-medium text-gray-900">{displayData.motherName || '-'}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Employee ID</p>
                    <p className="text-sm font-medium text-gray-900">{displayData.id}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Role/Designation</p>
                    <Badge variant="outline" className="bg-orange-50 text-orange-600 border-orange-200 font-medium text-xs">
                      {displayData.role}
                    </Badge>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Date of Joining</p>
                    <p className="text-sm font-medium text-gray-900">{displayData.dateOfJoining}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Monthly Salary</p>
                    <p className="text-sm font-bold text-green-600">₹{displayData.monthlySalary?.toLocaleString()}</p>
                  </div>
                </div>

                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Employment Status</p>
                  <Badge className={cn(
                    "text-xs font-medium",
                    displayData.status === 'Active' 
                      ? "bg-green-100 text-green-700 border-green-200" 
                      : "bg-red-100 text-red-700 border-red-200"
                  )}>
                    {displayData.status || 'Active'}
                  </Badge>
                </div>
              </div>
            </div>

            {/* Contact Information */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Phone className="w-4 h-4 text-orange-500" />
                <h3 className="text-sm font-semibold text-gray-900">Contact Information</h3>
              </div>
              
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Phone Number</p>
                  <p className="text-sm font-medium text-gray-900">{displayData.phone}</p>
                </div>

                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Email Address</p>
                  <p className="text-sm font-medium text-gray-900">{displayData.email}</p>
                </div>

                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Residential Address</p>
                  <p className="text-sm font-medium text-gray-900 leading-relaxed">{displayData.address}</p>
                </div>
              </div>
            </div>

            {/* Bank Account Details */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <CreditCard className="w-4 h-4 text-orange-500" />
                <h3 className="text-sm font-semibold text-gray-900">Bank Account Details</h3>
              </div>
              
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Bank Name</p>
                    <p className="text-sm font-medium text-gray-900">{displayData.bankName || 'Not provided'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">IFSC Code</p>
                    <p className="text-sm font-medium text-gray-900">{displayData.ifscCode || 'Not provided'}</p>
                  </div>
                </div>

                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Account Number</p>
                  <p className="text-sm font-medium text-gray-900">
                    {displayData.accountNumber 
                      ? `XXXX XXXX ${displayData.accountNumber.slice(-4)}` 
                      : 'Not provided'}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Account Holder Name</p>
                  <p className="text-sm font-medium text-gray-900">{displayData.accountHolderName || displayData.name || 'Not provided'}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Attendance & Salary History */}
          <div className="w-[300px] flex-shrink-0 p-4 bg-white">
            {/* Attendance History */}
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <Calendar className="w-4 h-4 text-orange-500" />
                <h3 className="text-sm font-semibold text-gray-900">Attendance History</h3>
              </div>
              
              <div className="space-y-3">
                {attendanceHistory.map((record, index) => (
                  <div key={index} className="bg-gray-50 rounded-lg border border-gray-200 p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium text-sm text-gray-900">{record.month}</span>
                      <Badge className={cn(
                        "text-xs",
                        record.status === 'Current' 
                          ? "bg-orange-100 text-orange-700" 
                          : "bg-gray-100 text-gray-600"
                      )}>
                        {record.status}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-green-500" />
                        <span className="text-sm text-gray-600">
                          {record.presentDays}/{record.totalDays} days
                        </span>
                      </div>
                      <span className="text-sm font-semibold text-gray-900">
                        {Math.round(record.presentDays / record.totalDays * 100)}%
                      </span>
                    </div>
                    {/* Progress bar */}
                    <div className="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-orange-400 to-orange-500 rounded-full"
                        style={{ width: `${record.presentDays / record.totalDays * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              
              <button 
                className="flex items-center gap-1 text-orange-600 text-sm font-medium mt-3 hover:text-orange-700"
                onClick={() => onViewAttendanceHistory && onViewAttendanceHistory(displayData)}
                data-testid="view-staff-attendance-history-btn"
              >
                View Full History <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Salary History */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <CreditCard className="w-4 h-4 text-orange-500" />
                <h3 className="text-sm font-semibold text-gray-900">Salary History</h3>
              </div>
              
              <div className="space-y-3">
                {salaryHistory.slice(0, 3).map((salary) => (
                  <div key={salary.id} className="bg-white rounded-lg border border-gray-200 p-3">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-medium text-sm text-gray-900">{salary.month}</p>
                        <p className="text-xs text-gray-500">{salary.status === 'Paid' ? `Paid on ${salary.date}` : 'Payment pending'}</p>
                      </div>
                      <span className="font-bold text-sm text-gray-900">₹{salary.amount.toLocaleString()}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <Badge className={cn("text-xs", getPaymentStatusStyle(salary.status))}>
                        {salary.status}
                      </Badge>
                      {salary.mode !== '-' && (
                        <span className={cn("text-xs font-medium px-2 py-0.5 rounded", getPaymentModeStyle(salary.mode))}>
                          {salary.mode}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              
              <button 
                className="flex items-center gap-1 text-orange-600 text-sm font-medium mt-3 hover:text-orange-700"
                onClick={() => onViewSalaryHistory && onViewSalaryHistory(displayData)}
                data-testid="view-staff-salary-history-btn"
              >
                View All Payments <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Delete Confirmation Modal */}
        {showDeleteConfirm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100]">
            <div className="bg-white rounded-xl p-6 max-w-md mx-4 shadow-2xl">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
                  <AlertTriangle className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Delete Staff Member</h3>
                  <p className="text-sm text-gray-500">This action cannot be undone</p>
                </div>
              </div>
              
              <p className="text-gray-600 mb-6">
                Are you sure you want to delete <strong>{displayData.name}</strong>? 
                All associated data including attendance records, salary history, and documents will be permanently removed.
              </p>
              
              <div className="flex justify-end gap-3">
                <Button 
                  variant="outline" 
                  onClick={() => setShowDeleteConfirm(false)}
                  disabled={isDeleting}
                >
                  Cancel
                </Button>
                <Button 
                  className="bg-red-600 hover:bg-red-700 text-white"
                  onClick={async () => {
                    setIsDeleting(true);
                    try {
                      if (onDelete) {
                        await onDelete(displayData);
                      }
                      setShowDeleteConfirm(false);
                      onClose();
                    } catch (error) {
                      console.error('Failed to delete staff:', error);
                    } finally {
                      setIsDeleting(false);
                    }
                  }}
                  disabled={isDeleting}
                  data-testid="confirm-delete-staff-btn"
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete Staff
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex justify-between items-center px-6 py-4 border-t border-gray-200 bg-white">
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <TrendingUp className="w-4 h-4 text-green-500" />
            <span>Pending Salary: <strong className="text-yellow-600">₹{pendingSalary.toLocaleString()}</strong></span>
          </div>
          <div className="flex gap-3">
            <Button 
              variant="outline" 
              onClick={() => setShowDeleteConfirm(true)}
              className="px-4 text-red-600 border-red-200 hover:bg-red-50 hover:border-red-300"
              data-testid="delete-staff-btn"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </Button>
            <Button variant="outline" onClick={onClose} className="px-6">Close</Button>
            <Button 
              className="bg-orange-500 hover:bg-orange-600 text-white px-6"
              onClick={() => onEdit && onEdit(displayData)}
            >
              <Edit3 className="w-4 h-4 mr-2" />
              Edit Profile
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
