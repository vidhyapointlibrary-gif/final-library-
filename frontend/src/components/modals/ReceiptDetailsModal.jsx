import React, { useState, useEffect } from 'react';
import { 
  X, 
  Phone, 
  Mail, 
  Calendar,
  Edit3,
  IndianRupee,
  Clock,
  FileText,
  TrendingUp,
  AlertCircle,
  Loader2,
  Receipt
} from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../ui/dialog';
import { cn } from '../../lib/utils';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';
import EditReceiptModal from './EditReceiptModal';
import { studentAPI } from '../../services/api';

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
    default:
      return 'bg-gray-100 text-gray-700';
  }
};

export default function ReceiptDetailsModal({ isOpen, onClose, student }) {
  const [receipts, setReceipts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedReceiptForEdit, setSelectedReceiptForEdit] = useState(null);

  // Fetch payment history from backend
  useEffect(() => {
    const fetchReceipts = async () => {
      if (isOpen && student?.id) {
        setLoading(true);
        try {
          const profile = await studentAPI.getProfile(student.id);
          if (profile.paymentHistory && profile.paymentHistory.length > 0) {
            // Transform payment history to receipt format
            const formattedReceipts = profile.paymentHistory.map(payment => ({
              id: payment.id,
              receiptNo: payment.invoiceNo || payment.receiptNo || `REC-${payment.id?.slice(0, 6)}`,
              date: payment.date || payment.receiptDate || '-',
              period: payment.validTill || '-',
              timeSlot: payment.timeSlot || student.timeSlot || '-',
              amountPaid: payment.amount || payment.amountPaid || 0,
              dues: payment.dues || 0,
              status: payment.status || 'Paid',
              paymentMode: payment.paymentMode || payment.mode || 'Cash',
            }));
            setReceipts(formattedReceipts);
          } else {
            setReceipts([]);
          }
        } catch (error) {
          console.error('Failed to fetch receipt history:', error);
          setReceipts([]);
        } finally {
          setLoading(false);
        }
      }
    };
    fetchReceipts();
  }, [isOpen, student?.id]);

  // Reset when modal closes
  useEffect(() => {
    if (!isOpen) {
      setReceipts([]);
    }
  }, [isOpen]);

  // Default student data if not provided
  const studentData = student || {
    id: '-',
    name: 'Unknown',
    fatherName: '-',
    phone: '-',
    email: '-',
    seatNo: '-',
    room: '-',
  };

  // Calculate summary stats
  const totalPaid = receipts.reduce((sum, r) => sum + (r.amountPaid || 0), 0);
  const totalDues = receipts.reduce((sum, r) => sum + (r.dues || 0), 0);
  const totalReceipts = receipts.length;

  const handleEdit = (receipt) => {
    const receiptWithStudent = {
      ...receipt,
      studentName: studentData.name,
      fatherName: studentData.fatherName,
      phone: studentData.phone,
    };
    setSelectedReceiptForEdit(receiptWithStudent);
    setIsEditModalOpen(true);
  };

  const handleSaveReceipt = (updatedReceipt) => {
    setReceipts(receipts.map(r => 
      r.id === updatedReceipt.id ? { ...r, ...updatedReceipt } : r
    ));
    setIsEditModalOpen(false);
    setSelectedReceiptForEdit(null);
  };

  return (
    <>
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="sm:max-w-4xl max-h-[90vh] overflow-hidden flex flex-col p-0">
        <VisuallyHidden.Root>
          <DialogTitle>Invoice Details</DialogTitle>
          <DialogDescription>View invoice details for {studentData?.name}</DialogDescription>
        </VisuallyHidden.Root>

        {/* Loading Overlay */}
        {loading && (
          <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-50 rounded-lg">
            <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
          </div>
        )}

        {/* Header */}
        <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white p-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur flex items-center justify-center">
                <span className="text-2xl font-bold">
                  {studentData.name?.split(' ').map(n => n[0]).join('') || '?'}
                </span>
              </div>
              <div>
                <h2 className="text-2xl font-bold">{studentData.name}</h2>
                <p className="text-white/80 text-sm">{studentData.id} • {studentData.seatNo || 'No Seat'}</p>
                <div className="flex items-center gap-4 mt-2 text-sm text-white/70">
                  <span className="flex items-center gap-1">
                    <Phone className="w-3 h-3" />
                    {studentData.phone || '-'}
                  </span>
                  {studentData.email && (
                    <span className="flex items-center gap-1">
                      <Mail className="w-3 h-3" />
                      {studentData.email}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-white/80 hover:text-white rounded-full p-1 hover:bg-white/10"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-4 p-4 bg-gray-50 border-b">
          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 uppercase font-semibold">Total Paid</p>
                <p className="text-2xl font-bold text-green-600">₹{totalPaid.toLocaleString()}</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-green-600" />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 uppercase font-semibold">Pending Dues</p>
                <p className="text-2xl font-bold text-red-600">₹{totalDues.toLocaleString()}</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                <AlertCircle className="w-5 h-5 text-red-600" />
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 uppercase font-semibold">Total Receipts</p>
                <p className="text-2xl font-bold text-gray-900">{totalReceipts}</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center">
                <FileText className="w-5 h-5 text-orange-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Receipt History Table */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-500 uppercase">Payment History</h3>
          </div>

          {receipts.length === 0 ? (
            /* Empty State */
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <Receipt className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-1">No Invoices Found</h3>
              <p className="text-sm text-gray-500 mb-4">
                This student has no recorded invoices yet.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {receipts.map((receipt) => (
                <div 
                  key={receipt.id}
                  className="bg-white rounded-xl border border-gray-200 hover:border-gray-300 hover:shadow-sm transition-all"
                >
                  <div className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center">
                          <FileText className="w-6 h-6 text-gray-500" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-gray-900">{receipt.receiptNo}</span>
                            <Badge className={cn("text-xs", getStatusColor(receipt.status))}>
                              {receipt.status}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-3 text-sm text-gray-500 mt-1">
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {receipt.date}
                            </span>
                            {receipt.timeSlot && receipt.timeSlot !== '-' && (
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {receipt.timeSlot}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-6">
                        {receipt.period && receipt.period !== '-' && (
                          <div className="text-right">
                            <p className="text-xs text-gray-500">Period</p>
                            <p className="text-sm font-medium text-gray-700">{receipt.period}</p>
                          </div>
                        )}
                        <div className="text-right">
                          <p className="text-xs text-gray-500">Paid</p>
                          <p className="text-lg font-bold text-green-600">₹{(receipt.amountPaid || 0).toLocaleString()}</p>
                        </div>
                        {receipt.dues > 0 && (
                          <div className="text-right">
                            <p className="text-xs text-gray-500">Dues</p>
                            <p className="text-lg font-bold text-red-600">₹{receipt.dues.toLocaleString()}</p>
                          </div>
                        )}
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 w-8 p-0 text-gray-400 hover:text-orange-500"
                            onClick={() => handleEdit(receipt)}
                            title="Edit Receipt"
                          >
                            <Edit3 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t bg-gray-50 flex items-center justify-between">
          <p className="text-sm text-gray-500">
            {receipts.length > 0 
              ? `Showing ${receipts.length} receipt${receipts.length !== 1 ? 's' : ''}`
              : 'No receipts'
            }
          </p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            {receipts.length > 0 && (
              <Button className="bg-orange-500 hover:bg-orange-600 text-white">
                <IndianRupee className="w-4 h-4 mr-1" />
                Add New Receipt
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>

    {/* Edit Receipt Modal */}
    <EditReceiptModal
      isOpen={isEditModalOpen}
      onClose={() => {
        setIsEditModalOpen(false);
        setSelectedReceiptForEdit(null);
      }}
      receipt={selectedReceiptForEdit}
      onSave={handleSaveReceipt}
    />
    </>
  );
}
