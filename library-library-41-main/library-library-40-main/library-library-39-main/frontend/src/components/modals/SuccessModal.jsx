import React, { useEffect } from 'react';
import { CheckCircle, X, Download, FileText } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';

export default function SuccessModal({ 
  isOpen, 
  onClose, 
  title = "Success!", 
  message = "Operation completed successfully.",
  subMessage = "",
  receiptNo = "",
  showDownloadHint = false,
  autoCloseDelay = 5000 // Auto close after 5 seconds
}) {
  
  // Auto close the modal after delay
  useEffect(() => {
    if (isOpen && autoCloseDelay > 0) {
      const timer = setTimeout(() => {
        onClose();
      }, autoCloseDelay);
      
      return () => clearTimeout(timer);
    }
  }, [isOpen, autoCloseDelay, onClose]);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent 
        className="sm:max-w-md bg-white rounded-3xl shadow-2xl border-0 p-0 overflow-hidden"
        data-testid="success-modal"
      >
        <VisuallyHidden.Root>
          <DialogTitle>{title}</DialogTitle>
        </VisuallyHidden.Root>
        
        {/* Success Animation Header */}
        <div className="bg-gradient-to-br from-green-400 to-emerald-500 px-6 py-8 text-center relative overflow-hidden">
          {/* Animated circles in background */}
          <div className="absolute inset-0 opacity-20">
            <div className="absolute top-0 left-1/4 w-32 h-32 bg-white rounded-full animate-ping" style={{ animationDuration: '2s' }}></div>
            <div className="absolute bottom-0 right-1/4 w-24 h-24 bg-white rounded-full animate-ping" style={{ animationDuration: '2.5s', animationDelay: '0.5s' }}></div>
          </div>
          
          {/* Success Icon with animation */}
          <div className="relative inline-flex items-center justify-center">
            <div className="absolute w-24 h-24 bg-white/20 rounded-full animate-pulse"></div>
            <div className="relative w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-lg transform animate-bounce" style={{ animationDuration: '1s', animationIterationCount: '2' }}>
              <CheckCircle className="w-12 h-12 text-green-500" strokeWidth={2.5} />
            </div>
          </div>
          
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white/80 hover:text-white p-1 rounded-full hover:bg-white/20 transition-colors"
            data-testid="close-success-modal-btn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-6 text-center">
          <h3 className="text-2xl font-bold text-gray-900 mb-2" data-testid="success-modal-title">
            {title}
          </h3>
          
          <p className="text-gray-600 mb-4" data-testid="success-modal-message">
            {message}
          </p>
          
          {receiptNo && (
            <div className="inline-flex items-center gap-2 bg-orange-50 border border-orange-200 rounded-xl px-4 py-3 mb-4">
              <FileText className="w-5 h-5 text-orange-500" />
              <div className="text-left">
                <p className="text-xs text-gray-500 uppercase tracking-wider">Receipt Number</p>
                <p className="text-lg font-bold text-orange-600" data-testid="success-receipt-no">{receiptNo}</p>
              </div>
            </div>
          )}
          
          {subMessage && (
            <p className="text-sm text-gray-500 mb-4">
              {subMessage}
            </p>
          )}
          
          {showDownloadHint && (
            <div className="flex items-center justify-center gap-2 text-sm text-green-600 bg-green-50 rounded-lg py-2 px-4 mb-4">
              <Download className="w-4 h-4" />
              <span>PDF receipt has been downloaded to your device</span>
            </div>
          )}
          
          {/* Action Button */}
          <Button
            onClick={onClose}
            className="w-full bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white py-3 rounded-xl font-medium shadow-lg shadow-orange-200 transition-all hover:shadow-xl"
            data-testid="success-modal-close-btn"
          >
            Continue
          </Button>
          
          {/* Auto-close indicator */}
          <p className="text-xs text-gray-400 mt-3">
            This window will close automatically
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
