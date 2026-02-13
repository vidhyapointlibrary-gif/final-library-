import React from 'react';
import { X, AlertTriangle, Phone, Mail, ChevronRight } from 'lucide-react';
import { Dialog, DialogContent } from '../ui/dialog';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { overdueAccounts } from '../../data/mockData';
import { cn } from '../../lib/utils';

export default function OverdueAccountsModal({ isOpen, onClose }) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="max-w-2xl">
        {/* Header */}
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-red-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Overdue Accounts</h2>
              <p className="text-sm text-gray-500">{overdueAccounts.length} accounts require attention</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 rounded-full p-1 hover:bg-gray-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* List */}
        <div className="space-y-3 max-h-[400px] overflow-y-auto">
          {overdueAccounts.map((account) => (
            <div 
              key={account.id} 
              className="p-4 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-orange-400 to-orange-600 rounded-full flex items-center justify-center">
                    <span className="text-white font-semibold text-sm">
                      {account.name.split(' ').map(n => n[0]).join('')}
                    </span>
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">{account.name}</p>
                    <p className="text-sm text-gray-500">ID: {account.studentId}</p>
                  </div>
                </div>
                <Badge 
                  className={cn(
                    "text-xs font-semibold",
                    account.priority === 'HIGH' 
                      ? "bg-red-100 text-red-700 border-red-200" 
                      : "bg-yellow-100 text-yellow-700 border-yellow-200"
                  )}
                >
                  {account.priority}
                </Badge>
              </div>
              
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4 text-sm">
                  <span className="text-red-600 font-semibold">₹{account.balance} due</span>
                  <span className="text-gray-400">|</span>
                  <span className="text-gray-500">Due: {account.dueDate}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button className="p-2 hover:bg-white rounded-lg transition-colors">
                    <Phone className="w-4 h-4 text-gray-500" />
                  </button>
                  <button className="p-2 hover:bg-white rounded-lg transition-colors">
                    <Mail className="w-4 h-4 text-gray-500" />
                  </button>
                  <ChevronRight className="w-5 h-5 text-gray-400" />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between mt-6 pt-6 border-t border-gray-200">
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button className="bg-orange-500 hover:bg-orange-600 text-white">
            Send Bulk Reminders
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
