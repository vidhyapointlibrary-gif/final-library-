import React, { useState, useEffect } from 'react';
import { X, Armchair, ChevronRight, Loader2, RefreshCw } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Input } from '../ui/input';
import { cn } from '../../lib/utils';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';
import { studentAPI, reminderAPI } from '../../services/api';

const getStatusStyle = (status) => {
  switch (status) {
    case 'Active':
      return { dot: 'bg-green-500', badge: 'bg-orange-50 text-orange-600 border-orange-200' };
    case 'Expired':
      return { dot: 'bg-gray-400', badge: 'bg-gray-100 text-gray-600 border-gray-200' };
    case 'Changed':
      return { dot: 'bg-yellow-500', badge: 'bg-yellow-50 text-yellow-600 border-yellow-200' };
    default:
      return { dot: 'bg-gray-400', badge: 'bg-gray-100 text-gray-600' };
  }
};

// Transform backend seat history to display format
const transformSeatHistory = (backendHistory) => {
  if (!backendHistory || backendHistory.length === 0) return [];
  
  return backendHistory.map((seat, index) => ({
    id: seat.id || String(index + 1),
    seatId: seat.seatNo || seat.seatId || '',
    room: seat.room || '',
    floor: seat.floor || (seat.room?.includes('AC') ? 'First Floor' : 'Ground Floor'),
    status: seat.status || 'Active',
    bookedOn: seat.startDate || seat.bookedDate || '',
    validTill: seat.endDate || seat.validTill || '',
    leftDate: seat.status === 'Changed' || seat.status === 'Expired' ? (seat.endDate || '') : null,
    timeSlot: seat.timeSlot || ''
  }));
};

export default function SeatAllotmentHistoryModal({ isOpen, onClose, student }) {
  const [seatHistory, setSeatHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showChangeRequest, setShowChangeRequest] = useState(false);
  const [changeRequestData, setChangeRequestData] = useState({
    desiredSeat: '',
    reason: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    const fetchSeatHistory = async () => {
      if (isOpen && student?.id) {
        setLoading(true);
        setShowChangeRequest(false);
        setSuccessMessage('');
        try {
          // Fetch complete profile which includes seat history
          const profileData = await studentAPI.getProfile(student.id);
          const transformedHistory = transformSeatHistory(profileData.seatHistory);
          setSeatHistory(transformedHistory);
        } catch (error) {
          console.error('Failed to fetch seat history:', error);
          setSeatHistory([]);
        } finally {
          setLoading(false);
        }
      }
    };
    fetchSeatHistory();
  }, [isOpen, student?.id]);

  const handleSubmitChangeRequest = async () => {
    if (!changeRequestData.desiredSeat.trim()) return;
    
    setSubmitting(true);
    try {
      const currentSeat = seatHistory.find(s => s.status === 'Active');
      const reminderData = {
        type: 'change_seat',
        title: 'Change Seat Request',
        studentName: student.name,
        studentId: student.rollNo || student.id,
        details: `Request to change seat from ${currentSeat?.seatId || student.seatNo || 'N/A'} to ${changeRequestData.desiredSeat}`,
        currentSeat: currentSeat?.seatId || student.seatNo || '',
        desiredSeat: changeRequestData.desiredSeat,
        reason: changeRequestData.reason,
        phone: student.phone || '',
        status: 'Pending',
      };
      
      await reminderAPI.create(reminderData);
      setSuccessMessage('Seat change request submitted successfully!');
      setShowChangeRequest(false);
      setChangeRequestData({ desiredSeat: '', reason: '' });
    } catch (error) {
      console.error('Failed to create seat change request:', error);
      alert('Failed to submit request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!student) return null;

  const currentSeat = seatHistory.find(s => s.status === 'Active');
  const previousSeats = seatHistory.filter(s => s.status !== 'Active');

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="max-w-md p-0">
        <VisuallyHidden.Root>
          <DialogTitle>Seat Allotment History</DialogTitle>
        </VisuallyHidden.Root>
        
        {/* Loading State */}
        {loading && (
          <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-50 rounded-lg">
            <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
          </div>
        )}
        
        {/* Header */}
        <div className="p-6 border-b border-gray-100">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                <Armchair className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">Seat Allotment History</h2>
                <p className="text-sm text-gray-500">{student.name} • {student.rollNo}</p>
              </div>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Current Seat */}
        {currentSeat && (
          <div className="p-6 border-b border-gray-100">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-2 h-2 bg-green-500 rounded-full" />
              <span className="text-xs font-semibold text-green-600 uppercase">Active</span>
            </div>
            <div className="bg-green-50 border border-green-200 rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-bold text-gray-900">Seat {currentSeat.seatId}</h3>
                <Badge className="bg-orange-50 text-orange-600 border-orange-200">ACTIVE</Badge>
              </div>
              <p className="text-sm text-gray-600 mb-3">{currentSeat.room} - {currentSeat.floor}</p>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-gray-500">Booked On</p>
                  <p className="font-medium text-gray-900">{currentSeat.bookedOn}</p>
                </div>
                <div>
                  <p className="text-gray-500">Valid Till</p>
                  <p className="font-medium text-gray-900">{currentSeat.validTill || 'Ongoing'}</p>
                </div>
                <div>
                  <p className="text-gray-500">Room</p>
                  <p className="font-medium text-gray-900">{currentSeat.room}</p>
                </div>
                <div>
                  <p className="text-gray-500">Time Slot</p>
                  <p className="font-medium text-gray-900">{currentSeat.timeSlot}</p>
                </div>
              </div>
            </div>
          </div>
        )}
        
        {/* No Current Seat */}
        {!loading && !currentSeat && seatHistory.length === 0 && (
          <div className="p-6 text-center text-gray-500">
            No seat allotment history found
          </div>
        )}

        {/* Previous Seats */}
        {previousSeats.length > 0 && (
          <div className="p-6 max-h-60 overflow-y-auto">
            <h4 className="text-sm font-semibold text-gray-500 uppercase mb-4">Previous Seat Allotments</h4>
            <div className="space-y-4">
              {previousSeats.map((seat) => {
                const styles = getStatusStyle(seat.status);
                return (
                  <div key={seat.id} className="border border-gray-200 rounded-xl p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold text-gray-900">Seat {seat.seatId}</h3>
                      <Badge variant="outline" className={cn("text-xs", styles.badge)}>
                        {seat.status.toUpperCase()}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-500 mb-2">{seat.room} - {seat.floor}</p>
                    <div className="flex items-center gap-4 text-xs text-gray-600">
                      <span>From: {seat.bookedOn}</span>
                      <span>To: {seat.leftDate || seat.validTill}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Success Message */}
        {successMessage && (
          <div className="mx-6 mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-sm text-green-700 font-medium">{successMessage}</p>
          </div>
        )}

        {/* Seat Change Request Form */}
        {showChangeRequest && (
          <div className="px-6 pb-4 border-t border-gray-100 pt-4">
            <h4 className="text-sm font-semibold text-gray-700 mb-3">Request Seat Change</h4>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">Current Seat</label>
                <Input 
                  value={currentSeat?.seatId || student.seatNo || 'N/A'} 
                  disabled 
                  className="bg-gray-100 text-gray-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">Desired Seat/Zone *</label>
                <Input 
                  placeholder="e.g., A-15, Near Window, AC Zone"
                  value={changeRequestData.desiredSeat}
                  onChange={(e) => setChangeRequestData({ ...changeRequestData, desiredSeat: e.target.value })}
                  className="bg-white"
                  data-testid="desired-seat-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">Reason (Optional)</label>
                <Input 
                  placeholder="Why do you want to change seat?"
                  value={changeRequestData.reason}
                  onChange={(e) => setChangeRequestData({ ...changeRequestData, reason: e.target.value })}
                  className="bg-white"
                  data-testid="seat-change-reason"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => {
                    setShowChangeRequest(false);
                    setChangeRequestData({ desiredSeat: '', reason: '' });
                  }}
                >
                  Cancel
                </Button>
                <Button 
                  size="sm"
                  onClick={handleSubmitChangeRequest}
                  disabled={submitting || !changeRequestData.desiredSeat.trim()}
                  className="bg-orange-500 hover:bg-orange-600 text-white"
                  data-testid="submit-seat-change-btn"
                >
                  {submitting ? 'Submitting...' : 'Submit Request'}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between">
          <p className="text-sm text-gray-500">Total {seatHistory.length} seat allotment{seatHistory.length !== 1 ? 's' : ''}</p>
          <div className="flex gap-2">
            {!showChangeRequest && (
              <Button 
                variant="outline" 
                onClick={() => setShowChangeRequest(true)}
                className="text-orange-600 border-orange-200 hover:bg-orange-50"
                data-testid="request-seat-change-btn"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Request Seat Change
              </Button>
            )}
            <Button variant="outline" onClick={onClose}>Close</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
