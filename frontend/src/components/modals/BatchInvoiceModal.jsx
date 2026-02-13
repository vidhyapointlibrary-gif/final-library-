import React, { useState, useEffect } from 'react';
import { X, Users, IndianRupee, Calendar, Check, Loader2, AlertCircle, FileText, Download } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';
import { Checkbox } from '../ui/checkbox';
import { Badge } from '../ui/badge';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';
import { studentAPI, paymentAPI } from '../../services/api';
import { cn } from '../../lib/utils';

export default function BatchInvoiceModal({ isOpen, onClose, onSuccess }) {
  const [students, setStudents] = useState([]);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [generatedCount, setGeneratedCount] = useState(0);
  const [error, setError] = useState(null);
  
  // Invoice settings
  const [invoiceSettings, setInvoiceSettings] = useState({
    validFrom: new Date().toISOString().split('T')[0],
    validTill: new Date(new Date().setMonth(new Date().getMonth() + 1)).toISOString().split('T')[0],
    includeOverdue: true,
    includePartial: true,
    includePending: true,
  });

  // Fetch students with dues on open
  useEffect(() => {
    if (isOpen) {
      fetchStudentsWithDues();
    }
  }, [isOpen]);

  const fetchStudentsWithDues = async () => {
    setLoading(true);
    setError(null);
    try {
      const allStudents = await studentAPI.getAll();
      // Filter students with pending dues
      const studentsWithDues = allStudents.filter(s => 
        s.status === 'Active' && (s.feeDue > 0 || s.feesStatus !== 'Paid')
      );
      setStudents(studentsWithDues);
      // Pre-select all by default
      setSelectedStudents(studentsWithDues.map(s => s.id));
    } catch (err) {
      console.error('Error fetching students:', err);
      setError('Failed to load students. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const toggleStudent = (studentId) => {
    setSelectedStudents(prev => 
      prev.includes(studentId) 
        ? prev.filter(id => id !== studentId)
        : [...prev, studentId]
    );
  };

  const toggleAll = () => {
    if (selectedStudents.length === students.length) {
      setSelectedStudents([]);
    } else {
      setSelectedStudents(students.map(s => s.id));
    }
  };

  const handleGenerateInvoices = async () => {
    if (selectedStudents.length === 0) {
      setError('Please select at least one student');
      return;
    }

    setGenerating(true);
    setGenerationProgress(0);
    setGeneratedCount(0);
    setError(null);

    try {
      const selectedStudentData = students.filter(s => selectedStudents.includes(s.id));
      let successCount = 0;
      
      for (let i = 0; i < selectedStudentData.length; i++) {
        const student = selectedStudentData[i];
        
        try {
          // Generate receipt number
          const receiptNo = `BATCH-${Date.now().toString().slice(-6)}-${String(i + 1).padStart(3, '0')}`;
          
          // Create payment record
          const paymentData = {
            receiptNo,
            receiptDate: new Date().toISOString().split('T')[0],
            studentId: student.rollNo || student.id,
            studentName: student.name,
            fatherName: student.fatherName || '',
            phone: student.phone || '',
            validFrom: invoiceSettings.validFrom,
            validTill: invoiceSettings.validTill,
            timeSlot: student.timeSlot || '',
            amountPaid: student.monthlyFee || student.feeDue || 0,
            dues: 0,
            paymentMode: 'Pending',
            status: 'Unpaid',
            remarks: 'Batch generated invoice',
          };

          await paymentAPI.create(paymentData);
          successCount++;
        } catch (err) {
          console.error(`Failed to generate invoice for ${student.name}:`, err);
        }
        
        // Update progress
        setGenerationProgress(Math.round(((i + 1) / selectedStudentData.length) * 100));
        setGeneratedCount(successCount);
      }

      if (successCount > 0) {
        if (onSuccess) onSuccess(successCount);
        setTimeout(() => {
          onClose();
          resetState();
        }, 1500);
      } else {
        setError('Failed to generate any invoices. Please try again.');
      }
    } catch (err) {
      console.error('Batch generation error:', err);
      setError('An error occurred during batch generation.');
    } finally {
      setGenerating(false);
    }
  };

  const resetState = () => {
    setSelectedStudents([]);
    setGenerationProgress(0);
    setGeneratedCount(0);
    setError(null);
  };

  const handleClose = () => {
    if (!generating) {
      resetState();
      onClose();
    }
  };

  const getStatusBadge = (student) => {
    if (student.feesStatus === 'Overdue' || student.feeDue > student.monthlyFee) {
      return <Badge className="bg-red-100 text-red-700 text-xs">Overdue</Badge>;
    }
    if (student.feesStatus === 'Partial') {
      return <Badge className="bg-yellow-100 text-yellow-700 text-xs">Partial</Badge>;
    }
    return <Badge className="bg-gray-100 text-gray-700 text-xs">Pending</Badge>;
  };

  const totalDues = students
    .filter(s => selectedStudents.includes(s.id))
    .reduce((sum, s) => sum + (s.feeDue || s.monthlyFee || 0), 0);

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent hideCloseButton className="sm:max-w-3xl max-h-[90vh] overflow-hidden p-0" data-testid="batch-invoice-modal">
        <VisuallyHidden.Root>
          <DialogTitle>Generate Batch Invoices</DialogTitle>
        </VisuallyHidden.Root>
        
        {/* Header */}
        <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold">Batch Invoice Generation</h2>
                <p className="text-white/80 text-sm">Generate invoices for multiple students at once</p>
              </div>
            </div>
            <button
              onClick={handleClose}
              disabled={generating}
              className="text-white/80 hover:text-white rounded-full p-1 hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
          {/* Settings */}
          <div className="bg-gray-50 rounded-xl p-4 mb-6">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Invoice Period</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Valid From</label>
                <Input
                  type="date"
                  value={invoiceSettings.validFrom}
                  onChange={(e) => setInvoiceSettings(prev => ({ ...prev, validFrom: e.target.value }))}
                  className="bg-white"
                  disabled={generating}
                />
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Valid Till</label>
                <Input
                  type="date"
                  value={invoiceSettings.validTill}
                  onChange={(e) => setInvoiceSettings(prev => ({ ...prev, validTill: e.target.value }))}
                  className="bg-white"
                  disabled={generating}
                />
              </div>
            </div>
          </div>

          {/* Summary Stats */}
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="bg-blue-50 rounded-xl p-4 text-center">
              <Users className="w-6 h-6 text-blue-500 mx-auto mb-2" />
              <p className="text-2xl font-bold text-blue-700">{selectedStudents.length}</p>
              <p className="text-xs text-blue-600">Selected</p>
            </div>
            <div className="bg-orange-50 rounded-xl p-4 text-center">
              <IndianRupee className="w-6 h-6 text-orange-500 mx-auto mb-2" />
              <p className="text-2xl font-bold text-orange-700">₹{totalDues.toLocaleString()}</p>
              <p className="text-xs text-orange-600">Total Amount</p>
            </div>
            <div className="bg-green-50 rounded-xl p-4 text-center">
              <FileText className="w-6 h-6 text-green-500 mx-auto mb-2" />
              <p className="text-2xl font-bold text-green-700">{students.length}</p>
              <p className="text-xs text-green-600">With Dues</p>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-4 flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {/* Progress Bar */}
          {generating && (
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-600">Generating invoices...</span>
                <span className="text-sm font-medium text-orange-600">{generatedCount} / {selectedStudents.length}</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-3">
                <div 
                  className="bg-gradient-to-r from-orange-500 to-orange-600 h-3 rounded-full transition-all duration-300"
                  style={{ width: `${generationProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Student List */}
          <div className="border border-gray-200 rounded-xl overflow-hidden">
            {/* Table Header */}
            <div className="bg-gray-50 px-4 py-3 border-b border-gray-200 flex items-center">
              <div className="flex items-center gap-3 flex-1">
                <Checkbox
                  checked={selectedStudents.length === students.length && students.length > 0}
                  onCheckedChange={toggleAll}
                  disabled={generating || loading}
                  data-testid="select-all-checkbox"
                />
                <span className="text-sm font-medium text-gray-700">
                  Select All ({students.length} students)
                </span>
              </div>
            </div>

            {/* Student Rows */}
            <div className="max-h-[300px] overflow-y-auto">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-8 h-8 text-orange-500 animate-spin" />
                </div>
              ) : students.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <Check className="w-12 h-12 text-green-500 mx-auto mb-3" />
                  <p className="font-medium">All students are up to date!</p>
                  <p className="text-sm">No pending dues found.</p>
                </div>
              ) : (
                students.map((student) => (
                  <div 
                    key={student.id}
                    className={cn(
                      "px-4 py-3 border-b border-gray-100 flex items-center hover:bg-gray-50 transition-colors",
                      selectedStudents.includes(student.id) && "bg-orange-50"
                    )}
                  >
                    <div className="flex items-center gap-3 flex-1">
                      <Checkbox
                        checked={selectedStudents.includes(student.id)}
                        onCheckedChange={() => toggleStudent(student.id)}
                        disabled={generating}
                        data-testid={`student-checkbox-${student.id}`}
                      />
                      <div className="w-10 h-10 bg-gradient-to-br from-orange-100 to-orange-200 rounded-full flex items-center justify-center">
                        <span className="text-sm font-bold text-orange-600">
                          {student.name?.charAt(0) || '?'}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-gray-900 truncate">{student.name}</p>
                        <p className="text-xs text-gray-500">{student.rollNo} • {student.phone}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      {getStatusBadge(student)}
                      <div className="text-right">
                        <p className="font-bold text-gray-900">₹{(student.feeDue || student.monthlyFee || 0).toLocaleString()}</p>
                        <p className="text-xs text-gray-500">Due Amount</p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 px-6 py-4 bg-gray-50 flex items-center justify-between">
          <div className="text-sm text-gray-600">
            {selectedStudents.length > 0 && (
              <span>
                <strong>{selectedStudents.length}</strong> students selected • 
                <strong className="text-orange-600"> ₹{totalDues.toLocaleString()}</strong> total
              </span>
            )}
          </div>
          <div className="flex gap-3">
            <Button variant="ghost" onClick={handleClose} disabled={generating}>
              Cancel
            </Button>
            <Button
              onClick={handleGenerateInvoices}
              disabled={generating || selectedStudents.length === 0 || loading}
              className="bg-orange-500 hover:bg-orange-600 text-white min-w-[180px]"
              data-testid="generate-batch-invoices-btn"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4 mr-2" />
                  Generate {selectedStudents.length} Invoice{selectedStudents.length !== 1 ? 's' : ''}
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
