import React, { useState, useEffect } from 'react';
import { X, Wallet, Loader2, FileText, Download, Receipt } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../ui/dialog';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { cn } from '../../lib/utils';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';
import { studentAPI } from '../../services/api';
import { generateFeeReceipt, downloadPDF } from '../../utils/pdfGenerator';

const getPaymentModeStyle = (mode) => {
  switch (mode) {
    case 'UPI':
      return 'bg-purple-100 text-purple-700';
    case 'Cash':
      return 'bg-gray-100 text-gray-700';
    case 'Online':
      return 'bg-green-100 text-green-700';
    case 'Card':
      return 'bg-blue-100 text-blue-700';
    default:
      return 'bg-gray-100 text-gray-700';
  }
};

export default function PaymentHistoryModal({ isOpen, onClose, student, onAddReceipt }) {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(false);

  // Fetch payment history from backend
  useEffect(() => {
    const fetchPayments = async () => {
      if (isOpen && student?.id) {
        setLoading(true);
        try {
          const profile = await studentAPI.getProfile(student.id);
          // Only set payments if there's actual payment history data
          if (profile.paymentHistory && profile.paymentHistory.length > 0) {
            setPayments(profile.paymentHistory);
          } else {
            // No payments found - show empty state
            setPayments([]);
          }
        } catch (error) {
          console.error('Failed to fetch payment history:', error);
          // On error, show empty state instead of mock data
          setPayments([]);
        } finally {
          setLoading(false);
        }
      }
    };
    fetchPayments();
  }, [isOpen, student?.id]);

  // Reset when modal closes
  useEffect(() => {
    if (!isOpen) {
      setPayments([]);
    }
  }, [isOpen]);

  if (!student) return null;

  const totalAmount = payments.reduce((sum, p) => sum + (p.amount || 0), 0);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="max-w-md p-0">
        <VisuallyHidden.Root>
          <DialogTitle>Payment History</DialogTitle>
          <DialogDescription>View payment history for {student?.name}</DialogDescription>
        </VisuallyHidden.Root>
        
        {/* Loading Overlay */}
        {loading && (
          <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-50 rounded-lg">
            <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
          </div>
        )}
        
        {/* Header */}
        <div className="p-6 border-b border-gray-100">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                <Wallet className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">Payment History</h2>
                <p className="text-sm text-gray-500">{student.name} • {student.rollNo}</p>
              </div>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary */}
        <div className="px-6 py-4 bg-gray-50 border-b border-gray-100">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-sm text-gray-500">Total Amount Paid</p>
              <p className="text-3xl font-bold text-gray-900">₹{totalAmount.toLocaleString()}</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-500">Total Transactions</p>
              <p className="text-2xl font-bold text-gray-900">{payments.length}</p>
            </div>
          </div>
        </div>

        {/* Transactions List */}
        <div className="p-6 max-h-80 overflow-y-auto">
          {payments.length === 0 ? (
            /* Empty State */
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <Receipt className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-1">No Payment History</h3>
              <p className="text-sm text-gray-500 mb-4">
                This student has no recorded payments yet.
              </p>
              <Button 
                variant="default" 
                className="bg-orange-500 hover:bg-orange-600 text-white"
                onClick={() => onAddReceipt && onAddReceipt(student)}
              >
                Add First Receipt
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {payments.map((payment, index) => (
                <div key={payment.id || index} className="bg-white border border-gray-100 rounded-xl p-4 hover:shadow-sm transition-shadow">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-medium text-gray-900">{payment.type || payment.description || 'Fee Payment'}</p>
                      <p className="text-sm text-gray-500">{payment.date} {payment.time && `• ${payment.time}`}</p>
                    </div>
                    <p className="text-lg font-bold text-gray-900">₹{(payment.amount || 0).toLocaleString()}</p>
                  </div>
                  
                  {/* Invoice Number */}
                  {payment.invoiceNo && (
                    <div className="flex items-center gap-2 mb-2 py-2 px-3 bg-orange-50 rounded-lg border border-orange-100">
                      <FileText className="w-4 h-4 text-orange-500" />
                      <span className="text-xs text-gray-500">Invoice No:</span>
                      <span className="text-sm font-semibold text-orange-600">{payment.invoiceNo}</span>
                    </div>
                  )}
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500">Payment Mode</span>
                      <Badge className={cn("text-xs font-medium", getPaymentModeStyle(payment.mode || payment.paymentMode))}>
                        {payment.mode || payment.paymentMode || 'Cash'}
                      </Badge>
                    </div>
                    <button
                      onClick={() => {
                        const receiptData = {
                          receiptNo: payment.invoiceNo || `REC-${Date.now()}`,
                          date: payment.date,
                          studentName: student?.name || 'N/A',
                          studentId: student?.id || student?.rollNo || 'N/A',
                          seatNo: student?.seatNo || 'N/A',
                          timeSlot: student?.timeSlot || 'N/A',
                          monthlyFee: payment.amount || 0,
                          securityDeposit: 0,
                          lateFee: 0,
                          discount: 0,
                          total: payment.amount || 0,
                          paymentMode: payment.mode || payment.paymentMode || 'Cash',
                          transactionId: payment.transactionId || 'N/A',
                        };
                        const doc = generateFeeReceipt(receiptData);
                        downloadPDF(doc, `Receipt_${receiptData.receiptNo}`);
                      }}
                      className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-orange-600 bg-orange-50 hover:bg-orange-100 rounded-lg transition-colors"
                      data-testid={`download-receipt-${index}`}
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between">
          <p className="text-sm text-gray-500">
            {payments.length > 0 ? `Showing ${payments.length} transaction${payments.length !== 1 ? 's' : ''}` : 'No transactions'}
          </p>
          <div className="flex gap-2">
            {payments.length > 0 && (
              <Button 
                variant="default" 
                className="bg-orange-500 hover:bg-orange-600 text-white"
                onClick={() => onAddReceipt && onAddReceipt(student)}
                data-testid="add-new-receipt-btn"
              >
                Add New Receipt
              </Button>
            )}
            <Button variant="outline" onClick={onClose}>Close</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
