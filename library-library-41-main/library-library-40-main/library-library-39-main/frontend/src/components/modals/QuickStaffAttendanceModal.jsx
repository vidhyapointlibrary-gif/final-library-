import React, { useState, useEffect } from 'react';
import { 
  X, 
  Check, 
  Clock, 
  Users, 
  Loader2,
  CheckCircle2,
  XCircle,
  CheckCheck,
  Save,
  RotateCcw,
  Calendar,
  Sparkles,
  Briefcase,
  Search,
  Coffee
} from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Badge } from '../ui/badge';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../ui/dialog';
import { staffAttendanceAPI } from '../../services/api';
import { cn } from '../../lib/utils';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';

export default function QuickStaffAttendanceModal({ isOpen, onClose, onSuccess }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [todayData, setTodayData] = useState(null);
  const [attendance, setAttendance] = useState({});
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (isOpen) {
      fetchTodayAttendance();
    }
  }, [isOpen]);

  // Reset when modal closes
  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
    }
  }, [isOpen]);

  const fetchTodayAttendance = async () => {
    try {
      setLoading(true);
      const data = await staffAttendanceAPI.getToday();
      setTodayData(data);
      
      // Initialize attendance state - default to Present
      const initialAttendance = {};
      data.staff.forEach(staff => {
        initialAttendance[staff.staffId] = staff.status || 'Present';
      });
      setAttendance(initialAttendance);
    } catch (error) {
      console.error('Failed to fetch today staff attendance:', error);
    } finally {
      setLoading(false);
    }
  };

  const setStatus = (staffId, status) => {
    setAttendance(prev => ({
      ...prev,
      [staffId]: status
    }));
  };

  const markAllPresent = () => {
    const newAttendance = {};
    todayData?.staff.forEach(staff => {
      newAttendance[staff.staffId] = 'Present';
    });
    setAttendance(newAttendance);
  };

  const resetAttendance = () => {
    const initialAttendance = {};
    todayData?.staff.forEach(staff => {
      initialAttendance[staff.staffId] = 'Present';
    });
    setAttendance(initialAttendance);
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const today = new Date().toISOString().split('T')[0];
      const currentTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
      
      const records = Object.entries(attendance)
        .map(([staffId, status]) => {
          const staff = todayData.staff.find(s => s.staffId === staffId);
          return {
            staffId,
            staffName: staff?.name || '',
            employeeId: staff?.employeeId || '',
            role: staff?.role || '',
            date: today,
            status,
            checkIn: status === 'Absent' ? null : currentTime,
            checkOut: null,
            duration: null
          };
        });
      
      if (records.length === 0) {
        alert('No staff to mark');
        return;
      }
      
      await staffAttendanceAPI.bulkCreate(records);
      onSuccess?.();
      onClose();
    } catch (error) {
      console.error('Failed to save staff attendance:', error);
      alert('Failed to save attendance. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // Filter staff
  const filteredStaff = todayData?.staff?.filter(staff =>
    staff.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    staff.employeeId?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    staff.role?.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  const totalCount = todayData?.totalStaff || 0;
  const presentCount = Object.values(attendance).filter(s => s === 'Present').length;
  const absentCount = Object.values(attendance).filter(s => s === 'Absent').length;
  const onLeaveCount = Object.values(attendance).filter(s => s === 'On Leave').length;
  const attendanceRate = totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : 0;

  // Get today's date info
  const today = new Date();
  const dateInfo = {
    day: today.toLocaleDateString('en-US', { weekday: 'long' }),
    shortDay: today.toLocaleDateString('en-US', { weekday: 'short' }),
    date: today.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }),
    dayNum: today.getDate(),
    month: today.toLocaleDateString('en-US', { month: 'short' })
  };

  // Generate avatar colors for staff
  const getAvatarColor = (name) => {
    const colors = [
      'from-blue-500 to-indigo-600',
      'from-purple-500 to-violet-600',
      'from-cyan-500 to-blue-600',
      'from-teal-500 to-emerald-600',
      'from-pink-500 to-rose-600',
      'from-amber-500 to-orange-600',
    ];
    const index = name?.charCodeAt(0) % colors.length || 0;
    return colors[index];
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="max-w-4xl max-h-[92vh] overflow-hidden p-0 bg-slate-50">
        <VisuallyHidden.Root>
          <DialogTitle>Staff Attendance</DialogTitle>
          <DialogDescription>Mark attendance for staff members</DialogDescription>
        </VisuallyHidden.Root>

        {/* Header Bento Grid */}
        <div className="p-6 pb-0">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            
            {/* Title Section */}
            <div className="md:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-200">
                    <Briefcase className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 tracking-tight" style={{ fontFamily: 'Manrope, sans-serif' }}>
                      Staff Attendance
                    </h2>
                    <p className="text-slate-500 text-sm mt-1">
                      <span className="font-semibold text-slate-700">{totalCount}</span> staff members
                    </p>
                  </div>
                </div>
                <button
                  onClick={onClose}
                  className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>
            </div>

            {/* Date Display */}
            <div className="md:col-span-3 bg-white rounded-2xl p-5 border border-slate-200 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-slate-100 to-slate-200 flex flex-col items-center justify-center">
                  <span className="text-xl font-bold text-slate-800" style={{ fontFamily: 'Manrope, sans-serif' }}>{dateInfo.dayNum}</span>
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{dateInfo.month}</span>
                </div>
                <div>
                  <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Today</p>
                  <p className="text-slate-900 font-semibold">{dateInfo.shortDay}, {dateInfo.date}</p>
                </div>
              </div>
            </div>

            {/* Stats Overview - Blue theme for staff */}
            <div className="md:col-span-4 bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl p-5 text-white shadow-[0_8px_30px_rgb(0,0,0,0.12)]">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Overview</p>
                <Sparkles className="w-4 h-4 text-blue-400" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="text-center">
                  <p className="text-2xl font-bold text-emerald-400" style={{ fontFamily: 'Manrope, sans-serif' }}>{presentCount}</p>
                  <p className="text-xs text-slate-400">Present</p>
                </div>
                <div className="text-center border-x border-slate-700">
                  <p className="text-2xl font-bold text-blue-400" style={{ fontFamily: 'Manrope, sans-serif' }}>{onLeaveCount}</p>
                  <p className="text-xs text-slate-400">On Leave</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-rose-400" style={{ fontFamily: 'Manrope, sans-serif' }}>{absentCount}</p>
                  <p className="text-xs text-slate-400">Absent</p>
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-700">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">Rate</span>
                  <span className="font-bold text-white">{attendanceRate}%</span>
                </div>
                <div className="mt-1.5 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-blue-500 to-blue-400 rounded-full transition-all duration-500"
                    style={{ width: `${attendanceRate}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Search & Actions Bar */}
        <div className="px-6 py-4">
          <div className="bg-white rounded-xl p-4 shadow-[0_2px_8px_rgba(0,0,0,0.04)] border border-slate-200">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              {/* Search */}
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  placeholder="Search staff..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 h-10 bg-slate-50 border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  data-testid="staff-attendance-search"
                />
              </div>

              {/* Quick Actions */}
              <div className="flex items-center gap-2">
                <Button 
                  variant="outline"
                  size="sm"
                  className="h-10 px-4 bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100 font-medium"
                  onClick={markAllPresent}
                  data-testid="staff-mark-all-present"
                >
                  <CheckCheck className="w-4 h-4 mr-1.5" />
                  All Present
                </Button>
                <Button 
                  variant="outline"
                  size="sm"
                  className="h-10 px-3 text-slate-600 hover:bg-slate-100 font-medium"
                  onClick={resetAttendance}
                  data-testid="staff-reset-attendance"
                >
                  <RotateCcw className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Staff List */}
        <div className="px-6 flex-1 overflow-hidden">
          <div className="bg-white rounded-xl shadow-[0_2px_8px_rgba(0,0,0,0.04)] border border-slate-200 overflow-hidden h-[340px]">
            {/* List Header */}
            <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/50">
              <div className="grid grid-cols-12 items-center text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <div className="col-span-5">Staff Member</div>
                <div className="col-span-3 hidden sm:block">Role</div>
                <div className="col-span-7 sm:col-span-4 text-right">Status</div>
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
                <span className="ml-3 text-slate-500 font-medium">Loading staff...</span>
              </div>
            ) : filteredStaff.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-slate-500">
                <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center mb-3">
                  <Users className="w-7 h-7 text-slate-400" />
                </div>
                <p className="font-semibold text-slate-700">No staff found</p>
                <p className="text-sm text-slate-500 mt-1">Try adjusting your search</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 overflow-y-auto h-[290px]">
                {filteredStaff.map((staff) => {
                  const status = attendance[staff.staffId] || 'Present';
                  return (
                    <div 
                      key={staff.staffId}
                      className="grid grid-cols-12 items-center px-5 py-3.5 hover:bg-slate-50/70 transition-colors duration-150"
                      data-testid={`staff-row-${staff.staffId}`}
                    >
                      {/* Staff Info */}
                      <div className="col-span-5 flex items-center gap-3">
                        <div className="relative">
                          <div className={cn(
                            "w-10 h-10 rounded-lg bg-gradient-to-br flex items-center justify-center shadow-sm",
                            getAvatarColor(staff.name)
                          )}>
                            <span className="text-white font-bold text-xs">
                              {staff.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?'}
                            </span>
                          </div>
                          {/* Status indicator */}
                          <div className={cn(
                            "absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white shadow-sm",
                            status === 'Present' && "bg-emerald-500",
                            status === 'Absent' && "bg-rose-500",
                            status === 'On Leave' && "bg-blue-500"
                          )} />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 text-sm truncate">{staff.name}</p>
                          <p className="text-xs text-slate-500">{staff.employeeId}</p>
                        </div>
                      </div>

                      {/* Role */}
                      <div className="hidden sm:block col-span-3">
                        <Badge className="bg-blue-50 text-blue-700 border-blue-200 font-medium text-xs">
                          {staff.role || 'Staff'}
                        </Badge>
                      </div>

                      {/* Status Toggle */}
                      <div className="col-span-7 sm:col-span-4 flex justify-end">
                        <div className="inline-flex items-center bg-slate-100 rounded-lg p-0.5 gap-0.5">
                          <button
                            onClick={() => setStatus(staff.staffId, 'Present')}
                            className={cn(
                              "px-3 py-2 rounded-md font-semibold text-xs transition-all duration-200 flex items-center gap-1",
                              status === 'Present' 
                                ? "bg-emerald-500 text-white shadow-sm" 
                                : "text-slate-500 hover:bg-slate-200"
                            )}
                            data-testid={`staff-status-present-${staff.staffId}`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            P
                          </button>
                          <button
                            onClick={() => setStatus(staff.staffId, 'On Leave')}
                            className={cn(
                              "px-3 py-2 rounded-md font-semibold text-xs transition-all duration-200 flex items-center gap-1",
                              status === 'On Leave' 
                                ? "bg-blue-500 text-white shadow-sm" 
                                : "text-slate-500 hover:bg-slate-200"
                            )}
                            data-testid={`staff-status-leave-${staff.staffId}`}
                          >
                            <Coffee className="w-3.5 h-3.5" />
                            L
                          </button>
                          <button
                            onClick={() => setStatus(staff.staffId, 'Absent')}
                            className={cn(
                              "px-3 py-2 rounded-md font-semibold text-xs transition-all duration-200 flex items-center gap-1",
                              status === 'Absent' 
                                ? "bg-rose-500 text-white shadow-sm" 
                                : "text-slate-500 hover:bg-slate-200"
                            )}
                            data-testid={`staff-status-absent-${staff.staffId}`}
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            A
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

        {/* Footer */}
        <div className="px-6 py-4 mt-auto bg-white/80 backdrop-blur-sm border-t border-slate-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {/* Mini Stats */}
              <div className="hidden sm:flex items-center gap-3 text-xs font-medium">
                <span className="flex items-center gap-1.5 text-emerald-600">
                  <div className="w-2 h-2 rounded-full bg-emerald-500" />
                  {presentCount}
                </span>
                <span className="flex items-center gap-1.5 text-blue-600">
                  <div className="w-2 h-2 rounded-full bg-blue-500" />
                  {onLeaveCount}
                </span>
                <span className="flex items-center gap-1.5 text-rose-600">
                  <div className="w-2 h-2 rounded-full bg-rose-500" />
                  {absentCount}
                </span>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <Button 
                variant="outline" 
                onClick={onClose}
                className="font-medium"
              >
                Cancel
              </Button>
              <Button 
                onClick={handleSave}
                disabled={saving || totalCount === 0}
                className="bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-200 hover:shadow-xl hover:shadow-blue-200 font-semibold px-6"
                data-testid="staff-save-attendance"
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
      </DialogContent>
    </Dialog>
  );
}
