import React, { useState, useEffect } from 'react';
import { X, Search, UserX, User, Phone, Calendar, Armchair, Loader2, RotateCcw, Clock } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { studentAPI, seatAssignmentAPI, seatAPI } from '../../services/api';
import { cn } from '../../lib/utils';
import AutoInactiveCheckModal from './AutoInactiveCheckModal';

export default function InactiveStudentsModal({ isOpen, onClose, onReactivate }) {
  const [inactiveStudents, setInactiveStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [reactivatingId, setReactivatingId] = useState(null);
  const [showAutoCheckModal, setShowAutoCheckModal] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadInactiveStudents();
    }
  }, [isOpen]);

  const loadInactiveStudents = async () => {
    setLoading(true);
    try {
      const allStudents = await studentAPI.getAll();
      const inactive = allStudents.filter(s => s.status === 'Inactive');
      setInactiveStudents(inactive);
    } catch (error) {
      console.error('Failed to load inactive students:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleReactivate = async (student) => {
    if (!confirm(`Are you sure you want to reactivate ${student.name}?`)) {
      return;
    }
    
    setReactivatingId(student.id);
    try {
      await studentAPI.update(student.id, { status: 'Active' });
      await loadInactiveStudents();
      if (onReactivate) onReactivate();
      alert(`${student.name} has been reactivated successfully!`);
    } catch (error) {
      console.error('Failed to reactivate student:', error);
      alert('Failed to reactivate student. Please try again.');
    } finally {
      setReactivatingId(null);
    }
  };

  const filteredStudents = inactiveStudents.filter(student =>
    student.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    student.rollNo?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    student.phone?.includes(searchQuery)
  );

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('en-GB', { 
        day: '2-digit', 
        month: 'short', 
        year: 'numeric' 
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <>
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="max-w-3xl bg-white p-0 gap-0 rounded-2xl overflow-hidden max-h-[85vh]">
        <DialogHeader className="p-6 pb-4 border-b border-gray-100 bg-gradient-to-r from-yellow-500 to-orange-500">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                <UserX className="w-5 h-5 text-white" />
              </div>
              <div>
                <DialogTitle className="text-lg font-semibold text-white">
                  Inactive Students
                </DialogTitle>
                <p className="text-yellow-100 text-sm">{inactiveStudents.length} inactive student(s)</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                onClick={() => setShowAutoCheckModal(true)}
                className="bg-white/20 hover:bg-white/30 text-white border-0"
                data-testid="auto-check-btn"
              >
                <Clock className="w-4 h-4 mr-1" />
                Auto-Check Absent
              </Button>
              <button
                onClick={onClose}
                className="text-white/80 hover:text-white transition-colors ml-2"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </DialogHeader>

        <div className="p-4 border-b border-gray-100">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder="Search by name, roll number, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-10 bg-gray-50 border-gray-200"
              data-testid="inactive-search-input"
            />
          </div>
        </div>

        <div className="overflow-y-auto max-h-[55vh]">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-gray-500">
              <UserX className="w-12 h-12 mb-3 text-gray-300" />
              <p className="text-lg font-medium">No inactive students</p>
              <p className="text-sm">{searchQuery ? 'Try a different search' : 'All students are currently active'}</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredStudents.map((student) => (
                <div
                  key={student.id}
                  className="p-4 hover:bg-gray-50 transition-colors"
                  data-testid={`inactive-student-${student.rollNo}`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0">
                        {student.photo ? (
                          <img 
                            src={student.photo} 
                            alt={student.name} 
                            className="w-12 h-12 rounded-full object-cover"
                          />
                        ) : (
                          <User className="w-6 h-6 text-gray-400" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold text-gray-900">{student.name}</h3>
                          <span className={cn(
                            "px-2 py-0.5 rounded-full text-xs font-medium",
                            student.status === 'Rusticated' 
                              ? "bg-red-100 text-red-700"
                              : "bg-yellow-100 text-yellow-700"
                          )}>
                            {student.status}
                          </span>
                        </div>
                        <p className="text-sm text-gray-500 mb-2">{student.rollNo}</p>
                        <div className="flex flex-wrap gap-4 text-sm text-gray-500">
                          {student.phone && (
                            <div className="flex items-center gap-1">
                              <Phone className="w-3.5 h-3.5" />
                              <span>{student.phone}</span>
                            </div>
                          )}
                          {student.endDate && (
                            <div className="flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5" />
                              <span>Left: {formatDate(student.endDate)}</span>
                            </div>
                          )}
                          {student.seatNo && student.seatNo !== 'TBD' && (
                            <div className="flex items-center gap-1">
                              <Armchair className="w-3.5 h-3.5" />
                              <span>Was Seat: {student.seatNo}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleReactivate(student)}
                      disabled={reactivatingId === student.id}
                      className="flex-shrink-0 border-green-200 text-green-600 hover:bg-green-50"
                      data-testid={`reactivate-${student.rollNo}`}
                    >
                      {reactivatingId === student.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <RotateCcw className="w-4 h-4 mr-1" />
                          Reactivate
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-gray-100 bg-gray-50">
          <Button
            variant="outline"
            onClick={onClose}
            className="w-full"
          >
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
    
    {/* Auto-Inactive Check Modal */}
    <AutoInactiveCheckModal
      isOpen={showAutoCheckModal}
      onClose={() => setShowAutoCheckModal(false)}
      onComplete={() => {
        loadInactiveStudents();
        if (onReactivate) onReactivate();
      }}
    />
    </>
  );
}
