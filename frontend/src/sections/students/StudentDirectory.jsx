import React, { useState, useEffect } from 'react';
import { Search, Filter, X, Loader2, GraduationCap, Users, UserX, TrendingUp, Edit2, MoreVertical, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '../../components/ui/dropdown-menu';
import { studentAPI, seatAssignmentAPI, seatAPI } from '../../services/api';
import { students as mockStudents } from '../../data/mockData';
import { cn } from '../../lib/utils';
import DeleteConfirmationModal from '../../components/modals/DeleteConfirmationModal';
import InactiveStudentsModal from '../../components/modals/InactiveStudentsModal';
import RusticatedStudentsModal from '../../components/modals/RusticatedStudentsModal';
import { formatTimeRange } from '../../utils/dateFormatter';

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
    case 'Pending':
      return 'bg-orange-100 text-orange-700 border-orange-200';
    default:
      return 'bg-gray-100 text-gray-700';
  }
};

const getStudentStatusColor = (status) => {
  switch (status) {
    case 'Active':
      return 'bg-green-100 text-green-700 border-green-200';
    case 'Inactive':
      return 'bg-yellow-100 text-yellow-700 border-yellow-200';
    case 'Rusticated':
      return 'bg-red-100 text-red-700 border-red-200';
    default:
      return 'bg-gray-100 text-gray-700 border-gray-200';
  }
};

// Format date to readable format (e.g., "01 Feb 2026")
const formatDate = (dateStr) => {
  if (!dateStr || dateStr === '-') return '-';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    return date.toLocaleDateString('en-GB', { 
      day: '2-digit', 
      month: 'short', 
      year: 'numeric' 
    });
  } catch {
    return dateStr;
  }
};

export default function StudentDirectory({ onViewProfile, onAddStudent, onViewPaymentHistory, onViewSeatHistory, newStudentToShow, onNewStudentShown }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  
  // Seat to Hall mapping
  const [seatHallMap, setSeatHallMap] = useState({});
  
  // Delete modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  
  // Inactive students modal state
  const [inactiveModalOpen, setInactiveModalOpen] = useState(false);
  
  // Rusticated students modal state
  const [rusticatedModalOpen, setRusticatedModalOpen] = useState(false);
  
  const [filters, setFilters] = useState({
    month: '',
    hall: '',
    timeSlot: '',
    feesStatus: '',
  });

  // Function to fetch students
  const fetchStudents = async () => {
    try {
      setLoading(true);
      const data = await studentAPI.getAll();
      setStudents(data);
      return data;
    } catch (error) {
      console.error('Failed to fetch students, using mock data:', error);
      setStudents(mockStudents);
      return mockStudents;
    } finally {
      setLoading(false);
    }
  };

  // Function to fetch seats and create seatId to hall name mapping
  const fetchSeatsMapping = async () => {
    try {
      const seats = await seatAPI.getAll();
      const mapping = {};
      seats.forEach(seat => {
        if (seat.seatId && seat.room) {
          mapping[seat.seatId] = seat.room;
        }
      });
      setSeatHallMap(mapping);
    } catch (error) {
      console.error('Failed to fetch seats mapping:', error);
    }
  };

  // Helper function to get hall name from seat number
  const getHallName = (seatNo) => {
    if (!seatNo || seatNo === 'TBD' || seatNo === '-') return '-';
    return seatHallMap[seatNo] || '-';
  };

  // Handle delete student
  const handleDeleteStudent = async () => {
    if (!studentToDelete) return;
    
    setDeleteLoading(true);
    try {
      await studentAPI.delete(studentToDelete.id);
      await fetchStudents();
      setDeleteModalOpen(false);
      setStudentToDelete(null);
    } catch (error) {
      console.error('Failed to delete student:', error);
      alert('Failed to delete student. Please try again.');
    } finally {
      setDeleteLoading(false);
    }
  };

  // Handle deactivate student - release seat and mark inactive
  const handleDeactivateStudent = async (student) => {
    if (!confirm(`Are you sure you want to mark ${student.name} as inactive? This will also release their allocated seat.`)) {
      return;
    }
    
    try {
      // Release seat assignments for this student
      if (student.seatNo && student.seatNo !== 'TBD') {
        try {
          // Get all seat assignments for this student
          const assignments = await seatAssignmentAPI.getAll({ studentId: student.id, status: 'active' });
          // Cancel each assignment
          for (const assignment of assignments) {
            await seatAssignmentAPI.delete(assignment.id);
          }
        } catch (seatError) {
          console.error('Error releasing seat assignments:', seatError);
          // Try the old method - update seat directly
          try {
            const seats = await seatAPI.getAll();
            const studentSeat = seats.find(s => s.seatId === student.seatNo);
            if (studentSeat) {
              await seatAPI.update(studentSeat.id, { status: 'available', assignedTo: null });
            }
          } catch (e) {
            console.error('Error updating seat status:', e);
          }
        }
      }
      
      // Mark student as inactive and clear seat
      await studentAPI.update(student.id, { 
        status: 'Inactive',
        seatNo: 'TBD',
        endDate: new Date().toISOString().split('T')[0]
      });
      
      await fetchStudents();
      alert(`${student.name} has been marked as inactive and their seat has been released.`);
    } catch (error) {
      console.error('Failed to deactivate student:', error);
      alert('Failed to deactivate student. Please try again.');
    }
  };

  // Fetch students from API on mount
  useEffect(() => {
    fetchStudents();
    fetchSeatsMapping();
  }, []);

  // Handle new student to show - refresh list and open profile
  useEffect(() => {
    if (newStudentToShow) {
      fetchStudents().then((updatedStudents) => {
        // Find the newly created student in the updated list
        const student = updatedStudents.find(s => s.rollNo === newStudentToShow.rollNo);
        if (student && onViewProfile) {
          onViewProfile(student);
        }
        if (onNewStudentShown) {
          onNewStudentShown();
        }
      });
    }
  }, [newStudentToShow]);

  // Get unique values for filter dropdowns - derive halls from seatHallMap
  const halls = [...new Set(Object.values(seatHallMap))].filter(Boolean);
  const timeSlots = [...new Set(students.map(s => s.timeSlot))].filter(Boolean);
  
  // Generate month options for filter (last 12 months + next 3 months)
  const monthOptions = [];
  const now = new Date();
  // Add next 3 months
  for (let i = -3; i <= 12; i++) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const label = date.toLocaleString('en-US', { month: 'long', year: 'numeric' });
    monthOptions.push({ value, label });
  }

  // Apply filters - By default, only show Active students (exclude Inactive/Rusticated)
  const filteredStudents = students.filter((student) => {
    const matchesSearch = 
      student.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      student.rollNo?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      student.phone?.includes(searchQuery) ||
      student.email?.toLowerCase().includes(searchQuery.toLowerCase());

    // By default, only show Active students
    const matchesStatus = student.status === 'Active';
    
    // Filter by Valid Till month
    let matchesMonth = true;
    if (filters.month && filters.month !== ' ') {
      if (student.validTill) {
        const validTillMonth = student.validTill.substring(0, 7); // Get YYYY-MM
        matchesMonth = validTillMonth === filters.month;
      } else {
        matchesMonth = false;
      }
    }
    
    // Filter by Hall (derived from seat number)
    const studentHall = getHallName(student.seatNo);
    const matchesHall = !filters.hall || filters.hall === ' ' || studentHall === filters.hall;
    const matchesTimeSlot = !filters.timeSlot || filters.timeSlot === ' ' || student.timeSlot === filters.timeSlot;
    const matchesFeesStatus = !filters.feesStatus || filters.feesStatus === ' ' || student.feesStatus === filters.feesStatus;

    return matchesSearch && matchesStatus && matchesMonth && matchesHall && matchesTimeSlot && matchesFeesStatus;
  });

  const clearFilters = () => {
    setFilters({ month: '', hall: '', timeSlot: '', feesStatus: '' });
  };

  const activeFiltersCount = Object.values(filters).filter(v => v && v !== ' ').length;

  // Calculate stats from students data - only show active students in main list
  const activeStudentsList = students.filter(s => s.status === 'Active');
  const activeStudentsCount = activeStudentsList.length;
  const inactiveStudentsCount = students.filter(s => s.status === 'Inactive').length;
  const rusticatedStudentsCount = students.filter(s => s.status === 'Rusticated').length;
  const totalStudents = students.length;
  
  // Calculate students enrolled in current month
  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();
  const currentMonthName = new Date().toLocaleString('en-US', { month: 'long' });
  const enrolledThisMonth = students.filter(s => {
    if (!s.registrationDate) return false;
    try {
      const regDate = new Date(s.registrationDate);
      return regDate.getMonth() === currentMonth && regDate.getFullYear() === currentYear;
    } catch {
      return false;
    }
  }).length;
  
  // Calculate active percentage of total enrolled
  const activePercentage = totalStudents > 0 ? Math.round((activeStudentsCount / totalStudents) * 100) : 0;

  return (
    <div className="min-h-screen bg-stone-100 p-4 sm:p-6 lg:p-8 page-wrapper">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 sm:mb-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Students Directory</h1>
          <p className="text-gray-500 mt-1 text-sm sm:text-base">
            {filteredStudents.length} student{filteredStudents.length !== 1 ? 's' : ''} found
            {activeFiltersCount > 0 && ` (${activeFiltersCount} filter${activeFiltersCount !== 1 ? 's' : ''} applied)`}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
          <Button
            variant="outline"
            onClick={() => setInactiveModalOpen(true)}
            className="border-yellow-300 text-yellow-700 hover:bg-yellow-50 w-full sm:w-auto justify-center"
            data-testid="inactive-list-btn"
          >
            <UserX className="w-4 h-4 mr-2" />
            Inactive List
            {inactiveStudentsCount > 0 && (
              <span className="ml-2 bg-yellow-500 text-white text-xs px-2 py-0.5 rounded-full">
                {inactiveStudentsCount}
              </span>
            )}
          </Button>
          <Button
            variant="outline"
            onClick={() => setRusticatedModalOpen(true)}
            className="border-red-300 text-red-700 hover:bg-red-50 w-full sm:w-auto justify-center"
            data-testid="rusticated-list-btn"
          >
            <UserX className="w-4 h-4 mr-2" />
            Rusticated
            {rusticatedStudentsCount > 0 && (
              <span className="ml-2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                {rusticatedStudentsCount}
              </span>
            )}
          </Button>
          <Button
            onClick={onAddStudent}
            className="bg-orange-500 hover:bg-orange-600 text-white w-full sm:w-auto justify-center"
            data-testid="add-student-btn"
          >
            + Add Student
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 lg:gap-6 mb-4 sm:mb-6">
        <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-gray-100">
          <div className="flex items-start justify-between mb-4">
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-purple-100 rounded-xl flex items-center justify-center">
              <GraduationCap className="w-5 h-5 sm:w-6 sm:h-6 text-purple-500" />
            </div>
            {activePercentage > 0 && (
              <div className="flex items-center gap-1 text-sm text-green-500 font-medium">
                <TrendingUp className="w-4 h-4" />
                {activePercentage}%
              </div>
            )}
          </div>
          <h3 className="text-gray-500 text-sm font-medium mb-1">Active Students</h3>
          <p className="text-2xl sm:text-3xl font-bold text-gray-900">{activeStudentsCount.toLocaleString()}</p>
          <p className="text-xs sm:text-sm text-green-500 mt-2">↗ {activePercentage}% of total enrolled</p>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-gray-100">
          <div className="flex items-start justify-between mb-4">
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-orange-100 rounded-xl flex items-center justify-center">
              <Users className="w-5 h-5 sm:w-6 sm:h-6 text-orange-500" />
            </div>
          </div>
          <h3 className="text-gray-500 text-sm font-medium mb-1">Enrolled This Month</h3>
          <p className="text-2xl sm:text-3xl font-bold text-gray-900">{enrolledThisMonth.toLocaleString()}</p>
          <p className="text-xs sm:text-sm text-gray-500 mt-2">New admissions in {currentMonthName}</p>
        </div>

        <div 
          className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-gray-100 cursor-pointer hover:border-yellow-300 transition-colors sm:col-span-2 lg:col-span-1"
          onClick={() => setInactiveModalOpen(true)}
        >
          <div className="flex items-start justify-between mb-4">
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-yellow-100 rounded-xl flex items-center justify-center">
              <UserX className="w-5 h-5 sm:w-6 sm:h-6 text-yellow-500" />
            </div>
          </div>
          <h3 className="text-gray-500 text-sm font-medium mb-1">Inactive Students</h3>
          <p className="text-2xl sm:text-3xl font-bold text-gray-900">{inactiveStudentsCount.toLocaleString()}</p>
          <p className="text-xs sm:text-sm text-yellow-600 mt-2">Click to view inactive list</p>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-gray-100 mb-4 sm:mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <Input
                type="text"
                placeholder="Search by name, roll no, phone, or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          <Button
            variant="outline"
            onClick={() => setShowFilters(!showFilters)}
            className="relative"
          >
            <Filter className="w-4 h-4 mr-2" />
            Filters
            {activeFiltersCount > 0 && (
              <span className="absolute -top-2 -right-2 w-6 h-6 bg-orange-500 text-white text-xs rounded-full flex items-center justify-center">
                {activeFiltersCount}
              </span>
            )}
          </Button>
        </div>

        {showFilters && (
          <div className="mt-4 pt-4 border-t border-gray-200">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Valid Till</label>
                <Select value={filters.month} onValueChange={(value) => setFilters({ ...filters, month: value })}>
                  <SelectTrigger><SelectValue placeholder="All Months" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value=" ">All Months</SelectItem>
                    {monthOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Hall</label>
                <Select value={filters.hall} onValueChange={(value) => setFilters({ ...filters, hall: value })}>
                  <SelectTrigger><SelectValue placeholder="All Halls" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value=" ">All Halls</SelectItem>
                    {halls.map((hall) => (
                      <SelectItem key={hall} value={hall}>{hall}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Time Slot</label>
                <Select value={filters.timeSlot} onValueChange={(value) => setFilters({ ...filters, timeSlot: value })}>
                  <SelectTrigger><SelectValue placeholder="All Slots" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value=" ">All Slots</SelectItem>
                    {timeSlots.map((slot) => (
                      <SelectItem key={slot} value={slot}>{slot}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Fees Status</label>
                <Select value={filters.feesStatus} onValueChange={(value) => setFilters({ ...filters, feesStatus: value })}>
                  <SelectTrigger><SelectValue placeholder="All Status" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value=" ">All Status</SelectItem>
                    <SelectItem value="Paid">Paid</SelectItem>
                    <SelectItem value="Partial">Partial</SelectItem>
                    <SelectItem value="Overdue">Overdue</SelectItem>
                    <SelectItem value="Unpaid">Unpaid</SelectItem>
                    <SelectItem value="Pending">Pending</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {activeFiltersCount > 0 && (
              <div className="mt-4 flex justify-end">
                <Button variant="ghost" size="sm" onClick={clearFilters} className="text-gray-600 hover:text-gray-900">
                  <X className="w-4 h-4 mr-1" /> Clear all filters
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Students Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
            <span className="ml-3 text-gray-500">Loading students...</span>
          </div>
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left py-3 sm:py-4 px-3 sm:px-6 text-xs sm:text-sm font-semibold text-gray-700">Roll No</th>
                <th className="text-left py-3 sm:py-4 px-3 sm:px-6 text-xs sm:text-sm font-semibold text-gray-700">Student</th>
                <th className="text-left py-3 sm:py-4 px-3 sm:px-6 text-xs sm:text-sm font-semibold text-gray-700">Hall</th>
                <th className="text-left py-3 sm:py-4 px-3 sm:px-6 text-xs sm:text-sm font-semibold text-gray-700">Seat No</th>
                <th className="text-left py-3 sm:py-4 px-3 sm:px-6 text-xs sm:text-sm font-semibold text-gray-700">Time Slot</th>
                <th className="text-left py-3 sm:py-4 px-3 sm:px-6 text-xs sm:text-sm font-semibold text-gray-700">Valid Till</th>
                <th className="text-left py-3 sm:py-4 px-3 sm:px-6 text-xs sm:text-sm font-semibold text-gray-700">Fees</th>
                <th className="text-left py-3 sm:py-4 px-3 sm:px-6 text-xs sm:text-sm font-semibold text-gray-700">Amount</th>
                <th className="text-left py-3 sm:py-4 px-3 sm:px-6 text-xs sm:text-sm font-semibold text-gray-700">Status</th>
                <th className="text-left py-3 sm:py-4 px-3 sm:px-6 text-xs sm:text-sm font-semibold text-gray-700">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-gray-500">
                    No students found
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student) => (
                  <tr
                    key={student.id}
                    className="border-b border-gray-100 hover:bg-gray-50 transition-colors"
                  >
                    <td className="py-4 px-6 cursor-pointer" onClick={() => onViewProfile(student)}>
                      <span className="font-mono text-sm text-gray-900">{student.rollNo}</span>
                    </td>
                    <td className="py-4 px-6 cursor-pointer" onClick={() => onViewProfile(student)}>
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center flex-shrink-0">
                          <span className="text-white font-semibold text-sm">
                            {student.name.split(' ').map(n => n[0]).join('').toUpperCase()}
                          </span>
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{student.name}</p>
                          <p className="text-sm text-gray-500">{student.phone}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <span className="text-sm text-gray-700">{getHallName(student.seatNo)}</span>
                    </td>
                    <td 
                      className="py-4 px-6 cursor-pointer hover:bg-blue-50 rounded transition-colors"
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewSeatHistory && onViewSeatHistory(student);
                      }}
                      data-testid={`seat-no-${student.id}`}
                    >
                      <span className="text-sm font-medium text-blue-600 hover:text-blue-700 underline decoration-dotted underline-offset-2">
                        {student.seatNo || '-'}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="text-sm text-gray-700">
                        {formatTimeRange(student.timeSlot) || '-'}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="text-sm text-gray-700">
                        {formatDate(student.validTill) || '-'}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <Badge className={cn("font-medium", getStatusColor(student.feesStatus))}>
                        {student.feesStatus}
                      </Badge>
                    </td>
                    <td 
                      className="py-4 px-6 cursor-pointer hover:bg-orange-50 rounded transition-colors"
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewPaymentHistory && onViewPaymentHistory(student);
                      }}
                    >
                      <span className="text-sm font-medium text-orange-600 hover:text-orange-700 underline decoration-dotted underline-offset-2">
                        ₹{student.amountPaid?.toLocaleString() || '0'}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <Badge className={cn("font-medium", getStudentStatusColor(student.status))}>
                        {student.status}
                      </Badge>
                    </td>
                    <td className="py-4 px-6">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0" data-testid={`student-actions-${student.id}`}>
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem onClick={() => onViewProfile(student)}>
                            View Profile
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => onViewPaymentHistory && onViewPaymentHistory(student)}>
                            Payment History
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => onViewSeatHistory && onViewSeatHistory(student)}>
                            Seat History
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem 
                            onClick={async () => {
                              if (window.confirm(`Change ${student.name}'s status to Active?`)) {
                                try {
                                  await studentAPI.updateStatus(student.id, 'Active');
                                  fetchStudents();
                                } catch (err) {
                                  alert('Failed to update status');
                                }
                              }
                            }}
                            className="text-green-600"
                          >
                            <span className="w-2 h-2 rounded-full bg-green-500 mr-2"></span>
                            Set Active
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={() => handleDeactivateStudent(student)}
                            className="text-yellow-600"
                          >
                            <UserX className="w-4 h-4 mr-2" />
                            Mark Inactive & Release Seat
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={async () => {
                              if (window.confirm(`Change ${student.name}'s status to Rusticated? This will also release their seat.`)) {
                                try {
                                  await handleDeactivateStudent({ ...student, status: 'Rusticated' });
                                  await studentAPI.updateStatus(student.id, 'Rusticated');
                                  fetchStudents();
                                } catch (err) {
                                  alert('Failed to update status');
                                }
                              }
                            }}
                            className="text-red-600"
                          >
                            <span className="w-2 h-2 rounded-full bg-red-500 mr-2"></span>
                            Set Rusticated
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem 
                            onClick={() => {
                              setStudentToDelete(student);
                              setDeleteModalOpen(true);
                            }}
                            className="text-red-600 focus:text-red-600 focus:bg-red-50"
                            data-testid={`delete-student-${student.id}`}
                          >
                            <Trash2 className="w-4 h-4 mr-2" />
                            Delete Student
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <DeleteConfirmationModal
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setStudentToDelete(null);
        }}
        onConfirm={handleDeleteStudent}
        title="Delete Student"
        itemName={studentToDelete?.name || ''}
        itemType="student"
        loading={deleteLoading}
      />

      {/* Inactive Students Modal */}
      <InactiveStudentsModal
        isOpen={inactiveModalOpen}
        onClose={() => setInactiveModalOpen(false)}
        onReactivate={fetchStudents}
      />

      {/* Rusticated Students Modal */}
      <RusticatedStudentsModal
        isOpen={rusticatedModalOpen}
        onClose={() => setRusticatedModalOpen(false)}
        onReactivate={fetchStudents}
      />
    </div>
  );
}
