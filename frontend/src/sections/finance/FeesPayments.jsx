import React, { useState, useEffect } from 'react';
import { 
  Search, 
  ChevronDown, 
  TrendingUp,
  TrendingDown,
  TriangleAlert,
  IndianRupee,
  Wallet,
  Loader2,
  Eye,
  FileText,
  Bell,
  Edit2,
  Trash2,
  MoreVertical,
  Users
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { paymentAPI, studentAPI, feeReminderAPI } from '../../services/api';
import { payments as mockPayments } from '../../data/mockData';
import { cn } from '../../lib/utils';

const getStatusColor = (status) => {
  switch (status) {
    case 'Paid':
      return 'bg-green-100 text-green-700 border-green-200';
    case 'Partial':
      return 'bg-yellow-100 text-yellow-700 border-yellow-200';
    case 'Overdue':
      return 'bg-red-100 text-red-700 border-red-200';
    case 'Unpaid':
      return 'bg-gray-100 text-gray-700 border-gray-200';
    default:
      return 'bg-gray-100 text-gray-700';
  }
};

export default function FeesPayments({ onAddReceipt, onViewOverdue, onViewReceiptDetails, onViewFeeReminders, onEditReceipt, onViewNetIncome }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [payments, setPayments] = useState([]);
  const [allPayments, setAllPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expectedCollection, setExpectedCollection] = useState(0);
  const [totalCollected, setTotalCollected] = useState(0);
  const [reminderCount, setReminderCount] = useState(0);
  const [currentMonth, setCurrentMonth] = useState('');
  const [sortOrder, setSortOrder] = useState('Recent');
  const [selectedMonth, setSelectedMonth] = useState('All');
  const [selectedYear, setSelectedYear] = useState('All');
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const [showMonthDropdown, setShowMonthDropdown] = useState(false);
  const [showYearDropdown, setShowYearDropdown] = useState(false);
  const [availableMonths, setAvailableMonths] = useState([]);
  const [availableYears, setAvailableYears] = useState([]);
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [dateFormat, setDateFormat] = useState(() => localStorage.getItem('app-date-format') || 'DD/MM/YYYY');

  // Listen for date format changes from Settings
  useEffect(() => {
    const handleStorageChange = () => {
      const newFormat = localStorage.getItem('app-date-format') || 'DD/MM/YYYY';
      setDateFormat(newFormat);
    };
    
    // Listen for storage changes (cross-tab)
    window.addEventListener('storage', handleStorageChange);
    
    // Also check periodically for same-tab changes
    const interval = setInterval(handleStorageChange, 1000);
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      clearInterval(interval);
    };
  }, []);

  // Handle delete payment
  const handleDeletePayment = async (e, paymentId) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this invoice?')) return;
    
    try {
      await paymentAPI.delete(paymentId);
      setPayments(prev => prev.filter(p => p.id !== paymentId));
      setAllPayments(prev => prev.filter(p => p.id !== paymentId));
    } catch (error) {
      console.error('Failed to delete payment:', error);
      alert('Failed to delete payment. Please try again.');
    }
  };

  // Handle edit payment
  const handleEditPayment = (e, payment) => {
    e.stopPropagation();
    setActiveDropdown(null);
    if (onEditReceipt) onEditReceipt(payment);
  };

  // Refresh payments after edit
  const refreshPayments = async () => {
    try {
      const paymentsData = await paymentAPI.getAll();
      setPayments(paymentsData);
      setAllPayments(paymentsData);
    } catch (error) {
      console.error('Failed to refresh payments:', error);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        
        // Get current month info
        const now = new Date();
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 
                          'July', 'August', 'September', 'October', 'November', 'December'];
        const currentMonthName = monthNames[now.getMonth()];
        const currentYear = now.getFullYear();
        setCurrentMonth(`${currentMonthName} ${currentYear}`);
        
        // Fetch all payments
        const paymentsData = await paymentAPI.getAll();
        setAllPayments(paymentsData);
        
        // Extract unique months and years from validTill dates
        const monthsSet = new Set();
        const yearsSet = new Set();
        
        paymentsData.forEach(p => {
          let dateStr = p.validTill;
          if (!dateStr) return;
          
          // Extract end date from "start - end" format
          if (dateStr.includes(' - ')) {
            dateStr = dateStr.split(' - ')[1]?.trim() || dateStr;
          } else if (dateStr.toLowerCase().includes(' to ')) {
            dateStr = dateStr.toLowerCase().split(' to ')[1]?.trim() || dateStr;
          }
          
          const date = new Date(dateStr);
          if (!isNaN(date.getTime())) {
            monthsSet.add(monthNames[date.getMonth()]);
            yearsSet.add(date.getFullYear().toString());
          }
        });
        
        // Sort months in calendar order
        const sortedMonths = Array.from(monthsSet).sort((a, b) => 
          monthNames.indexOf(a) - monthNames.indexOf(b)
        );
        setAvailableMonths(['All', ...sortedMonths]);
        
        // Sort years in descending order
        const sortedYears = Array.from(yearsSet).sort((a, b) => parseInt(b) - parseInt(a));
        setAvailableYears(['All', ...sortedYears]);
        
        setPayments(paymentsData);
        
        // Calculate total collected
        const totalCollectedAmount = paymentsData.reduce((sum, p) => sum + (p.amountPaid || 0), 0);
        setTotalCollected(totalCollectedAmount);
        
        // Fetch students to calculate expected monthly collection
        const studentsData = await studentAPI.getAll();
        const activeStudents = studentsData.filter(s => s.status === 'Active');
        // Sum of monthly fees from all active students
        const expected = activeStudents.reduce((sum, student) => sum + (student.monthlyFee || 0), 0);
        setExpectedCollection(expected);
        
        // Fetch reminder stats
        try {
          const reminderStats = await feeReminderAPI.getStats();
          setReminderCount(reminderStats.overdueStudents || 0);
        } catch (e) {
          setReminderCount(0);
        }
        
      } catch (error) {
        console.error('Failed to fetch data:', error);
        setPayments(mockPayments);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Get short month name for display
  const shortMonth = currentMonth.split(' ')[0]?.substring(0, 3) || 'All';
  
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 
                      'July', 'August', 'September', 'October', 'November', 'December'];

  // Filter payments by selected month and year based on validTill end date
  const getFilteredPaymentsByMonthYear = () => {
    return allPayments.filter(p => {
      if (selectedMonth === 'All' && selectedYear === 'All') return true;
      
      // Extract end date from validTill (format: "start - end" or single date)
      let dateStr = p.validTill;
      if (!dateStr) return selectedMonth === 'All' && selectedYear === 'All';
      
      if (dateStr.includes(' - ')) {
        dateStr = dateStr.split(' - ')[1]?.trim() || dateStr;
      } else if (dateStr.toLowerCase().includes(' to ')) {
        dateStr = dateStr.toLowerCase().split(' to ')[1]?.trim() || dateStr;
      }
      
      const parsedDate = new Date(dateStr);
      if (isNaN(parsedDate.getTime())) return selectedMonth === 'All' && selectedYear === 'All';
      
      const paymentMonth = monthNames[parsedDate.getMonth()];
      const paymentYear = parsedDate.getFullYear().toString();
      
      const matchesMonth = selectedMonth === 'All' || paymentMonth === selectedMonth;
      const matchesYear = selectedYear === 'All' || paymentYear === selectedYear;
      
      return matchesMonth && matchesYear;
    });
  };

  // Filter and sort payments
  const filteredPayments = getFilteredPaymentsByMonthYear()
    .filter(payment => {
      // Search filter
      const searchLower = searchQuery.toLowerCase();
      const matchesSearch = !searchQuery || 
        payment.studentName?.toLowerCase().includes(searchLower) ||
        payment.studentId?.toLowerCase().includes(searchLower) ||
        payment.receiptNo?.toLowerCase().includes(searchLower) ||
        payment.phone?.toLowerCase().includes(searchLower);
      
      return matchesSearch;
    })
    .sort((a, b) => {
      switch (sortOrder) {
        case 'A-Z':
          return (a.studentName || '').localeCompare(b.studentName || '');
        case 'Z-A':
          return (b.studentName || '').localeCompare(a.studentName || '');
        case 'Recent':
          return new Date(b.receiptDate || b.created_at || 0) - new Date(a.receiptDate || a.created_at || 0);
        case 'Oldest':
          return new Date(a.receiptDate || a.created_at || 0) - new Date(b.receiptDate || b.created_at || 0);
        case 'Amount High':
          return (b.amountPaid || 0) - (a.amountPaid || 0);
        case 'Amount Low':
          return (a.amountPaid || 0) - (b.amountPaid || 0);
        default:
          return 0;
      }
    });

  // Calculate collected amount for selected filters
  const selectedFilterCollected = getFilteredPaymentsByMonthYear().reduce((sum, p) => sum + (p.amountPaid || 0), 0);

  const sortOptions = ['A-Z', 'Z-A', 'Recent', 'Oldest', 'Amount High', 'Amount Low'];

  // Display label for stats
  const getDisplayLabel = () => {
    if (selectedMonth === 'All' && selectedYear === 'All') return 'All Time';
    if (selectedMonth === 'All') return selectedYear;
    if (selectedYear === 'All') return selectedMonth.substring(0, 3);
    return `${selectedMonth.substring(0, 3)} ${selectedYear}`;
  };
  const displayLabel = getDisplayLabel();
  
  const displayCollectionPercentage = expectedCollection > 0 
    ? Math.round((selectedFilterCollected / expectedCollection) * 100) 
    : 0;

  const stats = [
    { 
      label: 'Expected Collection', 
      value: `₹${expectedCollection.toLocaleString()}`, 
      change: `${displayCollectionPercentage}% collected`, 
      trend: displayCollectionPercentage >= 100 ? 'up' : 'down',
      icon: IndianRupee,
      color: 'bg-blue-100 text-blue-600',
      subtitle: `for ${displayLabel}`
    },
    { 
      label: `Collected (${displayLabel})`, 
      value: `₹${selectedFilterCollected.toLocaleString()}`, 
      change: displayCollectionPercentage >= 100 ? 'On Track' : `${Math.max(0, 100 - displayCollectionPercentage)}% pending`, 
      trend: 'up',
      icon: Wallet,
      color: 'bg-green-100 text-green-600'
    },
    { 
      label: 'Fee Reminders', 
      value: String(reminderCount), 
      change: 'Send Now', 
      trend: 'up',
      alert: true,
      icon: Bell,
      color: 'bg-amber-100 text-amber-600'
    },
  ];

  return (
    <div className="min-h-screen bg-stone-100 p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4 sm:mb-6 lg:mb-8">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Fees & Payments</h1>
          <p className="text-gray-500 text-sm sm:text-base">Monthly overview for <span className="font-medium text-gray-700">{currentMonth}</span></p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
          <Button
            variant="outline"
            className="border-orange-500 text-orange-500 hover:bg-orange-50 w-full sm:w-auto justify-center"
            onClick={onViewNetIncome}
            data-testid="view-net-income-btn"
          >
            <TrendingUp className="w-4 h-4 mr-2" />
            Net Income
          </Button>
          <Button
            className="bg-orange-500 hover:bg-orange-600 text-white w-full sm:w-auto justify-center"
            onClick={onAddReceipt}
            data-testid="add-receipt-btn"
          >
            <IndianRupee className="w-4 h-4 mr-2" />
            Add Receipt
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 lg:gap-6 mb-4 sm:mb-6 lg:mb-8">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          const isFeeRemindersCard = stat.label === 'Fee Reminders';
          
          return (
            <div 
              key={index} 
              className={cn(
                "bg-white rounded-2xl p-4 sm:p-6 shadow-card",
                isFeeRemindersCard && "cursor-pointer hover:shadow-lg transition-shadow",
                index === 2 && "sm:col-span-2 lg:col-span-1"
              )}
              onClick={() => isFeeRemindersCard && onViewFeeReminders && onViewFeeReminders()}
            >
              <div className="flex items-start justify-between mb-4">
                <div className={cn("w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center", stat.color)}>
                  <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <div className={cn(
                  "flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full",
                  stat.trend === 'up' ? "bg-red-100 text-red-600" : "bg-green-100 text-green-600"
                )}>
                  {stat.trend === 'up' ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  {stat.change}
                </div>
              </div>
              <h3 className="text-gray-500 text-sm mb-1">{stat.label}</h3>
              <p className="text-2xl sm:text-3xl font-bold text-gray-900">{stat.value}</p>
              <p className="text-xs text-gray-400 mt-2">Compared to last month</p>
            </div>
          );
        })}
      </div>

      {/* Search and Filters */}
      <div className="bg-white rounded-2xl p-4 shadow-card mb-6">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <Input
              placeholder="Search by Student Name, ID, or Receipt No..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-12 h-12 bg-gray-50 border-gray-200 rounded-xl"
              data-testid="search-input"
            />
          </div>
          <div className="flex gap-2">
            {/* Sort Dropdown */}
            <div className="relative">
              <button 
                className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm text-gray-700 hover:bg-gray-50 h-12"
                onClick={() => {
                  setShowSortDropdown(!showSortDropdown);
                  setShowMonthDropdown(false);
                }}
                data-testid="sort-dropdown"
              >
                Sort:
                <span className="font-medium">{sortOrder}</span>
                <ChevronDown className={cn("w-4 h-4 transition-transform", showSortDropdown && "rotate-180")} />
              </button>
              {showSortDropdown && (
                <div className="absolute top-full mt-1 right-0 bg-white border border-gray-200 rounded-xl shadow-lg z-10 min-w-[150px]">
                  {sortOptions.map(option => (
                    <button
                      key={option}
                      className={cn(
                        "w-full text-left px-4 py-2 text-sm hover:bg-gray-50 first:rounded-t-xl last:rounded-b-xl",
                        sortOrder === option && "bg-orange-50 text-orange-600 font-medium"
                      )}
                      onClick={() => {
                        setSortOrder(option);
                        setShowSortDropdown(false);
                      }}
                      data-testid={`sort-option-${option}`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              )}
            </div>
            
            {/* Month Filter Dropdown */}
            <div className="relative">
              <button 
                className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm text-gray-700 hover:bg-gray-50 h-12"
                onClick={() => {
                  setShowMonthDropdown(!showMonthDropdown);
                  setShowSortDropdown(false);
                }}
                data-testid="month-dropdown"
              >
                Month:
                <span className="font-medium">{selectedMonth}</span>
                <ChevronDown className={cn("w-4 h-4 transition-transform", showMonthDropdown && "rotate-180")} />
              </button>
              {showMonthDropdown && (
                <div className="absolute top-full mt-1 right-0 bg-white border border-gray-200 rounded-xl shadow-lg z-10 min-w-[160px] max-h-[300px] overflow-y-auto">
                  {availableMonths.map(option => (
                    <button
                      key={option}
                      className={cn(
                        "w-full text-left px-4 py-2 text-sm hover:bg-gray-50 first:rounded-t-xl last:rounded-b-xl",
                        selectedMonth === option && "bg-orange-50 text-orange-600 font-medium"
                      )}
                      onClick={() => {
                        setSelectedMonth(option);
                        setShowMonthDropdown(false);
                      }}
                      data-testid={`month-option-${option}`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              )}
            </div>
            
            {/* Year Filter Dropdown */}
            <div className="relative">
              <button 
                className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm text-gray-700 hover:bg-gray-50 h-12"
                onClick={() => {
                  setShowYearDropdown(!showYearDropdown);
                  setShowSortDropdown(false);
                  setShowMonthDropdown(false);
                }}
                data-testid="year-dropdown"
              >
                Year:
                <span className="font-medium">{selectedYear}</span>
                <ChevronDown className={cn("w-4 h-4 transition-transform", showYearDropdown && "rotate-180")} />
              </button>
              {showYearDropdown && (
                <div className="absolute top-full mt-1 right-0 bg-white border border-gray-200 rounded-xl shadow-lg z-10 min-w-[120px] max-h-[300px] overflow-y-auto">
                  {availableYears.map(option => (
                    <button
                      key={option}
                      className={cn(
                        "w-full text-left px-4 py-2 text-sm hover:bg-gray-50 first:rounded-t-xl last:rounded-b-xl",
                        selectedYear === option && "bg-orange-50 text-orange-600 font-medium"
                      )}
                      onClick={() => {
                        setSelectedYear(option);
                        setShowYearDropdown(false);
                      }}
                      data-testid={`year-option-${option}`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        
        {/* Active Filters */}
        {(searchQuery || selectedMonth !== 'All' || selectedYear !== 'All') && (
          <div className="flex items-center gap-2 mt-3 pt-3 border-t border-gray-100">
            <span className="text-xs text-gray-500">Active filters:</span>
            {searchQuery && (
              <span className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 rounded-lg text-xs">
                Search: "{searchQuery}"
                <button onClick={() => setSearchQuery('')} className="hover:text-red-500">×</button>
              </span>
            )}
            {selectedMonth !== 'All' && (
              <span className="inline-flex items-center gap-1 px-2 py-1 bg-orange-100 text-orange-700 rounded-lg text-xs">
                {selectedMonth}
                <button onClick={() => setSelectedMonth('All')} className="hover:text-red-500">×</button>
              </span>
            )}
            {selectedYear !== 'All' && (
              <span className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-700 rounded-lg text-xs">
                {selectedYear}
                <button onClick={() => setSelectedYear('All')} className="hover:text-red-500">×</button>
              </span>
            )}
            <button 
              onClick={() => { setSearchQuery(''); setSelectedMonth('All'); setSelectedYear('All'); }}
              className="text-xs text-gray-500 hover:text-red-500 ml-2"
            >
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* Payments Table */}
      <div className="bg-white rounded-2xl shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">Receipt Details</th>
                <th className="text-left py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">Student ID Number</th>
                <th className="text-left py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">Student</th>
                <th className="text-left py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">Phone Number</th>
                <th className="text-left py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">Starts At</th>
                <th className="text-left py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">Valid Till</th>
                <th className="text-left py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">Paid</th>
                <th className="text-left py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">Dues</th>
                <th className="text-left py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                <th className="text-center py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan="10" className="py-12 text-center text-gray-500">
                    <FileText className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                    <p className="font-medium">No payments found</p>
                    <p className="text-sm">Try adjusting your search or filters</p>
                  </td>
                </tr>
              ) : (
                filteredPayments.map((payment, index) => {
                // Format date based on user's preference from state
                const formatDate = (dateStr) => {
                  if (!dateStr || dateStr === '-') return '-';
                  try {
                    const date = new Date(dateStr);
                    if (isNaN(date.getTime())) return dateStr;
                    
                    const day = String(date.getDate()).padStart(2, '0');
                    const month = String(date.getMonth() + 1).padStart(2, '0');
                    const year = date.getFullYear();
                    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                    const monthShort = monthNames[date.getMonth()];
                    
                    switch (dateFormat) {
                      case 'DD/MM/YYYY':
                        return `${day}/${month}/${year}`;
                      case 'MM/DD/YYYY':
                        return `${month}/${day}/${year}`;
                      case 'YYYY-MM-DD':
                        return `${year}-${month}-${day}`;
                      case 'DD-MMM-YYYY':
                        return `${day}-${monthShort}-${year}`;
                      default:
                        return `${day}/${month}/${year}`;
                    }
                  } catch {
                    return dateStr;
                  }
                };
                
                // Extract start date from validTill (format: "start_date - end_date")
                const getStartDate = (validTill) => {
                  if (!validTill) return '-';
                  if (validTill.includes(' - ')) {
                    return formatDate(validTill.split(' - ')[0].trim());
                  }
                  if (validTill.toLowerCase().includes(' to ')) {
                    return formatDate(validTill.toLowerCase().split(' to ')[0].trim());
                  }
                  return '-';
                };
                
                const getEndDate = (validTill) => {
                  if (!validTill) return '-';
                  if (validTill.includes(' - ')) {
                    return formatDate(validTill.split(' - ')[1]?.trim() || validTill);
                  }
                  if (validTill.toLowerCase().includes(' to ')) {
                    return formatDate(validTill.toLowerCase().split(' to ')[1]?.trim() || validTill);
                  }
                  return formatDate(validTill);
                };
                
                return (
                <tr 
                  key={payment.id} 
                  className={cn(
                    "border-b border-gray-50 hover:bg-orange-50/50 transition-colors cursor-pointer",
                    index === filteredPayments.length - 1 && "border-b-0"
                  )}
                  onClick={() => onViewReceiptDetails && onViewReceiptDetails({
                    id: payment.studentId,
                    name: payment.studentName,
                    fatherName: payment.fatherName,
                    phone: payment.phone,
                    email: `${payment.studentName.toLowerCase().replace(' ', '.')}@email.com`,
                    seatNo: 'L1-A05',
                    room: 'General Hall',
                  })}
                  data-testid={`payment-row-${payment.id}`}
                >
                  <td className="py-4 px-6">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{payment.receiptNo}</p>
                      <p className="text-xs text-gray-500">{formatDate(payment.receiptDate)}</p>
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <span className="text-sm text-gray-900">{payment.studentId}</span>
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gradient-to-br from-orange-400 to-orange-600 rounded-full flex items-center justify-center">
                        <span className="text-white font-semibold text-sm">
                          {payment.studentName.split(' ').map(n => n[0]).join('')}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">{payment.studentName}</p>
                        <p className="text-xs text-gray-500">Father: {payment.fatherName}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <div>
                      <p className="text-sm text-gray-900">{payment.phone}</p>
                      <Badge variant="outline" className="bg-green-100 text-green-700 border-green-200 text-xs mt-1">
                        Verified
                      </Badge>
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <span className="text-sm text-gray-900">{getStartDate(payment.validTill)}</span>
                  </td>
                  <td className="py-4 px-6">
                    <span className="text-sm text-gray-900">{getEndDate(payment.validTill)}</span>
                  </td>
                  <td className="py-4 px-6">
                    <span className="text-sm font-medium text-gray-900">
                      ₹{payment.amountPaid.toLocaleString()}
                    </span>
                  </td>
                  <td className="py-4 px-6">
                    <span className={cn(
                      "text-sm font-medium",
                      payment.dues > 0 ? "text-red-600" : "text-gray-900"
                    )}>
                      ₹{payment.dues.toLocaleString()}
                    </span>
                  </td>
                  <td className="py-4 px-6">
                    <Badge 
                      variant="outline" 
                      className={cn("px-3 py-1 text-xs font-medium", getStatusColor(payment.status))}
                    >
                      {payment.status}
                    </Badge>
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={(e) => handleEditPayment(e, payment)}
                        className="p-2 text-gray-500 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors"
                        title="Edit Invoice"
                        data-testid={`edit-payment-${payment.id}`}
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={(e) => handleDeletePayment(e, payment.id)}
                        className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete Invoice"
                        data-testid={`delete-payment-${payment.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
                );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
