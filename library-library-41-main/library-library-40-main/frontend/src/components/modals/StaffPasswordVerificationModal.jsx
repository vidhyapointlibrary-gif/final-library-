import React, { useState } from 'react';
import { 
  X, 
  Lock, 
  Eye, 
  EyeOff, 
  Shield,
  AlertCircle,
  CheckCircle,
  Loader2
} from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';
import { cn } from '../../lib/utils';
import { staffAPI } from '../../services/api';

export default function StaffPasswordVerificationModal({ 
  isOpen, 
  onClose, 
  staff, 
  onVerified 
}) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [attempts, setAttempts] = useState(0);

  const MAX_ATTEMPTS = 3;

  const handleVerify = async () => {
    if (!password.trim()) {
      setError('Please enter the password');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // Call backend API to verify password
      await staffAPI.verifyPassword(staff.id, password);
      
      setLoading(false);
      setPassword('');
      setAttempts(0);
      onVerified();
    } catch (error) {
      const newAttempts = attempts + 1;
      setAttempts(newAttempts);
      setLoading(false);
      
      if (newAttempts >= MAX_ATTEMPTS) {
        setError(`Maximum attempts reached. Please try again later.`);
      } else {
        setError(`Incorrect password. ${MAX_ATTEMPTS - newAttempts} attempt(s) remaining.`);
      }
    }
  };

  const handleClose = () => {
    setPassword('');
    setError('');
    setAttempts(0);
    onClose();
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && attempts < MAX_ATTEMPTS) {
      handleVerify();
    }
  };

  if (!staff) return null;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent hideCloseButton className="sm:max-w-md p-0 gap-0 overflow-hidden">
        <VisuallyHidden.Root>
          <DialogTitle>Security Verification</DialogTitle>
        </VisuallyHidden.Root>

        {/* Header */}
        <div className="bg-gradient-to-r from-slate-800 to-slate-900 text-white p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center">
                <Shield className="w-6 h-6 text-orange-400" />
              </div>
              <div>
                <h2 className="text-lg font-bold">Security Verification</h2>
                <p className="text-white/70 text-sm">Protected access required</p>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="text-white/60 hover:text-white p-1.5 hover:bg-white/10 rounded-lg transition-colors"
              data-testid="close-password-modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Staff Info */}
          <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl mb-6">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center">
              <span className="text-white font-semibold text-sm">
                {staff.name?.split(' ').map(n => n[0]).join('').toUpperCase() || 'ST'}
              </span>
            </div>
            <div>
              <p className="font-medium text-gray-900">{staff.name}</p>
              <p className="text-sm text-gray-500">{staff.role} • ID: {staff.employeeId || staff.id}</p>
            </div>
          </div>

          {/* Info Box */}
          <div className="bg-blue-50 rounded-xl p-4 border border-blue-100 mb-6">
            <p className="text-sm text-blue-700">
              <strong>Note:</strong> Enter the staff member's account password to access edit profile. 
              This is the password set during staff account creation.
            </p>
          </div>

          {/* Password Input */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Staff Account Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <Input
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                onKeyPress={handleKeyPress}
                disabled={attempts >= MAX_ATTEMPTS}
                className={cn(
                  "pl-11 pr-11 h-12 text-base",
                  error ? 'border-red-500 focus:ring-red-500' : 'border-gray-200'
                )}
                data-testid="staff-password-input"
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                disabled={attempts >= MAX_ATTEMPTS}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            
            {/* Error Message */}
            {error && (
              <div className="flex items-center gap-2 mt-2 text-red-600">
                <AlertCircle className="w-4 h-4" />
                <p className="text-sm">{error}</p>
              </div>
            )}
          </div>

          {/* Attempts Indicator */}
          {attempts > 0 && attempts < MAX_ATTEMPTS && (
            <div className="flex items-center gap-2 mb-4">
              {[...Array(MAX_ATTEMPTS)].map((_, i) => (
                <div 
                  key={i}
                  className={cn(
                    "h-1.5 flex-1 rounded-full transition-colors",
                    i < attempts ? "bg-red-400" : "bg-gray-200"
                  )}
                />
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-end gap-3">
          <Button 
            variant="outline" 
            onClick={handleClose}
            data-testid="cancel-verification-btn"
          >
            Cancel
          </Button>
          <Button
            onClick={handleVerify}
            disabled={loading || attempts >= MAX_ATTEMPTS || !password.trim()}
            className="bg-orange-500 hover:bg-orange-600 text-white px-6"
            data-testid="verify-password-btn"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                Verifying...
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4 mr-2" />
                Verify & Continue
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
