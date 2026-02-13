import React, { useState } from 'react';
import { Dialog, DialogContent } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { 
  X, 
  IndianRupee, 
  Calendar, 
  User, 
  CheckCircle, 
  Building2,
  CreditCard,
  Wallet,
  Smartphone,
  Banknote,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { staffAPI } from '../../services/api';

const paymentModes = [
  { id: 'bank', label: 'Bank Transfer', icon: Building2, color: 'blue' },
  { id: 'upi', label: 'UPI', icon: Smartphone, color: 'purple' },
  { id: 'cash', label: 'Cash', icon: Banknote, color: 'green' },
  { id: 'cheque', label: 'Cheque', icon: CreditCard, color: 'orange' },
];

const paymentModeMap = {
  'bank': 'Bank Transfer',
  'upi': 'UPI',
  'cash': 'Cash',
  'cheque': 'Cheque'
};

export default function DisburseModal({ isOpen, onClose, staff, onSuccess }) {
  const [amount, setAmount] = useState(staff?.salaryDue || staff?.monthlySalary || 0);
  const [bonus, setBonus] = useState(0);
  const [paymentMode, setPaymentMode] = useState('bank');
  const [remarks, setRemarks] = useState('');
  const [loading, setLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [error, setError] = useState(null);

  if (!staff) return null;

  const totalAmount = parseFloat(amount || 0) + parseFloat(bonus || 0);

  const handleDisburse = async () => {
    if (!amount || amount <= 0) {
      alert('Please enter a valid amount');
      return;
    }

    setLoading(true);
    setError(null);
    
    try {
      // Call actual API to disburse salary
      const result = await staffAPI.disburseSalary({
        staffId: staff.id,
        staffName: staff.name,
        amount: parseFloat(amount),
        bonus: parseFloat(bonus || 0),
        totalAmount: totalAmount,
        paymentMode: paymentModeMap[paymentMode] || 'Bank Transfer',
        remarks: remarks,
        month: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      });
      
      setLoading(false);
      setShowSuccess(true);
      
      // Close after showing success
      setTimeout(() => {
        if (onSuccess) {
          onSuccess(result);
        }
        handleClose();
      }, 2000);
    } catch (err) {
      console.error('Failed to disburse salary:', err);
      setLoading(false);
      setError(err.response?.data?.detail || 'Failed to disburse salary. Please try again.');
    }
  };

  const handleClose = () => {
    setShowSuccess(false);
    setAmount(staff?.salaryDue || staff?.monthlySalary || 0);
    setBonus(0);
    setPaymentMode('bank');
    setRemarks('');
    setError(null);
    onClose();
  };

  // Success View
  if (showSuccess) {
    return (
      <Dialog open={isOpen} onOpenChange={handleClose}>
        <DialogContent hideCloseButton className="sm:max-w-md p-0 overflow-hidden">
          <div className="bg-gradient-to-br from-green-500 to-emerald-600 p-8 text-center">
            <div className="relative inline-flex mb-4">
              <div className="absolute inset-0 bg-white/30 rounded-full animate-ping" />
              <div className="relative bg-white rounded-full p-4 shadow-lg">
                <CheckCircle className="w-12 h-12 text-green-500" />
              </div>
            </div>
            <h2 className="text-2xl font-bold text-white">Salary Disbursed!</h2>
            <p className="text-white/80 mt-2">₹{totalAmount.toLocaleString('en-IN')} has been disbursed to {staff.name}</p>
            {parseFloat(bonus) > 0 && (
              <p className="text-white/70 text-sm mt-1">(Includes ₹{parseFloat(bonus).toLocaleString('en-IN')} bonus)</p>
            )}
          </div>
          <div className="p-6 text-center">
            <p className="text-gray-500 text-sm">Transaction completed successfully</p>
            <Button 
              onClick={handleClose}
              className="mt-4 bg-green-500 hover:bg-green-600 text-white"
            >
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent hideCloseButton className="sm:max-w-lg p-0 overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-orange-500 to-orange-600 p-6 text-white">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center text-xl font-bold">
                {staff.name.split(' ').map(n => n[0]).join('').toUpperCase()}
              </div>
              <div>
                <h2 className="text-xl font-bold">Disburse Salary</h2>
                <p className="text-white/80 text-sm">{staff.name} • {staff.role}</p>
              </div>
            </div>
            <button onClick={handleClose} className="text-white/70 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {/* Staff Summary */}
          <div className="bg-gray-50 rounded-xl p-4 grid grid-cols-3 gap-4">
            <div className="text-center">
              <p className="text-xs text-gray-500 mb-1">Employee ID</p>
              <p className="font-semibold text-gray-900">{staff.employeeId}</p>
            </div>
            <div className="text-center border-x border-gray-200">
              <p className="text-xs text-gray-500 mb-1">Present Days</p>
              <p className="font-semibold text-gray-900">{staff.presentDays || 0}/{staff.totalDays || 30}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-gray-500 mb-1">Monthly Salary</p>
              <p className="font-semibold text-green-600">₹{(staff.monthlySalary || 0).toLocaleString()}</p>
            </div>
          </div>

          {/* Amount Input */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Base Salary <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <Input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="pl-10 text-xl font-semibold h-14 bg-gray-50"
                placeholder="Enter amount"
              />
            </div>
            <div className="flex items-center justify-between mt-2">
              <span className="text-xs text-gray-500">Salary Due: ₹{(staff.salaryDue || staff.monthlySalary || 0).toLocaleString()}</span>
              <button 
                onClick={() => setAmount(staff.salaryDue || staff.monthlySalary || 0)}
                className="text-xs text-orange-500 hover:text-orange-600 font-medium"
              >
                Use Full Amount
              </button>
            </div>
          </div>

          {/* Bonus Input */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Bonus Amount <span className="text-gray-400 font-normal">(Optional)</span>
            </label>
            <div className="relative">
              <div className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-amber-500 font-bold text-sm">+</div>
              <Input
                type="number"
                value={bonus}
                onChange={(e) => setBonus(e.target.value)}
                className="pl-10 text-lg font-semibold h-12 bg-amber-50 border-amber-200 focus:border-amber-400"
                placeholder="0"
              />
            </div>
            <p className="text-xs text-gray-500 mt-1">Add performance bonus, festival bonus, etc.</p>
          </div>

          {/* Total Amount Display */}
          {parseFloat(bonus) > 0 && (
            <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Total Disbursement</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-sm text-gray-500">₹{parseFloat(amount || 0).toLocaleString()}</span>
                    <span className="text-amber-600">+ ₹{parseFloat(bonus).toLocaleString()} bonus</span>
                  </div>
                </div>
                <p className="text-2xl font-bold text-green-600">₹{totalAmount.toLocaleString()}</p>
              </div>
            </div>
          )}

          {/* Payment Mode */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Payment Mode
            </label>
            <div className="grid grid-cols-4 gap-2">
              {paymentModes.map((mode) => (
                <button
                  key={mode.id}
                  onClick={() => setPaymentMode(mode.id)}
                  className={cn(
                    "p-3 rounded-xl border-2 transition-all flex flex-col items-center gap-2",
                    paymentMode === mode.id
                      ? "border-orange-500 bg-orange-50"
                      : "border-gray-200 hover:border-gray-300"
                  )}
                >
                  <mode.icon className={cn(
                    "w-5 h-5",
                    paymentMode === mode.id ? "text-orange-500" : "text-gray-400"
                  )} />
                  <span className={cn(
                    "text-xs font-medium",
                    paymentMode === mode.id ? "text-orange-600" : "text-gray-600"
                  )}>
                    {mode.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Remarks */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Remarks (Optional)
            </label>
            <Input
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Add any notes..."
              className="bg-gray-50"
            />
          </div>

          {/* Warning */}
          <div className="flex items-start gap-3 p-3 bg-yellow-50 rounded-xl border border-yellow-100">
            <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-yellow-700">
              Please verify the amount before disbursing. This action will be recorded in the transaction history.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t bg-gray-50 flex justify-end gap-3">
          <Button variant="ghost" onClick={handleClose} disabled={loading}>
            Cancel
          </Button>
          <Button 
            onClick={handleDisburse}
            disabled={loading || !amount}
            className="bg-green-500 hover:bg-green-600 text-white px-6"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4 mr-2" />
                Disburse ₹{totalAmount.toLocaleString()}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
