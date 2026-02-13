import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft,
  Check,
  X,
  CheckCircle2,
  XCircle,
  Clock,
  User,
  Phone,
  Armchair,
  Search,
  Filter,
  MoreVertical,
  AlertCircle,
  CreditCard,
  ChevronDown,
  Loader2,
  UserPlus,
  ArrowRightLeft,
  RefreshCw,
  CheckSquare,
  Square,
  History,
  Zap
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Input } from '../../components/ui/input';
import { Checkbox } from '../../components/ui/checkbox';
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
} from '../../components/ui/dropdown-menu';
import { cn } from '../../lib/utils';
import { reminderAPI, seatAPI, seatAssignmentAPI, waitlistAPI, activityLogAPI } from '../../services/api';

const categoryInfo = {
  change_seat: { title: 'Change Seat Requests', subtitle: 'Manage seat change requests from students', icon: Armchair, color: 'bg-orange-500' },
  change_time: { title: 'Change Time Slot Requests', subtitle: 'Manage time slot change requests', icon: Clock, color: 'bg-blue-500' },
  waiting_list: { title: 'Waiting List', subtitle: 'Manage candidates on the waiting list', icon: Clock, color: 'bg-yellow-500' },
};

const statusConfig = {
  Pending: { label: 'Pending', color: 'bg-yellow-100 text-yellow-700 border-yellow-200', icon: Clock },
  pending: { label: 'Pending', color: 'bg-yellow-100 text-yellow-700 border-yellow-200', icon: Clock },
  Processing: { label: 'Processing', color: 'bg-purple-100 text-purple-700 border-purple-200', icon: RefreshCw },
  processing: { label: 'Processing', color: 'bg-purple-100 text-purple-700 border-purple-200', icon: RefreshCw },
  Approved: { label: 'Approved', color: 'bg-green-100 text-green-700 border-green-200', icon: CheckCircle2 },
  approved: { label: 'Approved', color: 'bg-green-100 text-green-700 border-green-200', icon: CheckCircle2 },
  Rejected: { label: 'Rejected', color: 'bg-red-100 text-red-700 border-red-200', icon: XCircle },
  rejected: { label: 'Rejected', color: 'bg-red-100 text-red-700 border-red-200', icon: XCircle },
  Completed: { label: 'Completed', color: 'bg-blue-100 text-blue-700 border-blue-200', icon: Check },
  completed: { label: 'Completed', color: 'bg-blue-100 text-blue-700 border-blue-200', icon: Check },
};

export default function RequestManagement({ category, onBack }) {
  const [requests, setRequests] = useState([]);
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmAction, setConfirmAction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  
  // Assign seat modal state (for waiting_list)
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [availableSeats, setAvailableSeats] = useState([]);
  const [selectedSeat, setSelectedSeat] = useState('');
  const [assignLoading, setAssignLoading] = useState(false);
  const [seatsLoading, setSeatsLoading] = useState(false);
  
  // Process change seat modal state (for change_seat)
  const [showProcessChangeModal, setShowProcessChangeModal] = useState(false);
  const [changeRequest, setChangeRequest] = useState(null);
  const [processLoading, setProcessLoading] = useState(false);
  const [newSeatForChange, setNewSeatForChange] = useState('');
  const [availableSeatsForChange, setAvailableSeatsForChange] = useState([]);
  const [changeSeatsLoading, setChangeSeatsLoading] = useState(false);
  
  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkLoading, setBulkLoading] = useState(false);
  
  // Activity log state
  const [showActivityLog, setShowActivityLog] = useState(false);
  const [activityLogs, setActivityLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);

  const info = categoryInfo[category];
  const Icon = info?.icon || User;

  // Fetch reminders from API
  useEffect(() => {
    const fetchReminders = async () => {
      try {
        setLoading(true);
        const data = await reminderAPI.getAll({ type: category });
        setRequests(data);
      } catch (error) {
        console.error('Failed to fetch reminders:', error);
        setRequests([]);
      } finally {
        setLoading(false);
      }
    };
    fetchReminders();
  }, [category]);

  const filteredRequests = requests.filter(req => {
    const matchesStatus = filterStatus === 'all' || req.status?.toLowerCase() === filterStatus;
    const matchesSearch = req.studentName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          req.studentId?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          req.phone?.includes(searchQuery);
    return matchesStatus && matchesSearch;
  });

  const handleAction = async (requestId, action) => {
    setActionLoading(requestId);
    try {
      // Map action to status - capitalize first letter
      const statusMap = {
        approved: 'Approved',
        rejected: 'Rejected', 
        completed: 'Completed',
        pending: 'Pending'
      };
      const newStatus = statusMap[action] || action;
      
      // Find the request to get its type
      const request = requests.find(r => r.id === requestId);
      
      // For approvals, use the specific approval APIs that update student profiles
      if (newStatus === 'Approved' && request) {
        if (category === 'change_seat' || request.type === 'change_seat') {
          await reminderAPI.approveSeatChange(requestId);
        } else if (category === 'change_time' || request.type === 'change_time') {
          await reminderAPI.approveTimeChange(requestId);
        } else if (category === 'waiting_list' || request.type === 'waiting_list') {
          await reminderAPI.approveWaitingList(requestId);
        } else {
          await reminderAPI.updateStatus(requestId, newStatus);
        }
      } else {
        await reminderAPI.updateStatus(requestId, newStatus);
      }
      
      // Update local state
      setRequests(prev => prev.map(req => {
        if (req.id === requestId) {
          return { ...req, status: newStatus };
        }
        return req;
      }));
    } catch (error) {
      console.error('Failed to update status:', error);
      alert(error.response?.data?.detail || 'Failed to update request status. Please try again.');
    } finally {
      setActionLoading(null);
      setConfirmAction(null);
    }
  };

  // Open assign modal and fetch available seats
  const handleOpenAssignModal = async (request) => {
    setSelectedRequest(request);
    setShowAssignModal(true);
    setSeatsLoading(true);
    setSelectedSeat('');
    
    try {
      // Fetch all seats and assignments
      const [seats, assignments] = await Promise.all([
        seatAPI.getAll(),
        seatAssignmentAPI.getAll()
      ]);
      
      // Group assignments by seat
      const assignmentsBySeat = {};
      (assignments || []).forEach(a => {
        if (a.status === 'active') {
          if (!assignmentsBySeat[a.seatId]) assignmentsBySeat[a.seatId] = [];
          assignmentsBySeat[a.seatId].push(a);
        }
      });
      
      // Filter to available seats (no full day assignment and not fully booked)
      const available = (seats || []).filter(seat => {
        const seatAssignments = assignmentsBySeat[seat.seatId] || [];
        // Check if seat has a 24hr reservation
        const hasFullDay = seatAssignments.some(a => 
          a.timeSlot?.includes('24') || a.timeSlot?.toLowerCase().includes('full')
        );
        if (hasFullDay) return false;
        
        // Check if seat has both morning and evening slots taken
        const totalHours = seatAssignments.reduce((sum, a) => {
          const match = a.timeSlot?.match(/(\d+)/);
          return sum + (match ? parseInt(match[1]) : 8);
        }, 0);
        
        return totalHours < 16; // Less than 16 hours booked means available
      });
      
      // If request has a preferred seat, put it first
      if (request.desiredSeat) {
        available.sort((a, b) => {
          if (a.seatId === request.desiredSeat) return -1;
          if (b.seatId === request.desiredSeat) return 1;
          return 0;
        });
      }
      
      setAvailableSeats(available);
    } catch (error) {
      console.error('Failed to fetch seats:', error);
      setAvailableSeats([]);
    } finally {
      setSeatsLoading(false);
    }
  };

  // Assign seat to student from waiting list
  const handleAssignSeat = async () => {
    if (!selectedSeat || !selectedRequest) return;
    
    setAssignLoading(true);
    try {
      const seat = availableSeats.find(s => s.seatId === selectedSeat);
      const timeSlot = selectedRequest.preferredSlot || '07:00-15:00';
      
      // Create seat assignment
      await seatAssignmentAPI.create({
        seatId: selectedSeat,
        seatDbId: seat?.id || selectedSeat,
        studentId: selectedRequest.studentId,
        studentName: selectedRequest.studentName,
        studentRollNo: selectedRequest.studentId,
        timeSlot: timeSlot,
        startDate: new Date().toISOString().split('T')[0],
        status: 'active'
      });
      
      // Update waitlist entry status if exists
      if (selectedRequest.waitlistEntryId) {
        try {
          await waitlistAPI.updateStatus(selectedRequest.waitlistEntryId, 'fulfilled');
        } catch (e) {
          console.log('Waitlist update skipped:', e);
        }
      }
      
      // Mark reminder as completed
      await reminderAPI.updateStatus(selectedRequest.id, 'Completed');
      
      // Update local state
      setRequests(prev => prev.map(req => {
        if (req.id === selectedRequest.id) {
          return { ...req, status: 'Completed' };
        }
        return req;
      }));
      
      setShowAssignModal(false);
      setSelectedRequest(null);
      setSelectedSeat('');
      alert(`Seat ${selectedSeat} assigned successfully to ${selectedRequest.studentName}!`);
    } catch (error) {
      console.error('Failed to assign seat:', error);
      alert('Failed to assign seat. Please try again.');
    } finally {
      setAssignLoading(false);
    }
  };

  // Open process change seat modal
  const handleOpenProcessChangeModal = async (request) => {
    setChangeRequest(request);
    setShowProcessChangeModal(true);
    setChangeSeatsLoading(true);
    setNewSeatForChange(request.desiredSeat || '');
    
    try {
      // Fetch all seats and assignments
      const [seats, assignments] = await Promise.all([
        seatAPI.getAll(),
        seatAssignmentAPI.getAll()
      ]);
      
      // Group assignments by seat
      const assignmentsBySeat = {};
      (assignments || []).forEach(a => {
        if (a.status === 'active') {
          if (!assignmentsBySeat[a.seatId]) assignmentsBySeat[a.seatId] = [];
          assignmentsBySeat[a.seatId].push(a);
        }
      });
      
      // Get all seats with availability status (exclude current seat)
      const allSeatsWithStatus = (seats || [])
        .filter(seat => seat.seatId !== request.currentSeat)
        .map(seat => {
          const seatAssigns = assignmentsBySeat[seat.seatId] || [];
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
            ...seat,
            isAvailable,
            isOccupied: !isAvailable,
            occupiedBy: occupiedBy.length > 0 ? occupiedBy.join(', ') : null
          };
        })
        // Sort: available first, then by whether it's the requested seat
        .sort((a, b) => {
          // Requested seat first if available
          if (a.seatId === request.desiredSeat && a.isAvailable) return -1;
          if (b.seatId === request.desiredSeat && b.isAvailable) return 1;
          // Then other available seats
          if (a.isAvailable && !b.isAvailable) return -1;
          if (!a.isAvailable && b.isAvailable) return 1;
          return 0;
        });
      
      setAvailableSeatsForChange(allSeatsWithStatus);
    } catch (error) {
      console.error('Failed to fetch seats:', error);
      setAvailableSeatsForChange([]);
    } finally {
      setChangeSeatsLoading(false);
    }
  };

  // Process the seat change - swap seats
  const handleProcessSeatChange = async () => {
    if (!changeRequest || !newSeatForChange) return;
    
    setProcessLoading(true);
    try {
      // 1. Find and remove the current seat assignment
      const allAssignments = await seatAssignmentAPI.getAll();
      const currentAssignment = allAssignments.find(a => 
        a.seatId === changeRequest.currentSeat && 
        a.studentId === changeRequest.studentId &&
        a.status === 'active'
      );
      
      if (currentAssignment) {
        // Delete the old assignment
        await seatAssignmentAPI.delete(currentAssignment.id);
      }
      
      // 2. Get the new seat details
      const seats = await seatAPI.getAll();
      const newSeat = seats.find(s => s.seatId === newSeatForChange);
      
      // 3. Create new seat assignment
      await seatAssignmentAPI.create({
        seatId: newSeatForChange,
        seatDbId: newSeat?.id || newSeatForChange,
        studentId: changeRequest.studentId,
        studentName: changeRequest.studentName,
        studentRollNo: changeRequest.studentId,
        timeSlot: changeRequest.currentSlot || '07:00-15:00',
        startDate: new Date().toISOString().split('T')[0],
        status: 'active'
      });
      
      // 4. Mark the reminder as completed
      await reminderAPI.updateStatus(changeRequest.id, 'Completed');
      
      // Update local state
      setRequests(prev => prev.map(req => {
        if (req.id === changeRequest.id) {
          return { ...req, status: 'Completed' };
        }
        return req;
      }));
      
      setShowProcessChangeModal(false);
      setChangeRequest(null);
      setNewSeatForChange('');
      alert(`Seat changed successfully! ${changeRequest.studentName} moved from ${changeRequest.currentSeat} to ${newSeatForChange}`);
    } catch (error) {
      console.error('Failed to process seat change:', error);
      alert('Failed to process seat change. Please try again.');
    } finally {
      setProcessLoading(false);
    }
  };

  // Toggle single selection
  const toggleSelection = (id) => {
    setSelectedIds(prev => 
      prev.includes(id) 
        ? prev.filter(i => i !== id)
        : [...prev, id]
    );
  };

  // Toggle select all
  const toggleSelectAll = () => {
    const pendingIds = filteredRequests.filter(r => 
      r.status?.toLowerCase() === 'pending' || r.status?.toLowerCase() === 'processing'
    ).map(r => r.id);
    
    if (selectedIds.length === pendingIds.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(pendingIds);
    }
  };

  // Bulk action handler
  const handleBulkAction = async (action) => {
    if (selectedIds.length === 0) return;
    
    setBulkLoading(true);
    try {
      const result = await reminderAPI.bulkAction(action, selectedIds);
      
      // Log the activity
      await activityLogAPI.create({
        type: 'bulk_action',
        action: `Bulk ${action}: ${result.totalProcessed} requests processed`,
        category: category,
        details: {
          action: action,
          count: result.totalProcessed,
          requestIds: selectedIds
        },
        relatedIds: selectedIds
      });
      
      // Refresh the list
      const data = await reminderAPI.getAll({ type: category });
      setRequests(data);
      setSelectedIds([]);
      
      alert(`Successfully processed ${result.totalProcessed} requests!`);
    } catch (error) {
      console.error('Bulk action failed:', error);
      alert('Failed to process bulk action. Please try again.');
    } finally {
      setBulkLoading(false);
    }
  };

  // Fetch activity logs
  const fetchActivityLogs = async () => {
    setLogsLoading(true);
    try {
      const result = await activityLogAPI.getAll({ category: category, limit: 20 });
      setActivityLogs(result.logs || []);
    } catch (error) {
      console.error('Failed to fetch activity logs:', error);
      setActivityLogs([]);
    } finally {
      setLogsLoading(false);
    }
  };

  // Format timestamp for display
  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  const getRequestDetails = (request) => {
    if (category === 'change_seat') {
      return (
        <div className="grid grid-cols-2 gap-4 mt-3">
          <div className="flex items-center gap-2 text-sm">
            <Armchair className="w-4 h-4 text-gray-400" />
            <span className="text-gray-500">Current:</span>
            <span className="font-medium text-gray-900">{request.currentSeat}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Search className="w-4 h-4 text-gray-400" />
            <span className="text-gray-500">Desired:</span>
            <span className="font-medium text-orange-600">{request.desiredSeat}</span>
          </div>
        </div>
      );
    }
    if (category === 'change_time') {
      return (
        <div className="grid grid-cols-2 gap-4 mt-3">
          <div className="flex items-center gap-2 text-sm">
            <Clock className="w-4 h-4 text-gray-400" />
            <span className="text-gray-500">Current:</span>
            <span className="font-medium text-gray-900 text-xs">{request.currentSlot}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Clock className="w-4 h-4 text-gray-400" />
            <span className="text-gray-500">Requested:</span>
            <span className="font-medium text-blue-600 text-xs">{request.requestedSlot}</span>
          </div>
        </div>
      );
    }
    if (category === 'new_admission') {
      return (
        <div className="mt-3 space-y-2">
          <div className="flex items-center gap-2 text-sm">
            <Clock className="w-4 h-4 text-gray-400" />
            <span className="text-gray-500">Preferred Slot:</span>
            <span className="font-medium text-gray-900">{request.preferredSlot}</span>
          </div>
          {request.notes && (
            <p className="text-sm text-gray-500 italic">"{request.notes}"</p>
          )}
        </div>
      );
    }
    if (category === 'waiting_list') {
      return (
        <div className="grid grid-cols-2 gap-4 mt-3">
          <div className="flex items-center gap-2 text-sm">
            <CreditCard className="w-4 h-4 text-gray-400" />
            <span className="text-gray-500">ID:</span>
            <span className="font-medium text-gray-900">{request.idNumber}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Clock className="w-4 h-4 text-gray-400" />
            <span className="text-gray-500">Slot:</span>
            <span className="font-medium text-gray-900 text-xs">{request.preferredSlot}</span>
          </div>
        </div>
      );
    }
    return null;
  };

  const pendingCount = requests.filter(r => r.status?.toLowerCase() === 'pending').length;
  const approvedCount = requests.filter(r => r.status?.toLowerCase() === 'approved').length;
  const rejectedCount = requests.filter(r => r.status?.toLowerCase() === 'rejected').length;
  const completedCount = requests.filter(r => r.status?.toLowerCase() === 'completed').length;

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 p-6 lg:p-8 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
          <p className="text-gray-500">Loading requests...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6 lg:p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="p-2 hover:bg-gray-200 rounded-lg transition-colors"
            data-testid="back-to-reminders"
          >
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </button>
          <div className="flex items-center gap-3">
            <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center text-white", info?.color)}>
              <Icon className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{info?.title}</h1>
              <p className="text-gray-500">{info?.subtitle}</p>
            </div>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            setShowActivityLog(true);
            fetchActivityLogs();
          }}
          className="gap-2"
          data-testid="view-history-btn"
        >
          <History className="w-4 h-4" />
          View History
        </Button>
      </div>

      {/* Bulk Action Toolbar */}
      {selectedIds.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6 flex items-center justify-between animate-fade-in">
          <div className="flex items-center gap-3">
            <CheckSquare className="w-5 h-5 text-blue-600" />
            <span className="font-medium text-blue-800">
              {selectedIds.length} request{selectedIds.length > 1 ? 's' : ''} selected
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="border-green-300 text-green-700 hover:bg-green-50"
              onClick={() => handleBulkAction('Approved')}
              disabled={bulkLoading}
              data-testid="bulk-approve-btn"
            >
              {bulkLoading ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Check className="w-4 h-4 mr-1" />}
              Approve All
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="border-red-300 text-red-700 hover:bg-red-50"
              onClick={() => handleBulkAction('Rejected')}
              disabled={bulkLoading}
              data-testid="bulk-reject-btn"
            >
              <X className="w-4 h-4 mr-1" />
              Reject All
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="border-blue-300 text-blue-700 hover:bg-blue-50"
              onClick={() => handleBulkAction('Completed')}
              disabled={bulkLoading}
              data-testid="bulk-complete-btn"
            >
              <CheckCircle2 className="w-4 h-4 mr-1" />
              Complete All
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelectedIds([])}
              className="text-gray-500"
            >
              Clear
            </Button>
          </div>
        </div>
      )}

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl p-4 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Pending</p>
              <p className="text-2xl font-bold text-yellow-600">{pendingCount}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-yellow-100 flex items-center justify-center">
              <Clock className="w-5 h-5 text-yellow-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Approved</p>
              <p className="text-2xl font-bold text-green-600">{approvedCount}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-green-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Rejected</p>
              <p className="text-2xl font-bold text-red-600">{rejectedCount}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center">
              <XCircle className="w-5 h-5 text-red-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Completed</p>
              <p className="text-2xl font-bold text-blue-600">{completedCount}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
              <Check className="w-5 h-5 text-blue-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 border border-gray-100 mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <Input
              placeholder="Search by name, ID, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
              data-testid="search-requests"
            />
          </div>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-full md:w-48" data-testid="filter-status">
              <Filter className="w-4 h-4 mr-2 text-gray-400" />
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Request Cards */}
      <div className="space-y-4">
        {/* Select All Row */}
        {filteredRequests.some(r => r.status?.toLowerCase() === 'pending' || r.status?.toLowerCase() === 'processing') && (
          <div className="flex items-center gap-3 px-2">
            <Checkbox
              checked={selectedIds.length > 0 && selectedIds.length === filteredRequests.filter(r => r.status?.toLowerCase() === 'pending' || r.status?.toLowerCase() === 'processing').length}
              onCheckedChange={toggleSelectAll}
              data-testid="select-all-checkbox"
            />
            <span className="text-sm text-gray-500">
              Select all pending/processing requests
            </span>
          </div>
        )}
        
        {filteredRequests.length === 0 ? (
          <div className="bg-white rounded-xl p-12 border border-gray-100 text-center">
            <AlertCircle className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No requests found</h3>
            <p className="text-gray-500">Try adjusting your search or filter criteria</p>
          </div>
        ) : (
          filteredRequests.map((request) => {
            const status = statusConfig[request.status] || statusConfig['Pending'];
            const StatusIcon = status.icon;
            const isPending = request.status?.toLowerCase() === 'pending';
            const isProcessing = request.status?.toLowerCase() === 'processing';
            const isApproved = request.status?.toLowerCase() === 'approved';
            const isSelectable = isPending || isProcessing;
            const isSelected = selectedIds.includes(request.id);

            return (
              <div 
                key={request.id} 
                className={cn(
                  "bg-white rounded-xl p-5 border transition-all",
                  isSelected ? "border-blue-300 bg-blue-50/30 shadow-sm" : "border-gray-100 hover:shadow-md"
                )}
                data-testid={`request-card-${request.id}`}
              >
                <div className="flex items-start justify-between">
                  {/* Left: Checkbox + Info */}
                  <div className="flex items-start gap-4">
                    {/* Checkbox for selection */}
                    {isSelectable && (
                      <div className="pt-3">
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => toggleSelection(request.id)}
                          data-testid={`select-${request.id}`}
                        />
                      </div>
                    )}
                    <div className={cn(
                      "w-12 h-12 rounded-xl flex items-center justify-center text-sm font-bold",
                      isPending ? "bg-orange-100 text-orange-600" :
                      isProcessing ? "bg-purple-100 text-purple-600" :
                      isApproved ? "bg-green-100 text-green-600" :
                      request.status?.toLowerCase() === 'completed' ? "bg-blue-100 text-blue-600" :
                      "bg-red-100 text-red-600"
                    )}>
                      {request.studentName.split(' ').map(n => n[0]).join('').toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-3 mb-1">
                        <h3 className="font-semibold text-gray-900">{request.studentName}</h3>
                        <Badge className={cn("text-xs", status.color)}>
                          <StatusIcon className="w-3 h-3 mr-1" />
                          {status.label}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-4 text-sm text-gray-500">
                        {request.desiredSeat ? (
                          <span className="flex items-center gap-1">
                            <Armchair className="w-4 h-4" />
                            Seat: {request.desiredSeat}
                          </span>
                        ) : request.studentId && !request.studentId.includes('-') ? (
                          <span className="flex items-center gap-1">
                            <CreditCard className="w-4 h-4" />
                            {request.studentId}
                          </span>
                        ) : null}
                        <span className="flex items-center gap-1">
                          <Phone className="w-4 h-4" />
                          {request.phone}
                        </span>
                      </div>
                      {getRequestDetails(request)}
                      {request.reason && (
                        <p className="text-sm text-gray-600 mt-3 italic bg-gray-50 p-2 rounded-lg">
                          "{request.reason}"
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center gap-2">
                    {/* Assign Seat button for waiting_list */}
                    {category === 'waiting_list' && isPending && (
                      <Button
                        size="sm"
                        className="bg-emerald-500 hover:bg-emerald-600 text-white"
                        onClick={() => handleOpenAssignModal(request)}
                        data-testid={`assign-seat-${request.id}`}
                      >
                        <UserPlus className="w-4 h-4 mr-1" />
                        Assign Seat
                      </Button>
                    )}
                    {/* Process Change button for change_seat - shows for both Pending and Processing */}
                    {category === 'change_seat' && (isPending || isProcessing) && (
                      <Button
                        size="sm"
                        className={cn(
                          "text-white",
                          isProcessing ? "bg-purple-500 hover:bg-purple-600" : "bg-blue-500 hover:bg-blue-600"
                        )}
                        onClick={() => handleOpenProcessChangeModal(request)}
                        data-testid={`process-change-${request.id}`}
                      >
                        <ArrowRightLeft className="w-4 h-4 mr-1" />
                        {isProcessing ? 'Check Availability' : 'Process Change'}
                      </Button>
                    )}
                    {isPending && (
                      <>
                        <Button
                          size="sm"
                          className="bg-green-500 hover:bg-green-600 text-white"
                          onClick={() => handleAction(request.id, 'approved')}
                          data-testid={`approve-${request.id}`}
                        >
                          <Check className="w-4 h-4 mr-1" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-red-200 text-red-600 hover:bg-red-50"
                          onClick={() => handleAction(request.id, 'rejected')}
                          data-testid={`reject-${request.id}`}
                        >
                          <X className="w-4 h-4 mr-1" />
                          Reject
                        </Button>
                      </>
                    )}
                    {isProcessing && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-red-200 text-red-600 hover:bg-red-50"
                        onClick={() => handleAction(request.id, 'Rejected')}
                        data-testid={`cancel-processing-${request.id}`}
                      >
                        <X className="w-4 h-4 mr-1" />
                        Cancel Request
                      </Button>
                    )}
                    {isApproved && (
                      <Button
                        size="sm"
                        className="bg-blue-500 hover:bg-blue-600 text-white"
                        onClick={() => handleAction(request.id, 'completed')}
                        data-testid={`complete-${request.id}`}
                      >
                        <CheckCircle2 className="w-4 h-4 mr-1" />
                        Mark Complete
                      </Button>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="px-2">
                          <MoreVertical className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => alert(`Calling ${request.phone}`)}>
                          <Phone className="w-4 h-4 mr-2" />
                          Call Student
                        </DropdownMenuItem>
                        {request.status !== 'pending' && (
                          <DropdownMenuItem onClick={() => handleAction(request.id, 'pending')}>
                            <Clock className="w-4 h-4 mr-2" />
                            Reset to Pending
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Assign Seat Modal */}
      {showAssignModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-emerald-500 to-green-500 p-6 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                    <Armchair className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold">Assign Seat</h2>
                    <p className="text-white/80 text-sm">
                      {selectedRequest?.studentName}
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setShowAssignModal(false);
                    setSelectedRequest(null);
                    setSelectedSeat('');
                  }}
                  className="text-white hover:bg-white/20 rounded-xl"
                >
                  <X className="w-6 h-6" />
                </Button>
              </div>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-4">
              {/* Preferred seat info */}
              {selectedRequest?.desiredSeat && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-center gap-3">
                  <Armchair className="w-5 h-5 text-amber-600" />
                  <div>
                    <p className="text-sm font-medium text-amber-800">Preferred Seat: {selectedRequest.desiredSeat}</p>
                    <p className="text-xs text-amber-600">
                      {selectedRequest.preferredSlot ? `Time: ${selectedRequest.preferredSlot}` : 'Flexible timing'}
                    </p>
                  </div>
                </div>
              )}

              {/* Seat Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Available Seat
                </label>
                {seatsLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-emerald-500" />
                    <span className="ml-2 text-gray-500">Loading available seats...</span>
                  </div>
                ) : availableSeats.length === 0 ? (
                  <div className="text-center py-8 bg-gray-50 rounded-xl">
                    <AlertCircle className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                    <p className="text-gray-500 font-medium">No seats available</p>
                    <p className="text-sm text-gray-400">All seats are currently occupied</p>
                  </div>
                ) : (
                  <Select value={selectedSeat} onValueChange={setSelectedSeat}>
                    <SelectTrigger className="h-12">
                      <SelectValue placeholder="Choose a seat to assign" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableSeats.map(seat => (
                        <SelectItem key={seat.id} value={seat.seatId}>
                          <div className="flex items-center gap-2">
                            <Armchair className="w-4 h-4 text-emerald-500" />
                            <span className="font-medium">{seat.seatId}</span>
                            <span className="text-gray-400">•</span>
                            <span className="text-gray-500">{seat.room || 'Hall'}</span>
                            {seat.seatId === selectedRequest?.desiredSeat && (
                              <Badge className="bg-amber-100 text-amber-700 text-xs ml-2">
                                Preferred
                              </Badge>
                            )}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* Selected seat preview */}
              {selectedSeat && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-emerald-500 text-white rounded-lg flex items-center justify-center">
                        <Armchair className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-semibold text-emerald-800">Seat {selectedSeat}</p>
                        <p className="text-sm text-emerald-600">
                          Time: {selectedRequest?.preferredSlot || '07:00-15:00'}
                        </p>
                      </div>
                    </div>
                    <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-gray-50 border-t border-gray-200 flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setShowAssignModal(false);
                  setSelectedRequest(null);
                  setSelectedSeat('');
                }}
              >
                Cancel
              </Button>
              <Button
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={handleAssignSeat}
                disabled={!selectedSeat || assignLoading}
                data-testid="confirm-assign-btn"
              >
                {assignLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Assigning...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 mr-2" />
                    Assign Seat
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Process Change Seat Modal */}
      {showProcessChangeModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-blue-500 to-indigo-500 p-6 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                    <ArrowRightLeft className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold">Process Seat Change</h2>
                    <p className="text-white/80 text-sm">
                      {changeRequest?.studentName}
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setShowProcessChangeModal(false);
                    setChangeRequest(null);
                    setNewSeatForChange('');
                  }}
                  className="text-white hover:bg-white/20 rounded-xl"
                >
                  <X className="w-6 h-6" />
                </Button>
              </div>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-4">
              {/* Current -> New Seat Visual */}
              <div className="flex items-center justify-between bg-gray-50 rounded-xl p-4">
                <div className="text-center">
                  <div className="w-14 h-14 bg-orange-100 text-orange-600 rounded-xl flex items-center justify-center mx-auto mb-2">
                    <Armchair className="w-7 h-7" />
                  </div>
                  <p className="text-xs text-gray-500">Current</p>
                  <p className="font-bold text-gray-900">{changeRequest?.currentSeat}</p>
                </div>
                <div className="flex-1 flex items-center justify-center">
                  <div className="flex items-center gap-2 text-blue-500">
                    <div className="w-8 h-0.5 bg-blue-300"></div>
                    <RefreshCw className="w-5 h-5" />
                    <div className="w-8 h-0.5 bg-blue-300"></div>
                  </div>
                </div>
                <div className="text-center">
                  <div className={cn(
                    "w-14 h-14 rounded-xl flex items-center justify-center mx-auto mb-2",
                    newSeatForChange && availableSeatsForChange.find(s => s.seatId === newSeatForChange)?.isAvailable
                      ? "bg-emerald-100 text-emerald-600"
                      : "bg-orange-100 text-orange-600"
                  )}>
                    <Armchair className="w-7 h-7" />
                  </div>
                  <p className="text-xs text-gray-500">New</p>
                  <p className={cn(
                    "font-bold",
                    newSeatForChange && availableSeatsForChange.find(s => s.seatId === newSeatForChange)?.isAvailable
                      ? "text-emerald-600"
                      : "text-orange-600"
                  )}>{newSeatForChange || '---'}</p>
                </div>
              </div>

              {/* Status Alert - Requested seat availability */}
              {changeRequest?.desiredSeat && !changeSeatsLoading && (
                <div className={cn(
                  "rounded-xl p-3 flex items-start gap-3",
                  availableSeatsForChange.find(s => s.seatId === changeRequest.desiredSeat)?.isAvailable
                    ? "bg-emerald-50 border border-emerald-200"
                    : "bg-orange-50 border border-orange-200"
                )}>
                  {availableSeatsForChange.find(s => s.seatId === changeRequest.desiredSeat)?.isAvailable ? (
                    <>
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
                      <div className="text-sm">
                        <p className="font-medium text-emerald-800">Requested seat is available!</p>
                        <p className="text-emerald-600 text-xs mt-1">
                          Seat {changeRequest.desiredSeat} can be assigned immediately.
                        </p>
                      </div>
                    </>
                  ) : (
                    <>
                      <Clock className="w-5 h-5 text-orange-500 flex-shrink-0 mt-0.5" />
                      <div className="text-sm">
                        <p className="font-medium text-orange-800">Requested seat is still occupied</p>
                        <p className="text-orange-600 text-xs mt-1">
                          {changeRequest.desiredSeat} is not available yet. You can assign a different seat or keep the request in Processing.
                        </p>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Reason Card */}
              {changeRequest?.reason && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                  <p className="text-xs text-amber-600 font-medium mb-1">Reason for Change:</p>
                  <p className="text-sm text-amber-800">{changeRequest.reason}</p>
                </div>
              )}

              {/* Seat Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select New Seat
                </label>
                {changeSeatsLoading ? (
                  <div className="flex items-center justify-center py-6">
                    <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
                    <span className="ml-2 text-gray-500 text-sm">Loading seats...</span>
                  </div>
                ) : (
                  <Select value={newSeatForChange} onValueChange={setNewSeatForChange}>
                    <SelectTrigger className="h-12">
                      <SelectValue placeholder="Select a seat" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableSeatsForChange.filter(s => s.isAvailable).length > 0 && (
                        <div className="px-2 py-1 text-xs text-emerald-600 font-medium">Available Seats</div>
                      )}
                      {availableSeatsForChange.filter(s => s.isAvailable).map(seat => (
                        <SelectItem key={seat.id} value={seat.seatId}>
                          <div className="flex items-center gap-2">
                            <Armchair className="w-4 h-4 text-emerald-500" />
                            <span className="font-medium">{seat.seatId}</span>
                            <span className="text-gray-400">•</span>
                            <span className="text-gray-500">{seat.room || 'Hall'}</span>
                            {seat.seatId === changeRequest?.desiredSeat && (
                              <Badge className="bg-emerald-100 text-emerald-700 text-xs ml-2">
                                Requested ✓
                              </Badge>
                            )}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <p className="text-xs text-gray-500 mt-1">
                  {availableSeatsForChange.filter(s => s.isAvailable).length} seats available
                  {changeRequest?.desiredSeat && (
                    <span className="ml-2">
                      • Requested: <span className={cn(
                        "font-medium",
                        availableSeatsForChange.find(s => s.seatId === changeRequest.desiredSeat)?.isAvailable
                          ? "text-emerald-600"
                          : "text-orange-600"
                      )}>{changeRequest.desiredSeat}</span>
                    </span>
                  )}
                </p>
              </div>

              {/* Time Slot Info */}
              {changeRequest?.currentSlot && (
                <div className="flex items-center gap-2 text-sm text-gray-600 bg-gray-50 rounded-lg px-3 py-2">
                  <Clock className="w-4 h-4 text-gray-400" />
                  <span>Time slot will remain: <span className="font-medium">{changeRequest.currentSlot}</span></span>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-gray-50 border-t border-gray-200 flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setShowProcessChangeModal(false);
                  setChangeRequest(null);
                  setNewSeatForChange('');
                }}
              >
                Cancel
              </Button>
              <Button
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                onClick={handleProcessSeatChange}
                disabled={!newSeatForChange || processLoading}
                data-testid="confirm-process-change-btn"
              >
                {processLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 mr-2" />
                    Confirm Change
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Activity Log Drawer */}
      {showActivityLog && (
        <div className="fixed inset-0 z-[100] flex justify-end bg-black/50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md h-full overflow-hidden animate-slide-in-right shadow-2xl">
            {/* Header */}
            <div className="bg-gradient-to-r from-gray-700 to-gray-900 p-6 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                    <History className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold">Activity History</h2>
                    <p className="text-white/70 text-sm">Recent actions & changes</p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowActivityLog(false)}
                  className="text-white hover:bg-white/20 rounded-xl"
                >
                  <X className="w-6 h-6" />
                </Button>
              </div>
            </div>

            {/* Content */}
            <div className="p-4 h-[calc(100%-120px)] overflow-y-auto">
              {logsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
                </div>
              ) : activityLogs.length === 0 ? (
                <div className="text-center py-12">
                  <History className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500 font-medium">No activity yet</p>
                  <p className="text-sm text-gray-400">Actions will appear here as they happen</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {activityLogs.map((log, index) => (
                    <div 
                      key={log.id || index}
                      className="bg-gray-50 rounded-xl p-4 border border-gray-100"
                    >
                      <div className="flex items-start gap-3">
                        <div className={cn(
                          "w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0",
                          log.type === 'bulk_action' ? "bg-purple-100 text-purple-600" :
                          log.type === 'seat_change' || log.type === 'seat_assignment' ? "bg-blue-100 text-blue-600" :
                          log.type === 'waitlist_fulfilled' ? "bg-emerald-100 text-emerald-600" :
                          log.type === 'request_approved' ? "bg-green-100 text-green-600" :
                          log.type === 'request_rejected' ? "bg-red-100 text-red-600" :
                          "bg-gray-100 text-gray-600"
                        )}>
                          {log.type === 'bulk_action' ? <Zap className="w-5 h-5" /> :
                           log.type === 'seat_change' || log.type === 'seat_assignment' ? <ArrowRightLeft className="w-5 h-5" /> :
                           log.type === 'waitlist_fulfilled' ? <UserPlus className="w-5 h-5" /> :
                           log.type === 'request_approved' ? <CheckCircle2 className="w-5 h-5" /> :
                           log.type === 'request_rejected' ? <XCircle className="w-5 h-5" /> :
                           <Clock className="w-5 h-5" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-900 text-sm">{log.action}</p>
                          {log.studentName && (
                            <p className="text-xs text-gray-500 mt-1">
                              Student: {log.studentName}
                            </p>
                          )}
                          {log.details?.count && (
                            <p className="text-xs text-gray-500 mt-1">
                              Affected: {log.details.count} request{log.details.count > 1 ? 's' : ''}
                            </p>
                          )}
                          <p className="text-xs text-gray-400 mt-2">
                            {formatTimestamp(log.timestamp)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="absolute bottom-0 left-0 right-0 p-4 bg-white border-t border-gray-200">
              <Button
                variant="outline"
                className="w-full"
                onClick={() => fetchActivityLogs()}
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Refresh History
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
