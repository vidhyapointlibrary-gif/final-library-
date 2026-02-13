import React, { useState } from 'react';
import { X, AlertTriangle, UserX, Armchair, Calendar, Loader2, CheckCircle, Clock } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { attendanceAPI } from '../../services/api';
import { cn } from '../../lib/utils';

export default function AutoInactiveCheckModal({ isOpen, onClose, onComplete }) {
  const [daysThreshold, setDaysThreshold] = useState(15);
  const [checking, setChecking] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const [checkResult, setCheckResult] = useState(null);
  const [deactivateResult, setDeactivateResult] = useState(null);
  const [step, setStep] = useState('config'); // config, preview, complete

  const handleCheck = async () => {
    setChecking(true);
    try {
      const result = await attendanceAPI.checkAutoInactive(daysThreshold);
      setCheckResult(result);
      setStep('preview');
    } catch (error) {
      console.error('Failed to check:', error);
      alert('Failed to check for inactive students. Please try again.');
    } finally {
      setChecking(false);
    }
  };

  const handleDeactivate = async () => {
    if (!checkResult?.details?.length) return;
    
    if (!confirm(`Are you sure you want to deactivate ${checkResult.details.length} student(s)? This will also release their allocated seats.`)) {
      return;
    }
    
    setDeactivating(true);
    try {
      const result = await attendanceAPI.autoDeactivate(daysThreshold);
      setDeactivateResult(result);
      setStep('complete');
      if (onComplete) onComplete();
    } catch (error) {
      console.error('Failed to deactivate:', error);
      alert('Failed to deactivate students. Please try again.');
    } finally {
      setDeactivating(false);
    }
  };

  const handleClose = () => {
    setStep('config');
    setCheckResult(null);
    setDeactivateResult(null);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-xl bg-white p-0 gap-0 rounded-2xl overflow-hidden max-h-[85vh]">
        <DialogHeader className="p-6 pb-4 border-b border-gray-100 bg-gradient-to-r from-red-500 to-orange-500">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-white" />
              </div>
              <div>
                <DialogTitle className="text-lg font-semibold text-white">
                  Auto-Inactivity Check
                </DialogTitle>
                <p className="text-red-100 text-sm">
                  {step === 'config' && 'Configure absence threshold'}
                  {step === 'preview' && `${checkResult?.students_to_deactivate || 0} student(s) found`}
                  {step === 'complete' && 'Deactivation complete'}
                </p>
              </div>
            </div>
            <button onClick={handleClose} className="text-white/80 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
        </DialogHeader>

        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {step === 'config' && (
            <div className="space-y-6">
              <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-yellow-600 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-yellow-800">How it works</p>
                    <p className="text-sm text-yellow-700 mt-1">
                      This will find students who have been continuously absent for the specified number of days.
                      When deactivated, their allocated seats will be automatically released.
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Absence Threshold (Days)
                </label>
                <div className="flex items-center gap-3">
                  <Input
                    type="number"
                    min="1"
                    max="90"
                    value={daysThreshold}
                    onChange={(e) => setDaysThreshold(parseInt(e.target.value) || 15)}
                    className="w-24 h-11"
                    data-testid="days-threshold-input"
                  />
                  <span className="text-gray-500">consecutive days of absence</span>
                </div>
                <p className="text-xs text-gray-400 mt-2">
                  Students absent for {daysThreshold}+ days will be marked for deactivation
                </p>
              </div>

              <Button
                onClick={handleCheck}
                disabled={checking}
                className="w-full h-11 bg-orange-500 hover:bg-orange-600 text-white"
                data-testid="check-inactive-btn"
              >
                {checking ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    Checking...
                  </>
                ) : (
                  <>
                    <Clock className="w-4 h-4 mr-2" />
                    Check for Inactive Students
                  </>
                )}
              </Button>
            </div>
          )}

          {step === 'preview' && checkResult && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-50 rounded-xl p-4 text-center">
                  <p className="text-2xl font-bold text-gray-900">{checkResult.checked_students}</p>
                  <p className="text-sm text-gray-500">Active Students Checked</p>
                </div>
                <div className="bg-red-50 rounded-xl p-4 text-center">
                  <p className="text-2xl font-bold text-red-600">{checkResult.students_to_deactivate}</p>
                  <p className="text-sm text-red-500">To Be Deactivated</p>
                </div>
              </div>

              {checkResult.details?.length > 0 ? (
                <div className="border border-gray-200 rounded-xl overflow-hidden">
                  <div className="bg-gray-50 px-4 py-2 border-b border-gray-200">
                    <p className="text-sm font-medium text-gray-700">Students to deactivate:</p>
                  </div>
                  <div className="divide-y divide-gray-100 max-h-48 overflow-y-auto">
                    {checkResult.details.map((student, idx) => (
                      <div key={idx} className="px-4 py-3 flex items-center justify-between">
                        <div>
                          <p className="font-medium text-gray-900">{student.name}</p>
                          <p className="text-sm text-gray-500">{student.rollNo}</p>
                        </div>
                        <div className="text-right">
                          <div className="flex items-center gap-2 text-red-600">
                            <Calendar className="w-4 h-4" />
                            <span className="font-medium">{student.daysAbsent} days</span>
                          </div>
                          {student.seatNo && student.seatNo !== 'TBD' && (
                            <div className="flex items-center gap-1 text-xs text-gray-500 mt-1">
                              <Armchair className="w-3 h-3" />
                              <span>Seat {student.seatNo} will be released</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="bg-green-50 border border-green-200 rounded-xl p-6 text-center">
                  <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
                  <p className="text-green-800 font-medium">All students are active!</p>
                  <p className="text-sm text-green-600 mt-1">
                    No students have been absent for {daysThreshold}+ days
                  </p>
                </div>
              )}

              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => setStep('config')}
                  className="flex-1"
                >
                  Back
                </Button>
                {checkResult.details?.length > 0 && (
                  <Button
                    onClick={handleDeactivate}
                    disabled={deactivating}
                    className="flex-1 bg-red-500 hover:bg-red-600 text-white"
                    data-testid="deactivate-btn"
                  >
                    {deactivating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin mr-2" />
                        Deactivating...
                      </>
                    ) : (
                      <>
                        <UserX className="w-4 h-4 mr-2" />
                        Deactivate {checkResult.details.length} Student(s)
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
          )}

          {step === 'complete' && deactivateResult && (
            <div className="space-y-4">
              <div className="bg-green-50 border border-green-200 rounded-xl p-6 text-center">
                <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
                <p className="text-green-800 font-medium text-lg">
                  {deactivateResult.deactivated_count} student(s) deactivated
                </p>
                <p className="text-sm text-green-600 mt-1">
                  Their seats have been released and are now available
                </p>
              </div>

              {deactivateResult.deactivated?.length > 0 && (
                <div className="border border-gray-200 rounded-xl overflow-hidden">
                  <div className="bg-gray-50 px-4 py-2 border-b border-gray-200">
                    <p className="text-sm font-medium text-gray-700">Deactivated students:</p>
                  </div>
                  <div className="divide-y divide-gray-100 max-h-40 overflow-y-auto">
                    {deactivateResult.deactivated.map((student, idx) => (
                      <div key={idx} className="px-4 py-2 flex items-center justify-between text-sm">
                        <span className="text-gray-900">{student.name} ({student.rollNo})</span>
                        {student.seatReleased && (
                          <span className="text-gray-500">Seat {student.seatReleased} released</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <Button onClick={handleClose} className="w-full">
                Close
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
