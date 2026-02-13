import React, { useState, useEffect } from 'react';
import { X, User, Phone, Clock, ChevronRight, Image as ImageIcon, Hash, CreditCard, Loader2, CalendarCheck, Camera, CalendarOff, RefreshCw } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';
import EditStudentProfileModal from './EditStudentProfileModal';
import LeaveRequestModal from './LeaveRequestModal';
import { studentAPI, uploadAPI, reminderAPI } from '../../services/api';
import ImageUpload from '../common/ImageUpload';

// Transform backend seat history to display format
const transformSeatHistory = (backendHistory) => {
  if (!backendHistory || backendHistory.length === 0) return [];
  
  return backendHistory.map(seat => ({
    seatId: seat.seatNo || seat.seatId,
    status: seat.status || 'Active',
    bookedDate: seat.startDate || seat.bookedDate || '',
    validTill: seat.endDate || seat.validTill || '',
    leftDate: seat.status === 'Changed' || seat.status === 'Expired' ? (seat.endDate || '') : null,
    room: seat.room || '',
    timeSlot: seat.timeSlot || ''
  }));
};

// Transform backend payment history to display format  
const transformPaymentHistory = (backendHistory) => {
  if (!backendHistory || backendHistory.length === 0) return [];
  
  return backendHistory.map(payment => ({
    id: payment.id,
    invoiceNo: payment.invoiceNo || payment.receiptNo || '',
    description: payment.description || 'Fee Payment',
    amount: payment.amount || payment.amountPaid || 0,
    date: payment.date || payment.receiptDate || '',
    time: payment.time || '',
    paymentMode: payment.paymentMode || 'Cash'
  }));
};

const getSeatStatusColor = (status) => {
  switch (status) {
    case 'Active':
      return 'bg-orange-50 text-orange-600 border-orange-200';
    case 'Expired':
      return 'text-gray-500';
    case 'Changed':
      return 'text-gray-500';
    default:
      return 'text-gray-500';
  }
};

const getPaymentModeStyle = (mode) => {
  switch (mode) {
    case 'Online':
      return 'bg-green-100 text-green-700';
    case 'Cash':
      return 'bg-gray-100 text-gray-700';
    case 'Card':
      return 'bg-blue-100 text-blue-700';
    case 'UPI':
      return 'bg-purple-100 text-purple-700';
    default:
      return 'bg-gray-100 text-gray-700';
  }
};

// Change Time Slot Request Modal (inline component)
function ChangeTimeSlotRequestModal({ isOpen, onClose, student }) {
  const [formData, setFormData] = useState({
    requestedStartTime: '',
    requestedEndTime: '',
    reason: '',
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setFormData({ requestedStartTime: '', requestedEndTime: '', reason: '' });
      setSuccess(false);
    }
  }, [isOpen]);

  // Format time for display (e.g., "07:00" -> "7:00 AM")
  const formatTimeDisplay = (time) => {
    if (!time) return '';
    const [hours, minutes] = time.split(':').map(Number);
    const period = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 || 12;
    return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
  };

  const getRequestedSlotLabel = () => {
    if (formData.requestedStartTime && formData.requestedEndTime) {
      return `${formatTimeDisplay(formData.requestedStartTime)} - ${formatTimeDisplay(formData.requestedEndTime)}`;
    }
    return 'Custom Time';
  };

  const handleSubmit = async () => {
    if (!formData.requestedStartTime || !formData.requestedEndTime) {
      alert('Please select both start and end time');
      return;
    }
    setLoading(true);
    try {
      const requestedSlotLabel = getRequestedSlotLabel();
      const reminderData = {
        type: 'change_time',
        title: 'Change Time Slot Request',
        studentName: student?.name || '',
        studentId: student?.rollNo || student?.id || '',
        details: `Request to change time slot from ${student?.timeSlot || 'Current'} to ${requestedSlotLabel}`,
        currentSlot: student?.timeSlot || student?.preferredTimeSlot || 'Not assigned',
        requestedSlot: requestedSlotLabel,
        requestedStartTime: formData.requestedStartTime,
        requestedEndTime: formData.requestedEndTime,
        reason: formData.reason,
        phone: student?.phone || '',
        status: 'Pending',
        studentDbId: student?.id,
      };
      
      await reminderAPI.create(reminderData);
      setSuccess(true);
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (error) {
      console.error('Failed to create time slot change request:', error);
      alert('Failed to submit request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!student) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="sm:max-w-md p-0 gap-0 overflow-hidden">
        <VisuallyHidden.Root>
          <DialogTitle>Change Time Slot Request</DialogTitle>
        </VisuallyHidden.Root>

        {/* Header */}
        <div className="p-6 pb-4 bg-gradient-to-r from-blue-50 to-indigo-50 border-b">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center">
                <RefreshCw className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Change Time Slot</h2>
                <p className="text-sm text-gray-500">Request for {student.name}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 p-1.5 hover:bg-white/50 rounded-lg transition-colors"
              data-testid="close-change-slot-modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {success ? (
          <div className="p-8 text-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Request Submitted!</h3>
            <p className="text-sm text-gray-500">Your time slot change request has been sent for approval.</p>
          </div>
        ) : (
          <>
            {/* Current Info */}
            <div className="px-6 pt-4 pb-2">
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-500">Student ID:</span>
                    <span className="ml-2 font-medium">{student.rollNo || student.id}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">Current Slot:</span>
                    <span className="ml-2 font-medium text-orange-600">
                      {student.timeSlot || student.preferredTimeSlot || 'Not assigned'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Form */}
            <div className="px-6 pb-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  Requested Custom Time Slot <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Start Time</label>
                    <Input
                      type="time"
                      value={formData.requestedStartTime}
                      onChange={(e) => setFormData({ ...formData, requestedStartTime: e.target.value })}
                      className="h-11"
                      data-testid="requested-start-time"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">End Time</label>
                    <Input
                      type="time"
                      value={formData.requestedEndTime}
                      onChange={(e) => setFormData({ ...formData, requestedEndTime: e.target.value })}
                      className="h-11"
                      data-testid="requested-end-time"
                    />
                  </div>
                </div>
                <p className="text-[10px] text-gray-400 mt-1">Select your preferred study time</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  Reason for Change
                </label>
                <textarea
                  placeholder="Explain why you need to change your time slot..."
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-200 rounded-lg bg-gray-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 min-h-[100px] resize-none text-sm"
                  data-testid="change-slot-reason"
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <Button
                  variant="outline"
                  onClick={onClose}
                  className="flex-1"
                  disabled={loading}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSubmit}
                  className="flex-1 bg-blue-500 hover:bg-blue-600 text-white"
                  disabled={loading || !formData.requestedStartTime || !formData.requestedEndTime}
                  data-testid="submit-change-slot-btn"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Submit Request
                    </>
                  )}
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function StudentProfileModal({ isOpen, onClose, student, onProfileUpdated, onViewPaymentHistory, onAddReceipt, onViewSeatHistory, onViewAttendanceProfile }) {
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [isChangeSlotModalOpen, setIsChangeSlotModalOpen] = useState(false);
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(false);

  // Fetch complete profile from backend when modal opens
  useEffect(() => {
    const fetchProfile = async () => {
      if (isOpen && student?.id) {
        setLoading(true);
        try {
          const data = await studentAPI.getProfile(student.id);
          setProfileData(data);
        } catch (error) {
          console.error('Failed to fetch student profile:', error);
          // Fall back to passed student data
          setProfileData(student);
        } finally {
          setLoading(false);
        }
      }
    };
    fetchProfile();
  }, [isOpen, student?.id]);

  // Reset profile data when modal closes
  useEffect(() => {
    if (!isOpen) {
      setProfileData(null);
    }
  }, [isOpen]);

  if (!student) return null;

  // Use fetched profile data or fall back to passed student
  const displayData = profileData || student;
  const seatHistory = transformSeatHistory(displayData.seatHistory);
  const paymentHistory = transformPaymentHistory(displayData.paymentHistory);

  const formatRegistrationDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-GB', { 
      day: '2-digit', 
      month: 'short', 
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }).replace(',', ',');
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="!max-w-[1050px] w-[98vw] max-h-[90vh] overflow-hidden p-0 gap-0">
        <VisuallyHidden.Root>
          <DialogTitle>Student Profile - {displayData.name}</DialogTitle>
        </VisuallyHidden.Root>
        
        {/* Loading State */}
        {loading && (
          <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-50">
            <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
          </div>
        )}
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Student Profile</h2>
            <p className="text-sm text-gray-500">Registration Date: {formatRegistrationDate(displayData.registrationDate)}</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 rounded-full p-1.5 hover:bg-gray-100 transition-colors"
            data-testid="close-student-profile"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3-Column Content */}
        <div className="flex overflow-x-auto overflow-y-auto max-h-[calc(90vh-140px)]">
          {/* Left Column - Profile Photo, Signature, Address Proof */}
          <div className="w-[220px] flex-shrink-0 p-4 border-r border-gray-200 bg-gray-50/50">
            {/* Profile Photo */}
            <ImageUpload
              type="photo"
              entityType="student"
              entityId={displayData.id}
              currentUrl={displayData.photoUrl}
              onUploadSuccess={(response) => {
                setProfileData(prev => ({ ...prev, photoUrl: response.photoUrl }));
              }}
              className="mb-6"
            />

            {/* Signature */}
            <ImageUpload
              type="signature"
              entityType="student"
              entityId={displayData.id}
              currentUrl={displayData.signatureUrl}
              onUploadSuccess={(response) => {
                setProfileData(prev => ({ ...prev, signatureUrl: response.signatureUrl }));
              }}
              className="mb-6"
            />

            {/* Address Proof */}
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">Address Proof</p>
              <div className="flex gap-3">
                <ImageUpload
                  type="document"
                  entityType="student"
                  entityId={displayData.id}
                  docType="addressProofFront"
                  currentUrl={displayData.addressProofFrontUrl}
                  onUploadSuccess={(response) => {
                    setProfileData(prev => ({ ...prev, addressProofFrontUrl: response.documentUrl }));
                  }}
                  size="small"
                  showLabel={false}
                  className="flex-1"
                />
                <ImageUpload
                  type="document"
                  entityType="student"
                  entityId={displayData.id}
                  docType="addressProofBack"
                  currentUrl={displayData.addressProofBackUrl}
                  onUploadSuccess={(response) => {
                    setProfileData(prev => ({ ...prev, addressProofBackUrl: response.documentUrl }));
                  }}
                  size="small"
                  showLabel={false}
                  className="flex-1"
                />
              </div>
            </div>
          </div>

          {/* Middle Column - Personal Details, Contact Information */}
          <div className="flex-1 p-4 border-r border-gray-200 min-w-[280px]">
            {/* Registration Details */}
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-4">
                <Hash className="w-4 h-4 text-orange-500" />
                <h3 className="text-sm font-semibold text-gray-900">Registration Details</h3>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-orange-50 rounded-lg p-3 border border-orange-100">
                  <p className="text-xs text-gray-500 mb-0.5">Roll No / Student ID</p>
                  <p className="text-base font-bold text-orange-600">{displayData.rollNo || 'N/A'}</p>
                </div>
                <div className="bg-green-50 rounded-lg p-3 border border-green-100">
                  <p className="text-xs text-gray-500 mb-0.5">Monthly Fee</p>
                  <p className="text-base font-bold text-green-600">₹{(displayData.monthlyFee || 0).toLocaleString()}</p>
                </div>
              </div>
            </div>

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
                    <p className="text-xs text-gray-500 mb-0.5">Father's Name</p>
                    <p className="text-sm font-medium text-gray-900">{displayData.fatherName}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Mother's Name</p>
                    <p className="text-sm font-medium text-gray-900">{displayData.motherName}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Date of Birth</p>
                    <p className="text-sm font-medium text-gray-900">{displayData.dateOfBirth}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Gender</p>
                    <p className="text-sm font-medium text-gray-900">{displayData.gender}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Blood Group</p>
                    <p className="text-sm font-medium text-gray-900">{displayData.bloodGroup}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Marital Status</p>
                    <p className="text-sm font-medium text-gray-900">{displayData.maritalStatus}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Occupation</p>
                    <p className="text-sm font-medium text-gray-900">{displayData.occupation}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Preparing For</p>
                    <Badge variant="outline" className="bg-orange-50 text-orange-600 border-orange-200 font-medium text-xs">
                      {displayData.preparingFor}
                    </Badge>
                  </div>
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
                  <p className="text-xs text-gray-500 mb-0.5">Present Address</p>
                  <p className="text-sm font-medium text-gray-900 leading-relaxed">{displayData.presentAddress}</p>
                </div>

                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Permanent Address</p>
                  <p className="text-sm font-medium text-gray-900 leading-relaxed">{displayData.permanentAddress}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Past Visits & Seats, Payment History */}
          <div className="w-[280px] flex-shrink-0 p-4 bg-white">
            {/* Past Visits & Seats */}
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <Clock className="w-4 h-4 text-orange-500" />
                <h3 className="text-sm font-semibold text-gray-900">Past Visits & Seats</h3>
              </div>
              
              <div className="space-y-3">
                {seatHistory.map((seat, index) => (
                  <div key={index} className={`relative pl-4 ${index !== seatHistory.length - 1 ? 'pb-3' : ''}`}>
                    {/* Timeline dot */}
                    <div className={`absolute left-0 top-1.5 w-2 h-2 rounded-full ${
                      seat.status === 'Active' ? 'bg-orange-500' : 'bg-gray-300'
                    }`} />
                    {/* Timeline line */}
                    {index !== seatHistory.length - 1 && (
                      <div className="absolute left-[3px] top-4 w-0.5 h-full bg-gray-200" />
                    )}
                    
                    <div className="bg-white rounded-lg border border-gray-200 p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-semibold text-sm text-gray-900">Seat {seat.seatId}</span>
                        <span className={`text-xs font-medium px-2 py-0.5 rounded ${getSeatStatusColor(seat.status)}`}>
                          {seat.status.toUpperCase()}
                        </span>
                      </div>
                      <div className="space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="text-gray-500">Booked:</span>
                          <span className="text-gray-700 font-medium">{seat.bookedDate}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-500">{seat.leftDate ? 'Left:' : 'Valid Till:'}</span>
                          <span className="text-gray-700 font-medium">{seat.leftDate || seat.validTill}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              
              <button 
                className="flex items-center gap-1 text-orange-600 text-sm font-medium mt-3 hover:text-orange-700"
                onClick={() => onViewSeatHistory && onViewSeatHistory(displayData)}
                data-testid="view-seat-history-btn"
              >
                View Full History <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Payment History */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-4 h-4 rounded bg-orange-500 flex items-center justify-center">
                  <span className="text-white text-[10px] font-bold">₹</span>
                </div>
                <h3 className="text-sm font-semibold text-gray-900">Payment History</h3>
              </div>
              
              <div className="space-y-3">
                {paymentHistory.map((payment) => (
                  <div key={payment.id} className="bg-white rounded-lg border border-gray-200 p-3">
                    <div className="flex items-start justify-between mb-1">
                      <div>
                        <p className="font-medium text-sm text-gray-900">{payment.description}</p>
                        <p className="text-xs text-gray-500">{payment.date} • {payment.time}</p>
                      </div>
                      <span className="font-semibold text-sm text-gray-900">₹{payment.amount?.toLocaleString() || 0}</span>
                    </div>
                    {payment.invoiceNo && (
                      <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-100">
                        <span className="text-xs text-gray-500">Invoice No.</span>
                        <span className="text-xs font-semibold text-orange-600">{payment.invoiceNo}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs text-gray-500">Payment Mode</span>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded ${getPaymentModeStyle(payment.paymentMode)}`}>
                        {payment.paymentMode}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              
              <button 
                className="flex items-center gap-1 text-orange-600 text-sm font-medium mt-3 hover:text-orange-700"
                onClick={() => onViewPaymentHistory && onViewPaymentHistory(displayData)}
                data-testid="view-all-payments-btn"
              >
                View All Payments <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex justify-end items-center gap-3 px-6 py-4 border-t border-gray-200 bg-white">
          <Button 
            variant="outline" 
            className="px-6 bg-blue-50 border-blue-200 text-blue-600 hover:bg-blue-100"
            onClick={() => onViewAttendanceProfile && onViewAttendanceProfile(displayData)}
            data-testid="view-attendance-profile-btn"
          >
            <CalendarCheck className="w-4 h-4 mr-2" />
            Attendance Profile
          </Button>
          <Button 
            variant="outline" 
            className="px-6 bg-purple-50 border-purple-200 text-purple-600 hover:bg-purple-100"
            onClick={() => setIsLeaveModalOpen(true)}
            data-testid="leave-request-btn"
          >
            <CalendarOff className="w-4 h-4 mr-2" />
            On Leave Request
          </Button>
          <Button 
            variant="outline" 
            className="px-6 bg-blue-50 border-blue-200 text-blue-600 hover:bg-blue-100"
            onClick={() => setIsChangeSlotModalOpen(true)}
            data-testid="change-slot-request-btn"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Change Time Slot
          </Button>
          <Button 
            variant="outline" 
            className="px-6 bg-orange-50 border-orange-200 text-orange-600 hover:bg-orange-100"
            onClick={() => onAddReceipt && onAddReceipt(displayData)}
            data-testid="add-receipt-profile-btn"
          >
            Add Receipt
          </Button>
          <Button 
            className="bg-orange-500 hover:bg-orange-600 text-white px-6"
            onClick={() => setIsEditModalOpen(true)}
          >
            Edit Profile
          </Button>
        </div>
      </DialogContent>

      {/* Edit Profile Modal */}
      <EditStudentProfileModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        student={displayData}
        onSave={async (updatedData) => {
          setIsEditModalOpen(false);
          // Refresh profile data after edit
          if (displayData?.id) {
            try {
              const refreshedData = await studentAPI.getProfile(displayData.id);
              setProfileData(refreshedData);
              if (onProfileUpdated) {
                onProfileUpdated(refreshedData);
              }
            } catch (error) {
              console.error('Failed to refresh profile:', error);
            }
          }
        }}
      />

      {/* Leave Request Modal */}
      <LeaveRequestModal
        isOpen={isLeaveModalOpen}
        onClose={() => setIsLeaveModalOpen(false)}
        student={displayData}
        onSuccess={() => {
          // Leave request submitted successfully
          console.log('Leave request submitted for', displayData?.name);
        }}
      />

      {/* Change Time Slot Request Modal */}
      <ChangeTimeSlotRequestModal
        isOpen={isChangeSlotModalOpen}
        onClose={() => setIsChangeSlotModalOpen(false)}
        student={displayData}
      />
    </Dialog>
  );
}
