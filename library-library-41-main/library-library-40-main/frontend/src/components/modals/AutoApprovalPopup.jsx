import React, { useState, useEffect } from 'react';
import { 
  Zap, 
  CheckCircle, 
  XCircle, 
  Loader2, 
  Armchair, 
  Clock, 
  UserPlus, 
  Hourglass,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Sparkles
} from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { reminderAPI } from '../../services/api';
import { cn } from '../../lib/utils';

const typeIcons = {
  change_seat: Armchair,
  change_time: Clock,
  new_admission: UserPlus,
  waiting_list: Hourglass,
};

const typeColors = {
  change_seat: 'bg-orange-100 text-orange-600',
  change_time: 'bg-blue-100 text-blue-600',
  new_admission: 'bg-purple-100 text-purple-600',
  waiting_list: 'bg-yellow-100 text-yellow-600',
};

const typeLabels = {
  change_seat: 'Change Seat',
  change_time: 'Change Time',
  new_admission: 'New Admission',
  waiting_list: 'Waiting List',
};

export default function AutoApprovalPopup({ isOpen, onClose, onApprovalComplete }) {
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [processingId, setProcessingId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [results, setResults] = useState([]);

  useEffect(() => {
    if (isOpen) {
      fetchCandidates();
    }
  }, [isOpen]);

  const fetchCandidates = async () => {
    try {
      setLoading(true);
      const data = await reminderAPI.getAutoApprovalCandidates();
      setCandidates(data.candidates || []);
    } catch (error) {
      console.error('Failed to fetch auto-approval candidates:', error);
      setCandidates([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAutoApprove = async (candidate) => {
    setProcessingId(candidate.id);
    try {
      const result = await reminderAPI.autoApprove(candidate.id);
      setResults(prev => [...prev, { ...candidate, success: true, result }]);
      setCandidates(prev => prev.filter(c => c.id !== candidate.id));
      if (onApprovalComplete) onApprovalComplete();
    } catch (error) {
      console.error('Auto-approve failed:', error);
      setResults(prev => [...prev, { 
        ...candidate, 
        success: false, 
        error: error.response?.data?.detail || 'Failed to approve'
      }]);
    } finally {
      setProcessingId(null);
    }
  };

  const handleApproveAll = async () => {
    setProcessing(true);
    try {
      const result = await reminderAPI.autoApproveAll();
      setResults(result.results.map(r => ({
        ...r,
        type: candidates.find(c => c.id === r.id)?.type || 'unknown'
      })));
      setCandidates([]);
      if (onApprovalComplete) onApprovalComplete();
    } catch (error) {
      console.error('Auto-approve all failed:', error);
    } finally {
      setProcessing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="bg-gradient-to-r from-orange-500 to-amber-500 p-6 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold">Auto-Approval Available</h2>
                <p className="text-orange-100 text-sm">
                  {loading ? 'Checking...' : `${candidates.length} request${candidates.length !== 1 ? 's' : ''} ready for instant approval`}
                </p>
              </div>
            </div>
            <button 
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors"
            >
              <XCircle className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(85vh-180px)]">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="w-10 h-10 text-orange-500 animate-spin mb-4" />
              <p className="text-gray-500">Checking for auto-approval opportunities...</p>
            </div>
          ) : candidates.length === 0 && results.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-4">
                <AlertCircle className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No Auto-Approvals Available</h3>
              <p className="text-gray-500 text-center max-w-sm">
                All pending requests require manual review or their requested resources are not yet available.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Results from completed approvals */}
              {results.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
                    Completed ({results.filter(r => r.success).length}/{results.length})
                  </h3>
                  <div className="space-y-2">
                    {results.map((result, idx) => (
                      <div 
                        key={idx}
                        className={cn(
                          "flex items-center gap-3 p-3 rounded-xl",
                          result.success ? "bg-green-50" : "bg-red-50"
                        )}
                      >
                        {result.success ? (
                          <CheckCircle className="w-5 h-5 text-green-600 shrink-0" />
                        ) : (
                          <XCircle className="w-5 h-5 text-red-600 shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className={cn(
                            "font-medium truncate",
                            result.success ? "text-green-900" : "text-red-900"
                          )}>
                            {result.studentName}
                          </p>
                          <p className={cn(
                            "text-sm truncate",
                            result.success ? "text-green-600" : "text-red-600"
                          )}>
                            {result.success ? result.result?.message : result.error}
                          </p>
                        </div>
                        <Badge className={cn(
                          "shrink-0",
                          result.success ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                        )}>
                          {typeLabels[result.type] || result.type}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Pending candidates */}
              {candidates.length > 0 && (
                <>
                  <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
                    Ready for Approval ({candidates.length})
                  </h3>
                  <div className="space-y-3">
                    {candidates.map((candidate) => {
                      const Icon = typeIcons[candidate.type] || AlertCircle;
                      const isExpanded = expandedId === candidate.id;
                      
                      return (
                        <div 
                          key={candidate.id}
                          className="border border-gray-200 rounded-xl overflow-hidden hover:border-orange-200 transition-colors"
                        >
                          <div className="p-4">
                            <div className="flex items-center gap-3">
                              <div className={cn(
                                "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                                typeColors[candidate.type]
                              )}>
                                <Icon className="w-5 h-5" />
                              </div>
                              
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <p className="font-semibold text-gray-900 truncate">
                                    {candidate.studentName}
                                  </p>
                                  <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 shrink-0">
                                    Ready
                                  </Badge>
                                </div>
                                <p className="text-sm text-gray-500 truncate">{candidate.reason}</p>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="bg-green-50 border-green-200 text-green-700 hover:bg-green-100"
                                  onClick={() => handleAutoApprove(candidate)}
                                  disabled={processingId === candidate.id || processing}
                                  data-testid={`auto-approve-btn-${candidate.id}`}
                                >
                                  {processingId === candidate.id ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <>
                                      <Zap className="w-4 h-4 mr-1" />
                                      Approve
                                    </>
                                  )}
                                </Button>
                                <button
                                  onClick={() => setExpandedId(isExpanded ? null : candidate.id)}
                                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                                >
                                  {isExpanded ? (
                                    <ChevronUp className="w-4 h-4 text-gray-500" />
                                  ) : (
                                    <ChevronDown className="w-4 h-4 text-gray-500" />
                                  )}
                                </button>
                              </div>
                            </div>
                          </div>
                          
                          {/* Expanded details */}
                          {isExpanded && (
                            <div className="px-4 pb-4 pt-2 border-t border-gray-100 bg-gray-50">
                              <div className="grid grid-cols-2 gap-3 text-sm">
                                <div>
                                  <span className="text-gray-500">Type:</span>
                                  <span className="ml-2 font-medium">{typeLabels[candidate.type]}</span>
                                </div>
                                <div>
                                  <span className="text-gray-500">ID:</span>
                                  <span className="ml-2 font-medium">{candidate.studentId}</span>
                                </div>
                                {candidate.details?.desiredSeat && (
                                  <div>
                                    <span className="text-gray-500">Desired Seat:</span>
                                    <span className="ml-2 font-medium text-green-600">{candidate.details.desiredSeat}</span>
                                  </div>
                                )}
                                {candidate.details?.preferredSeat && (
                                  <div>
                                    <span className="text-gray-500">Preferred Seat:</span>
                                    <span className="ml-2 font-medium text-green-600">{candidate.details.preferredSeat}</span>
                                  </div>
                                )}
                                {candidate.details?.requestedSlot && (
                                  <div>
                                    <span className="text-gray-500">Requested Slot:</span>
                                    <span className="ml-2 font-medium text-blue-600">{candidate.details.requestedSlot}</span>
                                  </div>
                                )}
                                {candidate.details?.preferredSlot && (
                                  <div>
                                    <span className="text-gray-500">Preferred Slot:</span>
                                    <span className="ml-2 font-medium text-blue-600">{candidate.details.preferredSlot}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 p-4 bg-gray-50">
          <div className="flex items-center justify-between">
            <Button
              variant="outline"
              onClick={onClose}
              className="text-gray-600"
            >
              Close
            </Button>
            
            {candidates.length > 0 && (
              <Button
                onClick={handleApproveAll}
                disabled={processing || processingId !== null}
                className="bg-gradient-to-r from-orange-500 to-amber-500 text-white hover:from-orange-600 hover:to-amber-600"
                data-testid="auto-approve-all-btn"
              >
                {processing ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2" />
                    Approve All ({candidates.length})
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
