import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  X, 
  Users, 
  Loader2,
  CheckCircle2,
  XCircle,
  CheckCheck,
  Save,
  RotateCcw,
  Search,
  Calendar,
  Clock,
  Armchair,
  TrendingUp,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Badge } from '../ui/badge';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../ui/dialog';
import { attendanceAPI } from '../../services/api';
import { cn } from '../../lib/utils';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';


export default function QuickAttendanceModal({ isOpen, onClose, onSuccess }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [todayData, setTodayData] = useState(null);
  const [attendance, setAttendance] = useState({});
  
  // Selected date state - default to today
  const [selectedDate, setSelectedDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  
  // Refs for scrolling
  const studentListRef = useRef(null);
  const studentRefs = useRef([]);

  // Reset selected date when modal opens
  useEffect(() => {
    if (isOpen) {
      const now = new Date();
      setSelectedDate(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
      setSelectedIndex(0);
    }
  }, [isOpen]);

  // Fetch attendance when selected date changes
  useEffect(() => {
    if (isOpen) {
      fetchAttendanceForDate(selectedDate);
    }
  }, [isOpen, selectedDate]);

  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
      setSelectedIndex(0);
    }
  }, [isOpen]);

  const filteredStudents = todayData?.students?.filter(student =>
    student.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    student.rollNo?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    student.seatNo?.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  // Scroll selected student into view
  const scrollToSelected = useCallback((index) => {
    if (studentRefs.current[index]) {
      studentRefs.current[index].scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'nearest'
      });
    }
  }, []);

  useEffect(() => {
    if (!isOpen || loading) return;

    const handleKeyDown = (e) => {
      const students = filteredStudents;
      if (!students || students.length === 0) return;
      if (e.target.tagName === 'INPUT') return;

      const currentStudent = students[selectedIndex];
      
      switch (e.key.toLowerCase()) {
        case 'arrowdown':
        case 'j':
          e.preventDefault();
          setSelectedIndex(prev => {
            const newIndex = Math.min(prev + 1, students.length - 1);
            setTimeout(() => scrollToSelected(newIndex), 50);
            return newIndex;
          });
          break;
        case 'arrowup':
        case 'k':
          e.preventDefault();
          setSelectedIndex(prev => {
            const newIndex = Math.max(prev - 1, 0);
            setTimeout(() => scrollToSelected(newIndex), 50);
            return newIndex;
          });
          break;
        case 'p':
          e.preventDefault();
          if (currentStudent) setStatus(currentStudent.studentId, 'Present');
          break;
        case 'a':
          if (!e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            if (currentStudent) setStatus(currentStudent.studentId, 'Absent');
          }
          break;
        case 'enter':
          if (e.shiftKey) {
            e.preventDefault();
            handleSave();
          } else if (selectedIndex < students.length - 1) {
            e.preventDefault();
            setSelectedIndex(prev => {
              const newIndex = prev + 1;
              setTimeout(() => scrollToSelected(newIndex), 50);
              return newIndex;
            });
          }
          break;
        case 'escape':
          e.preventDefault();
          onClose();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, loading, selectedIndex, filteredStudents, onClose, scrollToSelected]);

  // Helper to format date as YYYY-MM-DD in local timezone
  const formatDateLocal = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const fetchAttendanceForDate = async (date) => {
    try {
      setLoading(true);
      const dateStr = formatDateLocal(date);
      const data = await attendanceAPI.getByDate(dateStr);
      setTodayData(data);
      
      const initialAttendance = {};
      data.students.forEach(student => {
        initialAttendance[student.studentId] = student.status || 'Present';
      });
      setAttendance(initialAttendance);
    } catch (error) {
      console.error('Failed to fetch attendance:', error);
    } finally {
      setLoading(false);
    }
  };

  // Navigate to previous day
  const goToPreviousDay = () => {
    const newDate = new Date(selectedDate);
    newDate.setDate(newDate.getDate() - 1);
    setSelectedDate(newDate);
  };

  // Navigate to next day (but not beyond today)
  const goToNextDay = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const newDate = new Date(selectedDate);
    newDate.setDate(newDate.getDate() + 1);
    if (newDate <= today) {
      setSelectedDate(newDate);
    }
  };

  // Check if selected date is today
  const isToday = () => {
    const today = new Date();
    return selectedDate.getDate() === today.getDate() &&
           selectedDate.getMonth() === today.getMonth() &&
           selectedDate.getFullYear() === today.getFullYear();
  };

  const setStatus = (studentId, status) => {
    setAttendance(prev => ({
      ...prev,
      [studentId]: status
    }));
  };

  const markAllPresent = () => {
    const newAttendance = {};
    todayData?.students.forEach(student => {
      newAttendance[student.studentId] = 'Present';
    });
    setAttendance(newAttendance);
  };

  const resetAttendance = () => {
    const initialAttendance = {};
    todayData?.students.forEach(student => {
      initialAttendance[student.studentId] = 'Present';
    });
    setAttendance(initialAttendance);
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      // Use selected date in local timezone format
      const dateStr = formatDateLocal(selectedDate);
      const now = new Date();
      const currentTime = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
      
      const records = Object.entries(attendance)
        .map(([studentId, status]) => {
          const student = todayData.students.find(s => s.studentId === studentId);
          return {
            studentId,
            studentName: student?.name || '',
            date: dateStr,
            status,
            checkIn: status === 'Absent' ? null : currentTime,
            checkOut: null,
            duration: null
          };
        });
      
      if (records.length === 0) {
        alert('No students to mark');
        return;
      }
      
      await attendanceAPI.bulkCreate(records);
      onSuccess?.();
      onClose();
    } catch (error) {
      console.error('Failed to save attendance:', error);
      alert('Failed to save attendance. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const totalCount = todayData?.totalStudents || 0;
  const presentCount = Object.values(attendance).filter(s => s === 'Present').length;
  const absentCount = Object.values(attendance).filter(s => s === 'Absent').length;
  const attendanceRate = totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : 0;

  const dateInfo = {
    day: selectedDate.toLocaleDateString('en-US', { weekday: 'long' }),
    date: selectedDate.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }),
    dayNum: selectedDate.getDate(),
    month: selectedDate.toLocaleDateString('en-US', { month: 'short' })
  };

  const getAvatarColor = (name) => {
    const colors = [
      'from-violet-500 to-purple-600',
      'from-blue-500 to-cyan-600',
      'from-emerald-500 to-teal-600',
      'from-orange-500 to-amber-600',
      'from-pink-500 to-rose-600',
      'from-indigo-500 to-blue-600',
    ];
    const index = name?.charCodeAt(0) % colors.length || 0;
    return colors[index];
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="w-screen h-screen max-w-none max-h-none rounded-none overflow-hidden p-0 bg-amber-50/30 flex">
        <VisuallyHidden.Root>
          <DialogTitle>Quick Mark Attendance</DialogTitle>
          <DialogDescription>Mark attendance for selected date</DialogDescription>
        </VisuallyHidden.Root>

        <div className="h-full w-full flex overflow-hidden">
          {/* Left Sidebar - Stats Panel */}
          <div className="w-72 bg-white border-r border-amber-100 flex flex-col flex-shrink-0 overflow-y-auto">
            {/* Header */}
            <div className="p-6 border-b border-amber-100">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center shadow-lg shadow-orange-200">
                  <Users className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Attendance</h2>
                  <p className="text-xs text-gray-500">Quick Mark</p>
                </div>
              </div>
              
              {/* Date Card with Navigation */}
              <div className="bg-gradient-to-br from-orange-50 to-amber-50 rounded-2xl p-4 border border-orange-100">
                <div className="flex items-center justify-between mb-2">
                  <button 
                    onClick={goToPreviousDay}
                    className="p-1.5 hover:bg-white rounded-lg transition-colors"
                    title="Previous day"
                    data-testid="prev-day-btn"
                  >
                    <ChevronLeft className="w-5 h-5 text-orange-600" />
                  </button>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-orange-500" />
                    <span className="text-sm font-medium text-orange-700">
                      {isToday() ? 'Today' : 'Previous Day'}
                    </span>
                  </div>
                  <button 
                    onClick={goToNextDay}
                    disabled={isToday()}
                    className={cn(
                      "p-1.5 rounded-lg transition-colors",
                      isToday() ? "opacity-30 cursor-not-allowed" : "hover:bg-white"
                    )}
                    title="Next day"
                    data-testid="next-day-btn"
                  >
                    <ChevronRight className="w-5 h-5 text-orange-600" />
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 bg-white rounded-xl flex flex-col items-center justify-center shadow-sm">
                    <span className="text-2xl font-bold text-orange-600">{dateInfo.dayNum}</span>
                    <span className="text-[10px] font-semibold text-orange-400 uppercase">{dateInfo.month}</span>
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">{dateInfo.day}</p>
                    <p className="text-sm text-gray-500">{dateInfo.date}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Stats */}
            <div className="p-6 flex-1">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4">Today's Overview</p>
              
              <div className="space-y-3">
                <div className="bg-emerald-50 rounded-2xl p-4 border border-emerald-100">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-emerald-700">Present</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  </div>
                  <p className="text-3xl font-bold text-emerald-600">{presentCount}</p>
                  <p className="text-xs text-emerald-500 mt-1">of {totalCount} students</p>
                </div>

                <div className="bg-red-50 rounded-2xl p-4 border border-red-100">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-red-700">Absent</span>
                    <XCircle className="w-4 h-4 text-red-500" />
                  </div>
                  <p className="text-3xl font-bold text-red-600">{absentCount}</p>
                  <p className="text-xs text-red-500 mt-1">needs attention</p>
                </div>

                <div className="bg-gray-50 rounded-2xl p-4 border border-gray-200">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-gray-700">Rate</span>
                    <TrendingUp className="w-4 h-4 text-gray-500" />
                  </div>
                  <p className="text-3xl font-bold text-gray-900">{attendanceRate}%</p>
                  <div className="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-orange-400 to-amber-400 rounded-full transition-all duration-500"
                      style={{ width: `${attendanceRate}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="p-6 border-t border-amber-100">
              <Button 
                className="w-full bg-emerald-500 hover:bg-emerald-600 text-white mb-2"
                onClick={markAllPresent}
                data-testid="modal-mark-all-present"
              >
                <CheckCheck className="w-4 h-4 mr-2" />
                Mark All Present
              </Button>
              <Button 
                variant="outline"
                className="w-full"
                onClick={resetAttendance}
                data-testid="modal-reset-attendance"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                Reset
              </Button>
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Top Bar */}
            <div className="px-6 py-4 bg-white border-b border-amber-100 flex items-center justify-between flex-shrink-0">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  placeholder="Search students by name, roll no, or seat..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 h-11 bg-gray-50 border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
                  data-testid="quick-attendance-search"
                />
              </div>
              
              <button
                onClick={onClose}
                className="ml-4 p-2 hover:bg-gray-100 rounded-xl transition-colors"
              >
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>

            {/* Student List - Scrollable Area */}
            <div 
              ref={studentListRef}
              className="flex-1 overflow-y-auto overscroll-contain p-6" 
              style={{ minHeight: 0 }}
              tabIndex={0}
            >
              {loading ? (
                <div className="flex items-center justify-center h-64">
                  <div className="text-center">
                    <Loader2 className="w-10 h-10 animate-spin text-orange-500 mx-auto mb-3" />
                    <p className="text-gray-500">Loading students...</p>
                  </div>
                </div>
              ) : filteredStudents.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 text-gray-400">
                  <div className="w-16 h-16 rounded-2xl bg-gray-100 flex items-center justify-center mb-4">
                    <Users className="w-8 h-8 text-gray-300" />
                  </div>
                  <p className="font-medium text-gray-600">No students found</p>
                  <p className="text-sm mt-1">Try adjusting your search</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredStudents.map((student, index) => {
                    const status = attendance[student.studentId] || 'Present';
                    const isSelected = index === selectedIndex;
                    const isPresent = status === 'Present';
                    
                    return (
                      <div 
                        key={student.studentId}
                        ref={el => studentRefs.current[index] = el}
                        className={cn(
                          "bg-white rounded-2xl p-4 border-2 transition-all duration-200 cursor-pointer",
                          isPresent 
                            ? "border-emerald-200 hover:border-emerald-300" 
                            : "border-red-200 hover:border-red-300",
                          isSelected && "ring-2 ring-orange-400 ring-offset-2"
                        )}
                        onClick={() => setSelectedIndex(index)}
                        data-testid={`modal-student-row-${student.studentId}`}
                      >
                        <div className="flex items-center justify-between">
                          {/* Student Info */}
                          <div className="flex items-center gap-4">
                            <div className={cn(
                              "w-12 h-12 rounded-xl bg-gradient-to-br flex items-center justify-center shadow-md",
                              getAvatarColor(student.name)
                            )}>
                              <span className="text-white font-bold text-sm">
                                {student.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?'}
                              </span>
                            </div>
                            <div>
                              <p className="font-semibold text-gray-900">{student.name}</p>
                              <div className="flex items-center gap-3 mt-1">
                                <span className="text-sm text-gray-500">{student.rollNo}</span>
                                {student.seatNo && (
                                  <Badge variant="outline" className="text-xs bg-orange-50 text-orange-600 border-orange-200">
                                    <Armchair className="w-3 h-3 mr-1" />
                                    {student.seatNo}
                                  </Badge>
                                )}
                                {student.timeSlot && (
                                  <Badge variant="outline" className="text-xs bg-blue-50 text-blue-600 border-blue-200">
                                    <Clock className="w-3 h-3 mr-1" />
                                    {student.timeSlot}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Status Toggle */}
                          <div className="flex items-center gap-2">
                            <button
                              onClick={(e) => { e.stopPropagation(); setStatus(student.studentId, 'Present'); }}
                              className={cn(
                                "flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium text-sm transition-all duration-200",
                                isPresent 
                                  ? "bg-emerald-500 text-white shadow-lg shadow-emerald-200" 
                                  : "bg-gray-100 text-gray-500 hover:bg-emerald-50 hover:text-emerald-600"
                              )}
                              data-testid={`modal-status-present-${student.studentId}`}
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              Present
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); setStatus(student.studentId, 'Absent'); }}
                              className={cn(
                                "flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium text-sm transition-all duration-200",
                                !isPresent 
                                  ? "bg-red-500 text-white shadow-lg shadow-red-200" 
                                  : "bg-gray-100 text-gray-500 hover:bg-red-50 hover:text-red-600"
                              )}
                              data-testid={`modal-status-absent-${student.studentId}`}
                            >
                              <XCircle className="w-4 h-4" />
                              Absent
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-white border-t border-amber-100">
              <div className="flex items-center justify-between">
                <div className="text-sm text-gray-500">
                  <kbd className="px-2 py-1 bg-gray-100 rounded text-xs font-mono mr-1">P</kbd> Present
                  <span className="mx-2">•</span>
                  <kbd className="px-2 py-1 bg-gray-100 rounded text-xs font-mono mr-1">A</kbd> Absent
                  <span className="mx-2">•</span>
                  <kbd className="px-2 py-1 bg-gray-100 rounded text-xs font-mono mr-1">↑↓</kbd> Navigate
                  <span className="mx-2">•</span>
                  <kbd className="px-2 py-1 bg-gray-100 rounded text-xs font-mono mr-1">Shift+Enter</kbd> Save
                </div>
                
                <div className="flex items-center gap-3">
                  <Button 
                    variant="outline" 
                    onClick={onClose}
                    className="px-6"
                  >
                    Cancel
                  </Button>
                  <Button 
                    onClick={handleSave}
                    disabled={saving || totalCount === 0}
                    className="bg-orange-500 hover:bg-orange-600 text-white shadow-lg shadow-orange-200 px-8"
                    data-testid="modal-save-attendance"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4 mr-2" />
                        Save Attendance
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
