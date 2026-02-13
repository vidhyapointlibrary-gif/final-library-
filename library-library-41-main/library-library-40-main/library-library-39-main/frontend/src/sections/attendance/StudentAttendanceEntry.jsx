import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft, 
  Search, 
  CheckCircle2, 
  XCircle, 
  Calendar,
  Users,
  Save,
  RotateCcw,
  Loader2,
  CheckCheck,
  Sparkles,
  ListChecks
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { studentAPI, attendanceAPI } from '../../services/api';
import { cn } from '../../lib/utils';
import { getTimeFormat } from '../../utils/dateFormatter';

export default function StudentAttendanceEntry({ onBack }) {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [attendance, setAttendance] = useState({});
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  // Get formatted date
  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return {
      day: date.toLocaleDateString('en-US', { weekday: 'long' }),
      shortDay: date.toLocaleDateString('en-US', { weekday: 'short' }),
      date: date.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }),
      dayNum: date.getDate(),
      month: date.toLocaleDateString('en-US', { month: 'short' })
    };
  };

  const dateInfo = formatDate(selectedDate);

  // Fetch active students
  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    try {
      setLoading(true);
      const data = await studentAPI.getAll();
      const activeStudents = data.filter(s => s.status === 'Active');
      setStudents(activeStudents);
      
      // Initialize attendance state - default to Present
      const initialAttendance = {};
      activeStudents.forEach(s => {
        initialAttendance[s.id] = 'Present';
      });
      setAttendance(initialAttendance);
    } catch (error) {
      console.error('Failed to fetch students:', error);
      setStudents([]);
    } finally {
      setLoading(false);
    }
  };

  // Filter students by search
  const filteredStudents = students.filter(student =>
    student.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    student.rollNo?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    student.seatNo?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Set individual student status
  const setStatus = (studentId, status) => {
    setAttendance(prev => ({ ...prev, [studentId]: status }));
    setSaved(false);
  };

  // Mark all as present
  const markAllPresent = () => {
    const newAttendance = {};
    students.forEach(s => {
      newAttendance[s.id] = 'Present';
    });
    setAttendance(newAttendance);
    setSaved(false);
  };

  // Reset to default
  const resetAttendance = () => {
    const initialAttendance = {};
    students.forEach(s => {
      initialAttendance[s.id] = 'Present';
    });
    setAttendance(initialAttendance);
    setSaved(false);
  };

  // Calculate stats
  const presentCount = Object.values(attendance).filter(v => v === 'Present').length;
  const absentCount = Object.values(attendance).filter(v => v === 'Absent').length;
  const totalCount = students.length;
  const attendanceRate = totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : 0;

  // Submit attendance to backend
  const handleSubmit = async () => {
    setSaving(true);
    try {
      const timeFormat = getTimeFormat();
      const records = students.map(student => ({
        studentId: student.id,
        studentName: student.name,
        date: selectedDate,
        status: attendance[student.id] || 'Present',
        checkIn: attendance[student.id] === 'Absent' ? null : new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: timeFormat === '12h' }),
        checkOut: null,
        duration: null
      }));

      await attendanceAPI.bulkCreate(records);
      
      setSaved(true);
      setTimeout(() => {
        if (onBack) onBack();
      }, 1500);
    } catch (error) {
      console.error('Failed to save attendance:', error);
      alert('Failed to save attendance. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // Generate initials with consistent colors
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
    <div className="min-h-screen bg-stone-50">
      {/* Main Container */}
      <div className="max-w-6xl mx-auto px-6 py-8 lg:px-12 lg:py-12">
        
        {/* Back Button */}
        <button 
          onClick={onBack}
          className="group flex items-center gap-2 text-stone-500 hover:text-stone-900 mb-8 transition-all duration-200"
          data-testid="back-to-attendance-btn"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          <span className="text-sm font-medium">Back to Attendance</span>
        </button>

        {/* Header Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-10">
          
          {/* Title Section */}
          <div className="lg:col-span-5 bg-white rounded-2xl p-8 border border-stone-200 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-lg shadow-orange-200">
                <ListChecks className="w-7 h-7 text-white" />
              </div>
              <div className="flex-1">
                <h1 className="text-3xl font-bold text-stone-900 tracking-tight mb-2" style={{ fontFamily: 'Manrope, sans-serif' }}>
                  Quick Mark Attendance
                </h1>
                <p className="text-stone-500 text-base">
                  Mark attendance for <span className="font-semibold text-stone-700">{totalCount}</span> active students
                </p>
              </div>
            </div>
          </div>

          {/* Date Selector */}
          <div className="lg:col-span-3 bg-white rounded-2xl p-6 border border-stone-200 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-stone-100 to-stone-200 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold text-stone-800" style={{ fontFamily: 'Manrope, sans-serif' }}>{dateInfo.dayNum}</span>
                <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">{dateInfo.month}</span>
              </div>
              <div className="flex-1">
                <p className="text-xs text-stone-400 uppercase tracking-wider font-semibold mb-1">Date</p>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full border-none outline-none text-stone-900 font-semibold bg-transparent text-lg cursor-pointer"
                  max={new Date().toISOString().split('T')[0]}
                  data-testid="attendance-date-picker"
                />
                <Badge className="mt-2 bg-orange-100 text-orange-700 border-orange-200 font-medium">
                  {dateInfo.day}
                </Badge>
              </div>
            </div>
          </div>

          {/* Stats Overview */}
          <div className="lg:col-span-4 bg-gradient-to-br from-stone-900 to-stone-800 rounded-2xl p-6 text-white shadow-[0_8px_30px_rgb(0,0,0,0.12)]">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm text-stone-400 uppercase tracking-wider font-semibold">Today's Overview</p>
              <Sparkles className="w-5 h-5 text-orange-400" />
            </div>
            <div className="grid grid-cols-2 gap-6">
              <div className="text-center">
                <p className="text-3xl font-bold text-emerald-400" style={{ fontFamily: 'Manrope, sans-serif' }}>{presentCount}</p>
                <p className="text-xs text-stone-400 mt-1">Present</p>
              </div>
              <div className="text-center border-l border-stone-700">
                <p className="text-3xl font-bold text-rose-400" style={{ fontFamily: 'Manrope, sans-serif' }}>{absentCount}</p>
                <p className="text-xs text-stone-400 mt-1">Absent</p>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-stone-700">
              <div className="flex items-center justify-between">
                <span className="text-sm text-stone-400">Attendance Rate</span>
                <span className="text-lg font-bold text-white">{attendanceRate}%</span>
              </div>
              <div className="mt-2 h-2 bg-stone-700 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 rounded-full transition-all duration-500"
                  style={{ width: `${attendanceRate}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Search & Actions Bar */}
        <div className="bg-white rounded-2xl p-5 shadow-[0_2px_8px_rgba(0,0,0,0.04)] border border-stone-200 mb-6">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            {/* Search */}
            <div className="relative flex-1 max-w-lg">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
              <Input
                placeholder="Search by name, roll number, or seat..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-12 h-12 bg-stone-50 border-stone-200 rounded-xl text-base focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all"
                data-testid="attendance-search-input"
              />
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-3">
              <Button 
                variant="outline"
                className="h-12 px-5 bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100 hover:scale-[1.02] transition-all duration-200 font-medium"
                onClick={markAllPresent}
                data-testid="mark-all-present-btn"
              >
                <CheckCheck className="w-5 h-5 mr-2" />
                Mark All Present
              </Button>
              <Button 
                variant="outline"
                className="h-12 px-5 text-stone-600 hover:bg-stone-100 hover:scale-[1.02] transition-all duration-200 font-medium"
                onClick={resetAttendance}
                data-testid="reset-attendance-btn"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                Reset
              </Button>
            </div>
          </div>
        </div>

        {/* Students List */}
        <div className="bg-white rounded-2xl shadow-[0_2px_8px_rgba(0,0,0,0.04)] border border-stone-200 overflow-hidden mb-32">
          {/* List Header */}
          <div className="px-6 py-4 border-b border-stone-100 bg-stone-50/50">
            <div className="grid grid-cols-12 items-center text-xs font-semibold text-stone-500 uppercase tracking-wider">
              <div className="col-span-6 md:col-span-5">Student</div>
              <div className="hidden md:block col-span-2">Seat</div>
              <div className="hidden md:block col-span-2">Time Slot</div>
              <div className="col-span-6 md:col-span-3 text-right">Status</div>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
              <span className="ml-3 text-stone-500 font-medium">Loading students...</span>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-stone-500">
              <div className="w-16 h-16 rounded-full bg-stone-100 flex items-center justify-center mb-4">
                <Users className="w-8 h-8 text-stone-400" />
              </div>
              <p className="font-semibold text-lg text-stone-700">No students found</p>
              <p className="text-sm text-stone-500 mt-1">Try adjusting your search query</p>
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {filteredStudents.map((student) => {
                const status = attendance[student.id] || 'Present';
                return (
                  <div 
                    key={student.id}
                    className="grid grid-cols-12 items-center px-6 py-5 hover:bg-stone-50/70 transition-colors duration-150"
                    data-testid={`student-row-${student.id}`}
                  >
                    {/* Student Info */}
                    <div className="col-span-6 md:col-span-5 flex items-center gap-4">
                      <div className="relative">
                        <div className={cn(
                          "w-12 h-12 rounded-xl bg-gradient-to-br flex items-center justify-center shadow-md",
                          getAvatarColor(student.name)
                        )}>
                          <span className="text-white font-bold text-sm">
                            {student.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?'}
                          </span>
                        </div>
                        {/* Status indicator */}
                        <div className={cn(
                          "absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white shadow-sm transition-colors",
                          status === 'Present' && "bg-emerald-500",
                          status === 'Absent' && "bg-rose-500"
                        )} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-stone-900 truncate">{student.name}</p>
                        <p className="text-sm text-stone-500">{student.rollNo}</p>
                      </div>
                    </div>

                    {/* Seat */}
                    <div className="hidden md:block col-span-2">
                      {student.seatNo ? (
                        <Badge className="bg-orange-50 text-orange-700 border-orange-200 font-medium">
                          {student.seatNo}
                        </Badge>
                      ) : (
                        <span className="text-stone-400 text-sm">—</span>
                      )}
                    </div>

                    {/* Time Slot */}
                    <div className="hidden md:block col-span-2">
                      <span className="text-sm text-stone-600">{student.timeSlot || '—'}</span>
                    </div>

                    {/* Status Toggle */}
                    <div className="col-span-6 md:col-span-3 flex justify-end">
                      <div className="inline-flex items-center bg-stone-100 rounded-xl p-1 gap-1">
                        <button
                          onClick={() => setStatus(student.id, 'Present')}
                          className={cn(
                            "px-4 py-2.5 rounded-lg font-semibold text-sm transition-all duration-200 flex items-center gap-1.5",
                            status === 'Present' 
                              ? "bg-emerald-500 text-white shadow-md shadow-emerald-200" 
                              : "text-stone-500 hover:bg-stone-200"
                          )}
                          data-testid={`status-present-${student.id}`}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Present</span>
                        </button>
                        <button
                          onClick={() => setStatus(student.id, 'Absent')}
                          className={cn(
                            "px-4 py-2.5 rounded-lg font-semibold text-sm transition-all duration-200 flex items-center gap-1.5",
                            status === 'Absent' 
                              ? "bg-rose-500 text-white shadow-md shadow-rose-200" 
                              : "text-stone-500 hover:bg-stone-200"
                          )}
                          data-testid={`status-absent-${student.id}`}
                        >
                          <XCircle className="w-4 h-4" />
                          <span>Absent</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Fixed Bottom Action Bar */}
      <div className="fixed bottom-0 left-0 right-0 lg:left-64 bg-white/80 backdrop-blur-xl border-t border-stone-200 shadow-[0_-8px_30px_rgb(0,0,0,0.08)] z-50">
        <div className="max-w-6xl mx-auto px-6 py-5 lg:px-12 flex items-center justify-between">
          <div className="flex items-center gap-6">
            {saved && (
              <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 px-4 py-2 text-sm font-medium animate-pulse">
                <CheckCircle2 className="w-4 h-4 mr-2" />
                Saved successfully!
              </Badge>
            )}
            <div className="hidden md:flex items-center gap-3 text-sm">
              <div className="flex items-center gap-2 px-3 py-1.5 bg-stone-100 rounded-lg">
                <Calendar className="w-4 h-4 text-stone-500" />
                <span className="font-medium text-stone-700">{dateInfo.shortDay}, {dateInfo.date}</span>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            {/* Mini Stats */}
            <div className="hidden lg:flex items-center gap-4 text-sm font-medium mr-2">
              <span className="flex items-center gap-1.5 text-emerald-600">
                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                {presentCount}
              </span>
              <span className="flex items-center gap-1.5 text-rose-600">
                <div className="w-2 h-2 rounded-full bg-rose-500" />
                {absentCount}
              </span>
            </div>

            <Button 
              variant="outline"
              className="h-12 px-5 font-medium hover:scale-[1.02] transition-all duration-200"
              onClick={resetAttendance}
              data-testid="footer-reset-btn"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Reset
            </Button>
            
            <Button 
              className="h-12 px-8 bg-orange-500 hover:bg-orange-600 text-white shadow-lg shadow-orange-200 hover:shadow-xl hover:shadow-orange-200 hover:scale-[1.02] transition-all duration-200 font-semibold"
              onClick={handleSubmit}
              disabled={saving || students.length === 0}
              data-testid="save-attendance-btn"
            >
              {saving ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-5 h-5 mr-2" />
                  Save Attendance
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
