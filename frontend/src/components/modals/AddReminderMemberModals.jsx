import React, { useState, useEffect } from 'react';
import { 
  X, 
  User, 
  Phone, 
  Armchair, 
  Clock, 
  Search,
  UserPlus,
  CreditCard,
  Plus,
  Loader2,
  RefreshCw,
  ArrowRightLeft,
  Info
} from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { Badge } from '../ui/badge';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';
import { reminderAPI, studentAPI, seatAPI, timeSlotSettingsAPI } from '../../services/api';
import { cn } from '../../lib/utils';

// Helper function to build institute time slots from settings
const buildInstituteTimeSlots = (settings) => {
  const slots = [];
  const opStart = settings?.operationalStart || '06:00';
  const opEnd = settings?.operationalEnd || '22:00';
  
  // Format time for display
  const formatTime = (time) => {
    if (!time) return '';
    const [hours, minutes] = time.split(':').map(Number);
    const period = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 || 12;
    return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
  };
  
  // Add Morning slot
  slots.push({
    id: 'morning',
    name: 'Morning',
    label: `Morning (${formatTime(opStart)} - ${formatTime('14:00')})`,
    startTime: opStart,
    endTime: '14:00'
  });
  
  // Add Evening slot
  slots.push({
    id: 'evening',
    name: 'Evening',
    label: `Evening (${formatTime('14:00')} - ${formatTime(opEnd)})`,
    startTime: '14:00',
    endTime: opEnd
  });
  
  // Add Full Day slot
  slots.push({
    id: 'fullday',
    name: 'Full Day',
    label: `Full Day (${formatTime(opStart)} - ${formatTime(opEnd)})`,
    startTime: opStart,
    endTime: opEnd
  });
  
  // Add Flexible/Custom option
  slots.push({
    id: 'flexible',
    name: 'Flexible',
    label: 'Flexible / Custom Time',
    startTime: null,
    endTime: null
  });
  
  return slots;
};

// New Admission Request Modal - Keep as is (simple form)
export function NewAdmissionModal({ isOpen, onClose, onSubmit }) {
  const [formData, setFormData] = useState({
    studentName: '',
    phoneNumber: '',
    preferredSlot: '',
    customStartTime: '',
    customEndTime: '',
    notes: '',
  });
  const [loading, setLoading] = useState(false);
  const [timeSlots, setTimeSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);

  // Fetch institute time slots
  const fetchTimeSlots = async () => {
    setSlotsLoading(true);
    try {
      const settings = await timeSlotSettingsAPI.get();
      const slots = buildInstituteTimeSlots(settings);
      setTimeSlots(slots);
    } catch (error) {
      console.error('Failed to fetch time slots:', error);
      // Use default slots
      setTimeSlots([
        { id: 'morning', name: 'Morning', label: 'Morning (6:00 AM - 2:00 PM)' },
        { id: 'evening', name: 'Evening', label: 'Evening (2:00 PM - 10:00 PM)' },
        { id: 'fullday', name: 'Full Day', label: 'Full Day' },
        { id: 'flexible', name: 'Flexible', label: 'Flexible / Custom Time' },
      ]);
    } finally {
      setSlotsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchTimeSlots();
      setFormData({ studentName: '', phoneNumber: '', preferredSlot: '', customStartTime: '', customEndTime: '', notes: '' });
    }
  }, [isOpen]);

  const formatTimeDisplay = (time) => {
    if (!time) return '';
    const [hours, minutes] = time.split(':').map(Number);
    const period = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 || 12;
    return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
  };

  const getPreferredSlotLabel = () => {
    if (formData.preferredSlot === 'flexible' && formData.customStartTime && formData.customEndTime) {
      return `Custom (${formatTimeDisplay(formData.customStartTime)} - ${formatTimeDisplay(formData.customEndTime)})`;
    }
    const selectedSlot = timeSlots.find(s => s.id === formData.preferredSlot);
    return selectedSlot?.label || formData.preferredSlot;
  };

  const handleSubmit = async () => {
    if (!formData.studentName.trim() || !formData.phoneNumber.trim()) {
      return;
    }
    setLoading(true);
    try {
      const preferredSlotLabel = getPreferredSlotLabel();
      const reminderData = {
        type: 'new_admission',
        title: 'New Admission Request',
        studentName: formData.studentName,
        studentId: `NEW-${Date.now()}`,
        details: `New admission inquiry from ${formData.studentName}`,
        phone: formData.phoneNumber,
        preferredSlot: preferredSlotLabel,
        customStartTime: formData.preferredSlot === 'flexible' ? formData.customStartTime : null,
        customEndTime: formData.preferredSlot === 'flexible' ? formData.customEndTime : null,
        notes: formData.notes,
        status: 'Pending',
      };
      
      await reminderAPI.create(reminderData);
      if (onSubmit) onSubmit(formData);
      setFormData({ studentName: '', phoneNumber: '', preferredSlot: '', customStartTime: '', customEndTime: '', notes: '' });
      onClose();
    } catch (error) {
      console.error('Failed to create reminder:', error);
      alert('Failed to add member. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="sm:max-w-md p-0 gap-0 overflow-hidden">
        <VisuallyHidden.Root>
          <DialogTitle>Add Member - New Admission Request</DialogTitle>
        </VisuallyHidden.Root>

        {/* Header */}
        <div className="p-6 pb-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Add Member</h2>
              <p className="text-sm text-gray-500 mt-1">New Admission Request</p>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
              data-testid="close-new-admission-modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Form */}
        <div className="px-6 pb-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              Student Name <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <Input
                placeholder="Enter full name"
                value={formData.studentName}
                onChange={(e) => setFormData({ ...formData, studentName: e.target.value })}
                className="pl-11 h-12 bg-gray-50 border-gray-200"
                data-testid="new-admission-name"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              Phone Number <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <Input
                placeholder="+91"
                value={formData.phoneNumber}
                onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                className="pl-11 h-12 bg-gray-50 border-gray-200"
                data-testid="new-admission-phone"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              Preferred Time Slot
            </label>
            {slotsLoading ? (
              <div className="flex items-center justify-center py-3 bg-gray-50 border border-gray-200 rounded-lg">
                <Loader2 className="w-4 h-4 animate-spin text-orange-500 mr-2" />
                <span className="text-sm text-gray-500">Loading slots...</span>
              </div>
            ) : (
              <Select 
                value={formData.preferredSlot} 
                onValueChange={(value) => setFormData({ ...formData, preferredSlot: value })}
              >
                <SelectTrigger className="h-12 bg-gray-50 border-gray-200">
                  <Clock className="w-4 h-4 text-gray-400 mr-2" />
                  <SelectValue placeholder="Select slot" />
                </SelectTrigger>
                <SelectContent>
                  {timeSlots.map((slot) => (
                    <SelectItem key={slot.id} value={slot.id}>
                      {slot.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Custom Time Inputs - Show when Flexible is selected */}
          {formData.preferredSlot === 'flexible' && (
            <div className="grid grid-cols-2 gap-3 p-3 bg-orange-50 rounded-lg border border-orange-200">
              <div>
                <label className="block text-xs text-gray-600 mb-1">Start Time</label>
                <Input
                  type="time"
                  value={formData.customStartTime}
                  onChange={(e) => setFormData({ ...formData, customStartTime: e.target.value })}
                  className="h-10 bg-white"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-600 mb-1">End Time</label>
                <Input
                  type="time"
                  value={formData.customEndTime}
                  onChange={(e) => setFormData({ ...formData, customEndTime: e.target.value })}
                  className="h-10 bg-white"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              Notes
            </label>
            <textarea
              placeholder="Any additional notes..."
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 min-h-[80px] resize-none text-sm"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-end gap-3">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={loading || !formData.studentName.trim() || !formData.phoneNumber.trim()}
            className="bg-orange-500 hover:bg-orange-600 text-white"
            data-testid="submit-new-admission"
          >
            {loading ? 'Adding...' : 'Add'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Request Seat Change Modal - Matching the design from Student Profile
export function ChangeSeatModal({ isOpen, onClose, onSubmit }) {
  const [students, setStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [availableSeats, setAvailableSeats] = useState([]);
  const [selectedNewSeat, setSelectedNewSeat] = useState('');
  const [changeReason, setChangeReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [seatsLoading, setSeatsLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  // Fetch students on mount
  useEffect(() => {
    if (isOpen) {
      fetchStudents();
      fetchSeats();
      setSuccess(false);
      setSelectedStudent(null);
      setSelectedNewSeat('');
      setChangeReason('');
      setSearchQuery('');
    }
  }, [isOpen]);

  const fetchStudents = async () => {
    try {
      const data = await studentAPI.getAll();
      setStudents(data.filter(s => s.status === 'Active'));
    } catch (error) {
      console.error('Failed to fetch students:', error);
    }
  };

  const fetchSeats = async () => {
    setSeatsLoading(true);
    try {
      const data = await seatAPI.getAll();
      setAvailableSeats(data);
    } catch (error) {
      console.error('Failed to fetch seats:', error);
    } finally {
      setSeatsLoading(false);
    }
  };

  const filteredStudents = students.filter(s => 
    s.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.rollNo?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSubmit = async () => {
    if (!selectedStudent || !selectedNewSeat) {
      alert('Please select a student and desired seat');
      return;
    }
    setLoading(true);
    try {
      const selectedSeatInfo = availableSeats.find(s => s.seatId === selectedNewSeat);
      const reminderData = {
        type: 'change_seat',
        title: 'Change Seat Request',
        studentName: selectedStudent.name,
        studentId: selectedStudent.rollNo,
        details: `Request to change seat from ${selectedStudent.seatNo || 'N/A'} to ${selectedNewSeat}`,
        currentSeat: selectedStudent.seatNo || 'Not assigned',
        desiredSeat: selectedNewSeat,
        reason: changeReason,
        phone: selectedStudent.phone,
        status: selectedSeatInfo?.status === 'available' ? 'Pending' : 'Processing',
        studentDbId: selectedStudent.id,
      };
      
      await reminderAPI.create(reminderData);
      setSuccess(true);
      if (onSubmit) onSubmit(reminderData);
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (error) {
      console.error('Failed to create request:', error);
      alert('Failed to submit request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const selectedSeatInfo = availableSeats.find(s => s.seatId === selectedNewSeat);
  const isOccupied = selectedSeatInfo && selectedSeatInfo.status !== 'available';

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="sm:max-w-lg p-0 gap-0 overflow-hidden">
        <VisuallyHidden.Root>
          <DialogTitle>Request Seat Change</DialogTitle>
        </VisuallyHidden.Root>

        {/* Header */}
        <div className="bg-gradient-to-r from-blue-500 to-indigo-500 p-6 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                <ArrowRightLeft className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold">Request Seat Change</h2>
                <p className="text-white/80 text-sm">
                  {selectedStudent ? selectedStudent.name : 'Select a student'}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
              data-testid="close-change-seat-modal"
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
            <p className="text-sm text-gray-500">Seat change request has been sent for approval.</p>
          </div>
        ) : (
          <>
            {/* Content */}
            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
              {/* Student Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Student <span className="text-red-500">*</span>
                </label>
                <div className="relative mb-2">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    placeholder="Search by name or roll no..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 h-11"
                    data-testid="student-search"
                  />
                </div>
                {!selectedStudent && (
                  <div className="border border-gray-200 rounded-lg max-h-40 overflow-y-auto">
                    {filteredStudents.slice(0, 5).map(student => (
                      <div
                        key={student.id}
                        onClick={() => {
                          setSelectedStudent(student);
                          setSearchQuery('');
                        }}
                        className="p-3 hover:bg-gray-50 cursor-pointer border-b last:border-0 flex items-center gap-3"
                        data-testid={`student-option-${student.rollNo}`}
                      >
                        <div className="w-8 h-8 bg-orange-100 text-orange-600 rounded-lg flex items-center justify-center text-sm font-semibold">
                          {student.name?.charAt(0)}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 text-sm">{student.name}</p>
                          <p className="text-xs text-gray-500">{student.rollNo} • Seat: {student.seatNo || 'N/A'}</p>
                        </div>
                      </div>
                    ))}
                    {filteredStudents.length === 0 && (
                      <p className="p-3 text-sm text-gray-500 text-center">No students found</p>
                    )}
                  </div>
                )}
                {selectedStudent && (
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center font-semibold">
                        {selectedStudent.name?.charAt(0)}
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900">{selectedStudent.name}</p>
                        <p className="text-sm text-gray-500">{selectedStudent.rollNo} • Current: {selectedStudent.seatNo || 'N/A'}</p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedStudent(null)}
                      className="text-gray-500"
                    >
                      Change
                    </Button>
                  </div>
                )}
              </div>

              {/* Desired Seat Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Desired Seat <span className="text-red-500">*</span>
                </label>
                {seatsLoading ? (
                  <div className="flex items-center justify-center py-6">
                    <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
                    <span className="ml-2 text-gray-500 text-sm">Loading seats...</span>
                  </div>
                ) : (
                  <Select value={selectedNewSeat} onValueChange={setSelectedNewSeat}>
                    <SelectTrigger className="h-12" data-testid="desired-seat-select">
                      <SelectValue placeholder="Select a seat" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableSeats.map(seat => (
                        <SelectItem key={seat.id || seat.seatId} value={seat.seatId}>
                          <div className="flex items-center gap-2">
                            <Armchair className={cn("w-4 h-4", seat.status === 'available' ? "text-emerald-500" : "text-orange-500")} />
                            <span className="font-medium">{seat.seatId}</span>
                            <span className="text-gray-400">•</span>
                            <span className="text-gray-500">{seat.room || 'Hall'}</span>
                            {seat.status === 'available' ? (
                              <Badge className="bg-emerald-100 text-emerald-700 text-xs ml-1">Available</Badge>
                            ) : (
                              <Badge className="bg-orange-100 text-orange-700 text-xs ml-1">Occupied</Badge>
                            )}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* Occupied Warning */}
              {isOccupied && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-3">
                  <Clock className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-medium text-amber-800">This seat is currently occupied</p>
                    <p className="text-amber-600 text-xs mt-1">
                      Your request will be placed in "Processing" status and will be fulfilled when the seat becomes available.
                    </p>
                  </div>
                </div>
              )}

              {/* Reason */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Reason for Change
                </label>
                <textarea
                  value={changeReason}
                  onChange={(e) => setChangeReason(e.target.value)}
                  placeholder="Why do you want to change the seat? (e.g., proximity to window, noise level, etc.)"
                  className="w-full h-24 px-3 py-2 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                  data-testid="change-reason-input"
                />
              </div>

              {/* Info */}
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-start gap-3">
                <Info className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-blue-700">
                  <p className="font-medium">How it works:</p>
                  <p className="text-blue-600 text-xs mt-1">
                    • <strong>Available seat:</strong> Request goes to admin for immediate processing<br/>
                    • <strong>Occupied seat:</strong> Request stays in "Processing" until seat becomes available
                  </p>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 bg-gray-50 border-t border-gray-200 flex gap-3">
              <Button variant="outline" className="flex-1" onClick={onClose}>
                Cancel
              </Button>
              <Button
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                onClick={handleSubmit}
                disabled={loading || !selectedStudent || !selectedNewSeat}
                data-testid="submit-change-seat"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <ArrowRightLeft className="w-4 h-4 mr-2" />
                    Submit Request
                  </>
                )}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// Change Time Slot Request Modal - Matching the design from Student Profile
export function ChangeTimeSlotModal({ isOpen, onClose, onSubmit }) {
  const [students, setStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [formData, setFormData] = useState({
    requestedStartTime: '',
    requestedEndTime: '',
    reason: '',
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  // Fetch students on mount
  useEffect(() => {
    if (isOpen) {
      fetchStudents();
      setSuccess(false);
      setSelectedStudent(null);
      setFormData({ requestedStartTime: '', requestedEndTime: '', reason: '' });
      setSearchQuery('');
    }
  }, [isOpen]);

  const fetchStudents = async () => {
    try {
      const data = await studentAPI.getAll();
      setStudents(data.filter(s => s.status === 'Active'));
    } catch (error) {
      console.error('Failed to fetch students:', error);
    }
  };

  const filteredStudents = students.filter(s => 
    s.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.rollNo?.toLowerCase().includes(searchQuery.toLowerCase())
  );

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
    if (!selectedStudent || !formData.requestedStartTime || !formData.requestedEndTime) {
      alert('Please select a student and time slot');
      return;
    }
    setLoading(true);
    try {
      const requestedSlotLabel = getRequestedSlotLabel();
      const reminderData = {
        type: 'change_time',
        title: 'Change Time Slot Request',
        studentName: selectedStudent.name,
        studentId: selectedStudent.rollNo,
        details: `Request to change time slot from ${selectedStudent.timeSlot || 'Current'} to ${requestedSlotLabel}`,
        currentSlot: selectedStudent.timeSlot || 'Not assigned',
        requestedSlot: requestedSlotLabel,
        requestedStartTime: formData.requestedStartTime,
        requestedEndTime: formData.requestedEndTime,
        reason: formData.reason,
        phone: selectedStudent.phone,
        status: 'Pending',
        studentDbId: selectedStudent.id,
      };
      
      await reminderAPI.create(reminderData);
      setSuccess(true);
      if (onSubmit) onSubmit(reminderData);
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (error) {
      console.error('Failed to create request:', error);
      alert('Failed to submit request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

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
                <p className="text-sm text-gray-500">
                  {selectedStudent ? `Request for ${selectedStudent.name}` : 'Select a student'}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 p-1.5 hover:bg-white/50 rounded-lg transition-colors"
              data-testid="close-change-time-modal"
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
            <p className="text-sm text-gray-500">Time slot change request has been sent for approval.</p>
          </div>
        ) : (
          <>
            {/* Content */}
            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
              {/* Student Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Student <span className="text-red-500">*</span>
                </label>
                <div className="relative mb-2">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    placeholder="Search by name or roll no..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 h-11"
                    data-testid="student-search-time"
                  />
                </div>
                {!selectedStudent && (
                  <div className="border border-gray-200 rounded-lg max-h-40 overflow-y-auto">
                    {filteredStudents.slice(0, 5).map(student => (
                      <div
                        key={student.id}
                        onClick={() => {
                          setSelectedStudent(student);
                          setSearchQuery('');
                        }}
                        className="p-3 hover:bg-gray-50 cursor-pointer border-b last:border-0 flex items-center gap-3"
                        data-testid={`student-time-option-${student.rollNo}`}
                      >
                        <div className="w-8 h-8 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center text-sm font-semibold">
                          {student.name?.charAt(0)}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 text-sm">{student.name}</p>
                          <p className="text-xs text-gray-500">{student.rollNo} • {student.timeSlot || 'No slot'}</p>
                        </div>
                      </div>
                    ))}
                    {filteredStudents.length === 0 && (
                      <p className="p-3 text-sm text-gray-500 text-center">No students found</p>
                    )}
                  </div>
                )}
                {selectedStudent && (
                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-500">Student:</span>
                        <span className="ml-2 font-medium">{selectedStudent.name}</span>
                      </div>
                      <div>
                        <span className="text-gray-500">Current Slot:</span>
                        <span className="ml-2 font-medium text-orange-600">
                          {selectedStudent.timeSlot || 'Not assigned'}
                        </span>
                      </div>
                    </div>
                    <Button
                      variant="link"
                      size="sm"
                      onClick={() => setSelectedStudent(null)}
                      className="text-blue-500 p-0 h-auto mt-2"
                    >
                      Change student
                    </Button>
                  </div>
                )}
              </div>

              {/* Time Selection */}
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
                <p className="text-[10px] text-gray-400 mt-1">Select the preferred study time</p>
              </div>

              {/* Reason */}
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  Reason for Change
                </label>
                <textarea
                  placeholder="Explain why you need to change the time slot..."
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-200 rounded-lg bg-gray-50 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 min-h-[100px] resize-none text-sm"
                  data-testid="change-slot-reason"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 bg-gray-50 border-t flex gap-3">
              <Button variant="outline" onClick={onClose} className="flex-1" disabled={loading}>
                Cancel
              </Button>
              <Button
                onClick={handleSubmit}
                className="flex-1 bg-blue-500 hover:bg-blue-600 text-white"
                disabled={loading || !selectedStudent || !formData.requestedStartTime || !formData.requestedEndTime}
                data-testid="submit-change-time"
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
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// Waiting List Modal - Similar to Student Profile design
export function WaitingListModal({ isOpen, onClose, onSubmit }) {
  const [formData, setFormData] = useState({
    fullName: '',
    contactNumber: '',
    preferredTimeSlot: '',
    customStartTime: '',
    customEndTime: '',
    preferredSeat: '',
    notes: '',
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [availableSeats, setAvailableSeats] = useState([]);
  const [seatsLoading, setSeatsLoading] = useState(false);
  const [timeSlots, setTimeSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);

  const formatTimeDisplay = (time) => {
    if (!time) return '';
    const [hours, minutes] = time.split(':').map(Number);
    const period = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 || 12;
    return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
  };

  const getPreferredSlotLabel = () => {
    if (formData.preferredTimeSlot === 'flexible' && formData.customStartTime && formData.customEndTime) {
      return `Custom (${formatTimeDisplay(formData.customStartTime)} - ${formatTimeDisplay(formData.customEndTime)})`;
    }
    const selectedSlot = timeSlots.find(s => s.id === formData.preferredTimeSlot);
    return selectedSlot?.label || formData.preferredTimeSlot;
  };

  // Fetch institute time slots
  const fetchTimeSlots = async () => {
    setSlotsLoading(true);
    try {
      const settings = await timeSlotSettingsAPI.get();
      const slots = buildInstituteTimeSlots(settings);
      setTimeSlots(slots);
    } catch (error) {
      console.error('Failed to fetch time slots:', error);
      setTimeSlots([
        { id: 'morning', name: 'Morning', label: 'Morning (6:00 AM - 2:00 PM)' },
        { id: 'evening', name: 'Evening', label: 'Evening (2:00 PM - 10:00 PM)' },
        { id: 'fullday', name: 'Full Day', label: 'Full Day' },
        { id: 'flexible', name: 'Flexible', label: 'Flexible / Custom Time' },
      ]);
    } finally {
      setSlotsLoading(false);
    }
  };

  // Fetch available seats
  const fetchSeats = async () => {
    setSeatsLoading(true);
    try {
      const data = await seatAPI.getAll();
      setAvailableSeats(data);
    } catch (error) {
      console.error('Failed to fetch seats:', error);
    } finally {
      setSeatsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setFormData({ fullName: '', contactNumber: '', preferredTimeSlot: '', customStartTime: '', customEndTime: '', preferredSeat: '', notes: '' });
      setSuccess(false);
      fetchTimeSlots();
      fetchSeats();
    }
  }, [isOpen]);

  const handleSubmit = async () => {
    if (!formData.fullName.trim() || !formData.contactNumber.trim()) {
      return;
    }
    setLoading(true);
    try {
      const selectedSeatInfo = availableSeats.find(s => s.seatId === formData.preferredSeat);
      const preferredSlotLabel = getPreferredSlotLabel();
      const reminderData = {
        type: 'waiting_list',
        title: 'Waiting List Entry',
        studentName: formData.fullName,
        studentId: `WL-${Date.now()}`,
        details: `Added to waiting list. Preferred slot: ${preferredSlotLabel || 'Any'}, Preferred seat: ${formData.preferredSeat || 'Any'}`,
        phone: formData.contactNumber,
        preferredSlot: preferredSlotLabel,
        customStartTime: formData.preferredTimeSlot === 'flexible' ? formData.customStartTime : null,
        customEndTime: formData.preferredTimeSlot === 'flexible' ? formData.customEndTime : null,
        preferredSeat: formData.preferredSeat,
        preferredSeatHall: selectedSeatInfo?.room || '',
        notes: formData.notes,
        status: 'Pending',
      };
      
      await reminderAPI.create(reminderData);
      setSuccess(true);
      if (onSubmit) onSubmit(formData);
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (error) {
      console.error('Failed to create reminder:', error);
      alert('Failed to add to waiting list. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="sm:max-w-md p-0 gap-0 overflow-hidden">
        <VisuallyHidden.Root>
          <DialogTitle>Add to Waiting List</DialogTitle>
        </VisuallyHidden.Root>

        {/* Header */}
        <div className="bg-gradient-to-r from-yellow-400 to-orange-400 p-6 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                <UserPlus className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold">Waiting List</h2>
                <p className="text-white/80 text-sm">Add new candidate</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
              data-testid="close-waiting-list-modal"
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
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Added to Waiting List!</h3>
            <p className="text-sm text-gray-500">The candidate has been added successfully.</p>
          </div>
        ) : (
          <>
            {/* Form */}
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <Input
                    placeholder="Enter full name"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className="pl-11 h-12 bg-gray-50 border-gray-200"
                    data-testid="waiting-list-name"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  Contact Number <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <Input
                    placeholder="+91"
                    value={formData.contactNumber}
                    onChange={(e) => setFormData({ ...formData, contactNumber: e.target.value })}
                    className="pl-11 h-12 bg-gray-50 border-gray-200"
                    data-testid="waiting-list-contact"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  Preferred Time Slot
                </label>
                {slotsLoading ? (
                  <div className="flex items-center justify-center py-3 bg-gray-50 border border-gray-200 rounded-lg">
                    <Loader2 className="w-4 h-4 animate-spin text-orange-500 mr-2" />
                    <span className="text-sm text-gray-500">Loading slots...</span>
                  </div>
                ) : (
                  <Select 
                    value={formData.preferredTimeSlot} 
                    onValueChange={(value) => setFormData({ ...formData, preferredTimeSlot: value })}
                  >
                    <SelectTrigger className="h-12 bg-gray-50 border-gray-200" data-testid="waiting-list-slot">
                      <Clock className="w-4 h-4 text-gray-400 mr-2" />
                      <SelectValue placeholder="Select a time slot" />
                    </SelectTrigger>
                    <SelectContent>
                      {timeSlots.map((slot) => (
                        <SelectItem key={slot.id} value={slot.id}>
                          {slot.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* Custom Time Inputs - Show when Flexible is selected */}
              {formData.preferredTimeSlot === 'flexible' && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">Start Time</label>
                    <Input
                      type="time"
                      value={formData.customStartTime}
                      onChange={(e) => setFormData({ ...formData, customStartTime: e.target.value })}
                      className="h-10 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">End Time</label>
                    <Input
                      type="time"
                      value={formData.customEndTime}
                      onChange={(e) => setFormData({ ...formData, customEndTime: e.target.value })}
                      className="h-10 bg-white"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  Preferred Seat
                </label>
                {seatsLoading ? (
                  <div className="flex items-center justify-center py-3 bg-gray-50 border border-gray-200 rounded-lg">
                    <Loader2 className="w-4 h-4 animate-spin text-orange-500 mr-2" />
                    <span className="text-sm text-gray-500">Loading seats...</span>
                  </div>
                ) : (
                  <Select 
                    value={formData.preferredSeat} 
                    onValueChange={(value) => setFormData({ ...formData, preferredSeat: value })}
                  >
                    <SelectTrigger className="h-12 bg-gray-50 border-gray-200" data-testid="waiting-list-seat">
                      <Armchair className="w-4 h-4 text-gray-400 mr-2" />
                      <SelectValue placeholder="Select a preferred seat (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableSeats.map((seat) => (
                        <SelectItem key={seat.id || seat.seatId} value={seat.seatId}>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{seat.seatId}</span>
                            <span className="text-gray-400">•</span>
                            <span className="text-gray-500">{seat.room || 'Hall'}</span>
                            {seat.status === 'available' ? (
                              <Badge className="bg-emerald-100 text-emerald-700 text-xs ml-1">Available</Badge>
                            ) : (
                              <Badge className="bg-orange-100 text-orange-700 text-xs ml-1">Occupied</Badge>
                            )}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <p className="text-[10px] text-gray-400 mt-1">Optional - Select if you have a specific seat preference</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  Notes
                </label>
                <textarea
                  placeholder="Any additional notes..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 min-h-[80px] resize-none text-sm"
                  data-testid="waiting-list-notes"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-end gap-3">
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={loading || !formData.fullName.trim() || !formData.contactNumber.trim()}
                className="bg-orange-500 hover:bg-orange-600 text-white"
                data-testid="submit-waiting-list"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Adding...
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4 mr-2" />
                    Add to Waiting List
                  </>
                )}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}


// Default export wrapper for lazy loading all reminder modals
function AddReminderModals({
  isNewAdmissionModalOpen,
  setIsNewAdmissionModalOpen,
  isChangeSeatModalOpen,
  setIsChangeSeatModalOpen,
  isChangeTimeSlotModalOpen,
  setIsChangeTimeSlotModalOpen,
  isWaitingListModalOpen,
  setIsWaitingListModalOpen
}) {
  return (
    <>
      {isNewAdmissionModalOpen && (
        <NewAdmissionModal
          isOpen={isNewAdmissionModalOpen}
          onClose={() => setIsNewAdmissionModalOpen(false)}
          onSubmit={(data) => console.log("New admission:", data)}
        />
      )}
      {isChangeSeatModalOpen && (
        <ChangeSeatModal
          isOpen={isChangeSeatModalOpen}
          onClose={() => setIsChangeSeatModalOpen(false)}
          onSubmit={(data) => console.log("Change seat:", data)}
        />
      )}
      {isChangeTimeSlotModalOpen && (
        <ChangeTimeSlotModal
          isOpen={isChangeTimeSlotModalOpen}
          onClose={() => setIsChangeTimeSlotModalOpen(false)}
          onSubmit={(data) => console.log("Change time slot:", data)}
        />
      )}
      {isWaitingListModalOpen && (
        <WaitingListModal
          isOpen={isWaitingListModalOpen}
          onClose={() => setIsWaitingListModalOpen(false)}
          onSubmit={(data) => console.log("Waiting list:", data)}
        />
      )}
    </>
  );
}

export default AddReminderModals;
