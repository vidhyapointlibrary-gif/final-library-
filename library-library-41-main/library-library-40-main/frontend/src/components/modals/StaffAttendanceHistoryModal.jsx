import React, { useState, useEffect } from 'react';
import { 
  X, 
  Calendar, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Download,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Loader2
} from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';
import { cn } from '../../lib/utils';
import { staffAPI } from '../../services/api';
import { generateAttendanceReport, downloadPDF } from '../../utils/pdfGenerator';

const getStatusStyle = (status) => {
  switch (status) {
    case 'Present':
    case 'P':
      return 'bg-green-100 text-green-700 border-green-200';
    case 'Absent':
    case 'A':
      return 'bg-red-100 text-red-700 border-red-200';
    case 'Leave':
    case 'L':
      return 'bg-yellow-100 text-yellow-700 border-yellow-200';
    case 'Half Day':
    case 'H':
      return 'bg-orange-100 text-orange-700 border-orange-200';
    default:
      return 'bg-gray-100 text-gray-700 border-gray-200';
  }
};

export default function StaffAttendanceHistoryModal({ isOpen, onClose, staff }) {
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  useEffect(() => {
    const fetchAttendance = async () => {
      // Use staff.id (UUID) instead of staff.employeeId
      const staffId = staff?.id || staff?.employeeId;
      if (isOpen && staffId) {
        setLoading(true);
        try {
          const response = await staffAPI.getAttendance(staffId);
          if (response && response.length > 0) {
            setAttendanceRecords(response);
          } else {
            setAttendanceRecords([]);
          }
        } catch (error) {
          console.error('Failed to fetch staff attendance:', error);
          setAttendanceRecords([]);
        } finally {
          setLoading(false);
        }
      }
    };
    fetchAttendance();
  }, [isOpen, staff, selectedMonth, selectedYear]);

  const filteredRecords = attendanceRecords.filter(record => {
    const recordDate = new Date(record.date);
    return recordDate.getMonth() === selectedMonth && recordDate.getFullYear() === selectedYear;
  });

  const stats = {
    present: filteredRecords.filter(r => r.status === 'Present' || r.status === 'P').length,
    absent: filteredRecords.filter(r => r.status === 'Absent' || r.status === 'A').length,
    leave: filteredRecords.filter(r => r.status === 'Leave' || r.status === 'L').length,
    halfDay: filteredRecords.filter(r => r.status === 'Half Day' || r.status === 'H').length,
  };

  const totalWorkingDays = stats.present + stats.absent + stats.leave + stats.halfDay;
  const attendancePercentage = totalWorkingDays > 0 ? Math.round((stats.present / totalWorkingDays) * 100) : 0;

  const handlePreviousMonth = () => {
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      setSelectedYear(prev => prev - 1);
    } else {
      setSelectedMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear(prev => prev + 1);
    } else {
      setSelectedMonth(prev => prev + 1);
    }
  };

  const handleDownloadReport = () => {
    const reportData = {
      period: `${months[selectedMonth]} ${selectedYear}`,
      totalStudents: 1,
      avgAttendance: attendancePercentage,
      totalPresent: stats.present,
      totalAbsent: stats.absent,
      students: [{
        id: staff?.employeeId || 'N/A',
        name: staff?.name || 'N/A',
        present: stats.present,
        absent: stats.absent,
        late: stats.halfDay,
        percentage: attendancePercentage
      }]
    };
    const doc = generateAttendanceReport(reportData);
    downloadPDF(doc, `Staff_Attendance_${staff?.name?.replace(/\s+/g, '_')}_${months[selectedMonth]}_${selectedYear}`);
  };

  if (!staff) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="max-w-3xl p-0 gap-0 bg-white rounded-2xl overflow-hidden">
        <VisuallyHidden.Root>
          <DialogTitle>Staff Attendance History</DialogTitle>
        </VisuallyHidden.Root>
        
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100 bg-gradient-to-r from-blue-50 to-indigo-50">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center">
              <span className="text-white font-bold text-lg">
                {staff.name?.split(' ').map(n => n[0]).join('') || 'S'}
              </span>
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">{staff.name}</h2>
              <p className="text-sm text-gray-500">{staff.role} • {staff.employeeId}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/50 rounded-lg transition-colors">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Month Selector */}
        <div className="px-6 py-4 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
          <button 
            onClick={handlePreviousMonth}
            className="p-2 hover:bg-white rounded-lg transition-colors"
          >
            <ChevronLeft className="w-5 h-5 text-gray-600" />
          </button>
          <h3 className="text-lg font-semibold text-gray-900">
            {months[selectedMonth]} {selectedYear}
          </h3>
          <button 
            onClick={handleNextMonth}
            className="p-2 hover:bg-white rounded-lg transition-colors"
          >
            <ChevronRight className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-4 gap-4 p-6 border-b border-gray-100">
          <div className="bg-green-50 rounded-xl p-4 text-center">
            <CheckCircle2 className="w-6 h-6 text-green-600 mx-auto mb-2" />
            <p className="text-2xl font-bold text-green-700">{stats.present}</p>
            <p className="text-xs text-green-600">Present</p>
          </div>
          <div className="bg-red-50 rounded-xl p-4 text-center">
            <XCircle className="w-6 h-6 text-red-600 mx-auto mb-2" />
            <p className="text-2xl font-bold text-red-700">{stats.absent}</p>
            <p className="text-xs text-red-600">Absent</p>
          </div>
          <div className="bg-yellow-50 rounded-xl p-4 text-center">
            <Calendar className="w-6 h-6 text-yellow-600 mx-auto mb-2" />
            <p className="text-2xl font-bold text-yellow-700">{stats.leave}</p>
            <p className="text-xs text-yellow-600">Leave</p>
          </div>
          <div className="bg-blue-50 rounded-xl p-4 text-center">
            <TrendingUp className="w-6 h-6 text-blue-600 mx-auto mb-2" />
            <p className="text-2xl font-bold text-blue-700">{attendancePercentage}%</p>
            <p className="text-xs text-blue-600">Attendance</p>
          </div>
        </div>

        {/* Attendance Records */}
        <div className="p-6 max-h-64 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Calendar className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p>No attendance records for this month</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredRecords.map((record, index) => {
                const recordDate = new Date(record.date);
                const dayName = recordDate.toLocaleDateString('en-US', { weekday: 'short' });
                const dateStr = recordDate.toLocaleDateString('en-US', { day: '2-digit', month: 'short' });
                
                return (
                  <div 
                    key={index} 
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 text-center">
                        <p className="text-xs text-gray-500">{dayName}</p>
                        <p className="font-semibold text-gray-900">{dateStr}</p>
                      </div>
                      <Badge className={cn("px-3 py-1 text-xs font-medium", getStatusStyle(record.status))}>
                        {record.status}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-gray-500">
                      {record.checkIn && (
                        <div className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          <span>In: {record.checkIn}</span>
                        </div>
                      )}
                      {record.checkOut && (
                        <div className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          <span>Out: {record.checkOut}</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between bg-gray-50">
          <p className="text-sm text-gray-500">
            Total: {totalWorkingDays} working days
          </p>
          <div className="flex gap-2">
            <Button 
              variant="outline" 
              className="gap-2"
              onClick={handleDownloadReport}
            >
              <Download className="w-4 h-4" />
              Download Report
            </Button>
            <Button variant="outline" onClick={onClose}>Close</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
