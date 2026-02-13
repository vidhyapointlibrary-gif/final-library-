import React from 'react';
import { X, AlertTriangle, Trash2, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';

export default function DeleteConfirmationModal({ 
  isOpen, 
  onClose, 
  onConfirm, 
  title = "Delete Student",
  itemName = "",
  itemType = "student",
  loading = false 
}) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="max-w-md p-0">
        <VisuallyHidden.Root>
          <DialogTitle>{title}</DialogTitle>
        </VisuallyHidden.Root>
        
        {/* Header */}
        <div className="p-6 pb-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">{title}</h2>
                <p className="text-sm text-gray-500">This action cannot be undone</p>
              </div>
            </div>
            <button 
              onClick={onClose} 
              className="text-gray-400 hover:text-gray-600 p-1 hover:bg-gray-100 rounded-lg transition-colors"
              data-testid="close-delete-modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="px-6 pb-6">
          <div className="bg-red-50 border border-red-100 rounded-xl p-4 mb-4">
            <p className="text-gray-700">
              Are you sure you want to delete <span className="font-semibold text-gray-900">{itemName}</span>?
            </p>
            <p className="text-sm text-gray-500 mt-2">
              All data associated with this {itemType} will be permanently removed, including:
            </p>
            <ul className="text-sm text-gray-500 mt-2 ml-4 list-disc">
              <li>Payment history</li>
              <li>Seat allotment records</li>
              <li>Attendance records</li>
            </ul>
          </div>
          
          <div className="flex items-center gap-2 p-3 bg-yellow-50 border border-yellow-100 rounded-lg">
            <AlertTriangle className="w-4 h-4 text-yellow-600 flex-shrink-0" />
            <p className="text-xs text-yellow-700">
              Consider setting the student as "Inactive" or "Rusticated" instead to preserve records.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-end gap-3">
          <Button 
            variant="outline" 
            onClick={onClose}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            onClick={onConfirm}
            disabled={loading}
            className="bg-red-600 hover:bg-red-700 text-white"
            data-testid="confirm-delete-btn"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Deleting...
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4 mr-2" />
                Delete {itemType}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
