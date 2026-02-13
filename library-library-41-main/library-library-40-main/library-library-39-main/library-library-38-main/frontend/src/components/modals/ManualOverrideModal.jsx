import React, { useState, useEffect, useRef } from 'react';
import { X, User, Armchair, Clock, Calendar, Search, ChevronDown, Loader2, AlertTriangle, Trash2, UserX, RefreshCw, History } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { cn } from '../../lib/utils';
import { studentAPI, seatAPI, seatHistoryAPI } from '../../services/api';

const timeSlots = [
  { id: 'morning', label: 'Morning', time: '06:00 AM - 02:00 PM' },
  { id: 'afternoon', label: 'Afternoon', time: '02:00 PM - 10:00 PM' },
  { id: 'evening', label: 'Evening', time: '06:00 PM - 10:00 PM' },
  { id: 'fullday', label: 'Full Day', time: 'Full Day' },
];

export default function ManualOverrideModal({ isOpen, onClose, seat, onSuccess }) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [currentStudent, setCurrentStudent] = useState(null);
  const [formData, setFormData] = useState({
    timeSlot: '',
    startDate: '',
    endDate: '',
    notes: ''
  });
  
  // Student reassignment state
  const [showReassign, setShowReassign] = useState(false);
  const [activeStudents, setActiveStudents] = useState([]);
  const [filteredStudents, setFilteredStudents] = useState([]);
  const [showStudentDropdown, setShowStudentDropdown] = useState(false);
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [selectedNewStudent, setSelectedNewStudent] = useState(null);
  const dropdownRef = useRef(null);
  
  // History state
  const [showHistory, setShowHistory] = useState(false);
  const [seatHistory, setSeatHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Load seat and student details when modal opens
  useEffect(() => {
    if (isOpen && seat) {
      loadSeatDetails();
      loadActiveStudents();
      loadSeatHistory();
    }
  }, [isOpen, seat]);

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
    if (studentSearchQuery.trim() === '') {
      setFilteredStudents(activeStudents);
    } else {
      const query = studentSearchQuery.toLowerCase();
      const filtered = activeStudents.filter(student => 
        student.name?.toLowerCase().includes(query) ||
        student.rollNo?.toLowerCase().includes(query) ||
        student.phone?.includes(query)
      );
      setFilteredStudents(filtered);
    }
  }, [studentSearchQuery, activeStudents]);

  const loadSeatDetails = async () => {
    setLoading(true);
    try {
      // If seat has an assigned student, fetch their details
      if (seat.assignedTo) {
        const students = await studentAPI.getAll();
        const student = students.find(s => 
          s.id === seat.assignedTo || 
          s.rollNo === seat.assignedTo ||
          s.seatNo === seat.seatId
        );
        if (student) {
          setCurrentStudent(student);
          setFormData({
            timeSlot: student.timeSlot || seat.timeSlot || '',
            startDate: student.startDate || '',
            endDate: student.endDate || '',
            notes: seat.notes || ''
          });
        }
      }
    } catch (error) {
      console.error('Failed to load seat details:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadSeatHistory = async () => {
    if (!seat?.seatId) return;
    setLoadingHistory(true);
    try {
      const history = await seatHistoryAPI.getBySeat(seat.seatId, 10);
      setSeatHistory(history);
    } catch (error) {
      console.error('Failed to load seat history:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  const logSeatHistory = async (action, newStudent = null, notes = '') => {
    try {
      await seatHistoryAPI.create({
        seatId: seat.seatId,
        seatDbId: seat.id,
        action: action,
        studentId: newStudent?.id || currentStudent?.id || null,
        studentName: newStudent?.name || currentStudent?.name || null,
        studentRollNo: newStudent?.rollNo || currentStudent?.rollNo || null,
        previousStudentId: action === 'reassigned' ? currentStudent?.id : null,
        previousStudentName: action === 'reassigned' ? currentStudent?.name : null,
        timeSlot: formData.timeSlot,
        notes: notes || formData.notes,
        performedBy: 'Admin'
      });
    } catch (error) {
      console.error('Failed to log seat history:', error);
    }
  };

  const loadActiveStudents = async () => {
    setLoadingStudents(true);
    try {
      const students = await studentAPI.getAll({ status: 'Active' });
      // Filter out the current student and those already with seats
      const available = students.filter(s => 
        s.status === 'Active' && 
        s.id !== seat?.assignedTo &&
        (!s.seatNo || s.seatNo === 'TBD' || s.seatNo === seat?.seatId)
      );
      setActiveStudents(available);
      setFilteredStudents(available);
    } catch (error) {
      console.error('Failed to load students:', error);
    } finally {
      setLoadingStudents(false);
    }
  };

  const selectNewStudent = (student) => {
    setSelectedNewStudent(student);
    setStudentSearchQuery(`${student.name} (${student.rollNo || student.id})`);
    setShowStudentDropdown(false);
  };

  const handleUpdateDetails = async () => {
    setSaving(true);
    try {
      // Update student's time slot and dates
      if (currentStudent) {
        await studentAPI.update(currentStudent.id, {
          timeSlot: formData.timeSlot,
          startDate: formData.startDate,
          endDate: formData.endDate
        });
      }
      
      // Update seat notes if needed
      if (seat) {
        await seatAPI.update(seat.id, {
          notes: formData.notes
        });
      }
      
      // Log history
      await logSeatHistory('updated', null, 'Details updated');
      
      alert('Seat details updated successfully!');
      if (onSuccess) onSuccess();
      onClose();
    } catch (error) {
      console.error('Failed to update seat details:', error);
      alert('Failed to update seat details. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleReassignSeat = async () => {
    if (!selectedNewStudent) {
      alert('Please select a student to reassign the seat to.');
      return;
    }
    
    setSaving(true);
    try {
      // Remove seat from current student
      if (currentStudent) {
        await studentAPI.update(currentStudent.id, {
          seatNo: 'TBD'
        });
      }
      
      // Assign seat to new student
      await studentAPI.update(selectedNewStudent.id, {
        seatNo: seat.seatId,
        timeSlot: formData.timeSlot
      });
      
      // Update seat assignment
      await seatAPI.update(seat.id, {
        assignedTo: selectedNewStudent.id,
        status: 'occupied'
      });
      
      // Log history
      await logSeatHistory('reassigned', selectedNewStudent, `Reassigned from ${currentStudent?.name || 'unassigned'} to ${selectedNewStudent.name}`);
      
      alert(`Seat ${seat.seatId} reassigned to ${selectedNewStudent.name} successfully!`);
      if (onSuccess) onSuccess();
      onClose();
      window.location.reload();
    } catch (error) {
      console.error('Failed to reassign seat:', error);
      alert('Failed to reassign seat. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleReleaseSeat = async () => {
    if (!confirm(`Are you sure you want to release seat ${seat.seatId}? This will remove the seat assignment from ${currentStudent?.name || 'the current student'}.`)) {
      return;
    }
    
    setSaving(true);
    try {
      // Log history before releasing
      await logSeatHistory('released', null, `Seat released from ${currentStudent?.name || 'unassigned'}`);
      
      // Remove seat from current student
      if (currentStudent) {
        await studentAPI.update(currentStudent.id, {
          seatNo: 'TBD'
        });
      }
      
      // Update seat status to available
      await seatAPI.update(seat.id, {
        status: 'available',
        assignedTo: null
      });
      
      alert(`Seat ${seat.seatId} has been released and is now available.`);
      if (onSuccess) onSuccess();
      onClose();
      window.location.reload();
    } catch (error) {
      console.error('Failed to release seat:', error);
      alert('Failed to release seat. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setShowReassign(false);
    setSelectedNewStudent(null);
    setStudentSearchQuery('');
    setShowStudentDropdown(false);
    setShowHistory(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };
  
  const formatTimestamp = (timestamp) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };
  
  const getActionColor = (action) => {
    switch (action) {
      case 'assigned': return 'bg-emerald-100 text-emerald-700';
      case 'reassigned': return 'bg-blue-100 text-blue-700';
      case 'released': return 'bg-red-100 text-red-700';
      case 'updated': return 'bg-amber-100 text-amber-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };
  
  const getActionIcon = (action) => {
    switch (action) {
      case 'assigned': return '✓';
      case 'reassigned': return '↔';
      case 'released': return '✕';
      case 'updated': return '✎';
      default: return '•';
    }
  };

  if (!seat) return null;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg bg-white p-0 gap-0 rounded-2xl overflow-hidden">
        <DialogHeader className="p-6 pb-4 border-b border-gray-100 bg-gradient-to-r from-gray-900 to-gray-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <DialogTitle className="text-lg font-semibold text-white">
                  Manual Override
                </DialogTitle>
                <p className="text-gray-400 text-sm">Edit seat {seat.seatId} details</p>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="text-gray-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </DialogHeader>

        <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
            </div>
          ) : (
            <>
              {/* Current Assignment Info */}
              <div className="bg-gray-50 rounded-xl p-4">
                <h3 className="text-sm font-medium text-gray-500 mb-3">Current Assignment</h3>
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-xl bg-amber-100 flex items-center justify-center">
                    <Armchair className="w-7 h-7 text-amber-600" />
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-gray-900">Seat {seat.seatId}</p>
                    {currentStudent ? (
                      <div className="flex items-center gap-2 mt-1">
                        <User className="w-4 h-4 text-gray-400" />
                        <span className="text-sm text-gray-600">
                          {currentStudent.name} ({currentStudent.rollNo})
                        </span>
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500">No student assigned</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowHistory(!showHistory)}
                      className={cn(
                        "p-2 rounded-lg transition-colors",
                        showHistory ? "bg-gray-200 text-gray-700" : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                      )}
                      title="View History"
                      data-testid="toggle-history-btn"
                    >
                      <History className="w-4 h-4" />
                    </button>
                    <span className={cn(
                      "px-3 py-1 rounded-full text-xs font-medium",
                      seat.status === 'occupied' ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"
                    )}>
                      {seat.status === 'occupied' ? 'Occupied' : 'Available'}
                    </span>
                  </div>
                </div>
              </div>

              {/* History Panel */}
              {showHistory && (
                <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                  <h3 className="text-sm font-medium text-gray-700 mb-3 flex items-center gap-2">
                    <History className="w-4 h-4" />
                    Seat History
                  </h3>
                  {loadingHistory ? (
                    <div className="flex items-center justify-center py-4">
                      <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
                    </div>
                  ) : seatHistory.length === 0 ? (
                    <p className="text-sm text-gray-500 text-center py-4">No history available for this seat</p>
                  ) : (
                    <div className="space-y-3 max-h-48 overflow-y-auto">
                      {seatHistory.map((entry, index) => (
                        <div key={entry.id || index} className="flex items-start gap-3 text-sm">
                          <div className={cn(
                            "w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5",
                            getActionColor(entry.action)
                          )}>
                            {getActionIcon(entry.action)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={cn(
                                "px-2 py-0.5 rounded text-xs font-medium capitalize",
                                getActionColor(entry.action)
                              )}>
                                {entry.action}
                              </span>
                              {entry.studentName && (
                                <span className="text-gray-700 font-medium truncate">
                                  {entry.studentName}
                                </span>
                              )}
                            </div>
                            {entry.notes && (
                              <p className="text-gray-500 text-xs mt-1 truncate">{entry.notes}</p>
                            )}
                            <p className="text-gray-400 text-xs mt-1">
                              {formatTimestamp(entry.timestamp)} • {entry.performedBy || 'Admin'}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Edit Time Slot */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Time Slot
                </label>
                <Select
                  value={formData.timeSlot}
                  onValueChange={(value) => setFormData({ ...formData, timeSlot: value })}
                >
                  <SelectTrigger className="w-full h-11 bg-white border-gray-200" data-testid="override-time-slot">
                    <SelectValue placeholder="Select time slot" />
                  </SelectTrigger>
                  <SelectContent>
                    {timeSlots.map((slot) => (
                      <SelectItem key={slot.id} value={slot.time}>
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-gray-400" />
                          <span>{slot.label}</span>
                          <span className="text-gray-400 text-xs">({slot.time})</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Date Range */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Start Date
                  </label>
                  <Input
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    className="h-11 bg-white border-gray-200"
                    data-testid="override-start-date"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    End Date
                  </label>
                  <Input
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    className="h-11 bg-white border-gray-200"
                    data-testid="override-end-date"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Notes (Optional)
                </label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Add any notes about this seat assignment..."
                  className="w-full h-20 px-3 py-2 border border-gray-200 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-gray-900"
                  data-testid="override-notes"
                />
              </div>

              {/* Reassign Section */}
              {showReassign ? (
                <div className="border-t border-gray-200 pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-medium text-gray-900">Reassign to Different Student</h3>
                    <button
                      onClick={() => setShowReassign(false)}
                      className="text-sm text-gray-500 hover:text-gray-700"
                    >
                      Cancel
                    </button>
                  </div>
                  
                  <div ref={dropdownRef} className="relative">
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 z-10" />
                      <Input
                        value={studentSearchQuery}
                        onChange={(e) => {
                          setStudentSearchQuery(e.target.value);
                          setSelectedNewStudent(null);
                          setShowStudentDropdown(true);
                        }}
                        onFocus={() => setShowStudentDropdown(true)}
                        placeholder="Search student to reassign..."
                        className="pl-10 pr-10 h-11 bg-white border-gray-200"
                        data-testid="override-reassign-student-input"
                      />
                      <button
                        type="button"
                        onClick={() => setShowStudentDropdown(!showStudentDropdown)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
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
                      <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                        {loadingStudents ? (
                          <div className="px-4 py-3 text-sm text-gray-500 flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Loading students...
                          </div>
                        ) : filteredStudents.length === 0 ? (
                          <div className="px-4 py-3 text-sm text-gray-500">
                            {studentSearchQuery ? 'No students found' : 'No available students'}
                          </div>
                        ) : (
                          filteredStudents.slice(0, 10).map((student) => (
                            <button
                              key={student.id}
                              type="button"
                              onClick={() => selectNewStudent(student)}
                              className="w-full px-4 py-3 text-left hover:bg-gray-50 flex items-center gap-3 border-b border-gray-50 last:border-b-0 transition-colors"
                            >
                              <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0">
                                <User className="w-4 h-4 text-gray-600" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-gray-900 truncate">{student.name}</p>
                                <p className="text-xs text-gray-500">
                                  {student.rollNo || student.id} {student.phone && `• ${student.phone}`}
                                </p>
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                  
                  {selectedNewStudent && (
                    <div className="mt-3 p-3 bg-blue-50 rounded-lg flex items-center gap-3">
                      <User className="w-5 h-5 text-blue-600" />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-blue-900">
                          Reassigning to: {selectedNewStudent.name}
                        </p>
                        <p className="text-xs text-blue-600">{selectedNewStudent.rollNo}</p>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setShowReassign(true)}
                    className="flex-1 h-10 border-gray-200 text-gray-700 hover:bg-gray-50"
                    data-testid="override-reassign-btn"
                  >
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Reassign Seat
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleReleaseSeat}
                    disabled={saving}
                    className="flex-1 h-10 border-red-200 text-red-600 hover:bg-red-50"
                    data-testid="override-release-btn"
                  >
                    <UserX className="w-4 h-4 mr-2" />
                    Release Seat
                  </Button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-gray-100 bg-gray-50 flex gap-3">
          <Button
            variant="outline"
            onClick={handleClose}
            className="flex-1 h-11 border-gray-200"
          >
            Cancel
          </Button>
          {showReassign ? (
            <Button
              onClick={handleReassignSeat}
              disabled={saving || !selectedNewStudent}
              className="flex-1 h-11 bg-blue-600 hover:bg-blue-700 text-white"
              data-testid="override-confirm-reassign"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <RefreshCw className="w-4 h-4 mr-2" />
              )}
              Confirm Reassignment
            </Button>
          ) : (
            <Button
              onClick={handleUpdateDetails}
              disabled={saving}
              className="flex-1 h-11 bg-gray-900 hover:bg-gray-800 text-white"
              data-testid="override-save-btn"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : null}
              Save Changes
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
