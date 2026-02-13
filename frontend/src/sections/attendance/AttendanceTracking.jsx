import React, { useState, useEffect, useCallback, useMemo, memo } from 'react';
import ReactDOM from 'react-dom';
import { 
  GraduationCap, 
  Users, 
  Search,
  Plus,
  TrendingUp,
  UserX,
  Shield,
  X,
  Check,
  Loader2,
  RefreshCw
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { cn } from '../../lib/utils';
import { studentAPI, attendanceAPI, staffAPI } from '../../services/api';

// Skeleton Loader Component
const SkeletonCard = memo(function SkeletonCard() {
  return (
    <div className="bg-white rounded-2xl p-6 shadow-card animate-pulse">
      <div className="flex items-start justify-between mb-4">
        <div className="w-12 h-12 bg-gray-200 rounded-xl" />
        <div className="w-12 h-4 bg-gray-200 rounded" />
      </div>
      <div className="w-24 h-3 bg-gray-200 rounded mb-2" />
      <div className="w-16 h-8 bg-gray-200 rounded mb-2" />
      <div className="w-32 h-3 bg-gray-200 rounded" />
    </div>
  );
});

// Memoized Student Card Component
const StudentCard = memo(function StudentCard({ student }) {
  return (
    <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 hover:border-orange-200 hover:bg-orange-50/30 transition-colors">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center">
            <span className="text-white text-sm font-semibold">
              {student.name?.split(' ').map(n => n[0]).join('').slice(0, 2)}
            </span>
          </div>
          <div>
            <p className="font-medium text-gray-900">{student.name}</p>
            <p className="text-xs text-gray-500">{student.rollNo} • {student.phone || 'No phone'}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge className={cn(
            "text-xs",
            student.status === 'Active' 
              ? "bg-green-100 text-green-700 border-green-200"
              : "bg-gray-100 text-gray-600 border-gray-200"
          )}>
            {student.status || 'Unknown'}
          </Badge>
          <Badge className="bg-orange-100 text-orange-700 border-orange-200 text-xs">
            {student.timeSlot || 'No slot'}
          </Badge>
        </div>
      </div>
    </div>
  );
});

// Memoized Absent Student Card
const AbsentStudentCard = memo(function AbsentStudentCard({ student }) {
  return (
    <div className="bg-rose-50 rounded-xl p-3 border border-rose-100 hover:border-rose-300 transition-colors">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-rose-400 to-rose-600 flex items-center justify-center flex-shrink-0">
          <span className="text-white text-sm font-semibold">
            {student.name?.split(' ').map(n => n[0]).join('').slice(0, 2) || '??'}
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-medium text-gray-900 truncate">{student.name}</p>
          <p className="text-xs text-gray-500">{student.rollNo}</p>
        </div>
        <Badge className="bg-rose-100 text-rose-700 border-rose-200 text-xs flex-shrink-0">
          {student.consecutiveAbsentDays}d
        </Badge>
      </div>
      {student.phone && (
        <div className="flex items-center justify-between mt-2 pt-2 border-t border-rose-200">
          <span className="text-xs text-gray-500">{student.phone}</span>
        </div>
      )}
    </div>
  );
});

// Memoized Stat Card
const StatCard = memo(function StatCard({ label, value, sublabel, color, icon: Icon }) {
  return (
    <div className={cn("rounded-xl p-4", color)}>
      <div className="flex items-center gap-2 mb-2">
        <div className={cn("w-2 h-2 rounded-full", color.includes('green') ? 'bg-green-500' : color.includes('red') ? 'bg-red-500' : 'bg-yellow-500')} />
        <span className={cn("text-xs font-semibold uppercase", color.includes('green') ? 'text-green-700' : color.includes('red') ? 'text-red-700' : 'text-yellow-700')}>
          {label}
        </span>
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className={cn("text-xs mt-1", color.includes('green') ? 'text-green-600' : color.includes('red') ? 'text-red-600' : 'text-yellow-600')}>
        {sublabel}
      </p>
    </div>
  );
});

export default function AttendanceTracking({ onNewLogEntry, onViewRegister, onStaffAttendance }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [activeStudents, setActiveStudents] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [attendanceStats, setAttendanceStats] = useState({ present: 0, absent: 0, onLeave: 0 });
  const [weeklyTrendsData, setWeeklyTrendsData] = useState([]);
  
  // Cross-month streak data (15+ continuous days absent)
  const [streakData, setStreakData] = useState({ absent7Days: [], absent15Days: [] });
  const [streakLoading, setStreakLoading] = useState(true);
  
  // Rustication modal
  const [showRusticationModal, setShowRusticationModal] = useState(false);
  const [rusticatingId, setRusticatingId] = useState(null);
  const [confirmStudentId, setConfirmStudentId] = useState(null);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch data with optional refresh
  const fetchData = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      
      const [studentsData, staffData] = await Promise.all([
        studentAPI.getAll(),
        staffAPI.getAll().catch(() => [])
      ]);
      
      const active = studentsData.filter(s => s.status === 'Active');
      setActiveStudents(active);
      setStaff(staffData);
      
      // Fetch today's attendance
      await fetchTodayAttendance();
      
      // Fetch weekly trends
      await fetchWeeklyTrends(active.length);
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Fetch cross-month streak data from backend (15+ continuous days absent)
  const fetchStreaks = useCallback(async () => {
    setStreakLoading(true);
    try {
      const data = await attendanceAPI.getContinuousAbsentStreaks();
      setStreakData(data);
    } catch (err) {
      console.error('Failed to fetch streaks:', err);
    } finally {
      setStreakLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStreaks();
  }, [fetchStreaks]);

  // Rusticate a student (mark as inactive)
  const handleRusticate = useCallback(async (studentId) => {
    setRusticatingId(studentId);
    try {
      await attendanceAPI.rusticateStudent(studentId);
      fetchStreaks();
      setConfirmStudentId(null);
      const studentsData = await studentAPI.getAll();
      const active = studentsData.filter(s => s.status === 'Active');
      setActiveStudents(active);
    } catch (err) {
      console.error('Failed to rusticate student:', err);
    } finally {
      setRusticatingId(null);
    }
  }, [fetchStreaks]);

  // Calculate staff present
  const staffPresent = useMemo(() => staff.length, [staff.length]);

  // Get today's day index (0=Mon, 6=Sun)
  const todayIndex = useMemo(() => {
    const day = new Date().getDay();
    return day === 0 ? 6 : day - 1;
  }, []);

  // Filter students based on debounced search query
  const filteredStudents = useMemo(() => {
    if (!debouncedSearch.trim()) return activeStudents;
    const query = debouncedSearch.toLowerCase();
    return activeStudents.filter(student => 
      student.name?.toLowerCase().includes(query) ||
      student.rollNo?.toLowerCase().includes(query) ||
      student.phone?.includes(query) ||
      student.email?.toLowerCase().includes(query) ||
      student.status?.toLowerCase().includes(query)
    );
  }, [activeStudents, debouncedSearch]);

  // Attendance percentage calculation
  const attendancePercentage = useMemo(() => {
    if (activeStudents.length === 0) return 0;
    return Math.round((attendanceStats.present / activeStudents.length) * 100);
  }, [attendanceStats.present, activeStudents.length]);

  // Fetch today's attendance summary
  const fetchTodayAttendance = useCallback(async () => {
    try {
      const todaySummary = await attendanceAPI.getToday();
      setAttendanceStats({
        present: todaySummary.presentCount || 0,
        absent: todaySummary.absentCount + todaySummary.pendingCount || 0,
        onLeave: 0
      });
      return todaySummary;
    } catch (error) {
      console.error('Failed to fetch today attendance:', error);
      return null;
    }
  }, []);

  const fetchWeeklyTrends = useCallback(async (totalStudents) => {
    try {
      const today = new Date();
      const formatDate = (d) => {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      };
      
      const todayStr = formatDate(today);
      const weekAgo = new Date(today);
      weekAgo.setDate(weekAgo.getDate() - 6);
      const startDate = formatDate(weekAgo);
      
      const records = await attendanceAPI.getAll({ startDate, endDate: todayStr });
      
      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const dayCounts = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0 };
      
      records.forEach(record => {
        if (record.status === 'Present' || record.status === 'Late') {
          const date = new Date(record.date + 'T00:00:00');
          const dayName = dayNames[date.getDay()];
          dayCounts[dayName]++;
        }
      });
      
      setWeeklyTrendsData([
        { name: 'Mon', value: dayCounts.Mon },
        { name: 'Tue', value: dayCounts.Tue },
        { name: 'Wed', value: dayCounts.Wed },
        { name: 'Thu', value: dayCounts.Thu },
        { name: 'Fri', value: dayCounts.Fri },
        { name: 'Sat', value: dayCounts.Sat },
        { name: 'Sun', value: dayCounts.Sun },
      ]);
    } catch (error) {
      console.error('Failed to fetch weekly trends:', error);
    }
  }, []);

  return (
    <div className="min-h-screen bg-stone-100 p-4 sm:p-6 lg:p-8 page-wrapper">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4 sm:mb-6 lg:mb-8">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Attendance Tracking</h1>
          <p className="text-gray-500">Monitor daily attendance for students.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={() => fetchData(true)}
            disabled={refreshing}
            className="rounded-xl"
            data-testid="refresh-btn"
          >
            <RefreshCw className={cn("w-4 h-4", refreshing && "animate-spin")} />
          </Button>
          <Button 
            className="bg-gray-900 hover:bg-gray-800 text-white"
            onClick={onNewLogEntry}
            data-testid="new-log-entry-btn"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Attendance
          </Button>
          <Button 
            className="bg-blue-600 hover:bg-blue-700 text-white"
            onClick={onStaffAttendance}
            data-testid="staff-attendance-btn"
          >
            <Users className="w-4 h-4 mr-2" />
            Staff Attendance
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div 
            className="bg-white rounded-2xl p-6 shadow-card cursor-pointer hover:shadow-lg transition-shadow border-2 border-transparent hover:border-purple-200"
            onClick={onViewRegister}
            data-testid="active-students-card"
          >
            <div className="flex items-start justify-between mb-4">
              <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
                <GraduationCap className="w-6 h-6 text-purple-500" />
              </div>
              {attendancePercentage > 0 && (
                <div className="flex items-center gap-1 text-sm text-green-500 font-medium">
                  <TrendingUp className="w-4 h-4" />
                  {attendancePercentage}%
                </div>
              )}
            </div>
            <h3 className="text-gray-500 text-sm font-medium mb-1">Active Students</h3>
            <p className="text-3xl font-bold text-gray-900">{activeStudents.length}</p>
            <p className="text-sm text-green-500 mt-2">↗ {attendanceStats.present > 0 ? `${attendanceStats.present} present today` : 'students with active status'}</p>
            <p className="text-xs text-purple-500 mt-2 font-medium">Click to view Attendance Register →</p>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-card">
            <div className="flex items-start justify-between mb-4">
              <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center">
                <Users className="w-6 h-6 text-orange-500" />
              </div>
              <div className="flex items-center gap-1 text-sm text-green-500 font-medium">
                <TrendingUp className="w-4 h-4" />
                {attendancePercentage}%
              </div>
            </div>
            <h3 className="text-gray-500 text-sm font-medium mb-1">Today's Attendance</h3>
            <p className="text-3xl font-bold text-gray-900">{attendancePercentage}%</p>
            <p className="text-sm text-green-500 mt-2">↗ {attendanceStats.present} of {activeStudents.length} present today</p>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-card" data-testid="staff-attendance-card">
            <div className="flex items-start justify-between mb-4">
              <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                <Users className="w-6 h-6 text-green-600" />
              </div>
              <div className="flex -space-x-2">
                {staff.slice(0, 3).map((s, i) => (
                  <div key={i} className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 border-2 border-white flex items-center justify-center">
                    <span className="text-white text-xs font-medium">{s.name?.[0] || 'S'}</span>
                  </div>
                ))}
                {staff.length > 3 && (
                  <div className="w-8 h-8 rounded-full bg-gray-200 border-2 border-white flex items-center justify-center">
                    <span className="text-gray-600 text-xs font-medium">+{staff.length - 3}</span>
                  </div>
                )}
              </div>
            </div>
            <h3 className="text-gray-500 text-sm font-medium mb-1">Staff Attendance Today</h3>
            <div className="flex items-baseline gap-2">
              <p className="text-3xl font-bold text-green-600">{staffPresent}</p>
              <span className="text-gray-400 text-xl">/</span>
              <p className="text-xl text-gray-500">{staff.length}</p>
              <span className="text-sm text-gray-400">present</span>
            </div>
            <p className="text-sm text-green-500 mt-2">↗ All staff members on duty</p>
          </div>
        </div>
      )}

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Attendance Tracking */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 shadow-card">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-bold text-gray-900">Attendance Tracking</h3>
              <p className="text-gray-500 text-sm">Daily summary & records</p>
            </div>
          </div>

          {/* Search */}
          <div className="relative mb-6">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <Input
              placeholder="Search student by name, ID or status..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-12 h-12 bg-gray-50 border-gray-200 rounded-xl"
            />
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-3 gap-4 mb-6">
            <StatCard
              label="Present"
              value={loading ? '...' : attendanceStats.present}
              sublabel={`of ${activeStudents.length} active students`}
              color="bg-green-50"
            />
            <StatCard
              label="Absent / Not Marked"
              value={loading ? '...' : attendanceStats.absent}
              sublabel={`of ${activeStudents.length} active students`}
              color="bg-red-50"
            />
            <StatCard
              label="On Leave"
              value={loading ? '...' : attendanceStats.onLeave}
              sublabel={`of ${activeStudents.length} active students`}
              color="bg-yellow-50"
            />
          </div>

          {/* Student List - Filtered by Search */}
          {debouncedSearch && (
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-gray-500 uppercase">
                  Search Results ({filteredStudents.length})
                </h3>
                {filteredStudents.length > 0 && (
                  <button 
                    onClick={() => setSearchQuery('')}
                    className="text-xs text-gray-500 hover:text-gray-700"
                  >
                    Clear Search
                  </button>
                )}
              </div>
              
              {filteredStudents.length === 0 ? (
                <div className="bg-gray-50 rounded-xl p-6 text-center">
                  <p className="text-gray-500">No students found matching "{debouncedSearch}"</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {filteredStudents.slice(0, 20).map((student) => (
                    <StudentCard key={student.id} student={student} />
                  ))}
                  {filteredStudents.length > 20 && (
                    <p className="text-xs text-gray-500 text-center py-2">
                      Showing 20 of {filteredStudents.length} results
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 15+ Continuous Days Absent Alert Section */}
      {!streakLoading && (
        <div className="mt-6">
          <div className={cn("bg-white rounded-2xl shadow-card overflow-hidden border-2", "border-rose-200")}>
            <div className="flex items-stretch">
              <div className="bg-gradient-to-br from-rose-500 to-rose-600 p-6 flex flex-col justify-center items-center min-w-[200px]">
                <UserX className="w-10 h-10 text-white mb-2" />
                <p className="text-5xl font-bold text-white">{streakData.absent15Days?.length || 0}</p>
                <p className="text-white/90 text-sm text-center mt-1">Students Absent<br/>15+ Days</p>
              </div>
              
              <div className="flex-1 p-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-700 uppercase">Critical - Action Required</h3>
                    <p className="text-xs text-gray-500">Students with continuous absence for 15+ days</p>
                  </div>
                  {(streakData.absent15Days?.length || 0) > 0 && (
                    <Button 
                      data-testid="review-rusticate-btn"
                      size="sm"
                      className="bg-rose-600 hover:bg-rose-700 text-white text-xs px-4 py-2 rounded-full"
                      onClick={() => setShowRusticationModal(true)}
                    >
                      <Shield className="w-4 h-4 mr-1" />
                      Review & Inactivate
                    </Button>
                  )}
                </div>
                
                {(streakData.absent15Days?.length || 0) > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {streakData.absent15Days.slice(0, 6).map((student) => (
                      <AbsentStudentCard key={student.id} student={student} />
                    ))}
                  </div>
                ) : (
                  <div className="bg-gray-50 rounded-xl p-8 text-center">
                    <p className="text-gray-500">No students with 15+ continuous days absence</p>
                  </div>
                )}
                
                {(streakData.absent15Days?.length || 0) > 6 && (
                  <p className="text-xs text-rose-500 text-center mt-3 font-medium">
                    +{streakData.absent15Days.length - 6} more students. Click "Review & Inactivate" to see all.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Rustication Review Modal */}
      {showRusticationModal && ReactDOM.createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm" data-testid="rustication-modal">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl mx-4 max-h-[80vh] flex flex-col animate-fade-in">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-rose-500">
                  <Shield className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900">Inactivation Review</h3>
                  <p className="text-sm text-gray-500">{streakData.absent15Days?.length || 0} students with 15+ days continuous absence</p>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={() => { setShowRusticationModal(false); setConfirmStudentId(null); }} data-testid="close-rustication-modal">
                <X className="w-5 h-5" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-3">
              {(streakData.absent15Days || []).map((student) => (
                <div key={student.id} className="flex items-center justify-between p-4 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 transition-colors" data-testid={`rustication-row-${student.id}`}>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-rose-100 flex items-center justify-center text-rose-700 text-sm font-bold shrink-0">
                        {student.name?.charAt(0) || '?'}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-gray-800 truncate">{student.name}</p>
                        <p className="text-xs text-gray-500">
                          Roll: {student.rollNo} {student.seatNo && student.seatNo !== 'TBD' && student.seatNo !== '-' ? `| Seat: ${student.seatNo}` : ''}
                          {student.phone ? ` | ${student.phone}` : ''}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 ml-4 shrink-0">
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-700">
                      {student.consecutiveAbsentDays} days absent
                    </span>
                    {confirmStudentId === student.id ? (
                      <div className="flex items-center gap-1">
                        <Button
                          data-testid={`confirm-rusticate-${student.id}`}
                          size="sm"
                          className="bg-rose-600 hover:bg-rose-700 text-white h-8 px-3 text-xs rounded-lg"
                          onClick={() => handleRusticate(student.id)}
                          disabled={rusticatingId === student.id}
                        >
                          {rusticatingId === student.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <><Check className="w-3 h-3 mr-1" /> Confirm</>
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 px-2 text-xs"
                          onClick={() => setConfirmStudentId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <Button
                        data-testid={`rusticate-btn-${student.id}`}
                        size="sm"
                        variant="outline"
                        className="border-rose-300 text-rose-600 hover:bg-rose-50 h-8 px-3 text-xs rounded-lg"
                        onClick={() => setConfirmStudentId(student.id)}
                      >
                        Inactivate
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              {(!streakData.absent15Days || streakData.absent15Days.length === 0) && (
                <p className="text-center text-gray-400 py-8">No students flagged for inactivation</p>
              )}
            </div>
            <div className="p-4 border-t border-gray-200 bg-gray-50 rounded-b-2xl">
              <p className="text-xs text-gray-400 text-center">
                Inactivation will mark the student as inactive and release their assigned seat.
              </p>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
