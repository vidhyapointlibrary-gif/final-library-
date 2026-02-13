import React, { useState, useEffect, useMemo, useCallback, memo, useRef } from 'react';
import ReactDOM from 'react-dom';
import { 
  Search, 
  ArrowLeft, 
  TrendingUp,
  AlertTriangle,
  UserX,
  Calendar,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Users,
  Award,
  Clock,
  Shield,
  X,
  Check,
  RefreshCw
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { cn } from '../../lib/utils';
import { attendanceAPI } from '../../services/api';

const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Memoized Status Cell Component
const StatusCell = memo(function StatusCell({ status, isHoliday, isFuture, isAbsent, isOnLeave, holidayName }) {
  if (isHoliday) {
    return (
      <span 
        className="inline-flex items-center justify-center w-7 h-7 rounded-md text-xs font-semibold text-rose-600 bg-rose-100 cursor-help shadow-sm"
        title={holidayName || 'Holiday'}
      >
        H
      </span>
    );
  }
  
  if (isOnLeave || status === 'OL') {
    return (
      <span 
        className={cn(
          "inline-flex items-center justify-center w-7 h-7 rounded-md text-xs font-semibold shadow-sm text-purple-600 bg-purple-100 border border-purple-300",
          isFuture && "border-2 border-dashed"
        )}
        title="On Leave"
      >
        OL
      </span>
    );
  }
  
  if (isFuture) {
    if (status === 'P') {
      return (
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-md text-xs font-semibold border-2 border-dashed shadow-sm text-emerald-600 bg-emerald-50 border-emerald-300">
          {status}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center justify-center w-7 h-7 rounded-md text-xs bg-stone-50 border border-dashed border-stone-200" />
    );
  }
  
  if (!status || status === '' || isAbsent) {
    return (
      <span className="inline-flex items-center justify-center w-7 h-7 rounded-md text-xs bg-stone-100 border border-stone-200" />
    );
  }
  
  return (
    <span className={cn(
      "inline-flex items-center justify-center w-7 h-7 rounded-md text-xs font-semibold shadow-sm transition-transform hover:scale-110",
      status === 'P' && "text-emerald-700 bg-emerald-100 border border-emerald-300"
    )}>
      {status}
    </span>
  );
});

// Memoized Student Row Component
const StudentRow = memo(function StudentRow({ student, daysInMonth, onViewReport }) {
  const initials = student.name?.split(' ').map(n => n[0]).join('').substring(0, 2) || '??';
  
  return (
    <tr className="border-b border-stone-100 hover:bg-amber-50/30 transition-colors group">
      <td className="sticky left-0 z-10 bg-white group-hover:bg-amber-50/30 py-3 px-3 transition-colors">
        <span className="text-sm font-mono text-stone-500">{student.rollNo}</span>
      </td>
      <td className="sticky left-[60px] z-10 bg-white group-hover:bg-amber-50/30 py-3 px-3 transition-colors">
        <div 
          className="flex items-center gap-3 cursor-pointer"
          onClick={() => onViewReport?.(student)}
        >
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center flex-shrink-0 shadow-sm">
            <span className="text-white text-xs font-bold">{initials}</span>
          </div>
          <span className="font-medium text-stone-800 hover:text-amber-600 transition-colors truncate max-w-[140px]">
            {student.name}
          </span>
        </div>
      </td>
      <td className="py-3 px-2 text-center">
        <span className="text-sm font-mono text-stone-500">{student.seatNo || '-'}</span>
      </td>
      {student.dailyAttendance?.slice(0, daysInMonth).map((day, idx) => (
        <td key={idx} className="py-2 px-1 text-center">
          <StatusCell 
            status={day.status} 
            isHoliday={day.isHoliday}
            isFuture={day.isFuture}
            isAbsent={day.isAbsent}
            isOnLeave={day.isOnLeave}
            holidayName={day.holidayName}
          />
        </td>
      ))}
      <td className="py-3 px-3 text-center sticky right-[120px] z-10 bg-white group-hover:bg-amber-50/30 transition-colors">
        <span className="inline-flex items-center justify-center min-w-[28px] h-7 px-2 rounded-full text-sm font-bold text-emerald-700 bg-emerald-100">
          {student.presentDays}
        </span>
      </td>
      <td className="py-3 px-3 text-center sticky right-[80px] z-10 bg-white group-hover:bg-amber-50/30 transition-colors">
        <span className="inline-flex items-center justify-center min-w-[28px] h-7 px-2 rounded-full text-sm font-bold text-rose-700 bg-rose-100">
          {student.absentDays}
        </span>
      </td>
      <td className="py-3 px-3 text-center sticky right-[40px] z-10 bg-white group-hover:bg-amber-50/30 transition-colors">
        <span className="inline-flex items-center justify-center min-w-[28px] h-7 px-2 rounded-full text-sm font-bold text-purple-700 bg-purple-100">
          {student.leaveDays || 0}
        </span>
      </td>
      <td className="py-3 px-3 text-center sticky right-0 z-10 bg-white group-hover:bg-amber-50/30 transition-colors">
        <span className={cn(
          "inline-flex items-center justify-center min-w-[44px] h-7 px-2 rounded-full text-sm font-bold",
          student.percentage >= 80 ? "text-emerald-700 bg-emerald-100" :
          student.percentage >= 50 ? "text-amber-700 bg-amber-100" :
          "text-rose-700 bg-rose-100"
        )}>
          {student.percentage}%
        </span>
      </td>
    </tr>
  );
});

// Stat Card Component
const StatCard = memo(function StatCard({ icon: Icon, label, value, sublabel, color, delay = 0 }) {
  return (
    <div 
      className="card-stat animate-fade-in"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start justify-between">
        <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center shadow-lg", color)}>
          <Icon className="w-6 h-6 text-white" />
        </div>
      </div>
      <div className="mt-4">
        <p className="text-sm text-stone-500 font-medium">{label}</p>
        <p className="text-2xl font-heading font-bold text-stone-900 mt-1">{value}</p>
        {sublabel && <p className="text-xs text-stone-400 mt-1">{sublabel}</p>}
      </div>
    </div>
  );
});

// Alert Card Component  
const AlertCard = memo(function AlertCard({ title, subtitle, count, color, icon: Icon, students = [], onViewAll }) {
  return (
    <div className={cn("rounded-2xl p-5 border", color)}>
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={cn(
            "w-10 h-10 rounded-xl flex items-center justify-center",
            color.includes('amber') ? "bg-amber-500" : "bg-rose-500"
          )}>
            <Icon className="w-5 h-5 text-white" />
          </div>
          <div>
            <h4 className="font-semibold text-stone-800">{title}</h4>
            <p className="text-xs text-stone-500">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={cn(
            "px-3 py-1 rounded-full text-sm font-bold",
            color.includes('amber') ? "bg-amber-100 text-amber-700" : "bg-rose-100 text-rose-700"
          )}>
            {count} Students
          </span>
          {students.length > 0 && onViewAll && (
            <Button 
              data-testid="view-all-7days-btn"
              size="sm"
              className={cn(
                "text-xs px-3 py-1 h-7 rounded-full",
                color.includes('amber') ? "bg-amber-600 hover:bg-amber-700 text-white" : "bg-rose-600 hover:bg-rose-700 text-white"
              )}
              onClick={onViewAll}
            >
              <Users className="w-3 h-3 mr-1" />
              View All
            </Button>
          )}
        </div>
      </div>
      {students.length > 0 ? (
        <div className="space-y-2 max-h-32 overflow-y-auto scrollbar-thin">
          {students.slice(0, 5).map((s, i) => (
            <div key={i} className="flex items-center justify-between py-1.5 px-2 rounded-lg bg-white/60">
              <span className="text-sm font-medium text-stone-700 truncate">{s.name}</span>
              <span className="text-xs text-stone-500">{s.consecutiveAbsentDays} days</span>
            </div>
          ))}
          {students.length > 5 && (
            <p className="text-xs text-stone-400 text-center pt-1">+{students.length - 5} more. Click "View All" to see complete list.</p>
          )}
        </div>
      ) : (
        <p className="text-sm text-stone-400 text-center py-4">No students in this category</p>
      )}
    </div>
  );
});

export default function AttendanceRegister({ onBack, onViewStudentReport }) {
  const today = new Date();
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [registerData, setRegisterData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(50);
  const [pagination, setPagination] = useState(null);
  
  // Cross-month streak data
  const [streakData, setStreakData] = useState({ absent7Days: [], absent15Days: [] });
  const [streakLoading, setStreakLoading] = useState(true);
  
  // Rustication modal
  const [showRusticationModal, setShowRusticationModal] = useState(false);
  const [rusticatingId, setRusticatingId] = useState(null);
  const [confirmStudentId, setConfirmStudentId] = useState(null);
  
  // 7+ Days Absent modal
  const [show7DaysModal, setShow7DaysModal] = useState(false);

  // Table scroll ref for performance
  const tableRef = useRef(null);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch data with refresh option
  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    
    try {
      const data = await attendanceAPI.getRegister(
        selectedMonth, 
        selectedYear, 
        currentPage, 
        itemsPerPage,
        debouncedSearch
      );
      setRegisterData(data);
      setPagination({
        total: data.totalStudents,
        page: data.page,
        totalPages: data.totalPages,
        hasNext: data.page < data.totalPages,
        hasPrev: data.page > 1
      });
    } catch (err) {
      console.error('Failed to fetch register:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedMonth, selectedYear, currentPage, itemsPerPage, debouncedSearch]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Navigation handlers
  const handlePrevMonth = useCallback(() => {
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear(y => y - 1);
    } else {
      setSelectedMonth(m => m - 1);
    }
    setCurrentPage(1);
  }, [selectedMonth]);

  const handleNextMonth = useCallback(() => {
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear(y => y + 1);
    } else {
      setSelectedMonth(m => m + 1);
    }
    setCurrentPage(1);
  }, [selectedMonth]);

  // Fetch cross-month streak data from backend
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

  // Rusticate a student
  const handleRusticate = useCallback(async (studentId) => {
    setRusticatingId(studentId);
    try {
      await attendanceAPI.rusticateStudent(studentId);
      // Refresh streaks and register data
      fetchStreaks();
      setConfirmStudentId(null);
      // Refresh register
      const data = await attendanceAPI.getRegister(selectedMonth, selectedYear, currentPage, itemsPerPage, debouncedSearch);
      setRegisterData(data);
    } catch (err) {
      console.error('Failed to rusticate student:', err);
    } finally {
      setRusticatingId(null);
    }
  }, [fetchStreaks, selectedMonth, selectedYear, currentPage, itemsPerPage, debouncedSearch]);

  // Average daily attendance from register data
  const avgDailyAttendance = useMemo(() => {
    if (!registerData) return 0;
    const totalPresentPerDay = registerData.totalPresentPerDay || {};
    const dailyCounts = Object.values(totalPresentPerDay).filter(count => count > 0);
    return dailyCounts.length > 0 
      ? Math.round(dailyCounts.reduce((sum, count) => sum + count, 0) / dailyCounts.length)
      : 0;
  }, [registerData]);

  // Get most punctual from API response (calculated across ALL students)
  const mostPunctual = registerData?.summary?.mostPunctual || null;

  const daysInMonth = registerData?.daysInMonth || 0;
  const totalPresent = registerData?.totalPresentPerDay || {};

  return (
    <div className="min-h-screen bg-stone-100 p-4 lg:p-6 page-wrapper">
      {/* Header */}
      <div className="mb-6">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-stone-600 hover:text-stone-900 mb-4 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="text-sm font-medium">Back to Attendance</span>
        </button>
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-heading font-bold text-stone-900">Attendance Register</h1>
            <p className="text-stone-500">
              Complete monthly attendance for {registerData?.totalStudents || 0} active students
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => fetchData(true)}
              disabled={refreshing}
              className="rounded-xl hover:bg-stone-100"
              data-testid="refresh-register-btn"
            >
              <RefreshCw className={cn("w-4 h-4", refreshing && "animate-spin")} />
            </Button>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
              <Input
                placeholder="Search student..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 w-64 bg-white border-stone-200 rounded-xl focus:ring-amber-500/20 focus:border-amber-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Month Navigation */}
      <div className="card-default mb-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={handlePrevMonth}
              className="rounded-xl hover:bg-stone-100"
            >
              <ChevronLeft className="w-5 h-5" />
            </Button>
            <div className="flex items-center gap-2 min-w-[180px] justify-center">
              <Calendar className="w-5 h-5 text-amber-500" />
              <span className="text-lg font-heading font-bold text-stone-900">
                {monthNames[selectedMonth - 1]} {selectedYear}
              </span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleNextMonth}
              className="rounded-xl hover:bg-stone-100"
            >
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>
          
          {/* Legend */}
          <div className="hidden md:flex items-center gap-6 text-sm">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-emerald-100 border border-emerald-300 flex items-center justify-center text-xs font-bold text-emerald-700">P</span>
              <span className="text-stone-600">Present</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-stone-100 border border-stone-200" />
              <span className="text-stone-600">Absent</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-purple-100 border border-purple-300 flex items-center justify-center text-xs font-bold text-purple-700">OL</span>
              <span className="text-stone-600">On Leave</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-rose-100 border border-rose-300 flex items-center justify-center text-xs font-bold text-rose-700">H</span>
              <span className="text-stone-600">Holiday</span>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Section */}
      {!loading && registerData && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard
            icon={TrendingUp}
            label="Avg. Daily Attendance"
            value={`${avgDailyAttendance} / ${registerData.totalStudents}`}
            sublabel={`${monthNames[selectedMonth - 1]} ${selectedYear}`}
            color="bg-emerald-500"
            delay={0}
          />
          <StatCard
            icon={Award}
            label="Most Punctual"
            value={mostPunctual?.name || 'N/A'}
            sublabel={mostPunctual ? `${mostPunctual.presentDays} days present` : ''}
            color="bg-amber-500"
            delay={50}
          />
          <StatCard
            icon={Users}
            label="Total Students"
            value={registerData.totalStudents}
            sublabel="Active this month"
            color="bg-violet-500"
            delay={100}
          />
          <StatCard
            icon={Clock}
            label="Working Days"
            value={registerData.workingDays || daysInMonth}
            sublabel={`in ${monthNames[selectedMonth - 1]}`}
            color="bg-sky-500"
            delay={150}
          />
        </div>
      )}

      {/* Alert Cards - Cross-month streak data, only for current month */}
      {!streakLoading && selectedMonth === (today.getMonth() + 1) && selectedYear === today.getFullYear() && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
          <AlertCard
            title="7+ Continuous Days Absent"
            subtitle="Students needing attention"
            count={streakData.absent7Days?.length || 0}
            color="bg-amber-50 border-amber-200"
            icon={AlertTriangle}
            students={streakData.absent7Days || []}
            onViewAll={() => setShow7DaysModal(true)}
          />
          <div className={cn("rounded-2xl p-5 border", "bg-rose-50 border-rose-200")}>
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-rose-500">
                  <UserX className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h4 className="font-semibold text-stone-800">15+ Continuous Days Absent</h4>
                  <p className="text-xs text-stone-500">Critical - Action required</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full text-sm font-bold bg-rose-100 text-rose-700">
                  {streakData.absent15Days?.length || 0} Students
                </span>
                {(streakData.absent15Days?.length || 0) > 0 && (
                  <Button 
                    data-testid="review-rusticate-btn"
                    size="sm"
                    className="bg-rose-600 hover:bg-rose-700 text-white text-xs px-3 py-1 h-7 rounded-full"
                    onClick={() => setShowRusticationModal(true)}
                  >
                    <Shield className="w-3 h-3 mr-1" />
                    Review & Inactivate
                  </Button>
                )}
              </div>
            </div>
            {(streakData.absent15Days?.length || 0) > 0 ? (
              <div className="space-y-2 max-h-32 overflow-y-auto scrollbar-thin">
                {streakData.absent15Days.slice(0, 5).map((s, i) => (
                  <div key={i} className="flex items-center justify-between py-1.5 px-2 rounded-lg bg-white/60">
                    <span className="text-sm font-medium text-stone-700 truncate">{s.name}</span>
                    <span className="text-xs text-stone-500">{s.consecutiveAbsentDays} days</span>
                  </div>
                ))}
                {streakData.absent15Days.length > 5 && (
                  <p className="text-xs text-stone-400 text-center pt-1">+{streakData.absent15Days.length - 5} more</p>
                )}
              </div>
            ) : (
              <p className="text-sm text-stone-400 text-center py-4">No students in this category</p>
            )}
          </div>
        </div>
      )}

      {/* Rustication Review Modal */}
      {showRusticationModal && ReactDOM.createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm" data-testid="rustication-modal">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl mx-4 max-h-[80vh] flex flex-col animate-fade-in">
            <div className="flex items-center justify-between p-6 border-b border-stone-200">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-rose-500">
                  <Shield className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-heading font-bold text-stone-900">Inactivation Review</h3>
                  <p className="text-sm text-stone-500">{streakData.absent15Days?.length || 0} students with 15+ days continuous absence</p>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={() => { setShowRusticationModal(false); setConfirmStudentId(null); }} data-testid="close-rustication-modal">
                <X className="w-5 h-5" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-3">
              {(streakData.absent15Days || []).map((student) => (
                <div key={student.id} className="flex items-center justify-between p-4 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 transition-colors" data-testid={`rustication-row-${student.id}`}>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-rose-100 flex items-center justify-center text-rose-700 text-sm font-bold shrink-0">
                        {student.name?.charAt(0) || '?'}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-stone-800 truncate">{student.name}</p>
                        <p className="text-xs text-stone-500">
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
                <p className="text-center text-stone-400 py-8">No students flagged for rustication</p>
              )}
            </div>
            <div className="p-4 border-t border-stone-200 bg-stone-50 rounded-b-2xl">
              <p className="text-xs text-stone-400 text-center">
                Inactivation will mark the student as inactive and release their assigned seat.
              </p>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* 7+ Days Absent Students Modal */}
      {show7DaysModal && ReactDOM.createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm" data-testid="7days-absent-modal">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl mx-4 max-h-[85vh] flex flex-col animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-gradient-to-br from-amber-500 to-orange-500 shadow-lg shadow-amber-200/50">
                  <AlertTriangle className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-xl font-heading font-bold text-stone-900">Students Absent 7+ Days</h3>
                  <p className="text-sm text-stone-500">{streakData.absent7Days?.length || 0} students need your attention</p>
                </div>
              </div>
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setShow7DaysModal(false)} 
                className="rounded-xl hover:bg-amber-100"
                data-testid="close-7days-modal"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>
            
            {/* Search & Filter */}
            <div className="px-6 py-4 bg-stone-50 border-b border-stone-100">
              <p className="text-xs text-amber-700 bg-amber-100 px-3 py-2 rounded-lg inline-flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5" />
                These students have been continuously absent for 7 or more days. Consider reaching out to them.
              </p>
            </div>
            
            {/* Student List */}
            <div className="flex-1 overflow-y-auto p-6">
              {(streakData.absent7Days?.length || 0) > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(streakData.absent7Days || []).map((student, index) => (
                    <div 
                      key={student.id} 
                      className="flex items-center justify-between p-4 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 hover:shadow-md transition-all"
                      data-testid={`7days-student-${student.id}`}
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div className="w-11 h-11 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white font-bold shrink-0 shadow-md">
                          {student.name?.charAt(0) || '?'}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-stone-800 truncate">{student.name}</p>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs text-stone-500">Roll: {student.rollNo}</span>
                            {student.seatNo && student.seatNo !== 'TBD' && student.seatNo !== '-' && (
                              <span className="text-xs text-amber-600">Seat: {student.seatNo}</span>
                            )}
                          </div>
                          {student.phone && (
                            <p className="text-xs text-stone-500 mt-1">📞 {student.phone}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2 ml-3">
                        <span className="px-3 py-1.5 rounded-full text-xs font-bold bg-amber-100 text-amber-700 border border-amber-300">
                          {student.consecutiveAbsentDays} days
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Check className="w-8 h-8 text-green-600" />
                  </div>
                  <p className="text-stone-600 font-medium">All students are attending regularly!</p>
                  <p className="text-sm text-stone-400 mt-1">No students with 7+ consecutive days absence</p>
                </div>
              )}
            </div>
            
            {/* Footer */}
            <div className="p-4 border-t border-stone-200 bg-stone-50 rounded-b-2xl">
              <div className="flex items-center justify-between">
                <p className="text-xs text-stone-400">
                  Students with 15+ days absence will appear in the critical section for inactivation review.
                </p>
                <Button 
                  size="sm" 
                  variant="outline"
                  className="text-xs"
                  onClick={() => setShow7DaysModal(false)}
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Main Table */}
      <div className="card-default overflow-hidden mb-6">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
            <span className="ml-3 text-stone-500">Loading attendance data...</span>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full min-w-max">
                <thead>
                  <tr className="bg-stone-50 border-b border-stone-200">
                    <th className="sticky left-0 z-20 bg-stone-50 py-3 px-3 text-left text-xs font-semibold text-stone-600 uppercase tracking-wider w-[60px]">
                      Roll
                    </th>
                    <th className="sticky left-[60px] z-20 bg-stone-50 py-3 px-3 text-left text-xs font-semibold text-stone-600 uppercase tracking-wider min-w-[180px]">
                      Student
                    </th>
                    <th className="py-3 px-2 text-center text-xs font-semibold text-stone-600 uppercase tracking-wider w-[50px]">
                      Seat
                    </th>
                    {Array.from({ length: daysInMonth }, (_, i) => (
                      <th key={i} className="py-3 px-1 text-center text-xs font-semibold text-stone-500 w-[36px]">
                        {String(i + 1).padStart(2, '0')}
                      </th>
                    ))}
                    <th className="sticky right-[120px] z-20 bg-stone-50 py-3 px-3 text-center text-xs font-semibold text-emerald-700 uppercase tracking-wider">
                      P
                    </th>
                    <th className="sticky right-[80px] z-20 bg-stone-50 py-3 px-3 text-center text-xs font-semibold text-rose-700 uppercase tracking-wider">
                      A
                    </th>
                    <th className="sticky right-[40px] z-20 bg-stone-50 py-3 px-3 text-center text-xs font-semibold text-purple-700 uppercase tracking-wider">
                      OL
                    </th>
                    <th className="sticky right-0 z-20 bg-stone-50 py-3 px-3 text-center text-xs font-semibold text-stone-600 uppercase tracking-wider">
                      %
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {registerData?.students?.map((student) => (
                    <StudentRow 
                      key={student.id} 
                      student={student}
                      daysInMonth={daysInMonth}
                      onViewReport={onViewStudentReport}
                    />
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-stone-50 border-t-2 border-stone-200">
                    <td colSpan={3} className="sticky left-0 z-10 bg-stone-50 py-3 px-4 font-semibold text-stone-700">
                      Daily Present Count
                    </td>
                    {Array.from({ length: daysInMonth }, (_, i) => (
                      <td key={i} className="py-3 px-1 text-center">
                        <span className="text-sm font-bold text-stone-600">
                          {totalPresent[i + 1] || 0}
                        </span>
                      </td>
                    ))}
                    <td colSpan={4} className="sticky right-0 z-10 bg-stone-50" />
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Pagination */}
            {pagination && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-stone-100 bg-stone-50/50">
                <div className="flex items-center gap-2 text-sm text-stone-500">
                  <span>Showing</span>
                  <select
                    value={itemsPerPage}
                    onChange={(e) => {
                      setItemsPerPage(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="px-2 py-1 rounded-lg border border-stone-200 bg-white text-sm focus:ring-amber-500 focus:border-amber-500"
                  >
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                  <span>of {pagination.total} students</span>
                </div>
                
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCurrentPage(1)}
                    disabled={!pagination.hasPrev}
                    className="rounded-lg"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <ChevronLeft className="w-4 h-4 -ml-2" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCurrentPage(p => p - 1)}
                    disabled={!pagination.hasPrev}
                    className="rounded-lg"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  
                  {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                    let pageNum;
                    if (pagination.totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (currentPage <= 3) {
                      pageNum = i + 1;
                    } else if (currentPage >= pagination.totalPages - 2) {
                      pageNum = pagination.totalPages - 4 + i;
                    } else {
                      pageNum = currentPage - 2 + i;
                    }
                    return (
                      <Button
                        key={pageNum}
                        variant={currentPage === pageNum ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setCurrentPage(pageNum)}
                        className={cn(
                          "rounded-lg min-w-[36px]",
                          currentPage === pageNum && "bg-amber-500 hover:bg-amber-600 text-white"
                        )}
                      >
                        {pageNum}
                      </Button>
                    );
                  })}
                  
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCurrentPage(p => p + 1)}
                    disabled={!pagination.hasNext}
                    className="rounded-lg"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCurrentPage(pagination.totalPages)}
                    disabled={!pagination.hasNext}
                    className="rounded-lg"
                  >
                    <ChevronRight className="w-4 h-4" />
                    <ChevronRight className="w-4 h-4 -ml-2" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
