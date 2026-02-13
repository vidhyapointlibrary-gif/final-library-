import React, { useState, useEffect, useRef } from 'react';
import { 
  GraduationCap, 
  Armchair, 
  TriangleAlert, 
  Bell, 
  TrendingUp, 
  TrendingDown,
  ChevronDown,
  Search,
  FileText,
  UserPlus,
  Loader2,
  Calendar,
  ClipboardCheck,
  Briefcase,
  User,
  Phone,
  X
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { dashboardAPI, attendanceAPI, studentAPI } from '../../services/api';
import { cn } from '../../lib/utils';
import QuickAttendanceModal from '../../components/modals/QuickAttendanceModal';
import QuickStaffAttendanceModal from '../../components/modals/QuickStaffAttendanceModal';
import SeatAvailabilityModal from '../../components/modals/SeatAvailabilityModal';
import FeeCollectionWidget from '../../components/widgets/FeeCollectionWidget';

// Chart wrapper to prevent dimension errors during initial render
const ChartWrapper = ({ children, width, height, className }) => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 50);
    return () => clearTimeout(timer);
  }, []);
  
  if (!mounted) {
    return <div className={className} style={{ width, height }} />;
  }
  return children;
};

const StatCard = ({ 
  title, 
  value, 
  subtitle, 
  icon: Icon, 
  trend, 
  trendValue, 
  trendUp,
  color,
  onClick,
  clickable
}) => (
  <div 
    className={cn(
      "card-stat group animate-fade-in",
      clickable && "cursor-pointer hover:shadow-lg hover:scale-[1.02] transition-all"
    )}
    data-testid={`stat-${title.toLowerCase().replace(/\s+/g, '-')}`}
    onClick={onClick}
  >
    <div className="flex items-start justify-between mb-4">
      <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110 shadow-lg", color)}>
        <Icon className="w-6 h-6 text-white" />
      </div>
      {trend && (
        <div className={cn(
          "flex items-center gap-1 text-sm font-semibold px-2.5 py-1 rounded-full",
          trendUp ? "text-emerald-700 bg-emerald-100" : "text-red-700 bg-red-100"
        )}>
          {trendUp ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
          {trend}
        </div>
      )}
    </div>
    <h3 className="text-stone-500 text-sm font-medium mb-1">{title}</h3>
    <div className="flex items-baseline gap-1">
      <span className="text-3xl font-heading font-bold text-stone-900">{value}</span>
      {subtitle && <span className="text-stone-400 text-lg">{subtitle}</span>}
    </div>
    {trendValue && (
      <p className={cn(
        "text-sm mt-2 font-medium",
        trendUp ? "text-emerald-600" : "text-red-500"
      )}>
        {trendValue}
      </p>
    )}
    {clickable && (
      <p className="text-xs text-amber-600 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
        Click to view details →
      </p>
    )}
  </div>
);

export default function Dashboard({ onNavigate, onViewStudentProfile, onNewRegistration, onAddReceipt }) {
  const [compareEnabled, setCompareEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [trafficLoading, setTrafficLoading] = useState(true);
  const [dashboardStats, setDashboardStats] = useState({
    activeStudents: 0,
    activeStudentsChange: 0,
    activeStudentsChangeUp: true,
    seatsAvailable: 0,
    totalSeats: 0,
    seatsChange: 0,
    seatsChangeUp: false,
    pendingDues: 0,
    duesChange: 0,
    duesChangeUp: false,
    importantReminders: 0,
    actionsRequired: false,
  });
  const [trafficData, setTrafficData] = useState([]);
  const [trafficDateRange, setTrafficDateRange] = useState(null);
  const [trafficTotals, setTrafficTotals] = useState({ current: 0, previous: 0, change: 0 });
  const [feeBreakdownData, setFeeBreakdownData] = useState([]);
  const [feeOverview, setFeeOverview] = useState({ totalCollected: 0, pendingDues: 0, expectedCollection: 0, collectionPercentage: 0 });
  const [currentMonth, setCurrentMonth] = useState('');
  const [expenseData, setExpenseData] = useState([]);
  const [expenseTotals, setExpenseTotals] = useState({ total: 0, categories: 0 });
  const [selectedDays, setSelectedDays] = useState(15);
  const [showDaysDropdown, setShowDaysDropdown] = useState(false);
  const [showQuickAttendance, setShowQuickAttendance] = useState(false);
  const [showStaffAttendance, setShowStaffAttendance] = useState(false);
  const [showSeatAvailability, setShowSeatAvailability] = useState(false);
  
  // Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [allStudents, setAllStudents] = useState([]);
  const searchRef = useRef(null);

  // Fetch all students for search
  useEffect(() => {
    const fetchStudents = async () => {
      try {
        const students = await studentAPI.getAll();
        setAllStudents(students);
      } catch (error) {
        console.error('Failed to fetch students:', error);
      }
    };
    fetchStudents();
  }, []);

  // Handle search
  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }

    setSearchLoading(true);
    const query = searchQuery.toLowerCase().trim();
    
    const filtered = allStudents.filter(student => 
      student.name?.toLowerCase().includes(query) ||
      student.rollNo?.toLowerCase().includes(query) ||
      student.fatherName?.toLowerCase().includes(query) ||
      student.phone?.includes(query)
    );
    
    setSearchResults(filtered.slice(0, 8)); // Limit to 8 results
    setShowSearchResults(true);
    setSearchLoading(false);
  }, [searchQuery, allStudents]);

  // Close search results when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setShowSearchResults(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleStudentClick = (student) => {
    setShowSearchResults(false);
    setSearchQuery('');
    if (onViewStudentProfile) {
      onViewStudentProfile(student);
    }
  };

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const data = await dashboardAPI.getStats();
      setDashboardStats(data.stats);
      setFeeBreakdownData(data.feeBreakdown || []);
      setFeeOverview(data.feeOverview || { totalCollected: 0, pendingDues: 0, expectedCollection: 0, collectionPercentage: 0 });
      setCurrentMonth(data.currentMonth || new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }));
      setExpenseData(data.expenseDistribution || []);
      setExpenseTotals(data.expenseTotals || { total: 0, categories: 0 });
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
      // Keep zeros on error - no mock data
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Fetch traffic data separately when days or compare changes
  const fetchTrafficData = async () => {
    try {
      setTrafficLoading(true);
      const data = await dashboardAPI.getTraffic(selectedDays, compareEnabled);
      setTrafficData(data.traffic);
      setTrafficDateRange(data.dateRange);
      setTrafficTotals(data.totals);
    } catch (error) {
      console.error('Failed to fetch traffic data:', error);
      setTrafficData([]);
    } finally {
      setTrafficLoading(false);
    }
  };

  useEffect(() => {
    fetchTrafficData();
  }, [selectedDays, compareEnabled]);

  const handleAttendanceSaved = () => {
    // Refresh traffic data after attendance is saved
    fetchTrafficData();
    fetchDashboardData();
  };

  const daysOptions = [
    { label: 'Last 7 Days', value: 7 },
    { label: 'Last 15 Days', value: 15 },
    { label: 'Last 30 Days', value: 30 },
  ];

  return (
    <div className="min-h-screen bg-stone-100 p-4 sm:p-6 lg:p-8 page-wrapper">
      {/* Quick Attendance Modal */}
      <QuickAttendanceModal 
        isOpen={showQuickAttendance}
        onClose={() => setShowQuickAttendance(false)}
        onSuccess={handleAttendanceSaved}
      />
      
      {/* Staff Attendance Modal */}
      <QuickStaffAttendanceModal 
        isOpen={showStaffAttendance}
        onClose={() => setShowStaffAttendance(false)}
        onSuccess={handleAttendanceSaved}
      />
      
      {/* Seat Availability Modal */}
      <SeatAvailabilityModal
        isOpen={showSeatAvailability}
        onClose={() => setShowSeatAvailability(false)}
        onNavigateToSeat={(seat) => {
          setShowSeatAvailability(false);
          onNavigate?.('seat-management');
        }}
      />

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6 sm:mb-8">
        <div>
          <h1 className="text-xl sm:text-2xl font-heading font-bold text-stone-900">Dashboard</h1>
          <p className="text-stone-500 text-sm sm:text-base">Welcome back! Here's what's happening today.</p>
        </div>
        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 sm:gap-3">
          <Button
            variant="outline"
            className="bg-white border-emerald-200 hover:bg-emerald-50 text-emerald-700 rounded-xl w-full sm:w-auto justify-center"
            onClick={() => setShowQuickAttendance(true)}
            data-testid="quick-attendance-btn"
          >
            <ClipboardCheck className="w-4 h-4 mr-2" />
            <span className="hidden xs:inline">ADD </span>ATTENDANCE
          </Button>
          <Button
            variant="outline"
            className="bg-white border-stone-200 hover:bg-stone-50 text-stone-700 rounded-xl w-full sm:w-auto justify-center"
            onClick={() => onAddReceipt && onAddReceipt()}
            data-testid="add-receipt-btn"
          >
            <FileText className="w-4 h-4 mr-2" />
            <span className="hidden xs:inline">ADD </span>RECEIPT
          </Button>
          <Button
            className="bg-amber-500 hover:bg-amber-600 text-white rounded-xl shadow-lg shadow-amber-500/25 w-full sm:w-auto justify-center"
            onClick={() => onNewRegistration && onNewRegistration()}
            data-testid="new-registration-btn"
          >
            <UserPlus className="w-4 h-4 mr-2" />
            <span className="hidden xs:inline">NEW </span>REGISTRATION
          </Button>
          
          {/* Search Students */}
          <div className="relative hidden md:block" ref={searchRef}>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400 z-10" />
            <Input
              placeholder="Search students..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => searchQuery.length >= 2 && setShowSearchResults(true)}
              className="pl-10 pr-8 w-72 bg-white border-stone-200 rounded-xl"
              data-testid="student-search-input"
            />
            {searchQuery && (
              <button 
                onClick={() => { setSearchQuery(''); setShowSearchResults(false); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            
            {/* Search Results Dropdown */}
            {showSearchResults && (
              <div className="absolute top-full mt-2 left-0 w-96 bg-white rounded-xl shadow-lg border border-gray-200 z-50 overflow-hidden">
                <div className="p-3 border-b border-gray-100 bg-gray-50">
                  <p className="text-xs text-gray-500 font-medium">
                    {searchLoading ? 'Searching...' : `${searchResults.length} student${searchResults.length !== 1 ? 's' : ''} found`}
                  </p>
                </div>
                
                {searchResults.length === 0 && !searchLoading ? (
                  <div className="p-6 text-center">
                    <User className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                    <p className="text-gray-500 font-medium">No students found</p>
                    <p className="text-xs text-gray-400 mt-1">Try searching by name, roll no, father's name or phone</p>
                  </div>
                ) : (
                  <div className="max-h-80 overflow-y-auto">
                    {searchResults.map((student) => (
                      <div
                        key={student.id}
                        onClick={() => handleStudentClick(student)}
                        className="flex items-center gap-3 p-3 hover:bg-orange-50 cursor-pointer border-b border-gray-50 last:border-0 transition-colors"
                        data-testid={`search-result-${student.id}`}
                      >
                        <div className="w-10 h-10 bg-gradient-to-br from-orange-400 to-orange-600 rounded-full flex items-center justify-center flex-shrink-0">
                          <span className="text-white font-semibold text-sm">
                            {student.name?.split(' ').map(n => n[0]).join('').substring(0, 2)}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-900 truncate">{student.name}</p>
                          <div className="flex items-center gap-3 text-xs text-gray-500">
                            <span className="flex items-center gap-1">
                              <GraduationCap className="w-3 h-3" />
                              {student.rollNo}
                            </span>
                            {student.phone && (
                              <span className="flex items-center gap-1">
                                <Phone className="w-3 h-3" />
                                {student.phone}
                              </span>
                            )}
                          </div>
                          {student.fatherName && (
                            <p className="text-xs text-gray-400 truncate">F/N: {student.fatherName}</p>
                          )}
                        </div>
                        <div className="flex-shrink-0">
                          <span className={cn(
                            "px-2 py-1 rounded-full text-xs font-medium",
                            student.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                          )}>
                            {student.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                
                {searchResults.length > 0 && (
                  <div className="p-2 border-t border-gray-100 bg-gray-50">
                    <button 
                      onClick={() => {
                        onNavigate('students');
                        setShowSearchResults(false);
                      }}
                      className="w-full text-center text-sm text-orange-600 hover:text-orange-700 font-medium py-1"
                    >
                      View all in Students Directory →
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-6 mb-6 sm:mb-8">
        <StatCard
          title="Active Students"
          value={dashboardStats.activeStudents.toLocaleString()}
          subtitle=""
          icon={GraduationCap}
          trend={dashboardStats.activeStudentsChange ? `${Math.abs(dashboardStats.activeStudentsChange)}%` : null}
          trendValue={dashboardStats.activeStudentsChange ? (dashboardStats.activeStudentsChangeUp ? "↗ increase" : "↘ decrease") : null}
          trendUp={dashboardStats.activeStudentsChangeUp}
          color="bg-violet-500 shadow-violet-500/30"
        />
        <StatCard
          title="Seats/Slots Available"
          value={dashboardStats.seatsAvailable}
          subtitle={`/${dashboardStats.totalSeats}`}
          icon={Armchair}
          trend={dashboardStats.totalSeats > 0 ? `${Math.round((dashboardStats.seatsAvailable / dashboardStats.totalSeats) * 100)}%` : null}
          trendValue={dashboardStats.totalSeats > 0 ? (dashboardStats.seatsAvailable > 0 ? "slots available" : "fully occupied") : null}
          trendUp={dashboardStats.seatsAvailable > 0}
          color="bg-amber-500 shadow-amber-500/30"
          clickable={true}
          onClick={() => setShowSeatAvailability(true)}
        />
        <StatCard
          title="Pending Dues"
          value={`₹${dashboardStats.pendingDues.toLocaleString('en-IN')}`}
          subtitle=""
          icon={TriangleAlert}
          trend={dashboardStats.duesChange ? `${dashboardStats.duesChange}%` : null}
          trendValue={dashboardStats.duesChange ? (dashboardStats.duesChangeUp ? "↗ collected" : "↘ collected") : null}
          trendUp={dashboardStats.duesChangeUp}
          color="bg-sky-500 shadow-sky-500/30"
        />
        <StatCard
          title="Important Reminders"
          value={dashboardStats.importantReminders}
          subtitle=""
          icon={Bell}
          trendValue={dashboardStats.importantReminders > 0 ? "Actions Required" : "All caught up"}
          trendUp={dashboardStats.importantReminders === 0}
          color="bg-rose-500 shadow-rose-500/30"
        />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
        {/* Student Fees Overview */}
        <div className="card-default">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-heading font-bold text-stone-900">Student Fees Overview</h3>
              <p className="text-stone-500 text-sm">{currentMonth} - Current month fee collection status</p>
            </div>
          </div>
          
          <div className="flex items-center gap-8">
            {/* Circular Progress */}
            <div className="relative w-40 h-40 flex-shrink-0">
              <ChartWrapper width={160} height={160}>
                <ResponsiveContainer width={160} height={160}>
                  <PieChart>
                    <Pie
                      data={[
                        { value: feeOverview.collectionPercentage }, 
                        { value: 100 - feeOverview.collectionPercentage }
                      ]}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={70}
                      startAngle={90}
                      endAngle={-270}
                      dataKey="value"
                    >
                      <Cell fill="#10B981" />
                      <Cell fill="#E5E7EB" />
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </ChartWrapper>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold text-stone-900">{feeOverview.collectionPercentage}%</span>
                <span className="text-xs text-stone-500">Collected</span>
              </div>
            </div>
            
            {/* Stats */}
            <div className="flex-1 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-stone-500 text-sm">Total Collected</p>
                  <p className="text-xl font-bold text-emerald-600">₹{feeOverview.totalCollected?.toLocaleString('en-IN') || '0'}</p>
                </div>
                <div>
                  <p className="text-stone-500 text-sm">Expected Collection</p>
                  <p className="text-xl font-bold text-stone-900">₹{feeOverview.expectedCollection?.toLocaleString('en-IN') || '0'}</p>
                  <p className="text-xs text-stone-400">Sum of monthly fees</p>
                </div>
              </div>
              <span className={cn(
                "inline-flex items-center px-2.5 py-1 text-xs font-semibold rounded-full",
                feeOverview.collectionPercentage >= 80 
                  ? "bg-emerald-100 text-emerald-700" 
                  : feeOverview.collectionPercentage >= 50 
                    ? "bg-amber-100 text-amber-700"
                    : "bg-red-100 text-red-700"
              )}>
                {feeOverview.collectionPercentage >= 80 ? 'On Track' : feeOverview.collectionPercentage >= 50 ? 'Needs Attention' : 'Action Required'}
              </span>
              
              <div className="space-y-2">
                {feeBreakdownData.map((item, index) => (
                  <div key={index} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-2 h-2 rounded-full" 
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-sm text-stone-600">{item.name}</span>
                    </div>
                    <span className="text-sm font-medium text-stone-900 currency">
                      ₹{item.value?.toLocaleString('en-IN') || '0'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Attendance Traffic */}
        <div className="card-default">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-heading font-bold text-stone-900">Attendance Traffic</h3>
              <p className="text-stone-500 text-sm">Daily student attendance from register</p>
            </div>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <div 
                  className={cn(
                    "w-10 h-5 rounded-full transition-colors relative",
                    compareEnabled ? "bg-amber-500" : "bg-stone-300"
                  )}
                  onClick={() => setCompareEnabled(!compareEnabled)}
                >
                  <div 
                    className={cn(
                      "w-4 h-4 bg-white rounded-full absolute top-0.5 transition-all",
                      compareEnabled ? "left-5" : "left-0.5"
                    )}
                  />
                </div>
                <span className="text-sm text-gray-600">Compare</span>
              </label>
            </div>
          </div>
          
          <div className="flex items-center gap-4 mb-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <span className="w-4 h-4 bg-orange-500 rounded" />
              Current Period ({trafficTotals.current} visits)
            </div>
            {compareEnabled && (
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <span className="w-4 h-4 bg-gray-300 rounded" />
                Previous Period ({trafficTotals.previous} visits)
              </div>
            )}
            {trafficTotals.change !== 0 && (
              <div className={cn(
                "flex items-center gap-1 text-sm font-medium ml-auto",
                trafficTotals.change > 0 ? "text-green-500" : "text-red-500"
              )}>
                {trafficTotals.change > 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                {Math.abs(trafficTotals.change)}% {trafficTotals.change > 0 ? 'increase' : 'decrease'}
              </div>
            )}
          </div>
          
          <div className="h-64 w-full min-w-0">
            {trafficLoading ? (
              <div className="h-full flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
              </div>
            ) : trafficData.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-500">
                <Calendar className="w-12 h-12 mb-2 text-gray-300" />
                <p>No attendance data available</p>
                <p className="text-sm">Start marking attendance to see traffic</p>
              </div>
            ) : (
              <ChartWrapper width="100%" height={256} className="w-full h-64">
                <ResponsiveContainer width="99%" height={256}>
                  <BarChart data={trafficData} barGap={2}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                    <XAxis 
                      dataKey="name" 
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#6B7280', fontSize: 10 }}
                      interval={selectedDays > 15 ? 2 : 0}
                      angle={selectedDays > 15 ? -45 : 0}
                      textAnchor={selectedDays > 15 ? "end" : "middle"}
                      height={selectedDays > 15 ? 60 : 30}
                    />
                    <YAxis 
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#6B7280', fontSize: 12 }}
                    />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'white', 
                        border: 'none', 
                        borderRadius: '8px',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                      }}
                      formatter={(value, name) => [
                        value, 
                        name === 'current' ? 'Current Period' : 'Previous Period'
                      ]}
                      labelFormatter={(label, payload) => {
                        if (payload && payload[0]) {
                          return `${payload[0].payload.date} (${payload[0].payload.dayName})`;
                        }
                        return label;
                      }}
                    />
                    <Bar 
                      dataKey="current" 
                      fill="#F59E0B" 
                      radius={[4, 4, 0, 0]}
                      maxBarSize={selectedDays > 15 ? 20 : 40}
                    />
                    {compareEnabled && (
                      <Bar 
                        dataKey="previous" 
                        fill="#D1D5DB" 
                        radius={[4, 4, 0, 0]}
                        maxBarSize={selectedDays > 15 ? 20 : 40}
                      />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </ChartWrapper>
            )}
          </div>
          
          <div className="flex items-center justify-between mt-4 pt-4 border-t border-stone-100">
            <div className="flex items-center gap-2 text-sm text-stone-500">
              <Calendar className="w-4 h-4" />
              {trafficDateRange ? (
                <>
                  {trafficDateRange.start}
                  <span className="text-stone-300">to</span>
                  {trafficDateRange.end}
                </>
              ) : (
                'Loading...'
              )}
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <button 
                  className="flex items-center gap-2 px-3 py-2 bg-stone-100 rounded-lg text-sm text-stone-700 hover:bg-stone-200 transition-colors"
                  onClick={() => setShowDaysDropdown(!showDaysDropdown)}
                >
                  {daysOptions.find(o => o.value === selectedDays)?.label || 'Last 15 Days'}
                  <ChevronDown className="w-4 h-4" />
                </button>
                {showDaysDropdown && (
                  <div className="absolute right-0 top-full mt-1 bg-white rounded-lg shadow-lg border border-stone-200 py-1 z-10 min-w-[140px]">
                    {daysOptions.map((option) => (
                      <button
                        key={option.value}
                        className={cn(
                          "w-full text-left px-4 py-2 text-sm hover:bg-stone-50",
                          selectedDays === option.value ? "text-amber-600 font-medium" : "text-stone-700"
                        )}
                        onClick={() => {
                          setSelectedDays(option.value);
                          setShowDaysDropdown(false);
                        }}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Fee Collection Trends Widget */}
      <div className="mt-6">
        <FeeCollectionWidget />
      </div>
    </div>
  );
}
