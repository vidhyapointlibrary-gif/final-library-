/**
 * Convert data array to CSV string
 */
export const convertToCSV = (data, headers) => {
  if (!data || data.length === 0) return '';
  
  const headerRow = headers ? headers.join(',') : Object.keys(data[0]).join(',');
  
  const rows = data.map(item => {
    if (headers) {
      return headers.map(header => {
        const value = item[header] ?? '';
        // Escape quotes and wrap in quotes if contains comma
        const stringValue = String(value);
        if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
          return `"${stringValue.replace(/"/g, '""')}"`;
        }
        return stringValue;
      }).join(',');
    }
    return Object.values(item).map(value => {
      const stringValue = String(value ?? '');
      if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
        return `"${stringValue.replace(/"/g, '""')}"`;
      }
      return stringValue;
    }).join(',');
  });
  
  return [headerRow, ...rows].join('\n');
};

/**
 * Download CSV file
 */
export const downloadCSV = (data, filename, headers) => {
  const csv = convertToCSV(data, headers);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  link.style.visibility = 'hidden';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

/**
 * Export students data
 */
export const exportStudents = (students) => {
  const headers = ['rollNo', 'name', 'phone', 'email', 'seatNo', 'timeSlot', 'status', 'feeDue'];
  const data = students.map(s => ({
    rollNo: s.rollNo,
    name: s.name,
    phone: s.phone || '',
    email: s.email || '',
    seatNo: s.seatNo || '',
    timeSlot: s.timeSlot || '',
    status: s.status || '',
    feeDue: s.feeDue || 0,
  }));
  
  downloadCSV(data, `students_export_${new Date().toISOString().split('T')[0]}`, headers);
};

/**
 * Export staff data
 */
export const exportStaff = (staff) => {
  const headers = ['employeeId', 'name', 'role', 'phone', 'email', 'monthlySalary', 'presentDays', 'status'];
  const data = staff.map(s => ({
    employeeId: s.employeeId,
    name: s.name,
    role: s.role,
    phone: s.phone || '',
    email: s.email || '',
    monthlySalary: s.monthlySalary || s.salaryDue || 0,
    presentDays: s.presentDays || 0,
    status: s.status || s.employmentStatus || '',
  }));
  
  downloadCSV(data, `staff_export_${new Date().toISOString().split('T')[0]}`, headers);
};

/**
 * Export attendance data
 */
export const exportAttendance = (attendance) => {
  const headers = ['date', 'studentId', 'studentName', 'status', 'checkInTime', 'checkOutTime'];
  const data = attendance.map(a => ({
    date: a.date,
    studentId: a.studentId,
    studentName: a.studentName,
    status: a.status,
    checkInTime: a.checkInTime || '',
    checkOutTime: a.checkOutTime || '',
  }));
  
  downloadCSV(data, `attendance_export_${new Date().toISOString().split('T')[0]}`, headers);
};

/**
 * Export payments/fees data
 */
export const exportPayments = (payments) => {
  const headers = ['date', 'receiptNo', 'studentName', 'amount', 'paymentMode', 'status'];
  const data = payments.map(p => ({
    date: p.date || p.paymentDate,
    receiptNo: p.receiptNo || p.id,
    studentName: p.studentName,
    amount: p.amount,
    paymentMode: p.paymentMode || 'Cash',
    status: p.status || 'Completed',
  }));
  
  downloadCSV(data, `payments_export_${new Date().toISOString().split('T')[0]}`, headers);
};

/**
 * Export expenses data
 */
export const exportExpenses = (expenses) => {
  const headers = ['date', 'category', 'description', 'amount', 'paidTo'];
  const data = expenses.map(e => ({
    date: e.date,
    category: e.category,
    description: e.description || e.note || '',
    amount: e.amount,
    paidTo: e.paidTo || '',
  }));
  
  downloadCSV(data, `expenses_export_${new Date().toISOString().split('T')[0]}`, headers);
};

/**
 * Export reminders data
 */
export const exportReminders = (reminders) => {
  const headers = ['type', 'title', 'studentName', 'studentId', 'status', 'date', 'details'];
  const data = reminders.map(r => ({
    type: r.type,
    title: r.title,
    studentName: r.studentName,
    studentId: r.studentId,
    status: r.status,
    date: r.date || r.created_at?.split('T')[0] || '',
    details: r.details || '',
  }));
  
  downloadCSV(data, `reminders_export_${new Date().toISOString().split('T')[0]}`, headers);
};
