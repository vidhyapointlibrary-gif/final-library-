import React from 'react';
import { Dialog, DialogContent } from '../ui/dialog';
import { Button } from '../ui/button';
import { CheckCircle, User, Mail, Phone, Shield, IndianRupee, X } from 'lucide-react';
import { cn } from '../../lib/utils';

export default function StaffSuccessModal({ isOpen, onClose, staffData }) {
  if (!staffData) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="sm:max-w-md p-0 overflow-hidden">
        {/* Success Header with Animation */}
        <div className="bg-gradient-to-br from-green-500 to-emerald-600 p-8 text-center relative overflow-hidden">
          {/* Background circles for decoration */}
          <div className="absolute top-0 left-0 w-32 h-32 bg-white/10 rounded-full -translate-x-1/2 -translate-y-1/2" />
          <div className="absolute bottom-0 right-0 w-24 h-24 bg-white/10 rounded-full translate-x-1/2 translate-y-1/2" />
          
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white/70 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          
          {/* Success Icon with pulse animation */}
          <div className="relative inline-flex">
            <div className="absolute inset-0 bg-white/30 rounded-full animate-ping" />
            <div className="relative bg-white rounded-full p-4 shadow-lg">
              <CheckCircle className="w-12 h-12 text-green-500" />
            </div>
          </div>
          
          <h2 className="text-2xl font-bold text-white mt-4">
            Staff Account Created!
          </h2>
          <p className="text-white/80 text-sm mt-2">
            The new staff member has been successfully added to the system.
          </p>
        </div>

        {/* Staff Details Card */}
        <div className="p-6">
          <div className="bg-gray-50 rounded-xl p-4 space-y-3">
            {/* Employee ID Badge */}
            <div className="flex items-center justify-center mb-4">
              <span className="bg-orange-100 text-orange-600 px-4 py-2 rounded-full text-sm font-bold">
                {staffData.employeeId}
              </span>
            </div>

            {/* Staff Info */}
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-2 bg-white rounded-lg">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <User className="w-4 h-4 text-blue-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Full Name</p>
                  <p className="text-sm font-semibold text-gray-800">{staffData.name}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-2 bg-white rounded-lg">
                <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                  <Mail className="w-4 h-4 text-purple-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Email</p>
                  <p className="text-sm font-semibold text-gray-800">{staffData.email}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-2 bg-white rounded-lg">
                <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                  <Phone className="w-4 h-4 text-green-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Mobile</p>
                  <p className="text-sm font-semibold text-gray-800">+91 {staffData.phone}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex items-center gap-3 p-2 bg-white rounded-lg">
                  <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center">
                    <Shield className="w-4 h-4 text-orange-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Role</p>
                    <p className="text-sm font-semibold text-gray-800">{staffData.role}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-2 bg-white rounded-lg">
                  <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                    <IndianRupee className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Salary</p>
                    <p className="text-sm font-semibold text-gray-800">₹{staffData.monthlySalary?.toLocaleString()}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Info Note */}
          <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-100">
            <p className="text-xs text-blue-700 text-center">
              Login credentials have been set. The staff member can now access the system.
            </p>
          </div>

          {/* Action Button */}
          <Button
            onClick={onClose}
            className="w-full mt-4 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white py-3"
            data-testid="staff-success-close-btn"
          >
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
