import React, { useState, useEffect, useRef } from 'react';
import { Armchair, User, Search, Info, Check, Clock, ChevronDown, Loader2, AlertCircle, Users } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { cn } from '../../lib/utils';
import { studentAPI, seatAssignmentAPI } from '../../services/api';

const timeSlots = [
  { id: 'morning', label: 'MORNING', time: 'Morning (6AM-2PM)', description: '06:00 AM - 02:00 PM' },
  { id: 'evening', label: 'EVENING', time: 'Evening (2PM-10PM)', description: '02:00 PM - 10:00 PM' },
  { id: 'fullday', label: 'FULL DAY', time: 'Full Day', description: 'All day access' },
];

export default function BookSeatModal({ isOpen, onClose, onConfirm, seat }) {
  const [selectedSlot, setSelectedSlot] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  
  // Student dropdown state
  const [activeStudents, setActiveStudents] = useState([]);
  const [filteredStudents, setFilteredStudents] = useState([]);
  const [showStudentDropdown, setShowStudentDropdown] = useState(false);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const dropdownRef = useRef(null);
  
  // Slot availability state
  const [availableSlots, setAvailableSlots] = useState([]);
  const [existingAssignments, setExistingAssignments] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  // Load active students and available slots when modal opens
  useEffect(() => {
    if (isOpen && seat) {
      loadActiveStudents();
      loadAvailableSlots();
      // Reset form
      setStudentSearch('');
      setSelectedStudent(null);
      setSelectedSlot('');
    }
  }, [isOpen, seat]);

  const loadAvailableSlots = async () => {
    if (!seat?.seatId) return;
    setLoadingSlots(true);
    try {
      const data = await seatAssignmentAPI.getAvailableSlots(seat.seatId);
      setAvailableSlots(data.availableSlots || []);
      setExistingAssignments(data.assignments || []);
      // Auto-select first available slot
      if (data.availableSlots?.length > 0) {
        const firstAvailable = timeSlots.find(s => data.availableSlots.includes(s.time));
        if (firstAvailable) setSelectedSlot(firstAvailable.id);
      }
    } catch (error) {
      console.error('Failed to load available slots:', error);
      setAvailableSlots(['Morning (6AM-2PM)', 'Evening (2PM-10PM)', 'Full Day']);
    } finally {
      setLoadingSlots(false);
    }
  };

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowStudentDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter students based on search query
  useEffect(() => {
    if (studentSearch.trim() === '') {
      setFilteredStudents(activeStudents);
    } else {
      const query = studentSearch.toLowerCase();
      const filtered = activeStudents.filter(student => 
        student.name?.toLowerCase().includes(query) ||
        student.rollNo?.toLowerCase().includes(query) ||
        student.phone?.includes(query)
      );
      setFilteredStudents(filtered);
    }
  }, [studentSearch, activeStudents]);

  const loadActiveStudents = async () => {
    setLoadingStudents(true);
    try {
      const students = await studentAPI.getAll({ status: 'Active' });
      // Since we're already requesting active students, no need to filter again
      setActiveStudents(students);
      setFilteredStudents(students);
    } catch (error) {
      console.error('Failed to load students:', error);
    } finally {
      setLoadingStudents(false);
    }
  };

  const selectStudent = (student) => {
    setSelectedStudent(student);
    setStudentSearch(`${student.name} (${student.rollNo || student.id})`);
    setShowStudentDropdown(false);
    // Auto-select time slot if student has one and it's available
    if (student.timeSlot) {
      const matchingSlot = timeSlots.find(s => 
        s.time.toLowerCase().includes(student.timeSlot.toLowerCase()) ||
        student.timeSlot.toLowerCase().includes(s.label.toLowerCase())
      );
      if (matchingSlot && availableSlots.includes(matchingSlot.time)) {
        setSelectedSlot(matchingSlot.id);
      }
    }
  };

  if (!seat) return null;

  const handleSlotSelect = (slotId) => {
    const slot = timeSlots.find(s => s.id === slotId);
    if (slot && availableSlots.includes(slot.time)) {
      setSelectedSlot(slotId);
    }
  };

  const getSelectedTimeValue = () => {
    const slot = timeSlots.find(s => s.id === selectedSlot);
    return slot?.time || '';
  };
  
  const isSlotAvailable = (slot) => {
    return availableSlots.includes(slot.time);
  };

  const handleConfirm = () => {
    if (!selectedStudent) {
      alert('Please select a student');
      return;
    }
    if (!selectedSlot) {
      alert('Please select a time slot');
      return;
    }
    onConfirm({
      timeSlot: getSelectedTimeValue(),
      studentSearch,
      student: selectedStudent
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="max-w-lg p-0">
        <DialogHeader className="p-6 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center">
                <Armchair className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <DialogTitle className="text-xl font-bold text-gray-900">Book Seat</DialogTitle>
                <p className="text-sm text-gray-500">Assign a student to the selected library seat.</p>
              </div>
            </div>
          </div>
        </DialogHeader>

        <div className="p-6 space-y-6">
          {/* Seat Info */}
          <div className="grid grid-cols-2 gap-4 bg-gray-50 rounded-xl p-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase mb-1">Seat ID</label>
              <p className="text-lg font-semibold text-gray-900">{seat.seatId}</p>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase mb-1">Room/Floor</label>
              <p className="text-lg font-semibold text-gray-900">{seat.room}, {seat.floor}</p>
            </div>
          </div>

          {/* Student Search with Dropdown */}
          <div ref={dropdownRef} className="relative">
            <label className="block text-sm font-medium text-gray-700 mb-2">Student Name / ID</label>
            <div className="relative">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 z-10" />
              <Input
                value={studentSearch}
                onChange={(e) => {
                  setStudentSearch(e.target.value);
                  setSelectedStudent(null);
                  setShowStudentDropdown(true);
                }}
                onFocus={() => setShowStudentDropdown(true)}
                placeholder="Search or select student..."
                className="pl-12 pr-12 h-12 bg-white border-gray-200 rounded-xl"
                data-testid="book-seat-student-input"
              />
              <button
                type="button"
                onClick={() => setShowStudentDropdown(!showStudentDropdown)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-emerald-500"
                data-testid="book-seat-student-dropdown-toggle"
              >
                {loadingStudents ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <ChevronDown className={`w-5 h-5 transition-transform ${showStudentDropdown ? 'rotate-180' : ''}`} />
                )}
              </button>
            </div>
            
            {/* Student Dropdown */}
            {showStudentDropdown && (
              <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-60 overflow-y-auto">
                {loadingStudents ? (
                  <div className="px-4 py-3 text-sm text-gray-500 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Loading students...
                  </div>
                ) : filteredStudents.length === 0 ? (
                  <div className="px-4 py-3 text-sm text-gray-500">
                    {studentSearch ? 'No students found' : 'No active students available'}
                  </div>
                ) : (
                  filteredStudents.map((student) => (
                    <button
                      key={student.id}
                      type="button"
                      onClick={() => selectStudent(student)}
                      className="w-full px-4 py-3 text-left hover:bg-emerald-50 flex items-center gap-3 border-b border-gray-50 last:border-b-0 transition-colors"
                      data-testid={`book-seat-student-option-${student.rollNo || student.id}`}
                    >
                      <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                        <User className="w-4 h-4 text-emerald-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{student.name}</p>
                        <p className="text-xs text-gray-500">
                          {student.rollNo || student.id} {student.phone && `• ${student.phone}`}
                        </p>
                      </div>
                      {student.seatNo && student.seatNo !== 'TBD' && (
                        <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                          Seat: {student.seatNo}
                        </span>
                      )}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Existing Assignments Info */}
          {existingAssignments.length > 0 && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <Users className="w-4 h-4 text-blue-600" />
                <p className="text-sm font-medium text-blue-700">Current Assignments</p>
              </div>
              <div className="space-y-2">
                {existingAssignments.map((assignment, idx) => (
                  <div key={idx} className="flex items-center justify-between text-sm">
                    <span className="text-blue-600">{assignment.timeSlot}</span>
                    <span className="text-blue-800 font-medium">{assignment.studentName}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Time Slot Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Select Time Slot
              {loadingSlots && <Loader2 className="w-4 h-4 inline ml-2 animate-spin" />}
            </label>
            
            {availableSlots.length === 0 && !loadingSlots ? (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3">
                <AlertCircle className="w-5 h-5 text-red-500" />
                <p className="text-sm text-red-700">All time slots are occupied for this seat.</p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-3">
                {timeSlots.map((slot) => {
                  const available = isSlotAvailable(slot);
                  return (
                    <button
                      key={slot.id}
                      onClick={() => available && handleSlotSelect(slot.id)}
                      disabled={!available}
                      className={cn(
                        "p-3 rounded-xl border-2 text-center transition-all relative",
                        selectedSlot === slot.id
                          ? "border-emerald-500 bg-emerald-50"
                          : available
                            ? "border-gray-200 hover:border-gray-300"
                            : "border-gray-100 bg-gray-50 opacity-60 cursor-not-allowed"
                      )}
                      data-testid={`time-slot-${slot.id}`}
                    >
                      {!available && (
                        <span className="absolute -top-2 -right-2 bg-red-500 text-white text-[8px] px-1.5 py-0.5 rounded-full">
                          Taken
                        </span>
                      )}
                      <p className={cn(
                        "text-xs font-semibold mb-0.5",
                        selectedSlot === slot.id ? "text-emerald-700" : available ? "text-gray-600" : "text-gray-400"
                      )}>
                        {slot.label}
                      </p>
                      <p className={cn(
                        "text-[10px]",
                        selectedSlot === slot.id ? "text-emerald-600" : available ? "text-gray-400" : "text-gray-300"
                      )}>
                        {slot.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Info Alert */}
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 flex items-start gap-3">
            <Info className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-yellow-700">
              Same seat can be assigned to different students in different time slots. Select an available slot above.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-100">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button 
            onClick={handleConfirm} 
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
            disabled={selectedSlot === 'custom' && !customTimeSlot.trim()}
          >
            Confirm Booking
            <Check className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
