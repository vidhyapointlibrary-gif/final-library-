import React, { useState } from 'react';
import { X, Calendar, FileText, Loader2, CheckCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';
import { attendanceAPI } from '../../services/api';

export default function LeaveRequestModal({ isOpen, onClose, student, onSuccess }) {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [formData, setFormData] = useState({
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    reason: '',
    leaveType: 'Personal'
  });

  const leaveTypes = ['Personal', 'Medical', 'Family Emergency', 'Vacation', 'Other'];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Create leave records for each day in the range
      const start = new Date(formData.startDate);
      const end = new Date(formData.endDate);
      const records = [];

      for (let date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
        records.push({
          studentId: student.id,
          studentName: student.name,
          date: date.toISOString().split('T')[0],
          status: 'On Leave',
          checkIn: null,
          checkOut: null,
          notes: `${formData.leaveType}: ${formData.reason}`
        });
      }

      // Submit bulk attendance records
      await attendanceAPI.bulkCreate(records);
      
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        onSuccess && onSuccess();
        onClose();
        // Reset form
        setFormData({
          startDate: new Date().toISOString().split('T')[0],
          endDate: new Date().toISOString().split('T')[0],
          reason: '',
          leaveType: 'Personal'
        });
      }, 1500);
    } catch (error) {
      console.error('Failed to submit leave request:', error);
      alert('Failed to submit leave request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Calculate number of days
  const calculateDays = () => {
    const start = new Date(formData.startDate);
    const end = new Date(formData.endDate);
    const diffTime = Math.abs(end - start);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    return diffDays;
  };

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="max-w-md p-0 overflow-hidden gap-0">
        <VisuallyHidden.Root>
          <DialogTitle>Leave Request</DialogTitle>
        </VisuallyHidden.Root>

        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-200 bg-gradient-to-r from-purple-50 to-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center">
              <Calendar className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Leave Request</h2>
              <p className="text-sm text-gray-500">{student?.name}</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        {/* Success State */}
        {success ? (
          <div className="p-8 flex flex-col items-center justify-center">
            <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mb-4">
              <CheckCircle className="w-8 h-8 text-green-600" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Leave Recorded!</h3>
            <p className="text-sm text-gray-500 text-center">
              {calculateDays()} day(s) of leave has been added to the attendance register.
            </p>
          </div>
        ) : (
          /* Form */
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {/* Leave Type */}
            <div>
              <Label className="text-sm font-medium text-gray-700 mb-2 block">Leave Type</Label>
              <div className="flex flex-wrap gap-2">
                {leaveTypes.map(type => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handleChange('leaveType', type)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      formData.leaveType === type
                        ? 'bg-purple-100 text-purple-700 border-2 border-purple-300'
                        : 'bg-gray-100 text-gray-600 border-2 border-transparent hover:bg-gray-200'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            {/* Date Range */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="startDate" className="text-sm font-medium text-gray-700 mb-2 block">
                  Start Date
                </Label>
                <Input
                  id="startDate"
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => handleChange('startDate', e.target.value)}
                  className="w-full"
                  required
                  data-testid="leave-start-date"
                />
              </div>
              <div>
                <Label htmlFor="endDate" className="text-sm font-medium text-gray-700 mb-2 block">
                  End Date
                </Label>
                <Input
                  id="endDate"
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => handleChange('endDate', e.target.value)}
                  min={formData.startDate}
                  className="w-full"
                  required
                  data-testid="leave-end-date"
                />
              </div>
            </div>

            {/* Duration Info */}
            <div className="bg-purple-50 rounded-lg p-3 flex items-center justify-between">
              <span className="text-sm text-purple-700">Total Leave Duration</span>
              <span className="font-semibold text-purple-900">{calculateDays()} day(s)</span>
            </div>

            {/* Reason */}
            <div>
              <Label htmlFor="reason" className="text-sm font-medium text-gray-700 mb-2 block">
                Reason for Leave
              </Label>
              <textarea
                id="reason"
                value={formData.reason}
                onChange={(e) => handleChange('reason', e.target.value)}
                placeholder="Enter reason for leave..."
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                rows={3}
                required
                data-testid="leave-reason"
              />
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-2">
              <Button 
                type="button" 
                variant="outline" 
                onClick={onClose}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button 
                type="submit"
                className="bg-purple-600 hover:bg-purple-700 text-white"
                disabled={loading}
                data-testid="submit-leave-request-btn"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4 mr-2" />
                    Submit Leave
                  </>
                )}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
