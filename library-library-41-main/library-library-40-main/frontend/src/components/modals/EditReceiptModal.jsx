import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Dialog, DialogContent } from '../ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { paymentAPI } from '../../services/api';
import TimeSlotSelect from '../ui/TimeSlotSelect';

export default function EditReceiptModal({ isOpen, onClose, receipt, onSave }) {
  const [formData, setFormData] = useState({
    receiptNo: '',
    studentId: '',
    receiptDate: '',
    phone: '',
    studentName: '',
    fatherName: '',
    startDate: '',
    endDate: '',
    timeSlot: '',
    amountPaid: '',
    dues: '',
  });

  const [loading, setLoading] = useState(false);

  // Populate form when receipt data is provided
  useEffect(() => {
    if (receipt) {
      const periodParts = receipt.period?.split(' - ') || [];
      
      setFormData({
        receiptNo: receipt.receiptNo || '',
        studentId: receipt.studentId || '',
        receiptDate: receipt.date || receipt.receiptDate || '',
        phone: receipt.phone || '',
        studentName: receipt.studentName || '',
        fatherName: receipt.fatherName || '',
        startDate: periodParts[0] || '',
        endDate: periodParts[1] || '',
        timeSlot: receipt.timeSlot || '',
        amountPaid: receipt.amountPaid?.toString() || '0.00',
        dues: receipt.dues?.toString() || '0.00',
      });
    }
  }, [receipt]);

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const updateData = {
        studentId: formData.studentId,
        studentName: formData.studentName,
        receiptNo: formData.receiptNo,
        receiptDate: formData.receiptDate,
        amountPaid: parseFloat(formData.amountPaid) || 0,
        timeSlot: formData.timeSlot,
        validFrom: formData.startDate,
        validTill: formData.endDate,
        fatherName: formData.fatherName,
        phone: formData.phone,
      };
      
      if (receipt?.id) {
        await paymentAPI.update(receipt.id, updateData);
      }
      
      const updatedReceipt = {
        ...receipt,
        ...formData,
        amountPaid: parseFloat(formData.amountPaid) || 0,
        dues: parseFloat(formData.dues) || 0,
        period: `${formData.startDate} - ${formData.endDate}`,
      };
      
      if (onSave) onSave(updatedReceipt);
      onClose();
    } catch (error) {
      console.error('Failed to save receipt:', error);
      alert('Failed to save receipt. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="sm:max-w-xl p-0 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-xl font-semibold text-gray-900">Invoice Details</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <div className="bg-[#FDF8F3] p-6 space-y-5">
          {/* Receipt Number & Student ID */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                Receipt Number
              </label>
              <Input
                placeholder="Enter receipt no."
                value={formData.receiptNo}
                onChange={(e) => setFormData({ ...formData, receiptNo: e.target.value })}
                className="bg-white border-gray-200 h-11"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                Student ID Number
              </label>
              <Input
                placeholder="Enter ID"
                value={formData.studentId}
                onChange={(e) => setFormData({ ...formData, studentId: e.target.value })}
                className="bg-white border-gray-200 h-11"
              />
            </div>
          </div>

          {/* Date of Receipt & Phone Number */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                Date of Receipt
              </label>
              <Input
                type="date"
                value={formData.receiptDate}
                onChange={(e) => setFormData({ ...formData, receiptDate: e.target.value })}
                className="bg-white border-gray-200 h-11"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                Phone Number
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">+91</span>
                <Input
                  placeholder=""
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="bg-white border-gray-200 h-11 pl-10"
                />
              </div>
            </div>
          </div>

          {/* Student Name & Father's Name */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                Name of Student
              </label>
              <Input
                placeholder="Full Name"
                value={formData.studentName}
                onChange={(e) => setFormData({ ...formData, studentName: e.target.value })}
                className="bg-white border-gray-200 h-11"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                Father's/Mother's Name
              </label>
              <Input
                placeholder="Parent Name"
                value={formData.fatherName}
                onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                className="bg-white border-gray-200 h-11"
              />
            </div>
          </div>

          {/* Fee Paid For - Start & End Date */}
          <div>
            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
              Fee Paid For
            </label>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="block text-xs text-gray-400 mb-1">Start Date</span>
                <Input
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  className="bg-white border-gray-200 h-11"
                />
              </div>
              <div>
                <span className="block text-xs text-gray-400 mb-1">End Date</span>
                <Input
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                  className="bg-white border-gray-200 h-11"
                />
              </div>
            </div>
          </div>

          {/* Time Slot & Amount Paid */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                Time Slot
              </label>
              <TimeSlotSelect
                value={formData.timeSlot}
                onChange={(value) => setFormData({ ...formData, timeSlot: value })}
                placeholder="Select Slot..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                Amount Paid
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-medium">₹</span>
                <Input
                  type="number"
                  placeholder="0.00"
                  value={formData.amountPaid}
                  onChange={(e) => setFormData({ ...formData, amountPaid: e.target.value })}
                  className="bg-white border-gray-200 h-11 pl-8"
                />
              </div>
            </div>
          </div>

          {/* Dues Amount */}
          <div className="w-1/2 pr-2">
            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
              Dues Amount
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-medium">₹</span>
              <Input
                type="number"
                placeholder="0.00"
                value={formData.dues}
                onChange={(e) => setFormData({ ...formData, dues: e.target.value })}
                className="bg-white border-gray-200 h-11 pl-8"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 bg-white">
          <Button 
            variant="ghost" 
            onClick={onClose} 
            disabled={loading}
            className="text-gray-600 hover:text-gray-800"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={loading}
            className="bg-orange-500 hover:bg-orange-600 text-white px-6"
          >
            {loading ? 'Saving...' : 'Save Receipt'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
