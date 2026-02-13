import React, { useState, useEffect, useCallback, useMemo, memo } from 'react';
import ReactDOM from 'react-dom';
import { 
  Search, 
  Armchair, 
  Check, 
  Loader2, 
  Building2, 
  Clock, 
  User, 
  X, 
  Plus, 
  Shield,
  ChevronDown,
  Trash2,
  RefreshCw,
  Star,
  Info,
  Sparkles,
  TrendingUp,
  Zap,
  Edit3,
  UserPlus,
  Bell,
  Users,
  ListPlus,
  ArrowRightLeft,
  MessageSquare,
  Map,
  Grid3X3,
  Image
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Badge } from '../../components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select';
import { seatAPI, seatAssignmentAPI, studentAPI, waitlistAPI, reminderAPI } from '../../services/api';
import api from '../../services/api';
import { cn } from '../../lib/utils';

// Helper: Convert time string to minutes from midnight
const timeToMinutes = (timeStr) => {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
};

// Helper: Convert minutes to time string (HH:MM)
const minutesToTime = (mins) => {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
};

// Helper: Format time for display (12-hour format)
const formatTimeDisplay = (timeStr) => {
  if (!timeStr) return '';
  const parts = timeStr.split(':');
  if (parts.length < 2) return timeStr;
  const [h, m] = parts.map(Number);
  if (isNaN(h) || isNaN(m)) return timeStr;
  const hour12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  const ampm = h < 12 ? 'AM' : 'PM';
  return `${hour12}:${m.toString().padStart(2, '0')} ${ampm}`;
};

// Helper: Generate available time slots based on existing bookings
const generateAvailableSlots = (operationalStart, operationalEnd, existingAssignments, durations) => {
  const startMins = timeToMinutes(operationalStart);
  let endMins = timeToMinutes(operationalEnd);
  if (endMins <= startMins) endMins += 24 * 60; // Handle overnight
  
  // Build occupied ranges
  const occupied = existingAssignments.map(a => {
    const [start, end] = (a.timeSlot || '').split('-').map(t => timeToMinutes(t.trim()));
    return { start, end: end || start + 480 }; // Default 8hr if parse fails
  }).filter(o => !isNaN(o.start));
  
  // Find gaps
  const gaps = [];
  let currentStart = startMins;
  
  // Sort occupied by start time
  occupied.sort((a, b) => a.start - b.start);
  
  for (const occ of occupied) {
    if (occ.start > currentStart) {
      gaps.push({ start: currentStart, end: occ.start });
    }
    currentStart = Math.max(currentStart, occ.end);
  }
  
  // Add final gap if any
  if (currentStart < endMins) {
    gaps.push({ start: currentStart, end: endMins });
  }
  
  // If no assignments, one big gap
  if (occupied.length === 0) {
    gaps.push({ start: startMins, end: endMins });
  }
  
  // Generate slot options for each gap and duration
  const slots = [];
  for (const gap of gaps) {
    const gapDuration = gap.end - gap.start;
    for (const duration of durations) {
      const durationMins = duration * 60;
      if (durationMins <= gapDuration) {
        // Generate possible start times within this gap
        for (let start = gap.start; start + durationMins <= gap.end; start += 30) {
          const end = start + durationMins;
          const startTime = minutesToTime(start);
          const endTime = minutesToTime(end);
          const label = `${formatTimeDisplay(startTime)} - ${formatTimeDisplay(endTime)} (${duration}hr)`;
          slots.push({
            id: `${startTime}-${endTime}`,
            value: `${startTime}-${endTime}`,
            label,
            duration,
            startTime,
            endTime,
            isReserved: duration === 24
          });
        }
      }
    }
  }
  
  return slots;
};

// Helper: Parse time slot and get duration in hours
const parseTimeSlotDuration = (timeSlot) => {
  if (!timeSlot) return 0;
  
  // Handle format like "07:00-15:00" or "7:00-15:00"
  const timeRangeMatch = timeSlot.match(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/);
  if (timeRangeMatch) {
    const start = timeToMinutes(timeRangeMatch[1]);
    const end = timeToMinutes(timeRangeMatch[2]);
    // Handle same time (invalid) or negative duration
    if (end <= start) {
      // Could be overnight or 24hr, treat as full day
      return end === start ? 24 : (24 * 60 - start + end) / 60;
    }
    return (end - start) / 60;
  }
  
  // Handle format like "8:00 PM - 11:00 PM" or "8:00PM - 11:00PM"
  const ampmWithColonMatch = timeSlot.match(/(\d{1,2}):(\d{2})\s*(AM|PM)\s*-\s*(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (ampmWithColonMatch) {
    let startHour = parseInt(ampmWithColonMatch[1]);
    const startMin = parseInt(ampmWithColonMatch[2]);
    const startPeriod = ampmWithColonMatch[3].toUpperCase();
    let endHour = parseInt(ampmWithColonMatch[4]);
    const endMin = parseInt(ampmWithColonMatch[5]);
    const endPeriod = ampmWithColonMatch[6].toUpperCase();
    
    if (startPeriod === 'PM' && startHour !== 12) startHour += 12;
    if (startPeriod === 'AM' && startHour === 12) startHour = 0;
    if (endPeriod === 'PM' && endHour !== 12) endHour += 12;
    if (endPeriod === 'AM' && endHour === 12) endHour = 0;
    
    const startMins = startHour * 60 + startMin;
    const endMins = endHour * 60 + endMin;
    
    if (endMins <= startMins) {
      return (24 * 60 - startMins + endMins) / 60;
    }
    return (endMins - startMins) / 60;
  }
  
  // Handle format like "Morning (6AM-2PM)" or "6AM-2PM"
  const ampmMatch = timeSlot.match(/(\d{1,2})(AM|PM)\s*-\s*(\d{1,2})(AM|PM)/i);
  if (ampmMatch) {
    let startHour = parseInt(ampmMatch[1]);
    const startPeriod = ampmMatch[2].toUpperCase();
    let endHour = parseInt(ampmMatch[3]);
    const endPeriod = ampmMatch[4].toUpperCase();
    
    if (startPeriod === 'PM' && startHour !== 12) startHour += 12;
    if (startPeriod === 'AM' && startHour === 12) startHour = 0;
    if (endPeriod === 'PM' && endHour !== 12) endHour += 12;
    if (endPeriod === 'AM' && endHour === 12) endHour = 0;
    
    if (endHour <= startHour) {
      return 24 - startHour + endHour;
    }
    return endHour - startHour;
  }
  
  // Handle "Full Day" or "24hr"
  if (timeSlot.toLowerCase().includes('full') || timeSlot.includes('24')) {
    return 24;
  }
  
  return 0;
};

// Memoized Seat Card Component with Dynamic Time Slots
const SeatCard = memo(function SeatCard({ seat, assignments, onSeatClick, operationalStart, operationalEnd }) {
  const isReserved = assignments.some(a => {
    const duration = parseTimeSlotDuration(a.timeSlot);
    return duration >= 23;
  });
  
  const hasAssignments = assignments.length > 0;
  
  // Calculate total booked hours
  const totalBookedHours = useMemo(() => {
    return assignments.reduce((total, a) => {
      return total + parseTimeSlotDuration(a.timeSlot);
    }, 0);
  }, [assignments]);
  
  // Calculate operational hours
  const operationalHours = useMemo(() => {
    const start = timeToMinutes(operationalStart);
    let end = timeToMinutes(operationalEnd);
    if (end <= start) end += 24 * 60;
    return (end - start) / 60;
  }, [operationalStart, operationalEnd]);
  
  const isFullyBooked = isReserved || totalBookedHours >= operationalHours - 1;
  
  // Determine seat status color
  const getStatusStyle = () => {
    if (isReserved) return 'bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-lg shadow-purple-200';
    if (isFullyBooked) return 'bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-lg shadow-rose-200';
    if (hasAssignments) return 'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-amber-200';
    return 'bg-gradient-to-br from-emerald-400 to-green-500 text-white shadow-lg shadow-emerald-200 hover:scale-105';
  };

  return (
    <div
      onClick={() => onSeatClick(seat, assignments)}
      className={cn(
        "relative rounded-2xl p-4 cursor-pointer transition-all duration-300 min-h-[160px] flex flex-col",
        getStatusStyle()
      )}
      data-testid={`seat-card-${seat.seatId}`}
    >
      {/* Seat Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Armchair className="w-5 h-5" />
          <span className="font-bold text-lg">SEAT {seat.seatId}</span>
        </div>
        {isReserved && (
          <div className="flex items-center gap-1 bg-white/20 px-2 py-1 rounded-full">
            <Shield className="w-3 h-3" />
            <span className="text-xs font-medium">Reserved</span>
          </div>
        )}
      </div>

      {/* Time Slots */}
      <div className="flex-1 space-y-2">
        {assignments.length > 0 ? (
          assignments.slice(0, 3).map((assignment, idx) => (
            <div
              key={idx}
              className="bg-white/20 backdrop-blur-sm rounded-lg px-3 py-2 flex items-center justify-between"
            >
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                <span className="text-xs font-medium">{assignment.timeSlot || 'N/A'}</span>
              </div>
              <span className="text-xs font-bold bg-white/30 px-2 py-0.5 rounded">
                [{assignment.studentRollNo || '---'}]
              </span>
            </div>
          ))
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center opacity-90">
              <Plus className="w-8 h-8 mx-auto mb-1 opacity-70" />
              <span className="text-xs">Available</span>
            </div>
          </div>
        )}
        {assignments.length > 3 && (
          <p className="text-xs text-center opacity-75">+{assignments.length - 3} more</p>
        )}
      </div>

      {/* Quick Status */}
      <div className="mt-3 pt-2 border-t border-white/20 flex items-center justify-between text-xs">
        <span className="opacity-80">
          {isReserved ? 'Reserved (24hr)' : hasAssignments ? `${Math.round(totalBookedHours)}hr booked` : 'All slots free'}
        </span>
        <span className="font-medium">Tap to view</span>
      </div>
    </div>
  );
});

// Waitlist Tab Component
const WaitlistTab = memo(function WaitlistTab({ seat, timeSlotSettings, onAssign, refreshData }) {
  const [waitlist, setWaitlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [students, setStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentSearch, setStudentSearch] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [preferredSlot, setPreferredSlot] = useState('');
  const [notes, setNotes] = useState('');

  const operationalStart = timeSlotSettings?.operationalStart || '07:00';
  const operationalEnd = timeSlotSettings?.operationalEnd || '23:00';
  const durations = timeSlotSettings?.durations || [4, 6, 8];
  const preferredDuration = timeSlotSettings?.preferredDuration || 8;

  // Generate available time slots for the dropdown
  const availableSlots = useMemo(() => {
    const slots = [];
    const startMins = timeToMinutes(operationalStart);
    const endMins = timeToMinutes(operationalEnd);
    
    durations.forEach(duration => {
      if (duration === 24) {
        slots.push({
          value: `${operationalStart}-${operationalEnd}`,
          label: `Full Day (${formatTimeDisplay(operationalStart)} - ${formatTimeDisplay(operationalEnd)})`,
          duration: 24
        });
      } else {
        let currentStart = startMins;
        while (currentStart + (duration * 60) <= endMins) {
          const endTime = currentStart + (duration * 60);
          const startStr = `${Math.floor(currentStart / 60).toString().padStart(2, '0')}:${(currentStart % 60).toString().padStart(2, '0')}`;
          const endStr = `${Math.floor(endTime / 60).toString().padStart(2, '0')}:${(endTime % 60).toString().padStart(2, '0')}`;
          slots.push({
            value: `${startStr}-${endStr}`,
            label: `${formatTimeDisplay(startStr)} - ${formatTimeDisplay(endStr)} (${duration}hr)`,
            duration
          });
          currentStart += 60; // Move by 1 hour
        }
      }
    });
    
    // Remove duplicates and sort
    const uniqueSlots = Array.from(new Map(slots.map(s => [s.value, s])).values());
    uniqueSlots.sort((a, b) => timeToMinutes(a.value.split('-')[0]) - timeToMinutes(b.value.split('-')[0]));
    return uniqueSlots.slice(0, 20); // Limit to 20 options
  }, [operationalStart, operationalEnd, durations]);

  useEffect(() => {
    loadWaitlist();
    loadStudents();
  }, [seat?.seatId]);

  const loadWaitlist = async () => {
    if (!seat?.seatId) return;
    setLoading(true);
    try {
      const data = await waitlistAPI.getAll({ seatId: seat.seatId });
      setWaitlist(data);
    } catch (err) {
      console.error('Failed to load waitlist:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadStudents = async () => {
    try {
      const data = await studentAPI.getAll({ status: 'Active' });
      setStudents(data);
    } catch (err) {
      console.error('Failed to load students:', err);
    }
  };

  const filteredStudents = useMemo(() => {
    if (!studentSearch) return students.slice(0, 10);
    const q = studentSearch.toLowerCase();
    return students.filter(s => 
      s.name?.toLowerCase().includes(q) || 
      s.rollNo?.toLowerCase().includes(q)
    ).slice(0, 10);
  }, [students, studentSearch]);

  const handleAddToWaitlist = async () => {
    if (!selectedStudent) return;
    setAdding(true);
    try {
      await waitlistAPI.add({
        studentId: selectedStudent.id,
        seatId: seat.seatId,
        preferredTimeSlot: preferredSlot || null,
        notes: notes || ''
      });
      setSelectedStudent(null);
      setStudentSearch('');
      setPreferredSlot('');
      setNotes('');
      loadWaitlist();
    } catch (err) {
      console.error('Failed to add to waitlist:', err);
      alert(err.response?.data?.detail || 'Failed to add to waitlist');
    } finally {
      setAdding(false);
    }
  };

  const handleRemoveFromWaitlist = async (entryId) => {
    if (!window.confirm('Remove this student from waitlist?')) return;
    try {
      await waitlistAPI.remove(entryId);
      loadWaitlist();
    } catch (err) {
      console.error('Failed to remove from waitlist:', err);
    }
  };

  const handleFulfill = async (entry) => {
    if (!window.confirm(`Assign ${entry.studentName} to this seat now?`)) return;
    try {
      await onAssign({
        seatId: seat.seatId,
        studentId: entry.studentId,
        studentName: entry.studentName,
        studentRollNo: entry.studentRollNo,
        timeSlot: entry.preferredTimeSlot || `${timeSlotSettings.operationalStart}-${timeSlotSettings.operationalEnd}`,
        duration: timeSlotSettings.preferredDuration
      });
      await waitlistAPI.updateStatus(entry.id, 'fulfilled');
      loadWaitlist();
      refreshData();
    } catch (err) {
      console.error('Failed to fulfill waitlist:', err);
      alert('Failed to assign seat');
    }
  };

  return (
    <div className="space-y-6">
      {/* Add to Waitlist Form */}
      <div className="bg-violet-50 border border-violet-200 rounded-2xl p-4">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-violet-500 rounded-xl flex items-center justify-center">
            <ListPlus className="w-5 h-5 text-white" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-violet-800">Add to Waitlist</h4>
            <p className="text-xs text-violet-600">Students will be notified when a slot opens</p>
          </div>
        </div>
        
        <div className="space-y-3">
          {/* Student Selection */}
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              value={studentSearch}
              onChange={(e) => {
                setStudentSearch(e.target.value);
                setSelectedStudent(null);
                setShowDropdown(true);
              }}
              onFocus={() => setShowDropdown(true)}
              placeholder="Search student..."
              className="pl-9 h-10"
            />
            {showDropdown && filteredStudents.length > 0 && !selectedStudent && (
              <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-40 overflow-y-auto">
                {filteredStudents.map(student => (
                  <button
                    key={student.id}
                    onClick={() => {
                      setSelectedStudent(student);
                      setStudentSearch(student.name);
                      setShowDropdown(false);
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-gray-50 text-sm"
                  >
                    <span className="font-medium">{student.name}</span>
                    <span className="text-gray-500 ml-2">#{student.rollNo}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          
          {/* Preferred Time Slot */}
          <Select value={preferredSlot} onValueChange={setPreferredSlot}>
            <SelectTrigger className="h-10">
              <SelectValue placeholder="Select preferred time slot" />
            </SelectTrigger>
            <SelectContent>
              {availableSlots.map(slot => (
                <SelectItem key={slot.value} value={slot.value}>
                  {slot.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          {/* Notes */}
          <Input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes (optional)"
            className="h-10"
          />
          
          <Button
            onClick={handleAddToWaitlist}
            disabled={!selectedStudent || adding}
            className="w-full h-10 bg-violet-600 hover:bg-violet-700 text-white"
          >
            {adding ? (
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
            ) : (
              <Plus className="w-4 h-4 mr-2" />
            )}
            Add to Waitlist
          </Button>
        </div>
      </div>
      
      {/* Current Waitlist */}
      <div>
        <h4 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
          Current Waitlist ({waitlist.length})
        </h4>
        
        {loading ? (
          <div className="text-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-violet-500 mx-auto" />
          </div>
        ) : waitlist.length === 0 ? (
          <div className="text-center py-8 bg-gray-50 rounded-xl">
            <Users className="w-10 h-10 text-gray-300 mx-auto mb-2" />
            <p className="text-sm text-gray-500">No students on waitlist</p>
          </div>
        ) : (
          <div className="space-y-2">
            {waitlist.map((entry, idx) => {
              // Format the time slot for display
              const formatSlotDisplay = (slot) => {
                if (!slot) return null;
                if (slot.includes('-')) {
                  const [start, end] = slot.split('-');
                  return `${formatTimeDisplay(start)} - ${formatTimeDisplay(end)}`;
                }
                return slot;
              };
              
              return (
                <div
                  key={entry.id}
                  className="bg-white border border-gray-200 rounded-xl p-3 hover:border-violet-300 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-violet-100 rounded-lg flex items-center justify-center text-violet-700 font-bold text-sm">
                        {idx + 1}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900 text-sm">{entry.studentName}</p>
                        <div className="flex items-center gap-2 text-xs text-gray-500">
                          <span>#{entry.studentRollNo}</span>
                          {entry.preferredTimeSlot && (
                            <span className="bg-violet-100 text-violet-700 px-1.5 py-0.5 rounded flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatSlotDisplay(entry.preferredTimeSlot)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        onClick={() => handleFulfill(entry)}
                        className="bg-emerald-500 hover:bg-emerald-600 text-white h-8 px-3"
                      >
                        <Check className="w-4 h-4 mr-1" />
                        Assign
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleRemoveFromWaitlist(entry.id)}
                        className="text-red-500 hover:bg-red-50 h-8 w-8 p-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                  {entry.notes && (
                    <p className="text-xs text-gray-500 mt-2 pl-11">{entry.notes}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
});

// Seat Details Modal Component
const SeatDetailsModal = memo(function SeatDetailsModal({ 
  isOpen, 
  onClose, 
  seat, 
  assignments,
  timeSlotSettings,
  onAssign, 
  onRemoveAssignment,
  refreshData 
}) {
  const [activeTab, setActiveTab] = useState('details');
  const [selectedSlot, setSelectedSlot] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [students, setStudents] = useState([]);
  const [filteredStudents, setFilteredStudents] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const [removing, setRemoving] = useState(null);
  
  // Smart recommendations
  const [recommendations, setRecommendations] = useState(null);
  const [loadingRecommendations, setLoadingRecommendations] = useState(false);
  
  // Manual time slot entry
  const [slotEntryMode, setSlotEntryMode] = useState('smart'); // 'smart' or 'manual'
  const [manualStartTime, setManualStartTime] = useState('');
  const [manualEndTime, setManualEndTime] = useState('');
  const [manualDuration, setManualDuration] = useState('');
  
  // Suggested students (Quick Booking)
  const [suggestedStudents, setSuggestedStudents] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [freedSlot, setFreedSlot] = useState(null);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  
  // Change Seat Request modal state
  const [showChangeSeatModal, setShowChangeSeatModal] = useState(false);
  const [changeSeatAssignment, setChangeSeatAssignment] = useState(null);
  const [availableSeatsForChange, setAvailableSeatsForChange] = useState([]);
  const [selectedNewSeat, setSelectedNewSeat] = useState('');
  const [changeReason, setChangeReason] = useState('');
  const [changeSeatLoading, setChangeSeatLoading] = useState(false);
  const [seatsForChangeLoading, setSeatsForChangeLoading] = useState(false);

  const { operationalStart, operationalEnd, durations, preferredDuration } = timeSlotSettings;
  
  const isReserved = useMemo(() => {
    return assignments?.some(a => {
      const timeSlot = a.timeSlot || '';
      if (timeSlot.includes('24') || timeSlot.toLowerCase().includes('reserved')) return true;
      const parts = timeSlot.split('-');
      if (parts.length === 2) {
        const start = timeToMinutes(parts[0].trim());
        const end = timeToMinutes(parts[1].trim());
        return (end - start) / 60 >= 23;
      }
      return false;
    });
  }, [assignments]);

  // Generate available slots (fallback)
  const availableSlots = useMemo(() => {
    if (!assignments || isReserved) return [];
    return generateAvailableSlots(operationalStart, operationalEnd, assignments, durations);
  }, [assignments, operationalStart, operationalEnd, durations, isReserved]);

  // Fetch smart recommendations when student is selected
  useEffect(() => {
    if (selectedStudent && seat && activeTab === 'assign') {
      fetchRecommendations(selectedStudent.id);
    } else {
      setRecommendations(null);
    }
  }, [selectedStudent, seat, activeTab]);

  const fetchRecommendations = async (studentId) => {
    if (!seat?.seatId) return;
    setLoadingRecommendations(true);
    try {
      const response = await api.get(`/slot-recommendations/${studentId}?seat_id=${seat.seatId}`);
      setRecommendations(response.data);
    } catch (err) {
      console.error('Failed to fetch recommendations:', err);
      setRecommendations(null);
    } finally {
      setLoadingRecommendations(false);
    }
  };

  // Get slots to display (recommendations or fallback)
  const displaySlots = useMemo(() => {
    if (recommendations?.slots?.length > 0) {
      return recommendations.slots;
    }
    return availableSlots.map(slot => ({ ...slot, score: 0, isRecommended: false, reasons: [] }));
  }, [recommendations, availableSlots]);

  // Load students
  useEffect(() => {
    if (isOpen && activeTab === 'assign') {
      loadStudents();
    }
  }, [isOpen, activeTab]);

  // Filter students
  useEffect(() => {
    if (!studentSearch.trim()) {
      setFilteredStudents(students);
    } else {
      const query = studentSearch.toLowerCase();
      setFilteredStudents(students.filter(s => 
        s.name?.toLowerCase().includes(query) ||
        s.rollNo?.toLowerCase().includes(query) ||
        s.phone?.includes(query)
      ));
    }
  }, [studentSearch, students]);

  // Reset form when opening assign tab
  useEffect(() => {
    if (activeTab === 'assign') {
      setSelectedSlot('');
      setSelectedStudent(null);
      setStudentSearch('');
      setSlotEntryMode('smart');
      setManualStartTime('');
      setManualEndTime('');
      setManualDuration('');
    }
  }, [activeTab]);

  const loadStudents = async () => {
    try {
      const data = await studentAPI.getAll({ status: 'Active' });
      setStudents(data);
      setFilteredStudents(data);
    } catch (err) {
      console.error('Failed to load students:', err);
    }
  };

  // Calculate end time from start time and duration
  const calculateEndTime = (startTime, durationHours) => {
    if (!startTime || !durationHours) return '';
    const [h, m] = startTime.split(':').map(Number);
    const startMins = h * 60 + m;
    const endMins = startMins + (parseInt(durationHours) * 60);
    const endH = Math.floor(endMins / 60) % 24;
    const endM = endMins % 60;
    return `${endH.toString().padStart(2, '0')}:${endM.toString().padStart(2, '0')}`;
  };

  // Auto-calculate end time when start time or duration changes
  useEffect(() => {
    if (slotEntryMode === 'manual' && manualStartTime && manualDuration) {
      const calculatedEnd = calculateEndTime(manualStartTime, manualDuration);
      setManualEndTime(calculatedEnd);
    }
  }, [manualStartTime, manualDuration, slotEntryMode]);

  // Get manual slot value
  const getManualSlotValue = () => {
    if (manualStartTime && manualEndTime) {
      return `${manualStartTime}-${manualEndTime}`;
    }
    return '';
  };

  const handleAssign = async () => {
    let timeSlotToAssign = '';
    let durationToAssign = preferredDuration;

    if (slotEntryMode === 'manual') {
      if (!selectedStudent || !manualStartTime || !manualEndTime) {
        alert('Please select a student and enter both start and end times');
        return;
      }
      timeSlotToAssign = `${manualStartTime}-${manualEndTime}`;
      durationToAssign = manualDuration ? parseInt(manualDuration) : 
        Math.round((timeToMinutes(manualEndTime) - timeToMinutes(manualStartTime)) / 60);
    } else {
      if (!selectedStudent || !selectedSlot) {
        alert('Please select a student and time slot');
        return;
      }
      timeSlotToAssign = selectedSlot;
      const slotData = availableSlots.find(s => s.value === selectedSlot);
      durationToAssign = slotData?.duration || preferredDuration;
    }

    setLoading(true);
    try {
      await onAssign({
        seatId: seat.seatId,
        studentId: selectedStudent.id,
        studentName: selectedStudent.name,
        studentRollNo: selectedStudent.rollNo,
        timeSlot: timeSlotToAssign,
        duration: durationToAssign
      });
      setActiveTab('details');
      setSelectedStudent(null);
      setStudentSearch('');
      setSelectedSlot('');
      setManualStartTime('');
      setManualEndTime('');
      setManualDuration('');
      refreshData();
    } catch (err) {
      console.error('Failed to assign:', err);
      alert('Failed to assign seat');
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async (assignmentId) => {
    // Find the assignment being removed to get the time slot
    const assignmentToRemove = assignments?.find(a => a.id === assignmentId);
    const freedTimeSlot = assignmentToRemove?.timeSlot;
    
    if (!window.confirm('Are you sure you want to remove this assignment?')) return;
    setRemoving(assignmentId);
    try {
      await onRemoveAssignment(assignmentId);
      refreshData();
      
      // Fetch suggested students for the freed slot
      if (seat?.seatId && freedTimeSlot) {
        setFreedSlot(freedTimeSlot);
        setLoadingSuggestions(true);
        try {
          const response = await seatAssignmentAPI.getSuggestedStudents(seat.seatId, freedTimeSlot);
          if (response.suggestions?.length > 0) {
            setSuggestedStudents(response.suggestions);
            setShowSuggestions(true);
          }
        } catch (err) {
          console.error('Failed to get suggestions:', err);
        } finally {
          setLoadingSuggestions(false);
        }
      }
    } catch (err) {
      console.error('Failed to remove:', err);
      alert('Failed to remove assignment');
    } finally {
      setRemoving(null);
    }
  };

  // Quick assign from suggestions
  const handleQuickAssign = async (student) => {
    if (!freedSlot) return;
    setLoading(true);
    try {
      await onAssign({
        seatId: seat.seatId,
        studentId: student.studentId,
        studentName: student.name,
        studentRollNo: student.rollNo,
        timeSlot: freedSlot,
        duration: preferredDuration
      });
      setShowSuggestions(false);
      setSuggestedStudents([]);
      setFreedSlot(null);
      refreshData();
    } catch (err) {
      console.error('Failed to quick assign:', err);
      alert('Failed to assign seat');
    } finally {
      setLoading(false);
    }
  };

  // Open change seat request modal
  const handleOpenChangeSeatModal = async (assignment) => {
    setChangeSeatAssignment(assignment);
    setShowChangeSeatModal(true);
    setSeatsForChangeLoading(true);
    setSelectedNewSeat('');
    setChangeReason('');
    
    try {
      // Fetch all seats to show available options
      const seats = await seatAPI.getAll();
      const allAssignments = await seatAssignmentAPI.getAll();
      
      // Group assignments by seat
      const assignmentsBySeat = {};
      (allAssignments || []).forEach(a => {
        if (a.status === 'active') {
          if (!assignmentsBySeat[a.seatId]) assignmentsBySeat[a.seatId] = [];
          assignmentsBySeat[a.seatId].push(a);
        }
      });
      
      // Get ALL seats (except current) with availability status
      const allSeatsWithStatus = (seats || [])
        .filter(s => s.seatId !== seat.seatId) // Exclude current seat
        .map(s => {
          const seatAssigns = assignmentsBySeat[s.seatId] || [];
          const hasFullDay = seatAssigns.some(a => 
            a.timeSlot?.includes('24') || a.timeSlot?.toLowerCase().includes('full')
          );
          
          const totalHours = seatAssigns.reduce((sum, a) => {
            // Try to extract hours from format like "(16hr)" or "(8hr)"
            const hrMatch = a.timeSlot?.match(/\((\d+)hr\)/i);
            if (hrMatch) return sum + parseInt(hrMatch[1]);
            
            // Fallback: calculate from time range like "07:00-23:00"
            const timeMatch = a.timeSlot?.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
            if (timeMatch) {
              const startHour = parseInt(timeMatch[1]);
              const endHour = parseInt(timeMatch[3]);
              const hours = endHour > startHour ? endHour - startHour : (24 - startHour + endHour);
              return sum + hours;
            }
            return sum + 8; // Default
          }, 0);
          
          const isAvailable = !hasFullDay && totalHours < 16;
          const occupiedBy = seatAssigns.map(a => a.studentName).filter(Boolean);
          
          return {
            ...s,
            isAvailable,
            isOccupied: !isAvailable,
            occupiedBy: occupiedBy.length > 0 ? occupiedBy.join(', ') : null,
            totalHoursBooked: totalHours
          };
        })
        // Sort: available first, then occupied
        .sort((a, b) => {
          if (a.isAvailable && !b.isAvailable) return -1;
          if (!a.isAvailable && b.isAvailable) return 1;
          return 0;
        });
      
      setAvailableSeatsForChange(allSeatsWithStatus);
    } catch (error) {
      console.error('Failed to fetch seats:', error);
      setAvailableSeatsForChange([]);
    } finally {
      setSeatsForChangeLoading(false);
    }
  };

  // Submit change seat request
  const handleSubmitChangeSeatRequest = async () => {
    if (!changeSeatAssignment) return;
    
    setChangeSeatLoading(true);
    try {
      // Check if selected seat is occupied
      const selectedSeatInfo = availableSeatsForChange.find(s => s.seatId === selectedNewSeat);
      const isOccupied = selectedSeatInfo?.isOccupied;
      
      // Create a reminder of type 'change_seat'
      const reminderData = {
        type: 'change_seat',
        title: 'Seat Change Request',
        studentName: changeSeatAssignment.studentName || 'Unknown Student',
        studentId: changeSeatAssignment.studentId || changeSeatAssignment.studentRollNo,
        details: `Request to change from ${seat.seatId} to ${selectedNewSeat || 'any available seat'}${isOccupied ? ' (currently occupied)' : ''}`,
        status: isOccupied ? 'Processing' : 'Pending',
        currentSeat: seat.seatId,
        desiredSeat: selectedNewSeat || null,
        currentSlot: changeSeatAssignment.timeSlot,
        reason: changeReason || 'No reason provided'
      };
      
      await reminderAPI.create(reminderData);
      
      const statusMsg = isOccupied 
        ? 'Request is in Processing status (seat currently occupied)' 
        : 'Request submitted for approval';
      alert(`Change seat request submitted for ${changeSeatAssignment.studentName}!\n${statusMsg}`);
      setShowChangeSeatModal(false);
      setChangeSeatAssignment(null);
      setSelectedNewSeat('');
      setChangeReason('');
    } catch (error) {
      console.error('Failed to create change seat request:', error);
      alert('Failed to submit request. Please try again.');
    } finally {
      setChangeSeatLoading(false);
    }
  };

  if (!isOpen || !seat) return null;

  return ReactDOM.createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" data-testid="seat-details-modal">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden animate-fade-in">
        {/* Header */}
        <div className={cn(
          "p-6 text-white",
          isReserved 
            ? "bg-gradient-to-r from-violet-600 to-purple-600" 
            : assignments?.length > 0 
              ? "bg-gradient-to-r from-amber-500 to-orange-500"
              : "bg-gradient-to-r from-emerald-500 to-green-500"
        )}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center">
                <Armchair className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-2xl font-bold">SEAT {seat.seatId}</h2>
                <p className="text-white/80 text-sm">
                  {seat.room || 'Hall'} • {seat.floor || 'Ground Floor'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {isReserved && (
                <div className="flex items-center gap-2 bg-white/20 px-4 py-2 rounded-full">
                  <Shield className="w-5 h-5" />
                  <span className="font-medium">Reserved (24hr)</span>
                </div>
              )}
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                className="text-white hover:bg-white/20 rounded-xl"
              >
                <X className="w-6 h-6" />
              </Button>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200">
          <button
            onClick={() => setActiveTab('details')}
            className={cn(
              "flex-1 py-4 text-sm font-medium transition-colors",
              activeTab === 'details' 
                ? "text-emerald-600 border-b-2 border-emerald-600" 
                : "text-gray-500 hover:text-gray-700"
            )}
          >
            Current Assignments
          </button>
          <button
            onClick={() => setActiveTab('assign')}
            className={cn(
              "flex-1 py-4 text-sm font-medium transition-colors",
              activeTab === 'assign' 
                ? "text-emerald-600 border-b-2 border-emerald-600" 
                : "text-gray-500 hover:text-gray-700"
            )}
            disabled={isReserved}
          >
            Assign New Student
          </button>
          <button
            onClick={() => setActiveTab('waitlist')}
            className={cn(
              "flex-1 py-4 text-sm font-medium transition-colors",
              activeTab === 'waitlist' 
                ? "text-violet-600 border-b-2 border-violet-600" 
                : "text-gray-500 hover:text-gray-700"
            )}
          >
            <ListPlus className="w-4 h-4 inline mr-1" />
            Waitlist
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {activeTab === 'details' ? (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">
                Students Assigned to This Seat
              </h3>
              
              {assignments && assignments.length > 0 ? (
                <div className="space-y-3">
                  {assignments.map((assignment, idx) => (
                    <div
                      key={assignment.id || idx}
                      className="bg-gray-50 rounded-2xl p-4 border border-gray-200 hover:border-gray-300 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-amber-100 text-amber-700 border border-amber-200">
                            <Clock className="w-6 h-6" />
                          </div>
                          <div>
                            <p className="font-semibold text-gray-900">{assignment.studentName || 'Unknown Student'}</p>
                            <div className="flex items-center gap-3 text-sm text-gray-500">
                              <span className="flex items-center gap-1">
                                <User className="w-3 h-3" />
                                Roll: {assignment.studentRollNo || '---'}
                              </span>
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {assignment.timeSlot || 'N/A'}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenChangeSeatModal(assignment)}
                            className="text-blue-500 hover:text-blue-700 hover:bg-blue-50 rounded-xl gap-1"
                            title="Request Seat Change"
                            data-testid={`change-seat-${assignment.id}`}
                          >
                            <ArrowRightLeft className="w-4 h-4" />
                            <span className="text-xs hidden sm:inline">Change</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleRemove(assignment.id)}
                            disabled={removing === assignment.id}
                            className="text-red-500 hover:text-red-700 hover:bg-red-50 rounded-xl"
                          >
                            {removing === assignment.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12 bg-gray-50 rounded-2xl">
                  <Armchair className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500 font-medium">No students assigned</p>
                  <p className="text-sm text-gray-400 mt-1">Click "Assign New Student" to add</p>
                </div>
              )}

              {/* Operational Hours Info */}
              <div className="mt-6 p-4 bg-blue-50 rounded-xl border border-blue-200">
                <div className="flex items-center gap-3">
                  <Info className="w-5 h-5 text-blue-600" />
                  <div>
                    <p className="text-sm font-medium text-blue-800">Operational Hours</p>
                    <p className="text-xs text-blue-600">
                      {formatTimeDisplay(operationalStart)} - {formatTimeDisplay(operationalEnd)}
                    </p>
                  </div>
                </div>
              </div>
              
              {/* Quick Booking Suggestions Panel */}
              {showSuggestions && suggestedStudents.length > 0 && (
                <div className="mt-6 bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-4 animate-fade-in">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-amber-500 rounded-xl flex items-center justify-center">
                        <UserPlus className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-amber-800">Quick Booking</h4>
                        <p className="text-xs text-amber-600">
                          Slot freed: {freedSlot ? `${formatTimeDisplay(freedSlot.split('-')[0] || '')} - ${formatTimeDisplay(freedSlot.split('-')[1] || '')}` : 'Available'}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setShowSuggestions(false)}
                      className="text-amber-600 hover:bg-amber-100 rounded-lg h-8 w-8"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                  
                  <p className="text-xs text-amber-700 mb-3">
                    These students might be interested in this time slot:
                  </p>
                  
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {suggestedStudents.slice(0, 5).map((student, idx) => (
                      <div
                        key={student.studentId}
                        className="bg-white rounded-xl p-3 border border-amber-200 hover:border-amber-400 transition-all"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={cn(
                              "w-9 h-9 rounded-lg flex items-center justify-center text-white text-sm font-bold",
                              idx === 0 ? "bg-amber-500" : "bg-gray-400"
                            )}>
                              {idx + 1}
                            </div>
                            <div>
                              <p className="font-medium text-gray-900 text-sm">{student.name}</p>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs text-gray-500">Roll: {student.rollNo}</span>
                                {student.isOnWaitlist && (
                                  <span className="text-xs bg-violet-100 text-violet-700 px-1.5 py-0.5 rounded">
                                    <Bell className="w-3 h-3 inline mr-0.5" />
                                    Waitlist
                                  </span>
                                )}
                              </div>
                              {student.reasons?.length > 0 && (
                                <p className="text-xs text-amber-600 mt-1">
                                  {student.reasons[0]}
                                </p>
                              )}
                            </div>
                          </div>
                          <Button
                            size="sm"
                            onClick={() => handleQuickAssign(student)}
                            disabled={loading}
                            className="bg-amber-500 hover:bg-amber-600 text-white rounded-lg h-8 px-3"
                          >
                            {loading ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <>
                                <Check className="w-4 h-4 mr-1" />
                                Assign
                              </>
                            )}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                  
                  {suggestedStudents.length > 5 && (
                    <p className="text-xs text-amber-600 text-center mt-2">
                      +{suggestedStudents.length - 5} more potential matches
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : activeTab === 'assign' ? (
            <div className="space-y-6">
              {isReserved ? (
                <div className="text-center py-12 bg-red-50 rounded-2xl">
                  <Shield className="w-12 h-12 text-red-300 mx-auto mb-3" />
                  <p className="text-red-600 font-medium">This seat is reserved (24hr)</p>
                  <p className="text-sm text-red-400 mt-1">Remove the existing reservation to add new assignments</p>
                </div>
              ) : (
                <>
                  {/* Student Selection - ALWAYS SHOW FIRST */}
                  <div className="relative">
                    <Label className="text-sm font-medium text-gray-700 mb-2 block">
                      1. Select Student
                    </Label>
                    <div className="relative">
                      <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <Input
                        value={studentSearch}
                        onChange={(e) => {
                          setStudentSearch(e.target.value);
                          setSelectedStudent(null);
                          setSelectedSlot('');
                          setShowDropdown(true);
                        }}
                        onFocus={() => setShowDropdown(true)}
                        placeholder="Search by name, roll number, or phone..."
                        className="pl-12 pr-10 h-12 rounded-xl"
                      />
                      <ChevronDown className={cn(
                        "absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 transition-transform",
                        showDropdown && "rotate-180"
                      )} />
                    </div>
                    
                    {/* Student Dropdown */}
                    {showDropdown && filteredStudents.length > 0 && !selectedStudent && (
                      <div className="absolute z-50 w-full mt-2 bg-white border border-gray-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                        {filteredStudents.map(student => (
                          <button
                            key={student.id}
                            onClick={() => {
                              setSelectedStudent(student);
                              setStudentSearch(student.name);
                              setShowDropdown(false);
                            }}
                            className="w-full px-4 py-3 text-left hover:bg-gray-50 flex items-center justify-between border-b border-gray-100 last:border-0"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-700 font-bold">
                                {student.name?.charAt(0)}
                              </div>
                              <div>
                                <p className="font-medium text-gray-900">{student.name}</p>
                                <p className="text-xs text-gray-500">Roll: {student.rollNo} • {student.phone}</p>
                              </div>
                            </div>
                            {student.preferredTimeSlot && (
                              <Badge className="bg-blue-100 text-blue-700 text-xs">
                                {student.preferredTimeSlot}
                              </Badge>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Selected Student Info */}
                  {selectedStudent && (
                    <div className="bg-gradient-to-r from-emerald-50 to-green-50 border border-emerald-200 rounded-xl p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 bg-emerald-500 rounded-xl flex items-center justify-center text-white font-bold text-lg">
                            {selectedStudent.name?.charAt(0)}
                          </div>
                          <div>
                            <p className="font-semibold text-gray-900">{selectedStudent.name}</p>
                            <p className="text-sm text-gray-600">Roll: {selectedStudent.rollNo}</p>
                          </div>
                        </div>
                        {recommendations?.preferences?.learned && (
                          <div className="text-right">
                            <p className="text-xs text-emerald-600 font-medium">
                              {recommendations.preferences.learned.bookingCount || 0} past bookings
                            </p>
                            {recommendations.preferences.learned.avgStartTime && (
                              <p className="text-xs text-gray-500">
                                Usually starts at {recommendations.preferences.learned.avgStartTime}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Time Slot Selection - SHOW AFTER STUDENT SELECTED */}
                  {selectedStudent && (
                    <>
                      {displaySlots.length === 0 && (
                        <div className="text-center py-8 bg-red-50 rounded-2xl">
                          <Clock className="w-10 h-10 text-red-300 mx-auto mb-2" />
                          <p className="text-red-600 font-medium">No available time slots</p>
                          <p className="text-sm text-red-400 mt-1">All operational hours are booked for this seat</p>
                        </div>
                      )}
                    </>
                  )}

                  {/* Smart Time Slot Selection - SECOND */}
                  {selectedStudent && displaySlots.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <Label className="text-sm font-medium text-gray-700">
                          2. Select Time Slot
                        </Label>
                        <div className="flex items-center gap-2">
                          {loadingRecommendations && slotEntryMode === 'smart' && (
                            <span className="text-xs text-amber-600 flex items-center gap-1">
                              <Loader2 className="w-3 h-3 animate-spin" />
                              Getting recommendations...
                            </span>
                          )}
                          {recommendations && !loadingRecommendations && slotEntryMode === 'smart' && (
                            <span className="text-xs text-emerald-600 flex items-center gap-1">
                              <Sparkles className="w-3 h-3" />
                              Smart suggestions ready
                            </span>
                          )}
                          {/* Toggle between Smart and Manual */}
                          <div className="flex bg-gray-100 rounded-lg p-0.5">
                            <button
                              onClick={() => setSlotEntryMode('smart')}
                              className={cn(
                                "px-3 py-1.5 text-xs font-medium rounded-md transition-all",
                                slotEntryMode === 'smart' 
                                  ? "bg-white text-emerald-600 shadow-sm" 
                                  : "text-gray-500 hover:text-gray-700"
                              )}
                            >
                              <Sparkles className="w-3 h-3 inline mr-1" />
                              Smart
                            </button>
                            <button
                              onClick={() => setSlotEntryMode('manual')}
                              className={cn(
                                "px-3 py-1.5 text-xs font-medium rounded-md transition-all",
                                slotEntryMode === 'manual' 
                                  ? "bg-white text-blue-600 shadow-sm" 
                                  : "text-gray-500 hover:text-gray-700"
                              )}
                            >
                              <Edit3 className="w-3 h-3 inline mr-1" />
                              Manual
                            </button>
                          </div>
                        </div>
                      </div>
                      
                      {/* Manual Time Slot Entry */}
                      {slotEntryMode === 'manual' ? (
                        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-4">
                          <div className="flex items-start gap-3">
                            <Edit3 className="w-5 h-5 text-blue-600 mt-0.5" />
                            <div>
                              <p className="text-sm font-medium text-blue-800">Manual Time Entry</p>
                              <p className="text-xs text-blue-600 mt-1">
                                Enter custom start time and duration for the booking
                              </p>
                            </div>
                          </div>
                          
                          <div className="grid grid-cols-3 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-gray-700 mb-1.5">Start Time</label>
                              <Input
                                type="time"
                                value={manualStartTime}
                                onChange={(e) => setManualStartTime(e.target.value)}
                                className="h-10"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-gray-700 mb-1.5">Duration (hrs)</label>
                              <Select value={manualDuration} onValueChange={setManualDuration}>
                                <SelectTrigger className="h-10">
                                  <SelectValue placeholder="Select" />
                                </SelectTrigger>
                                <SelectContent>
                                  {timeSlotSettings.durations.map(d => (
                                    <SelectItem key={d} value={d.toString()}>
                                      {d} hours {d === 24 ? '(Full Day)' : ''}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-gray-700 mb-1.5">End Time</label>
                              <Input
                                type="time"
                                value={manualEndTime}
                                onChange={(e) => setManualEndTime(e.target.value)}
                                className="h-10 bg-gray-50"
                              />
                            </div>
                          </div>
                          
                          {manualStartTime && manualEndTime && (
                            <div className="flex items-center justify-center gap-2 pt-2 border-t border-blue-200">
                              <Clock className="w-4 h-4 text-blue-500" />
                              <span className="text-sm font-medium text-blue-700">
                                {formatTimeDisplay(manualStartTime)} - {formatTimeDisplay(manualEndTime)}
                              </span>
                              {parseInt(manualDuration) === 24 && (
                                <Badge className="bg-violet-500 text-white text-xs ml-2">
                                  <Shield className="w-3 h-3 mr-1" />
                                  Reserved
                                </Badge>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <>
                          {/* Slot Cards with Recommendations */}
                          <div className="space-y-2 max-h-64 overflow-y-auto">
                            {displaySlots.slice(0, 15).map((slot, idx) => (
                              <button
                                key={slot.id}
                                onClick={() => setSelectedSlot(slot.value)}
                                className={cn(
                                  "w-full p-3 rounded-xl border-2 text-left transition-all",
                                  selectedSlot === slot.value
                                    ? "border-emerald-500 bg-emerald-50"
                                    : slot.badge === 'TOP PICK'
                                      ? "border-amber-300 bg-gradient-to-r from-amber-50 to-orange-50 hover:border-amber-400"
                                      : slot.isRecommended
                                        ? "border-blue-200 bg-blue-50 hover:border-blue-300"
                                        : "border-gray-200 bg-white hover:border-gray-300"
                                )}
                              >
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-3">
                                    <div className={cn(
                                      "w-10 h-10 rounded-lg flex items-center justify-center",
                                      slot.badge === 'TOP PICK' ? "bg-amber-500 text-white" :
                                      slot.isRecommended ? "bg-blue-500 text-white" :
                                      "bg-gray-100 text-gray-600"
                                    )}>
                                      {slot.badge === 'TOP PICK' ? <Zap className="w-5 h-5" /> :
                                       slot.isRecommended ? <Sparkles className="w-5 h-5" /> :
                                       <Clock className="w-5 h-5" />}
                                    </div>
                                    <div>
                                      <p className="font-medium text-gray-900">{slot.label}</p>
                                      {slot.reasons?.length > 0 && (
                                        <p className="text-xs text-gray-500 mt-0.5">
                                          {slot.reasons[0]}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {slot.badge && (
                                      <Badge className={cn(
                                        "text-xs",
                                        slot.badge === 'TOP PICK' ? "bg-amber-500 text-white" :
                                        slot.badge === 'RECOMMENDED' ? "bg-blue-500 text-white" :
                                        "bg-gray-200 text-gray-700"
                                      )}>
                                        {slot.badge === 'TOP PICK' && <Star className="w-3 h-3 mr-1 fill-white" />}
                                        {slot.badge}
                                      </Badge>
                                    )}
                                    {slot.isReserved && (
                                      <Shield className="w-4 h-4 text-violet-500" />
                                    )}
                                    {selectedSlot === slot.value && (
                                      <Check className="w-5 h-5 text-emerald-600" />
                                    )}
                                  </div>
                                </div>
                              </button>
                            ))}
                          </div>
                          
                          {displaySlots.length > 15 && (
                            <p className="text-xs text-gray-500 text-center mt-2">
                              Showing top 15 slots. {displaySlots.length - 15} more available.
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {/* Reserved Note */}
                  {selectedSlot && displaySlots.find(s => s.value === selectedSlot)?.isReserved && (
                    <div className="bg-violet-50 border border-violet-200 rounded-xl p-4 flex items-start gap-3">
                      <Shield className="w-5 h-5 text-violet-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-violet-800">24 Hour Reservation</p>
                        <p className="text-xs text-violet-600 mt-1">
                          This will mark the seat as Reserved. No other students can be assigned.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Assign Button - Sticky */}
                  <div className="sticky bottom-0 pt-4 bg-white">
                    <Button
                      onClick={handleAssign}
                      disabled={
                        !selectedStudent || 
                        loading || 
                        (slotEntryMode === 'smart' && !selectedSlot) ||
                        (slotEntryMode === 'manual' && (!manualStartTime || !manualEndTime))
                      }
                      className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl"
                      data-testid="assign-student-btn"
                    >
                      {loading ? (
                        <Loader2 className="w-5 h-5 animate-spin mr-2" />
                      ) : (
                        <Check className="w-5 h-5 mr-2" />
                      )}
                      Assign Student to Seat
                    </Button>
                  </div>
                </>
              )}
            </div>
          ) : activeTab === 'waitlist' ? (
            <WaitlistTab 
              seat={seat} 
              timeSlotSettings={timeSlotSettings}
              onAssign={onAssign}
              refreshData={refreshData}
            />
          ) : null}
        </div>

        {/* Footer */}
        <div className="p-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
          <p className="text-xs text-gray-500">
            Operational: {formatTimeDisplay(operationalStart)} - {formatTimeDisplay(operationalEnd)}
          </p>
          <Button variant="outline" onClick={onClose} className="rounded-xl">
            Close
          </Button>
        </div>
      </div>

      {/* Change Seat Request Modal */}
      {showChangeSeatModal && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-fade-in">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-blue-500 to-indigo-500 p-6 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                    <ArrowRightLeft className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold">Request Seat Change</h2>
                    <p className="text-white/80 text-sm">
                      {changeSeatAssignment?.studentName}
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setShowChangeSeatModal(false);
                    setChangeSeatAssignment(null);
                    setSelectedNewSeat('');
                    setChangeReason('');
                  }}
                  className="text-white hover:bg-white/20 rounded-xl"
                >
                  <X className="w-6 h-6" />
                </Button>
              </div>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-4">
              {/* Current Seat Info */}
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">Current Assignment</p>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-amber-100 text-amber-700 rounded-lg flex items-center justify-center">
                    <Armchair className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">Seat {seat?.seatId}</p>
                    <p className="text-sm text-gray-500">
                      Time: {changeSeatAssignment?.timeSlot || 'N/A'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Desired Seat Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Desired Seat
                </label>
                {seatsForChangeLoading ? (
                  <div className="flex items-center justify-center py-6">
                    <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
                    <span className="ml-2 text-gray-500 text-sm">Loading seats...</span>
                  </div>
                ) : (
                  <Select value={selectedNewSeat} onValueChange={setSelectedNewSeat}>
                    <SelectTrigger className="h-12">
                      <SelectValue placeholder="Select a seat" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableSeatsForChange.map(s => (
                        <SelectItem key={s.id} value={s.seatId}>
                          <div className="flex items-center gap-2">
                            <Armchair className={cn("w-4 h-4", s.isAvailable ? "text-emerald-500" : "text-orange-500")} />
                            <span className="font-medium">{s.seatId}</span>
                            <span className="text-gray-400">•</span>
                            <span className="text-gray-500">{s.room || 'Hall'}</span>
                            {s.isOccupied && (
                              <Badge className="bg-orange-100 text-orange-700 text-xs ml-1">
                                Occupied
                              </Badge>
                            )}
                            {s.isAvailable && (
                              <Badge className="bg-emerald-100 text-emerald-700 text-xs ml-1">
                                Available
                              </Badge>
                            )}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <p className="text-xs text-gray-400 mt-1">
                  {availableSeatsForChange.filter(s => s.isAvailable).length} available, {availableSeatsForChange.filter(s => s.isOccupied).length} occupied
                </p>
              </div>

              {/* Selected Seat Status Warning */}
              {selectedNewSeat && availableSeatsForChange.find(s => s.seatId === selectedNewSeat)?.isOccupied && (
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

              {/* Reason for Change */}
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

              {/* Info Note */}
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

            {/* Modal Footer */}
            <div className="p-4 bg-gray-50 border-t border-gray-200 flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setShowChangeSeatModal(false);
                  setChangeSeatAssignment(null);
                  setSelectedNewSeat('');
                  setChangeReason('');
                }}
              >
                Cancel
              </Button>
              <Button
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                onClick={handleSubmitChangeSeatRequest}
                disabled={changeSeatLoading}
                data-testid="submit-change-request-btn"
              >
                {changeSeatLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <MessageSquare className="w-4 h-4 mr-2" />
                    Submit Request
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
});

// Hall Layout Image Modal - Simple image viewer for uploaded hall layouts
const HallLayoutImageModal = memo(function HallLayoutImageModal({ 
  isOpen, 
  onClose, 
  halls 
}) {
  const [selectedHall, setSelectedHall] = useState(null);
  
  // Set first hall with image as default when modal opens
  useEffect(() => {
    if (isOpen && halls.length > 0) {
      const hallWithImage = halls.find(h => h.floorPlanImage);
      setSelectedHall(hallWithImage?.id || halls[0]?.id);
    }
  }, [isOpen, halls]);
  
  const selectedHallData = useMemo(() => {
    return halls.find(h => h.id === selectedHall);
  }, [selectedHall, halls]);
  
  const hallsWithImages = useMemo(() => {
    return halls.filter(h => h.floorPlanImage);
  }, [halls]);

  if (!isOpen) return null;

  return ReactDOM.createPortal(
    <div 
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" 
      data-testid="hall-layout-image-modal"
      onClick={onClose}
    >
      <div 
        className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-5 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                <Image className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold">Hall Layout</h2>
                <p className="text-white/80 text-sm">View uploaded floor plan images</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="text-white hover:bg-white/20 rounded-xl"
              data-testid="close-hall-layout-modal"
            >
              <X className="w-6 h-6" />
            </Button>
          </div>
        </div>

        {/* Hall Selection Tabs */}
        {halls.length > 1 && (
          <div className="flex items-center gap-2 p-4 border-b border-gray-100 flex-wrap bg-gray-50">
            {halls.map((hall) => (
              <button
                key={hall.id}
                onClick={() => setSelectedHall(hall.id)}
                className={cn(
                  "px-4 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-2",
                  selectedHall === hall.id
                    ? "bg-indigo-600 text-white shadow-lg"
                    : hall.floorPlanImage 
                      ? "bg-white text-gray-700 hover:bg-gray-100 border border-gray-200"
                      : "bg-gray-100 text-gray-400 cursor-not-allowed"
                )}
                disabled={!hall.floorPlanImage}
                data-testid={`hall-tab-${hall.id}`}
              >
                <Building2 className="w-4 h-4" />
                {hall.name}
                {!hall.floorPlanImage && (
                  <span className="text-xs text-gray-400">(No image)</span>
                )}
              </button>
            ))}
          </div>
        )}

        {/* Image Display Area */}
        <div className="p-6">
          {hallsWithImages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-gray-500">
              <Image className="w-20 h-20 mb-4 text-gray-300" />
              <p className="text-lg font-medium">No Hall Layout Images</p>
              <p className="text-sm text-gray-400 mt-1">
                Upload floor plan images in Settings → Seat Setup → Hall Management
              </p>
            </div>
          ) : selectedHallData?.floorPlanImage ? (
            <div className="space-y-4">
              {/* Hall Info */}
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">{selectedHallData.name}</h3>
                  <p className="text-sm text-gray-500">{selectedHallData.floor} • {selectedHallData.totalSeats} seats</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.open(`${process.env.REACT_APP_BACKEND_URL}${selectedHallData.floorPlanImage}`, '_blank')}
                  className="gap-2"
                  data-testid="open-image-fullscreen"
                >
                  <Zap className="w-4 h-4" />
                  Open Full Size
                </Button>
              </div>
              
              {/* Image Container */}
              <div className="relative rounded-xl overflow-hidden border border-gray-200 bg-gray-50">
                <img
                  src={`${process.env.REACT_APP_BACKEND_URL}${selectedHallData.floorPlanImage}`}
                  alt={`${selectedHallData.name} floor layout`}
                  className="w-full h-auto max-h-[60vh] object-contain"
                  data-testid="hall-layout-image"
                />
              </div>
              
              {/* Grid Info if available */}
              {(selectedHallData.gridRows || selectedHallData.gridCols) && (
                <div className="flex items-center gap-2 text-sm text-gray-500">
                  <Grid3X3 className="w-4 h-4" />
                  <span>Grid Configuration: {selectedHallData.gridRows || '-'} rows × {selectedHallData.gridCols || '-'} columns</span>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-gray-500">
              <Image className="w-16 h-16 mb-4 text-gray-300" />
              <p className="text-lg font-medium">No Image Uploaded</p>
              <p className="text-sm text-gray-400 mt-1">
                This hall doesn't have a floor plan image yet
              </p>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
});

// Seat Map Modal Component - Visual Seat Layout View
const SeatMapModal = memo(function SeatMapModal({ 
  isOpen, 
  onClose, 
  seats, 
  assignments, 
  halls,
  onSeatClick,
  timeSlotSettings 
}) {
  const [selectedHall, setSelectedHall] = useState('all');
  const [viewMode, setViewMode] = useState('floorplan'); // 'floorplan', 'grid', or 'list'
  
  const { operationalStart, operationalEnd } = timeSlotSettings;
  
  // Get selected hall data
  const selectedHallData = useMemo(() => {
    if (selectedHall === 'all') return null;
    return halls.find(h => h.id === selectedHall);
  }, [selectedHall, halls]);
  
  // Calculate seat status
  const getSeatStatus = useCallback((seatId) => {
    const seatAssigns = assignments[seatId] || [];
    
    if (seatAssigns.length === 0) return 'available';
    
    // Check for reserved (24hr)
    const isReserved = seatAssigns.some(a => {
      const duration = parseTimeSlotDuration(a.timeSlot);
      return duration >= 23;
    });
    if (isReserved) return 'reserved';
    
    // Calculate total booked hours
    const totalBooked = seatAssigns.reduce((total, a) => {
      return total + parseTimeSlotDuration(a.timeSlot);
    }, 0);
    
    // Get operational hours
    const startMins = timeToMinutes(operationalStart);
    let endMins = timeToMinutes(operationalEnd);
    if (endMins <= startMins) endMins += 24 * 60;
    const operationalHours = (endMins - startMins) / 60;
    
    if (totalBooked >= operationalHours - 1) return 'full';
    return 'partial';
  }, [assignments, operationalStart, operationalEnd]);
  
  // Filter seats by hall
  const filteredSeats = useMemo(() => {
    if (selectedHall === 'all') return seats;
    return seats.filter(s => s.hallId === selectedHall);
  }, [seats, selectedHall]);
  
  // Group seats by row (using seat number pattern or hall)
  const seatsByRow = useMemo(() => {
    const rows = {};
    filteredSeats.forEach(seat => {
      // Try to extract row from seatId (e.g., "A1" -> "A", "1" -> "1")
      const rowMatch = seat.seatId?.match(/^([A-Za-z]+)/);
      const row = rowMatch ? rowMatch[1] : seat.hallId || 'Main';
      if (!rows[row]) rows[row] = [];
      rows[row].push(seat);
    });
    
    // Sort seats within each row
    Object.keys(rows).forEach(row => {
      rows[row].sort((a, b) => {
        const numA = parseInt(a.seatId?.replace(/\D/g, '') || '0');
        const numB = parseInt(b.seatId?.replace(/\D/g, '') || '0');
        return numA - numB;
      });
    });
    
    return rows;
  }, [filteredSeats]);
  
  // Calculate stats
  const stats = useMemo(() => {
    let available = 0, partial = 0, full = 0, reserved = 0;
    filteredSeats.forEach(seat => {
      const status = getSeatStatus(seat.seatId);
      if (status === 'available') available++;
      else if (status === 'partial') partial++;
      else if (status === 'full') full++;
      else if (status === 'reserved') reserved++;
    });
    return { available, partial, full, reserved, total: filteredSeats.length };
  }, [filteredSeats, getSeatStatus]);
  
  // Status color mapping
  const getStatusColor = (status) => {
    switch (status) {
      case 'available': return 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-emerald-200';
      case 'partial': return 'bg-amber-500 hover:bg-amber-600 text-white shadow-amber-200';
      case 'full': return 'bg-rose-500 hover:bg-rose-600 text-white shadow-rose-200';
      case 'reserved': return 'bg-violet-500 hover:bg-violet-600 text-white shadow-violet-200';
      default: return 'bg-gray-300 text-gray-700';
    }
  };
  
  const getStatusBorder = (status) => {
    switch (status) {
      case 'available': return 'border-emerald-300';
      case 'partial': return 'border-amber-300';
      case 'full': return 'border-rose-300';
      case 'reserved': return 'border-violet-300';
      default: return 'border-gray-300';
    }
  };

  if (!isOpen) return null;

  return ReactDOM.createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" data-testid="seat-map-modal">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden animate-fade-in">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-blue-600 p-6 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center">
                <Map className="w-7 h-7" />
              </div>
              <div>
                <h2 className="text-2xl font-bold">Seat Mapping</h2>
                <p className="text-white/80 text-sm">Visual layout of all seats</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {/* View Toggle */}
              <div className="flex bg-white/20 rounded-xl p-1">
                <button
                  onClick={() => setViewMode('floorplan')}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-sm font-medium transition-all",
                    viewMode === 'floorplan' ? "bg-white text-indigo-600" : "text-white/80 hover:text-white"
                  )}
                  title="Floor Plan View"
                >
                  <Image className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('grid')}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-sm font-medium transition-all",
                    viewMode === 'grid' ? "bg-white text-indigo-600" : "text-white/80 hover:text-white"
                  )}
                  title="Grid View"
                >
                  <Grid3X3 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-sm font-medium transition-all",
                    viewMode === 'list' ? "bg-white text-indigo-600" : "text-white/80 hover:text-white"
                  )}
                  title="List View"
                >
                  <Armchair className="w-4 h-4" />
                </button>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                className="text-white hover:bg-white/20 rounded-xl"
              >
                <X className="w-6 h-6" />
              </Button>
            </div>
          </div>
        </div>

        {/* Controls & Legend */}
        <div className="p-4 bg-slate-50 border-b border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {/* Hall Filter */}
            <div className="flex items-center gap-3">
              <Label className="text-sm font-medium text-slate-600">Hall:</Label>
              <Select value={selectedHall} onValueChange={setSelectedHall}>
                <SelectTrigger className="w-40 h-9 rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Halls</SelectItem>
                  {halls.map(hall => (
                    <SelectItem key={hall.id} value={hall.id}>
                      {hall.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            {/* Legend */}
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-emerald-500"></div>
                <span className="text-xs text-slate-600">Available ({stats.available})</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-amber-500"></div>
                <span className="text-xs text-slate-600">Partial ({stats.partial})</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-rose-500"></div>
                <span className="text-xs text-slate-600">Full ({stats.full})</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-violet-500"></div>
                <span className="text-xs text-slate-600">Reserved ({stats.reserved})</span>
              </div>
            </div>
          </div>
        </div>

        {/* Seat Map Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {filteredSeats.length === 0 ? (
            <div className="text-center py-16">
              <Armchair className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 font-medium">No seats found</p>
              <p className="text-sm text-slate-400 mt-1">Try selecting a different hall</p>
            </div>
          ) : viewMode === 'floorplan' ? (
            /* Floor Plan View - Image with Grid Overlay */
            <div className="space-y-4">
              {selectedHall === 'all' ? (
                <div className="text-center py-8 bg-slate-50 rounded-xl">
                  <Image className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-600 font-medium">Select a specific hall</p>
                  <p className="text-sm text-slate-400 mt-1">Choose a hall from the dropdown to view its floor plan</p>
                </div>
              ) : selectedHallData?.floorPlanImage ? (
                <div className="relative">
                  {/* Floor Plan Image */}
                  <img
                    src={`${process.env.REACT_APP_BACKEND_URL}${selectedHallData.floorPlanImage}`}
                    alt={`${selectedHallData.name} floor plan`}
                    className="w-full rounded-xl border border-slate-200"
                  />
                  {/* Seat Grid Overlay */}
                  <div 
                    className="absolute inset-0 p-2"
                    style={{
                      display: 'grid',
                      gridTemplateRows: `repeat(${selectedHallData.gridRows || 5}, 1fr)`,
                      gridTemplateColumns: `repeat(${selectedHallData.gridCols || 6}, 1fr)`,
                      gap: '4px'
                    }}
                  >
                    {filteredSeats.slice(0, (selectedHallData.gridRows || 5) * (selectedHallData.gridCols || 6)).map((seat, idx) => {
                      const status = getSeatStatus(seat.seatId);
                      const seatAssigns = assignments[seat.seatId] || [];
                      
                      return (
                        <button
                          key={seat.seatId}
                          onClick={() => onSeatClick(seat, seatAssigns)}
                          className={cn(
                            "rounded-lg flex items-center justify-center transition-all duration-200 hover:scale-105 text-white font-bold text-sm shadow-md",
                            status === 'available' && "bg-emerald-500/80 hover:bg-emerald-600",
                            status === 'partial' && "bg-amber-500/80 hover:bg-amber-600",
                            status === 'full' && "bg-rose-500/80 hover:bg-rose-600",
                            status === 'reserved' && "bg-violet-500/80 hover:bg-violet-600"
                          )}
                          data-testid={`floorplan-seat-${seat.seatId}`}
                          title={`Seat ${seat.seatId} - ${status}`}
                        >
                          {seat.seatId.replace(/^[A-Za-z]+-?/, '')}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 bg-slate-50 rounded-xl border-2 border-dashed border-slate-200">
                  <Image className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-600 font-medium mb-2">No floor plan uploaded</p>
                  <p className="text-sm text-slate-400 mb-4">Upload a floor plan image in Settings → Seat Setup</p>
                  <p className="text-xs text-slate-400">
                    Go to <span className="font-medium">Settings → Seat Setup → {selectedHallData?.name || 'Your Hall'}</span> to upload
                  </p>
                </div>
              )}
            </div>
          ) : viewMode === 'grid' ? (
            /* Grid View - Visual Map */
            <div className="space-y-8">
              {Object.entries(seatsByRow).map(([row, rowSeats]) => (
                <div key={row} className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-slate-200 rounded-xl flex items-center justify-center">
                      <span className="font-bold text-slate-600">{row}</span>
                    </div>
                    <div className="h-px flex-1 bg-slate-200"></div>
                    <span className="text-xs text-slate-400">{rowSeats.length} seats</span>
                  </div>
                  <div className="flex flex-wrap gap-3 pl-13">
                    {rowSeats.map(seat => {
                      const status = getSeatStatus(seat.seatId);
                      const seatAssigns = assignments[seat.seatId] || [];
                      
                      return (
                        <button
                          key={seat.seatId}
                          onClick={() => onSeatClick(seat, seatAssigns)}
                          className={cn(
                            "relative w-16 h-16 rounded-xl flex flex-col items-center justify-center transition-all duration-200 shadow-sm hover:shadow-md hover:scale-105",
                            getStatusColor(status)
                          )}
                          data-testid={`map-seat-${seat.seatId}`}
                          title={`Seat ${seat.seatId} - ${status}`}
                        >
                          <Armchair className="w-5 h-5 mb-1" />
                          <span className="text-xs font-bold">{seat.seatId}</span>
                          {status === 'reserved' && (
                            <Shield className="absolute -top-1 -right-1 w-4 h-4 text-white bg-violet-700 rounded-full p-0.5" />
                          )}
                          {seatAssigns.length > 0 && status !== 'reserved' && (
                            <span className="absolute -top-1 -right-1 w-5 h-5 bg-white text-slate-700 rounded-full text-[10px] font-bold flex items-center justify-center shadow">
                              {seatAssigns.length}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            /* List View - Detailed List */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSeats.map(seat => {
                const status = getSeatStatus(seat.seatId);
                const seatAssigns = assignments[seat.seatId] || [];
                
                return (
                  <button
                    key={seat.seatId}
                    onClick={() => onSeatClick(seat, seatAssigns)}
                    className={cn(
                      "p-4 rounded-xl border-2 text-left transition-all hover:shadow-md",
                      getStatusBorder(status),
                      "bg-white hover:bg-slate-50"
                    )}
                    data-testid={`list-seat-${seat.seatId}`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className={cn(
                          "w-10 h-10 rounded-lg flex items-center justify-center",
                          getStatusColor(status)
                        )}>
                          <Armchair className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">Seat {seat.seatId}</p>
                          <p className="text-xs text-slate-500">
                            {halls.find(h => h.id === seat.hallId)?.name || 'Main Hall'}
                          </p>
                        </div>
                      </div>
                      {status === 'reserved' && (
                        <Badge className="bg-violet-100 text-violet-700 text-xs">
                          <Shield className="w-3 h-3 mr-1" />
                          Reserved
                        </Badge>
                      )}
                    </div>
                    
                    {seatAssigns.length > 0 ? (
                      <div className="space-y-1.5 mt-3 pt-3 border-t border-slate-100">
                        {seatAssigns.slice(0, 2).map((assign, idx) => (
                          <div key={idx} className="flex items-center gap-2 text-xs text-slate-600">
                            <User className="w-3 h-3" />
                            <span className="font-medium">{assign.studentName || 'Unknown'}</span>
                            <span className="text-slate-400">•</span>
                            <Clock className="w-3 h-3" />
                            <span>{assign.timeSlot || 'N/A'}</span>
                          </div>
                        ))}
                        {seatAssigns.length > 2 && (
                          <p className="text-xs text-slate-400">+{seatAssigns.length - 2} more</p>
                        )}
                      </div>
                    ) : (
                      <div className="mt-3 pt-3 border-t border-slate-100">
                        <p className="text-xs text-emerald-600 font-medium">All slots available</p>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Stats */}
        <div className="p-4 bg-slate-50 border-t border-slate-200">
          <div className="flex items-center justify-between text-sm text-slate-600">
            <span>Total: <strong>{stats.total}</strong> seats</span>
            <span className="text-emerald-600">
              <strong>{stats.available}</strong> available now
            </span>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
});

export default function SeatManagement({ onBookSeat }) {
  const [activeHall, setActiveHall] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [seats, setSeats] = useState([]);
  const [halls, setHalls] = useState([]);
  const [assignments, setAssignments] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  
  // Time slot settings
  const [timeSlotSettings, setTimeSlotSettings] = useState({
    operationalStart: '07:00',
    operationalEnd: '23:00',
    durations: [4, 5, 6, 8, 10, 12, 24],
    preferredDuration: 8
  });
  
  // Modal state
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [selectedSeatAssignments, setSelectedSeatAssignments] = useState([]);
  const [showSeatModal, setShowSeatModal] = useState(false);
  
  // Mapping modal state
  const [showMappingModal, setShowMappingModal] = useState(false);

  // Fetch time slot settings
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const response = await api.get('/time-slot-settings');
        if (response.data) {
          setTimeSlotSettings(response.data);
        }
      } catch (err) {
        console.error('Failed to fetch time slot settings:', err);
      }
    };
    fetchSettings();
  }, []);

  const fetchData = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      
      // Fetch halls
      const hallsResponse = await api.get('/halls');
      const hallsData = hallsResponse.data || [];
      setHalls(hallsData);
      
      if (hallsData.length > 0 && !activeHall) {
        setActiveHall(hallsData[0].id);
      }
      
      // Fetch seats
      const seatsData = await seatAPI.getAll();
      setSeats(seatsData || []);
      
      // Fetch all seat assignments
      const assignmentsData = await seatAssignmentAPI.getAll();
      
      // Group assignments by seatId
      const grouped = {};
      (assignmentsData || []).forEach(a => {
        if (!grouped[a.seatId]) grouped[a.seatId] = [];
        grouped[a.seatId].push(a);
      });
      setAssignments(grouped);
      
    } catch (error) {
      console.error('Failed to fetch data:', error);
      setError('Failed to load seats');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeHall]);

  useEffect(() => {
    fetchData();
  }, []);

  // Filter seats by active hall
  const filteredSeats = useMemo(() => {
    let filtered = activeHall ? seats.filter(s => s.hallId === activeHall) : seats;
    
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(seat => {
        const seatAssignments = assignments[seat.seatId] || [];
        return (
          seat.seatId?.toString().toLowerCase().includes(query) ||
          seatAssignments.some(a => 
            a.studentName?.toLowerCase().includes(query) ||
            a.studentRollNo?.toLowerCase().includes(query)
          )
        );
      });
    }
    
    return filtered;
  }, [seats, activeHall, searchQuery, assignments]);

  // Calculate stats
  const stats = useMemo(() => {
    const { operationalStart, operationalEnd } = timeSlotSettings;
    const startMins = timeToMinutes(operationalStart);
    let endMins = timeToMinutes(operationalEnd);
    if (endMins <= startMins) endMins += 24 * 60;
    const operationalHours = (endMins - startMins) / 60;
    
    const total = seats.length;
    let available = 0;
    let partiallyOccupied = 0;
    let fullyOccupied = 0;
    let reserved = 0;

    seats.forEach(seat => {
      const seatAssignments = assignments[seat.seatId] || [];
      
      // Check if reserved (24hr)
      const isReserved = seatAssignments.some(a => {
        const duration = parseTimeSlotDuration(a.timeSlot);
        return duration >= 23;
      });
      
      if (isReserved) {
        reserved++;
      } else if (seatAssignments.length === 0) {
        available++;
      } else {
        // Calculate total booked hours
        const bookedHours = seatAssignments.reduce((total, a) => {
          return total + parseTimeSlotDuration(a.timeSlot);
        }, 0);
        
        if (bookedHours >= operationalHours - 1) {
          fullyOccupied++;
        } else {
          partiallyOccupied++;
        }
      }
    });

    return { total, available, partiallyOccupied, fullyOccupied, reserved };
  }, [seats, assignments, timeSlotSettings]);

  const handleSeatClick = (seat, seatAssignments) => {
    setSelectedSeat(seat);
    setSelectedSeatAssignments(seatAssignments);
    setShowSeatModal(true);
  };

  const handleAssignSeat = async (assignmentData) => {
    const seat = seats.find(s => s.seatId === assignmentData.seatId);
    const payload = {
      ...assignmentData,
      seatDbId: seat?.id || assignmentData.seatId,
      startDate: new Date().toISOString().split('T')[0],
      status: 'active'
    };
    await seatAssignmentAPI.create(payload);
  };

  const handleRemoveAssignment = async (assignmentId) => {
    await seatAssignmentAPI.delete(assignmentId);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4 sm:p-6 lg:p-8 page-wrapper">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4 sm:mb-6 lg:mb-8">
        <div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-slate-900">Seat Management</h1>
          <p className="text-slate-500 mt-1 text-sm sm:text-base">
            Dynamic time-slot allocation • {formatTimeDisplay(timeSlotSettings.operationalStart)} - {formatTimeDisplay(timeSlotSettings.operationalEnd)}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={() => fetchData(true)}
            disabled={refreshing}
            className="rounded-xl hidden sm:flex"
          >
            <RefreshCw className={cn("w-4 h-4", refreshing && "animate-spin")} />
          </Button>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              placeholder="Search seat or student..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 w-full sm:w-64 bg-white border-slate-200 rounded-xl"
            />
          </div>
          <Button
            variant="outline"
            onClick={() => setShowMappingModal(true)}
            className="rounded-xl gap-2 bg-gradient-to-r from-indigo-50 to-blue-50 border-indigo-200 text-indigo-700 hover:from-indigo-100 hover:to-blue-100 w-full sm:w-auto justify-center"
            data-testid="mapping-button"
          >
            <Map className="w-4 h-4" />
            Mapping
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 mb-4 sm:mb-6 lg:mb-8">
        <div className="bg-white rounded-2xl p-3 sm:p-5 shadow-sm border border-slate-200">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-slate-100 rounded-xl flex items-center justify-center">
              <Armchair className="w-5 h-5 sm:w-6 sm:h-6 text-slate-600" />
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-bold text-slate-900">{stats.total}</p>
              <p className="text-xs text-slate-500">Total Seats</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl p-3 sm:p-5 shadow-sm border border-emerald-200">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-emerald-100 rounded-xl flex items-center justify-center">
              <Check className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-600" />
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-bold text-emerald-600">{stats.available}</p>
              <p className="text-xs text-slate-500">Available</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-amber-200">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center">
              <Clock className="w-6 h-6 text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-amber-600">{stats.partiallyOccupied}</p>
              <p className="text-xs text-slate-500">Partial</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-rose-200">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-rose-100 rounded-xl flex items-center justify-center">
              <User className="w-6 h-6 text-rose-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-rose-600">{stats.fullyOccupied}</p>
              <p className="text-xs text-slate-500">Full</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-violet-200">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-violet-100 rounded-xl flex items-center justify-center">
              <Shield className="w-6 h-6 text-violet-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-violet-600">{stats.reserved}</p>
              <p className="text-xs text-slate-500">Reserved</p>
            </div>
          </div>
        </div>
      </div>

      {/* Hall Tabs & Legend */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-slate-100 flex-wrap gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            {halls.length > 0 ? (
              halls.map((hall) => (
                <button
                  key={hall.id}
                  onClick={() => setActiveHall(hall.id)}
                  className={cn(
                    "px-5 py-2.5 rounded-xl text-sm font-medium transition-all",
                    activeHall === hall.id
                      ? "bg-gradient-to-r from-emerald-500 to-green-500 text-white shadow-lg"
                      : "text-slate-600 hover:bg-slate-100"
                  )}
                >
                  <Building2 className="w-4 h-4 inline mr-2" />
                  {hall.name}
                </button>
              ))
            ) : (
              <span className="text-sm text-slate-500">No halls configured</span>
            )}
          </div>
          <div className="flex items-center gap-4 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-gradient-to-br from-emerald-400 to-green-500 rounded-md shadow-sm" />
              <span className="text-slate-600">Available</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-gradient-to-br from-amber-400 to-orange-500 rounded-md shadow-sm" />
              <span className="text-slate-600">Partial</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-gradient-to-br from-rose-500 to-red-600 rounded-md shadow-sm" />
              <span className="text-slate-600">Full</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-gradient-to-br from-violet-500 to-purple-600 rounded-md shadow-sm" />
              <span className="text-slate-600">Reserved</span>
            </div>
          </div>
        </div>

        {/* Seat Grid */}
        <div className="p-6">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-10 h-10 animate-spin text-emerald-500" />
            </div>
          ) : error ? (
            <div className="text-center py-20">
              <p className="text-slate-500">{error}</p>
            </div>
          ) : filteredSeats.length === 0 ? (
            <div className="text-center py-20">
              <Armchair className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 font-medium">No seats found</p>
              <p className="text-sm text-slate-400">Configure seats in Settings → Seat Setup</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {filteredSeats.map((seat) => (
                <SeatCard
                  key={seat.id}
                  seat={seat}
                  assignments={assignments[seat.seatId] || []}
                  onSeatClick={handleSeatClick}
                  operationalStart={timeSlotSettings.operationalStart}
                  operationalEnd={timeSlotSettings.operationalEnd}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Seat Details Modal */}
      <SeatDetailsModal
        isOpen={showSeatModal}
        onClose={() => {
          setShowSeatModal(false);
          setSelectedSeat(null);
          setSelectedSeatAssignments([]);
        }}
        seat={selectedSeat}
        assignments={selectedSeatAssignments}
        timeSlotSettings={timeSlotSettings}
        onAssign={handleAssignSeat}
        onRemoveAssignment={handleRemoveAssignment}
        refreshData={() => fetchData(true)}
      />
      
      {/* Seat Map Modal */}
      <SeatMapModal
        isOpen={showMappingModal}
        onClose={() => setShowMappingModal(false)}
        seats={seats}
        assignments={assignments}
        halls={halls}
        onSeatClick={(seat, seatAssigns) => {
          setShowMappingModal(false);
          setSelectedSeat(seat);
          setSelectedSeatAssignments(seatAssigns);
          setShowSeatModal(true);
        }}
        timeSlotSettings={timeSlotSettings}
      />
    </div>
  );
}
