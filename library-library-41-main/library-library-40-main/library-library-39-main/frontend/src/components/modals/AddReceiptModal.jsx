import React, { useState, useEffect, useRef } from 'react';
import { X, Search, Loader2, ChevronDown, User } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { paymentAPI, studentAPI } from '../../services/api';
import { generateFeeReceipt, downloadPDF } from '../../utils/pdfGenerator';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';
import SuccessModal from './SuccessModal';
import TimeSlotSelect from '../ui/TimeSlotSelect';

export default function AddReceiptModal({ isOpen, onClose, onSuccess, prefillStudent }) {
  const [formData, setFormData] = useState({
    receiptNumber: '',
    studentId: '',
    receiptDate: new Date().toISOString().split('T')[0],
    phoneNumber: '',
    studentName: '',
    fatherName: '',
    startDate: '',
    endDate: '',
    timeSlot: '',
    amountPaid: '',
    duesAmount: '',
  });

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [savedReceiptNo, setSavedReceiptNo] = useState('');
  
  // Student dropdown state
  const [activeStudents, setActiveStudents] = useState([]);
  const [filteredStudents, setFilteredStudents] = useState([]);
  const [showStudentDropdown, setShowStudentDropdown] = useState(false);
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [loadingStudents, setLoadingStudents] = useState(false);
  const dropdownRef = useRef(null);

  // Load active students when modal opens
  useEffect(() => {
    if (isOpen) {
      loadActiveStudents();
    }
  }, [isOpen]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowStudentDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter students based on search query
  useEffect(() => {
    if (studentSearchQuery.trim() === '') {
      setFilteredStudents(activeStudents);
    } else {
      const query = studentSearchQuery.toLowerCase();
      const filtered = activeStudents.filter(student => 
        student.name?.toLowerCase().includes(query) ||
        student.rollNo?.toLowerCase().includes(query) ||
        student.phone?.includes(query)
      );
      setFilteredStudents(filtered);
    }
  }, [studentSearchQuery, activeStudents]);

  const loadActiveStudents = async () => {
    setLoadingStudents(true);
    try {
      const students = await studentAPI.getAll({ status: 'Active' });
      const active = students.filter(s => s.status === 'Active');
      setActiveStudents(active);
      setFilteredStudents(active);
    } catch (error) {
      console.error('Failed to load students:', error);
    } finally {
      setLoadingStudents(false);
    }
  };

  const selectStudent = (student) => {
    setFormData(prev => ({
      ...prev,
      studentId: student.rollNo || student.id,
      studentName: student.name || '',
      fatherName: student.fatherName || '',
      phoneNumber: student.phone || '',
      duesAmount: String(student.feeDue || student.monthlyFee || 0),
      timeSlot: student.timeSlot || '',
      amountPaid: String(student.monthlyFee || ''),
    }));
    setStudentSearchQuery(`${student.name} (${student.rollNo || student.id})`);
    setShowStudentDropdown(false);
  };

  // Generate receipt number on open and prefill student data if available
  useEffect(() => {
    if (isOpen) {
      const receiptNo = `REC-${Date.now().toString().slice(-8)}`;
      
      if (prefillStudent) {
        setFormData({
          receiptNumber: receiptNo,
          studentId: prefillStudent.id || prefillStudent.rollNo || '',
          receiptDate: new Date().toISOString().split('T')[0],
          phoneNumber: prefillStudent.phone || '',
          studentName: prefillStudent.name || '',
          fatherName: prefillStudent.fatherName || '',
          startDate: '',
          endDate: '',
          timeSlot: prefillStudent.timeSlot || '',
          amountPaid: '',
          duesAmount: prefillStudent.feeDue?.toString() || '',
        });
        setStudentSearchQuery(`${prefillStudent.name} (${prefillStudent.rollNo || prefillStudent.id})`);
      } else {
        setFormData(prev => ({ ...prev, receiptNumber: receiptNo }));
        setStudentSearchQuery('');
      }
    }
  }, [isOpen, prefillStudent]);

  const validateForm = () => {
    const newErrors = {};
    if (!formData.receiptNumber.trim()) newErrors.receiptNumber = 'Required';
    if (!formData.studentId.trim()) newErrors.studentId = 'Required';
    if (!formData.studentName.trim()) newErrors.studentName = 'Required';
    if (!formData.startDate) newErrors.startDate = 'Required';
    if (!formData.endDate) newErrors.endDate = 'Required';
    if (!formData.timeSlot) newErrors.timeSlot = 'Required';
    if (!formData.amountPaid || parseFloat(formData.amountPaid) <= 0) {
      newErrors.amountPaid = 'Required';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    setLoading(true);
    try {
      const paymentData = {
        receiptNo: formData.receiptNumber,
        receiptDate: formData.receiptDate || new Date().toISOString().split('T')[0],
        studentId: formData.studentId,
        studentName: formData.studentName,
        fatherName: formData.fatherName,
        phone: formData.phoneNumber,
        validTill: `${formData.startDate} - ${formData.endDate}`,
        amountPaid: parseFloat(formData.amountPaid),
        dues: parseFloat(formData.duesAmount) || 0,
        status: parseFloat(formData.duesAmount) > 0 ? 'Partial' : 'Paid',
      };

      await paymentAPI.create(paymentData);
      
      const receiptData = {
        receiptNo: formData.receiptNumber,
        date: formData.receiptDate,
        studentName: formData.studentName,
        studentId: formData.studentId,
        seatNo: 'N/A',
        timeSlot: formData.timeSlot,
        monthlyFee: parseFloat(formData.amountPaid),
        securityDeposit: 0,
        lateFee: 0,
        discount: 0,
        total: parseFloat(formData.amountPaid),
        paymentMode: 'Cash',
        transactionId: formData.receiptNumber,
      };
      
      const doc = generateFeeReceipt(receiptData);
      downloadPDF(doc, `Receipt_${formData.receiptNumber}`);
      
      setSavedReceiptNo(formData.receiptNumber);
      setShowSuccessModal(true);
      
      if (onSuccess) onSuccess();
    } catch (error) {
      console.error('Failed to save receipt:', error);
      alert('Failed to save receipt. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSuccessModalClose = () => {
    setShowSuccessModal(false);
    onClose();
    resetForm();
  };

  const resetForm = () => {
    setFormData({
      receiptNumber: '',
      studentId: '',
      receiptDate: new Date().toISOString().split('T')[0],
      phoneNumber: '',
      studentName: '',
      fatherName: '',
      startDate: '',
      endDate: '',
      timeSlot: '',
      amountPaid: '',
      duesAmount: '',
    });
    setErrors({});
    setStudentSearchQuery('');
    setShowStudentDropdown(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  return (
    <>
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent hideCloseButton className="sm:max-w-xl p-0 overflow-hidden" data-testid="add-receipt-modal">
        <VisuallyHidden.Root>
          <DialogTitle>Add New Invoice/Receipt</DialogTitle>
        </VisuallyHidden.Root>
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-white">
          <h2 className="text-xl font-semibold text-gray-900">Invoice Details</h2>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
            data-testid="close-receipt-modal-btn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form with cream background */}
        <div className="bg-[#FDF8F3] p-6 space-y-5">
          {/* Row 1: Receipt Number & Student Name/ID Dropdown */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                Receipt Number
              </label>
              <Input
                placeholder="Enter receipt no."
                value={formData.receiptNumber}
                onChange={(e) => setFormData({ ...formData, receiptNumber: e.target.value })}
                className={`bg-white border-gray-200 h-11 ${errors.receiptNumber ? 'border-red-400' : ''}`}
              />
            </div>
            <div ref={dropdownRef} className="relative">
              <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                Student Name / ID
              </label>
              <div className="relative">
                <Input
                  placeholder="Search or select student..."
                  value={studentSearchQuery}
                  onChange={(e) => {
                    setStudentSearchQuery(e.target.value);
                    setShowStudentDropdown(true);
                  }}
                  onFocus={() => setShowStudentDropdown(true)}
                  className={`bg-white border-gray-200 h-11 pr-10 ${errors.studentId ? 'border-red-400' : ''}`}
                  data-testid="student-name-id-input"
                />
                <button
                  type="button"
                  onClick={() => setShowStudentDropdown(!showStudentDropdown)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-orange-500"
                  data-testid="student-dropdown-toggle"
                >
                  {loadingStudents ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ChevronDown className={`w-4 h-4 transition-transform ${showStudentDropdown ? 'rotate-180' : ''}`} />
                  )}
                </button>
              </div>
              
              {/* Student Dropdown */}
              {showStudentDropdown && (
                <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                  {loadingStudents ? (
                    <div className="px-4 py-3 text-sm text-gray-500 flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Loading students...
                    </div>
                  ) : filteredStudents.length === 0 ? (
                    <div className="px-4 py-3 text-sm text-gray-500">
                      {studentSearchQuery ? 'No students found' : 'No active students available'}
                    </div>
                  ) : (
                    filteredStudents.map((student) => (
                      <button
                        key={student.id}
                        type="button"
                        onClick={() => selectStudent(student)}
                        className="w-full px-4 py-3 text-left hover:bg-orange-50 flex items-center gap-3 border-b border-gray-50 last:border-b-0 transition-colors"
                        data-testid={`student-option-${student.rollNo || student.id}`}
                      >
                        <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0">
                          <User className="w-4 h-4 text-orange-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">{student.name}</p>
                          <p className="text-xs text-gray-500">
                            {student.rollNo || student.id} {student.phone && `• ${student.phone}`}
                          </p>
                        </div>
                        {student.feeDue > 0 && (
                          <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded">
                            ₹{student.feeDue} due
                          </span>
                        )}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Row 2: Date of Receipt & Phone Number */}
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
                  value={formData.phoneNumber}
                  onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                  className="bg-white border-gray-200 h-11 pl-10"
                />
              </div>
            </div>
          </div>

          {/* Row 3: Student Name & Father's Name */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                Name of Student
              </label>
              <Input
                placeholder="Full Name"
                value={formData.studentName}
                onChange={(e) => setFormData({ ...formData, studentName: e.target.value })}
                className={`bg-white border-gray-200 h-11 ${errors.studentName ? 'border-red-400' : ''}`}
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

          {/* Row 4: Fee Paid For */}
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
                  className={`bg-white border-gray-200 h-11 ${errors.startDate ? 'border-red-400' : ''}`}
                />
              </div>
              <div>
                <span className="block text-xs text-gray-400 mb-1">End Date</span>
                <Input
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                  className={`bg-white border-gray-200 h-11 ${errors.endDate ? 'border-red-400' : ''}`}
                />
              </div>
            </div>
          </div>

          {/* Row 5: Time Slot & Amount Paid */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                Time Slot
              </label>
              <TimeSlotSelect
                value={formData.timeSlot}
                onChange={(value) => setFormData({ ...formData, timeSlot: value })}
                placeholder="Select Slot..."
                className={errors.timeSlot ? '[&_button]:border-red-400' : ''}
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
                  className={`bg-white border-gray-200 h-11 pl-8 ${errors.amountPaid ? 'border-red-400' : ''}`}
                />
              </div>
            </div>
          </div>

          {/* Row 6: Dues Amount */}
          <div className="w-1/2 pr-2">
            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
              Dues Amount
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-medium">₹</span>
              <Input
                type="number"
                placeholder="0.00"
                value={formData.duesAmount}
                onChange={(e) => setFormData({ ...formData, duesAmount: e.target.value })}
                className="bg-white border-gray-200 h-11 pl-8"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 bg-white">
          <Button 
            variant="ghost" 
            onClick={handleClose} 
            disabled={loading}
            className="text-gray-600 hover:text-gray-800"
            data-testid="cancel-receipt-btn"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={loading}
            className="bg-orange-500 hover:bg-orange-600 text-white px-6"
            data-testid="save-receipt-btn"
          >
            {loading ? 'Saving...' : 'Save Receipt'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
    
    <SuccessModal
      isOpen={showSuccessModal}
      onClose={handleSuccessModalClose}
      title="Receipt Saved Successfully!"
      message="Your payment receipt has been saved and recorded in the system."
      receiptNo={savedReceiptNo}
      showDownloadHint={true}
      subMessage="The student's fee status has been updated automatically."
      autoCloseDelay={8000}
    />
    </>
  );
}
