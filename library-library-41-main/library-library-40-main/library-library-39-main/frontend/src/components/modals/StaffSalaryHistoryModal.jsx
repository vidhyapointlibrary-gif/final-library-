import React, { useState, useEffect } from 'react';
import { 
  X, 
  Calendar, 
  IndianRupee,
  Download,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  Loader2,
  CreditCard,
  Wallet,
  TrendingUp
} from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import * as VisuallyHidden from '@radix-ui/react-visually-hidden';
import { cn } from '../../lib/utils';
import { generateSalaryReport, downloadPDF } from '../../utils/pdfGenerator';
import { expenseAPI } from '../../services/api';

const getPaymentStatusStyle = (status) => {
  switch (status) {
    case 'Paid':
      return 'bg-green-100 text-green-700 border-green-200';
    case 'Pending':
      return 'bg-yellow-100 text-yellow-700 border-yellow-200';
    case 'Partial':
      return 'bg-orange-100 text-orange-700 border-orange-200';
    default:
      return 'bg-gray-100 text-gray-700 border-gray-200';
  }
};

const getPaymentModeStyle = (mode) => {
  switch (mode) {
    case 'Bank Transfer':
      return 'bg-blue-100 text-blue-700';
    case 'Cash':
      return 'bg-gray-100 text-gray-700';
    case 'UPI':
      return 'bg-purple-100 text-purple-700';
    case 'Cheque':
      return 'bg-teal-100 text-teal-700';
    default:
      return 'bg-gray-100 text-gray-500';
  }
};

export default function StaffSalaryHistoryModal({ isOpen, onClose, staff }) {
  const [salaryRecords, setSalaryRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  useEffect(() => {
    const fetchSalaryHistory = async () => {
      if (isOpen && staff) {
        setLoading(true);
        try {
          // Import staffAPI to fetch salary payments
          const { staffAPI } = await import('../../services/api');
          
          // Fetch actual salary payments for this staff member
          const salaryPayments = await staffAPI.getSalaryPayments(staff.id);
          console.log('Fetched salary payments for', staff.name, ':', salaryPayments);
          
          // Generate salary records based on real data
          const monthlySalary = staff?.monthlySalary || 15000;
          const currentMonth = new Date().getMonth();
          const currentYear = new Date().getFullYear();
          
          const records = months.map((month, i) => {
            // Find if this month was paid from salary_payments
            const paidRecord = salaryPayments.find(p => {
              const paymentMonth = (p.month || '').toLowerCase();
              const monthMatch = paymentMonth.includes(month.toLowerCase());
              const yearMatch = paymentMonth.includes(String(selectedYear));
              console.log(`Checking ${month} ${selectedYear}: paymentMonth="${p.month}", monthMatch=${monthMatch}, yearMatch=${yearMatch}`);
              return monthMatch && yearMatch;
            });
            
            const isPast = selectedYear < currentYear || (selectedYear === currentYear && i < currentMonth);
            const isCurrent = selectedYear === currentYear && i === currentMonth;
            
            return {
              id: paidRecord?.id || `SAL-${selectedYear}-${String(i + 1).padStart(2, '0')}`,
              month: month,
              year: selectedYear,
              amount: paidRecord?.baseAmount || monthlySalary,
              bonus: paidRecord?.bonus || 0,
              deductions: 0,
              netAmount: paidRecord?.amount || monthlySalary,
              status: paidRecord ? 'Paid' : (isPast ? 'Pending' : isCurrent ? 'Pending' : 'Upcoming'),
              paymentDate: paidRecord ? new Date(paidRecord.paymentDate).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) : '-',
              paymentMode: paidRecord?.paymentMode || '-',
              transactionId: paidRecord?.id || '-',
              remarks: paidRecord?.remarks || ''
            };
          });
          
          setSalaryRecords(records);
        } catch (error) {
          console.error('Failed to fetch salary history:', error);
          setSalaryRecords([]);
        } finally {
          setLoading(false);
        }
      }
    };
    fetchSalaryHistory();
  }, [isOpen, staff, selectedYear]);

  const stats = {
    totalPaid: salaryRecords.filter(r => r.status === 'Paid').reduce((sum, r) => sum + r.netAmount, 0),
    totalPending: salaryRecords.filter(r => r.status === 'Pending').reduce((sum, r) => sum + r.netAmount, 0),
    paidMonths: salaryRecords.filter(r => r.status === 'Paid').length,
    pendingMonths: salaryRecords.filter(r => r.status === 'Pending').length,
  };

  const handleDownloadReport = () => {
    const reportData = {
      month: `${selectedYear} Annual Report`,
      staff: [{
        employeeId: staff?.employeeId || 'N/A',
        name: staff?.name || 'N/A',
        role: staff?.role || 'N/A',
        presentDays: '26/31',
        salary: stats.totalPaid,
        status: 'Paid'
      }],
      totalSalary: stats.totalPaid
    };
    const doc = generateSalaryReport(reportData);
    downloadPDF(doc, `Salary_Report_${staff?.name?.replace(/\s+/g, '_')}_${selectedYear}`);
  };

  if (!staff) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent hideCloseButton className="max-w-4xl p-0 gap-0 bg-white rounded-2xl overflow-hidden max-h-[90vh]">
        <VisuallyHidden.Root>
          <DialogTitle>Staff Salary History</DialogTitle>
        </VisuallyHidden.Root>
        
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100 bg-gradient-to-r from-green-50 to-emerald-50">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl flex items-center justify-center">
              <IndianRupee className="w-7 h-7 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Salary History</h2>
              <p className="text-sm text-gray-500">{staff.name} • {staff.employeeId}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/50 rounded-lg transition-colors">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Year Selector & Stats */}
        <div className="px-6 py-4 bg-gray-50 border-b border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setSelectedYear(prev => prev - 1)}
                className="p-2 hover:bg-white rounded-lg transition-colors"
                disabled={selectedYear <= 2020}
              >
                <ChevronLeft className="w-5 h-5 text-gray-600" />
              </button>
              <h3 className="text-lg font-semibold text-gray-900 min-w-[80px] text-center">
                {selectedYear}
              </h3>
              <button 
                onClick={() => setSelectedYear(prev => prev + 1)}
                className="p-2 hover:bg-white rounded-lg transition-colors"
                disabled={selectedYear >= new Date().getFullYear()}
              >
                <ChevronRight className="w-5 h-5 text-gray-600" />
              </button>
            </div>
            <div className="text-sm text-gray-500">
              Monthly Salary: <span className="font-semibold text-gray-900">₹{(staff.monthlySalary || 15000).toLocaleString()}</span>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-4 gap-4">
            <div className="bg-white rounded-xl p-4 border border-gray-100">
              <div className="flex items-center gap-2 mb-2">
                <Wallet className="w-5 h-5 text-green-600" />
                <span className="text-xs text-gray-500">Total Paid</span>
              </div>
              <p className="text-xl font-bold text-green-600">₹{stats.totalPaid.toLocaleString()}</p>
              <p className="text-xs text-gray-400 mt-1">{stats.paidMonths} months</p>
            </div>
            <div className="bg-white rounded-xl p-4 border border-gray-100">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="w-5 h-5 text-yellow-600" />
                <span className="text-xs text-gray-500">Pending</span>
              </div>
              <p className="text-xl font-bold text-yellow-600">₹{stats.totalPending.toLocaleString()}</p>
              <p className="text-xs text-gray-400 mt-1">{stats.pendingMonths} months</p>
            </div>
            <div className="bg-white rounded-xl p-4 border border-gray-100">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="w-5 h-5 text-blue-600" />
                <span className="text-xs text-gray-500">Annual Total</span>
              </div>
              <p className="text-xl font-bold text-blue-600">₹{(stats.totalPaid + stats.totalPending).toLocaleString()}</p>
              <p className="text-xs text-gray-400 mt-1">12 months</p>
            </div>
            <div className="bg-white rounded-xl p-4 border border-gray-100">
              <div className="flex items-center gap-2 mb-2">
                <CreditCard className="w-5 h-5 text-purple-600" />
                <span className="text-xs text-gray-500">Payment Mode</span>
              </div>
              <p className="text-sm font-semibold text-purple-600">Bank Transfer</p>
              <p className="text-xs text-gray-400 mt-1">Primary method</p>
            </div>
          </div>
        </div>

        {/* Salary Records Table */}
        <div className="p-6 max-h-[350px] overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-8 h-8 animate-spin text-green-500" />
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-gray-200">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Month</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Salary</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Bonus</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Deductions</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Net Amount</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Status</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Payment Date</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Mode</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {salaryRecords.map((record, index) => (
                    <tr key={record.id} className="hover:bg-gray-50 transition-colors">
                      <td className="py-3 px-4">
                        <div>
                          <p className="text-sm font-medium text-gray-900">{record.month}</p>
                          <p className="text-xs text-gray-500">{record.year}</p>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-900">₹{record.amount.toLocaleString()}</td>
                      <td className="py-3 px-4 text-sm text-green-600">
                        {record.bonus > 0 ? `+₹${record.bonus.toLocaleString()}` : '-'}
                      </td>
                      <td className="py-3 px-4 text-sm text-red-600">
                        {record.deductions > 0 ? `-₹${record.deductions.toLocaleString()}` : '-'}
                      </td>
                      <td className="py-3 px-4 text-sm font-semibold text-gray-900">₹{record.netAmount.toLocaleString()}</td>
                      <td className="py-3 px-4">
                        <Badge className={cn("text-xs font-medium", getPaymentStatusStyle(record.status))}>
                          {record.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-500">{record.paymentDate}</td>
                      <td className="py-3 px-4">
                        {record.paymentMode !== '-' ? (
                          <Badge className={cn("text-xs font-medium", getPaymentModeStyle(record.paymentMode))}>
                            {record.paymentMode}
                          </Badge>
                        ) : (
                          <span className="text-sm text-gray-400">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between bg-gray-50">
          <p className="text-sm text-gray-500">
            Showing {salaryRecords.length} salary records for {selectedYear}
          </p>
          <div className="flex gap-2">
            <Button 
              variant="outline" 
              className="gap-2"
              onClick={handleDownloadReport}
            >
              <Download className="w-4 h-4" />
              Download Report
            </Button>
            <Button variant="outline" onClick={onClose}>Close</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
