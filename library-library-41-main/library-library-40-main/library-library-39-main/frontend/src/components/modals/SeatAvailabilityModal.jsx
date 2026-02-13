import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Search,
  Armchair,
  Clock,
  Building2,
  Filter,
  CheckCircle2,
  AlertCircle,
  Loader2
} from 'lucide-react';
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
import { cn } from '../../lib/utils';
import { seatAPI, seatAssignmentAPI, hallAPI, timeSlotSettingsAPI } from '../../services/api';

// Helper to convert 24hr time to minutes for comparison
const timeToMinutes = (time) => {
  if (!time) return 0;
  const [h, m] = time.split(':').map(Number);
  return h * 60 + (m || 0);
};

// Helper to format time for display
const formatTimeDisplay = (time24) => {
  if (!time24) return '';
  const timeFormat = localStorage.getItem('timeFormat') || '12';
  const [h, m] = time24.split(':').map(Number);
  if (isNaN(h)) return time24;
  
  if (timeFormat === '24') {
    return `${h.toString().padStart(2, '0')}:${(m || 0).toString().padStart(2, '0')}`;
  }
  
  const hour12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  const ampm = h < 12 ? 'AM' : 'PM';
  return `${hour12}:${(m || 0).toString().padStart(2, '0')} ${ampm}`;
};

// Parse time slot string to get start and end times
const parseTimeSlot = (timeSlot) => {
  if (!timeSlot) return null;
  
  // Handle "HH:MM-HH:MM" format
  const match24 = timeSlot.match(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/);
  if (match24) {
    return { start: timeToMinutes(match24[1]), end: timeToMinutes(match24[2]) };
  }
  
  // Handle "H:MM AM/PM - H:MM AM/PM" format
  const matchAmPm = timeSlot.match(/(\d{1,2}):(\d{2})\s*(AM|PM)\s*-\s*(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (matchAmPm) {
    let startH = parseInt(matchAmPm[1]);
    const startM = parseInt(matchAmPm[2]);
    const startP = matchAmPm[3].toUpperCase();
    let endH = parseInt(matchAmPm[4]);
    const endM = parseInt(matchAmPm[5]);
    const endP = matchAmPm[6].toUpperCase();
    
    if (startP === 'PM' && startH !== 12) startH += 12;
    if (startP === 'AM' && startH === 12) startH = 0;
    if (endP === 'PM' && endH !== 12) endH += 12;
    if (endP === 'AM' && endH === 12) endH = 0;
    
    return { start: startH * 60 + startM, end: endH * 60 + endM };
  }
  
  return null;
};

// Check if two time ranges overlap
const timeRangesOverlap = (range1, range2) => {
  if (!range1 || !range2) return false;
  return range1.start < range2.end && range2.start < range1.end;
};

export default function SeatAvailabilityModal({ isOpen, onClose, onNavigateToSeat }) {
  const [loading, setLoading] = useState(true);
  const [seats, setSeats] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [halls, setHalls] = useState([]);
  const [operationalHours, setOperationalHours] = useState({ start: '07:00', end: '23:00' });
  
  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedHall, setSelectedHall] = useState('all');
  const [filterType, setFilterType] = useState('all'); // all, available, partial
  const [searchTimeStart, setSearchTimeStart] = useState('');
  const [searchTimeEnd, setSearchTimeEnd] = useState('');

  // Fetch data
  useEffect(() => {
    if (!isOpen) return;
    
    const fetchData = async () => {
      setLoading(true);
      try {
        const [seatsData, assignmentsData, hallsData, timeSettings] = await Promise.all([
          seatAPI.getAll(),
          seatAssignmentAPI.getAll(),
          hallAPI.getAll(),
          timeSlotSettingsAPI.get().catch(() => null)
        ]);
        
        setSeats(seatsData || []);
        setAssignments((assignmentsData || []).filter(a => a.status === 'active'));
        setHalls(hallsData || []);
        
        if (timeSettings) {
          setOperationalHours({
            start: timeSettings.operationalStart || '07:00',
            end: timeSettings.operationalEnd || '23:00'
          });
        }
      } catch (error) {
        console.error('Failed to fetch seat data:', error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchData();
  }, [isOpen]);

  // Process seats with availability info
  const processedSeats = useMemo(() => {
    const assignmentsBySeat = {};
    assignments.forEach(a => {
      if (!assignmentsBySeat[a.seatId]) {
        assignmentsBySeat[a.seatId] = [];
      }
      assignmentsBySeat[a.seatId].push(a);
    });

    return seats.map(seat => {
      const seatAssignments = assignmentsBySeat[seat.seatId] || [];
      const hall = halls.find(h => h.id === seat.hallId);
      
      // Calculate booked time slots
      const bookedSlots = seatAssignments.map(a => ({
        timeSlot: a.timeSlot,
        studentName: a.studentName,
        parsed: parseTimeSlot(a.timeSlot)
      }));
      
      // Determine availability status
      const operationalStart = timeToMinutes(operationalHours.start);
      const operationalEnd = timeToMinutes(operationalHours.end);
      const totalOperationalMinutes = operationalEnd - operationalStart;
      
      let bookedMinutes = 0;
      bookedSlots.forEach(slot => {
        if (slot.parsed) {
          const slotStart = Math.max(slot.parsed.start, operationalStart);
          const slotEnd = Math.min(slot.parsed.end || operationalEnd, operationalEnd);
          if (slotEnd > slotStart) {
            bookedMinutes += slotEnd - slotStart;
          }
        }
      });
      
      // Check for 24hr booking (same start and end time)
      const has24hrBooking = bookedSlots.some(slot => {
        if (!slot.parsed) return false;
        return slot.parsed.start === slot.parsed.end;
      });
      
      let status = 'available';
      if (has24hrBooking || bookedMinutes >= totalOperationalMinutes - 60) {
        status = 'full';
      } else if (bookedMinutes > 0) {
        status = 'partial';
      }
      
      return {
        ...seat,
        hallName: hall?.name || seat.room || 'Unknown',
        bookedSlots,
        status,
        bookedMinutes,
        availableMinutes: totalOperationalMinutes - bookedMinutes
      };
    });
  }, [seats, assignments, halls, operationalHours]);

  // Filter and search seats
  const filteredSeats = useMemo(() => {
    let result = processedSeats;
    
    // Filter by type
    if (filterType === 'available') {
      result = result.filter(s => s.status === 'available');
    } else if (filterType === 'partial') {
      result = result.filter(s => s.status === 'partial');
    } else {
      // 'all' - show available and partial, exclude full
      result = result.filter(s => s.status !== 'full');
    }
    
    // Filter by hall
    if (selectedHall !== 'all') {
      result = result.filter(s => s.hallId === selectedHall);
    }
    
    // Filter by search query (seat ID)
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      result = result.filter(s => 
        s.seatId.toLowerCase().includes(query) ||
        s.hallName.toLowerCase().includes(query)
      );
    }
    
    // Filter by time slot availability
    if (searchTimeStart && searchTimeEnd) {
      const searchRange = {
        start: timeToMinutes(searchTimeStart),
        end: timeToMinutes(searchTimeEnd)
      };
      
      result = result.filter(seat => {
        // Check if the search time range conflicts with any booked slots
        const hasConflict = seat.bookedSlots.some(slot => {
          if (!slot.parsed) return false;
          // For 24hr booking, always conflict
          if (slot.parsed.start === slot.parsed.end) return true;
          return timeRangesOverlap(searchRange, slot.parsed);
        });
        return !hasConflict;
      });
    }
    
    // Sort: available first, then partial
    result.sort((a, b) => {
      if (a.status === 'available' && b.status !== 'available') return -1;
      if (a.status !== 'available' && b.status === 'available') return 1;
      return a.seatId.localeCompare(b.seatId);
    });
    
    return result;
  }, [processedSeats, filterType, selectedHall, searchQuery, searchTimeStart, searchTimeEnd]);

  // Stats
  const stats = useMemo(() => {
    const available = processedSeats.filter(s => s.status === 'available').length;
    const partial = processedSeats.filter(s => s.status === 'partial').length;
    const full = processedSeats.filter(s => s.status === 'full').length;
    return { available, partial, full, total: processedSeats.length };
  }, [processedSeats]);

  // Generate time options
  const timeOptions = useMemo(() => {
    const options = [];
    for (let h = 0; h < 24; h++) {
      for (let m = 0; m < 60; m += 30) {
        const time = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
        options.push({ value: time, label: formatTimeDisplay(time) });
      }
    }
    return options;
  }, []);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-amber-500 flex items-center justify-center shadow-lg shadow-amber-500/30">
              <Armchair className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Available Seats & Time Slots</h2>
              <p className="text-sm text-gray-500">
                Operating Hours: {formatTimeDisplay(operationalHours.start)} - {formatTimeDisplay(operationalHours.end)}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full">
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Stats Bar */}
        <div className="flex items-center gap-4 px-6 py-4 bg-gray-50 border-b border-gray-100">
          <button
            onClick={() => setFilterType('all')}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-lg transition-all",
              filterType === 'all' ? "bg-white shadow-sm border border-gray-200" : "hover:bg-white/50"
            )}
          >
            <Armchair className="w-4 h-4 text-gray-600" />
            <span className="font-medium text-gray-700">All Available</span>
            <Badge className="bg-gray-200 text-gray-700">{stats.available + stats.partial}</Badge>
          </button>
          <button
            onClick={() => setFilterType('available')}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-lg transition-all",
              filterType === 'available' ? "bg-emerald-50 shadow-sm border border-emerald-200" : "hover:bg-emerald-50/50"
            )}
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span className="font-medium text-emerald-700">Fully Available</span>
            <Badge className="bg-emerald-100 text-emerald-700">{stats.available}</Badge>
          </button>
          <button
            onClick={() => setFilterType('partial')}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-lg transition-all",
              filterType === 'partial' ? "bg-amber-50 shadow-sm border border-amber-200" : "hover:bg-amber-50/50"
            )}
          >
            <AlertCircle className="w-4 h-4 text-amber-600" />
            <span className="font-medium text-amber-700">Partially Filled</span>
            <Badge className="bg-amber-100 text-amber-700">{stats.partial}</Badge>
          </button>
        </div>

        {/* Search & Filters */}
        <div className="p-4 border-b border-gray-100 space-y-3">
          <div className="flex items-center gap-3">
            {/* Seat/Hall Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search by seat ID or hall name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            
            {/* Hall Filter */}
            <Select value={selectedHall} onValueChange={setSelectedHall}>
              <SelectTrigger className="w-48">
                <Building2 className="w-4 h-4 mr-2 text-gray-400" />
                <SelectValue placeholder="All Halls" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Halls</SelectItem>
                {halls.map(hall => (
                  <SelectItem key={hall.id} value={hall.id}>{hall.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          {/* Time Slot Search */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Clock className="w-4 h-4" />
              <span>Find seats available during:</span>
            </div>
            <Select value={searchTimeStart || 'any'} onValueChange={(v) => setSearchTimeStart(v === 'any' ? '' : v)}>
              <SelectTrigger className="w-36">
                <SelectValue placeholder="Start Time" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any</SelectItem>
                {timeOptions.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="text-gray-400">to</span>
            <Select value={searchTimeEnd || 'any'} onValueChange={(v) => setSearchTimeEnd(v === 'any' ? '' : v)}>
              <SelectTrigger className="w-36">
                <SelectValue placeholder="End Time" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any</SelectItem>
                {timeOptions.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(searchTimeStart || searchTimeEnd) && (
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => { setSearchTimeStart(''); setSearchTimeEnd(''); }}
                className="text-gray-500"
              >
                Clear
              </Button>
            )}
          </div>
        </div>

        {/* Seats List */}
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center h-48">
              <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
            </div>
          ) : filteredSeats.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-gray-500">
              <Armchair className="w-12 h-12 mb-3 opacity-30" />
              <p className="font-medium">No seats found</p>
              <p className="text-sm">Try adjusting your filters</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredSeats.map(seat => (
                <div
                  key={seat.id}
                  onClick={() => onNavigateToSeat?.(seat)}
                  className={cn(
                    "p-4 rounded-xl border-2 cursor-pointer transition-all hover:shadow-md",
                    seat.status === 'available' 
                      ? "border-emerald-200 bg-emerald-50/50 hover:border-emerald-300"
                      : "border-amber-200 bg-amber-50/50 hover:border-amber-300"
                  )}
                  data-testid={`seat-card-${seat.seatId}`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className={cn(
                        "w-10 h-10 rounded-lg flex items-center justify-center",
                        seat.status === 'available' ? "bg-emerald-500" : "bg-amber-500"
                      )}>
                        <Armchair className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <h3 className="font-bold text-gray-900">SEAT {seat.seatId}</h3>
                        <p className="text-xs text-gray-500">{seat.hallName} • {seat.floor}</p>
                      </div>
                    </div>
                    <Badge className={cn(
                      seat.status === 'available' 
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-amber-100 text-amber-700"
                    )}>
                      {seat.status === 'available' ? 'All Slots Free' : 'Partial'}
                    </Badge>
                  </div>
                  
                  {seat.status === 'partial' && seat.bookedSlots.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-gray-200">
                      <p className="text-xs font-medium text-gray-500 mb-2">Booked Slots:</p>
                      <div className="flex flex-wrap gap-1">
                        {seat.bookedSlots.map((slot, idx) => (
                          <Badge key={idx} variant="outline" className="text-xs bg-white">
                            <Clock className="w-3 h-3 mr-1" />
                            {slot.timeSlot}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {seat.status === 'available' && (
                    <p className="text-sm text-emerald-600 mt-2">
                      All time slots available ({formatTimeDisplay(operationalHours.start)} - {formatTimeDisplay(operationalHours.end)})
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-4 border-t border-gray-100 bg-gray-50">
          <p className="text-sm text-gray-500">
            Showing {filteredSeats.length} of {stats.total} seats
          </p>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
