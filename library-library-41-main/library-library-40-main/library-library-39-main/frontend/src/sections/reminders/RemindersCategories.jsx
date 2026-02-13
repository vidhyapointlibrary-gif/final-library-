import React, { useState, useEffect } from 'react';
import { 
  Armchair, 
  Clock, 
  Hourglass, 
  Plus, 
  AlertTriangle,
  Check,
  Info,
  Phone,
  AlertCircle,
  Loader2,
  Wifi,
  CheckCircle,
  XCircle,
  Sparkles,
  Zap
} from 'lucide-react';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { reminderAPI, wifiAPI, notificationAPI } from '../../services/api';
import { reminders as mockReminders } from '../../data/mockData';
import { cn } from '../../lib/utils';
import AutoApprovalPopup from '../../components/modals/AutoApprovalPopup';

const categories = [
  { 
    id: 'change_seat', 
    title: 'Change Seat', 
    subtitle: 'Request', 
    icon: Armchair, 
    color: 'bg-orange-100 text-orange-600',
  },
  { 
    id: 'change_time', 
    title: 'Change Time Slot', 
    subtitle: 'Request', 
    icon: Clock, 
    color: 'bg-blue-100 text-blue-600',
  },
  { 
    id: 'waiting_list', 
    title: 'Waiting List', 
    subtitle: 'Seat Allocation', 
    icon: Hourglass, 
    color: 'bg-yellow-100 text-yellow-600',
  },
];

export default function RemindersCategories({ onAddMember, onViewCategory }) {
  const [reminders, setReminders] = useState([]);
  const [wifiNotifications, setWifiNotifications] = useState([]);
  const [systemNotifications, setSystemNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [showAutoApproval, setShowAutoApproval] = useState(false);
  const [autoApprovalCount, setAutoApprovalCount] = useState(0);

  const fetchAutoApprovalCandidates = async () => {
    try {
      const data = await reminderAPI.getAutoApprovalCandidates();
      setAutoApprovalCount(data.autoApprovalAvailable || 0);
    } catch (error) {
      console.error('Failed to fetch auto-approval candidates:', error);
      setAutoApprovalCount(0);
    }
  };

  const fetchNotifications = async () => {
    try {
      const data = await notificationAPI.getAll();
      setSystemNotifications(data);
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
      setSystemNotifications([]);
    }
  };

  const refreshReminders = async () => {
    try {
      const reminderData = await reminderAPI.getAll();
      setReminders(reminderData);
      // Also refresh auto-approval candidates
      await fetchAutoApprovalCandidates();
    } catch (error) {
      console.error('Failed to refresh reminders:', error);
    }
  };

  const handleApproveTimeChange = async (e, reminderId) => {
    e.stopPropagation();
    setProcessingId(reminderId);
    try {
      await reminderAPI.approveTimeChange(reminderId);
      await refreshReminders();
      alert('Time slot change approved! Student\'s time slot has been updated.');
    } catch (error) {
      console.error('Failed to approve time change:', error);
      alert('Failed to approve request. Please try again.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectTimeChange = async (e, reminderId) => {
    e.stopPropagation();
    const reason = window.prompt('Enter rejection reason (optional):');
    setProcessingId(reminderId);
    try {
      await reminderAPI.rejectTimeChange(reminderId, reason);
      await refreshReminders();
      alert('Time slot change request rejected.');
    } catch (error) {
      console.error('Failed to reject time change:', error);
      alert('Failed to reject request. Please try again.');
    } finally {
      setProcessingId(null);
    }
  };

  // Generic approve handler for all categories - with availability check
  const handleApproveRequest = async (e, reminder, categoryId) => {
    e.stopPropagation();
    setProcessingId(reminder.id);
    
    try {
      // First check availability for seat-related requests
      if (categoryId === 'change_seat' || categoryId === 'waiting_list') {
        const availability = await reminderAPI.checkAvailability(reminder.id);
        if (!availability.isAvailable) {
          alert(`Cannot approve: ${availability.reason}`);
          setProcessingId(null);
          return;
        }
      }
      
      // Call the appropriate API based on category
      if (categoryId === 'change_time') {
        await reminderAPI.approveTimeChange(reminder.id);
        alert('Time slot change approved! Student\'s time slot has been updated.');
      } else if (categoryId === 'change_seat') {
        await reminderAPI.approveSeatChange(reminder.id);
        alert('Seat change approved! Student\'s seat has been updated.');
      } else if (categoryId === 'new_admission') {
        await reminderAPI.approveNewAdmission(reminder.id);
        alert('New admission request approved! Student can now be registered.');
      } else if (categoryId === 'waiting_list') {
        await reminderAPI.approveWaitingList(reminder.id);
        alert('Waiting list entry approved! Student can now be registered.');
      } else {
        await reminderAPI.update(reminder.id, { status: 'Approved' });
        alert('Request approved!');
      }
      await refreshReminders();
    } catch (error) {
      console.error('Failed to approve request:', error);
      const errorMessage = error.response?.data?.detail || 'Failed to approve request. Please try again.';
      alert(errorMessage);
    } finally {
      setProcessingId(null);
    }
  };

  // Generic reject handler for all categories
  const handleRejectRequest = async (e, reminder, categoryId) => {
    e.stopPropagation();
    const reason = window.prompt('Enter rejection reason (optional):');
    setProcessingId(reminder.id);
    
    try {
      if (categoryId === 'change_time') {
        await reminderAPI.rejectTimeChange(reminder.id, reason);
      } else if (categoryId === 'change_seat') {
        await reminderAPI.rejectSeatChange(reminder.id, reason);
      } else if (categoryId === 'new_admission') {
        await reminderAPI.rejectNewAdmission(reminder.id, reason);
      } else if (categoryId === 'waiting_list') {
        await reminderAPI.rejectWaitingList(reminder.id, reason);
      } else {
        await reminderAPI.update(reminder.id, { status: 'Rejected', rejectionReason: reason });
      }
      await refreshReminders();
      alert('Request rejected.');
    } catch (error) {
      console.error('Failed to reject request:', error);
      const errorMessage = error.response?.data?.detail || 'Failed to reject request. Please try again.';
      alert(errorMessage);
    } finally {
      setProcessingId(null);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [reminderData, wifiPlans, autoApprovalData] = await Promise.all([
          reminderAPI.getAll(),
          wifiAPI.getPlans().catch(() => []),
          reminderAPI.getAutoApprovalCandidates().catch(() => ({ autoApprovalAvailable: 0 }))
        ]);
        setReminders(reminderData);
        setAutoApprovalCount(autoApprovalData.autoApprovalAvailable || 0);
        
        // Generate WiFi expiry notifications
        const today = new Date();
        const wifiAlerts = wifiPlans
          .map(plan => {
            const expiryDate = new Date(plan.validTill);
            const daysUntilExpiry = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));
            
            if (daysUntilExpiry < 0) {
              return {
                id: `wifi-expired-${plan.id}`,
                type: 'warning',
                title: `WiFi Plan Expired`,
                message: `${plan.planName} (${plan.provider}) expired on ${plan.validTill}. Please renew to avoid service disruption.`,
                timestamp: 'Expired',
                planId: plan.id,
                isWifi: true
              };
            } else if (daysUntilExpiry <= 7) {
              return {
                id: `wifi-expiring-${plan.id}`,
                type: 'warning',
                title: `WiFi Plan Expiring Soon`,
                message: `${plan.planName} (${plan.provider}) expires in ${daysUntilExpiry} day${daysUntilExpiry !== 1 ? 's' : ''} on ${plan.validTill}. Renew now to avoid disconnection.`,
                timestamp: `${daysUntilExpiry} days left`,
                planId: plan.id,
                isWifi: true
              };
            } else if (daysUntilExpiry <= 15) {
              return {
                id: `wifi-upcoming-${plan.id}`,
                type: 'info',
                title: `WiFi Renewal Reminder`,
                message: `${plan.planName} (${plan.provider}) will expire on ${plan.validTill}. Consider renewing early.`,
                timestamp: `${daysUntilExpiry} days left`,
                planId: plan.id,
                isWifi: true
              };
            }
            return null;
          })
          .filter(Boolean);
        
        setWifiNotifications(wifiAlerts);
        await fetchNotifications();
      } catch (error) {
        console.error('Failed to fetch data, using mock:', error);
        setReminders(mockReminders);
        setWifiNotifications([]);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const getCategoryReminders = (type) => {
    return reminders.filter(r => r.type === type);
  };

  // Combine backend notifications with WiFi notifications
  const allNotifications = [
    ...wifiNotifications,
    ...systemNotifications.map(n => {
      const createdAt = new Date(n.created_at);
      const now = new Date();
      const diffMs = now - createdAt;
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      const diffDays = Math.floor(diffMs / 86400000);
      let timestamp = 'Just now';
      if (diffDays > 0) timestamp = `${diffDays}d ago`;
      else if (diffHours > 0) timestamp = `${diffHours}h ago`;
      else if (diffMins > 0) timestamp = `${diffMins}m ago`;
      return { ...n, timestamp, isWifi: false };
    })
  ];

  const handleDismissNotification = async (notifId, isWifi) => {
    if (isWifi) return;
    try {
      await notificationAPI.dismiss(notifId);
      setSystemNotifications(prev => prev.filter(n => n.id !== notifId));
    } catch (error) {
      console.error('Failed to dismiss notification:', error);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationAPI.markAllRead();
      setSystemNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch (error) {
      console.error('Failed to mark all read:', error);
    }
  };

  return (
    <div className="min-h-screen bg-stone-100 p-6 lg:p-8">
      {/* Auto-Approval Popup */}
      <AutoApprovalPopup 
        isOpen={showAutoApproval}
        onClose={() => setShowAutoApproval(false)}
        onApprovalComplete={refreshReminders}
      />

      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
        <span className="hover:text-orange-500 cursor-pointer">Home</span>
        <span>/</span>
        <span className="text-gray-900">Reminders</span>
      </div>

      {/* Header with Auto-Approval Button */}
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Important Reminders Categories</h1>
        
        {/* Auto-Approval Button */}
        <Button
          onClick={() => setShowAutoApproval(true)}
          className={cn(
            "relative",
            autoApprovalCount > 0 
              ? "bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white" 
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          )}
          data-testid="auto-approval-btn"
        >
          <Sparkles className="w-4 h-4 mr-2" />
          Auto-Approval
          {autoApprovalCount > 0 && (
            <span className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold animate-pulse">
              {autoApprovalCount}
            </span>
          )}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Categories Grid */}
        <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
          {categories.map((category) => {
            const Icon = category.icon;
            const categoryReminders = getCategoryReminders(category.id);
            const pendingCount = categoryReminders.filter(r => r.status === 'Pending').length;
            
            return (
              <div 
                key={category.id} 
                className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => onViewCategory(category.id)}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", category.color)}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900">{category.title}</h3>
                      <p className="text-sm text-gray-500">{category.subtitle}</p>
                    </div>
                  </div>
                  <span className={cn(
                    "text-lg font-bold",
                    pendingCount > 0 ? "text-orange-500" : "text-gray-400"
                  )}>
                    {pendingCount}
                  </span>
                </div>

                <div className="space-y-3">
                  {categoryReminders.slice(0, 2).map((reminder) => {
                    // Format the ID for display - only show for non-waiting_list categories
                    const showId = category.id !== 'waiting_list';
                    const displayId = reminder.studentId?.startsWith('STU-') 
                      ? reminder.studentId 
                      : reminder.studentId?.length > 15
                        ? reminder.studentId.substring(0, 12) + '...'
                        : reminder.studentId;
                    
                    return (
                      <div 
                        key={reminder.id} 
                        className="p-4 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors cursor-pointer"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-3">
                            <div className={cn(
                              "w-10 h-10 rounded-lg flex items-center justify-center text-sm font-semibold shrink-0",
                              category.color
                            )}>
                              {reminder.studentName.split(' ').map(n => n[0]).join('').toUpperCase()}
                            </div>
                            <div>
                              <p className="text-sm font-medium text-gray-900">{reminder.studentName}</p>
                              <p className="text-xs text-gray-500">
                                {/* Show ID only for non-waiting_list categories */}
                                {showId && displayId && `ID: ${displayId}`}
                                {/* Show seat info */}
                                {showId && displayId && (reminder.desiredSeat || reminder.currentSeat || reminder.preferredSeat) && ' • '}
                                {reminder.currentSeat && `Seat: ${reminder.currentSeat}`}
                                {reminder.desiredSeat && !reminder.currentSeat && `Seat: ${reminder.desiredSeat}`}
                                {reminder.preferredSeat && !reminder.desiredSeat && !reminder.currentSeat && `Seat: ${reminder.preferredSeat}`}
                                {/* Show slot info */}
                                {(reminder.currentSeat || reminder.desiredSeat || reminder.preferredSeat) && reminder.preferredSlot && ' • '}
                                {!showId && !reminder.currentSeat && !reminder.desiredSeat && !reminder.preferredSeat && reminder.preferredSlot && ''}
                                {reminder.preferredSlot && `Slot: ${reminder.preferredSlot}`}
                              </p>
                            </div>
                          </div>
                          {reminder.status === 'Pending' && (
                            <Badge variant="outline" className="bg-orange-50 text-orange-600 border-orange-200 text-xs">
                              Pending
                            </Badge>
                          )}
                          {reminder.status === 'Approved' && (
                            <Badge variant="outline" className="bg-green-50 text-green-600 border-green-200 text-xs">
                              Approved
                            </Badge>
                          )}
                          {reminder.status === 'Rejected' && (
                            <Badge variant="outline" className="bg-red-50 text-red-600 border-red-200 text-xs">
                              Rejected
                            </Badge>
                          )}
                        </div>
                        
                        <p className="text-sm text-gray-600 mt-2">{reminder.details}</p>
                        
                        {/* Approve/Reject buttons for ALL pending requests */}
                        {reminder.status === 'Pending' && (
                          <div className="flex gap-2 mt-3">
                            <Button
                              size="sm"
                              variant="outline"
                              className="flex-1 bg-green-50 border-green-200 text-green-600 hover:bg-green-100"
                              onClick={(e) => handleApproveRequest(e, reminder, category.id)}
                              disabled={processingId === reminder.id}
                              data-testid={`approve-btn-${reminder.id}`}
                            >
                              {processingId === reminder.id ? (
                                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                              ) : (
                                <CheckCircle className="w-4 h-4 mr-1" />
                              )}
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="flex-1 bg-red-50 border-red-200 text-red-600 hover:bg-red-100"
                              onClick={(e) => handleRejectRequest(e, reminder, category.id)}
                              disabled={processingId === reminder.id}
                              data-testid={`reject-btn-${reminder.id}`}
                            >
                              <XCircle className="w-4 h-4 mr-1" />
                              Reject
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddMember(category.id);
                  }}
                  className="w-full mt-4 flex items-center justify-center gap-2 py-3 border-2 border-dashed border-gray-200 rounded-xl text-gray-500 hover:border-orange-300 hover:text-orange-500 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span className="text-sm font-medium">Add Member</span>
                </button>
              </div>
            );
          })}
        </div>

        {/* System Notifications */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border-2 border-orange-200">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-semibold text-gray-900" data-testid="system-notifications-title">System Notifications</h3>
            <div className="flex items-center gap-2">
              {systemNotifications.some(n => !n.read) && (
                <button 
                  onClick={handleMarkAllRead}
                  className="text-xs text-orange-500 hover:text-orange-600 font-medium"
                  data-testid="mark-all-read-btn"
                >
                  Mark all read
                </button>
              )}
              <span className="text-xs text-gray-400" data-testid="notification-count">{allNotifications.length} notifications</span>
            </div>
          </div>

          <div className="space-y-5">
            {allNotifications.length === 0 && (
              <p className="text-sm text-gray-400 text-center py-4">No notifications</p>
            )}
            {allNotifications.map((notification) => (
              <div key={notification.id} className={cn(
                "flex gap-3 pb-5 border-b border-gray-100 last:border-0 last:pb-0",
                !notification.isWifi && !notification.read && "bg-orange-50/50 -mx-2 px-2 rounded-lg"
              )} data-testid={`notification-item-${notification.id}`}>
                <div className="flex-shrink-0 mt-0.5">
                  {notification.isWifi ? (
                    <div className={cn(
                      "w-8 h-8 rounded-lg flex items-center justify-center",
                      notification.type === 'warning' && "bg-orange-100",
                      notification.type === 'info' && "bg-blue-100"
                    )}>
                      <Wifi className={cn(
                        "w-4 h-4",
                        notification.type === 'warning' && "text-orange-600",
                        notification.type === 'info' && "text-blue-600"
                      )} />
                    </div>
                  ) : (
                    <div className={cn(
                      "w-2 h-2 rounded-full mt-2",
                      notification.type === 'warning' && "bg-orange-500",
                      notification.type === 'success' && "bg-green-500",
                      notification.type === 'info' && "bg-blue-500"
                    )} />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h4 className={cn(
                      "text-sm font-semibold text-gray-900",
                      !notification.isWifi && !notification.read && "font-bold"
                    )}>{notification.title}</h4>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className={cn(
                        "text-xs px-2 py-0.5 rounded-full",
                        notification.isWifi && notification.type === 'warning' 
                          ? "bg-orange-100 text-orange-700 font-medium" 
                          : "text-gray-400"
                      )}>
                        {notification.timestamp}
                      </span>
                      {!notification.isWifi && (
                        <button
                          onClick={() => handleDismissNotification(notification.id, notification.isWifi)}
                          className="text-gray-300 hover:text-red-400 transition-colors ml-1"
                          title="Dismiss"
                          data-testid={`dismiss-notification-${notification.id}`}
                        >
                          <AlertCircle className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-gray-600 leading-relaxed">{notification.message}</p>
                  
                  {notification.isWifi && notification.type === 'warning' && (
                    <Badge className="mt-2 bg-orange-100 text-orange-700 border-orange-200 text-xs font-semibold">
                      ACTION REQUIRED
                    </Badge>
                  )}
                  
                  {notification.title === 'Scheduled Maintenance' && (
                    <Badge className="mt-2 bg-orange-100 text-orange-700 border-orange-200 text-xs font-semibold">
                      ALERT
                    </Badge>
                  )}
                  
                  {notification.title === 'System Update Available' && (
                    <button className="mt-2 text-sm text-orange-500 hover:text-orange-600 font-medium">
                      View Changelog
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
