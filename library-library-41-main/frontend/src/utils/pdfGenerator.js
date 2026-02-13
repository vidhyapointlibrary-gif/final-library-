import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

/**
 * Generate a fee receipt PDF
 */
export const generateFeeReceipt = (receiptData) => {
  const doc = new jsPDF();
  
  // Header
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text('LibraryManager', 105, 20, { align: 'center' });
  
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text('Fee Receipt', 105, 28, { align: 'center' });
  
  // Receipt details
  doc.setFontSize(10);
  doc.text(`Receipt No: ${receiptData.receiptNo || 'N/A'}`, 20, 45);
  doc.text(`Date: ${receiptData.date || new Date().toLocaleDateString()}`, 150, 45);
  
  // Line separator
  doc.setDrawColor(200);
  doc.line(20, 50, 190, 50);
  
  // Student info
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Student Details', 20, 60);
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Name: ${receiptData.studentName || 'N/A'}`, 20, 70);
  doc.text(`ID: ${receiptData.studentId || 'N/A'}`, 20, 77);
  doc.text(`Seat No: ${receiptData.seatNo || 'N/A'}`, 120, 70);
  doc.text(`Time Slot: ${receiptData.timeSlot || 'N/A'}`, 120, 77);
  
  // Payment details table using autoTable function
  autoTable(doc, {
    startY: 90,
    head: [['Description', 'Amount (₹)']],
    body: [
      ['Monthly Fee', receiptData.monthlyFee || '0'],
      ['Security Deposit', receiptData.securityDeposit || '0'],
      ['Late Fee', receiptData.lateFee || '0'],
      ['Discount', `-${receiptData.discount || '0'}`],
    ],
    foot: [['Total', `₹${receiptData.total || '0'}`]],
    theme: 'striped',
    headStyles: { fillColor: [249, 115, 22] },
    footStyles: { fillColor: [249, 115, 22], fontStyle: 'bold' },
    margin: { left: 20, right: 20 },
  });
  
  // Payment mode
  const finalY = (doc.lastAutoTable?.finalY || 140) + 15;
  doc.text(`Payment Mode: ${receiptData.paymentMode || 'Cash'}`, 20, finalY);
  doc.text(`Transaction ID: ${receiptData.transactionId || 'N/A'}`, 20, finalY + 7);
  
  // Footer
  doc.setFontSize(8);
  doc.setTextColor(100);
  doc.text('This is a computer-generated receipt and does not require a signature.', 105, 280, { align: 'center' });
  doc.text('Thank you for your payment!', 105, 285, { align: 'center' });
  
  return doc;
};

/**
 * Generate attendance report PDF
 */
export const generateAttendanceReport = (reportData) => {
  const doc = new jsPDF();
  
  // Header
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('LibraryManager', 105, 20, { align: 'center' });
  
  doc.setFontSize(14);
  doc.text('Attendance Report', 105, 30, { align: 'center' });
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Period: ${reportData.period || 'N/A'}`, 105, 40, { align: 'center' });
  doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 105, 47, { align: 'center' });
  
  // Summary
  doc.setFont('helvetica', 'bold');
  doc.text('Summary', 20, 60);
  doc.setFont('helvetica', 'normal');
  doc.text(`Total Students: ${reportData.totalStudents || 0}`, 20, 70);
  doc.text(`Average Attendance: ${reportData.avgAttendance || 0}%`, 20, 77);
  doc.text(`Total Present Days: ${reportData.totalPresent || 0}`, 120, 70);
  doc.text(`Total Absent Days: ${reportData.totalAbsent || 0}`, 120, 77);
  
  // Attendance table
  if (reportData.students && reportData.students.length > 0) {
    autoTable(doc, {
      startY: 90,
      head: [['Student ID', 'Name', 'Present', 'Absent', 'Late', 'Attendance %']],
      body: reportData.students.map(s => [
        s.id,
        s.name,
        s.present,
        s.absent,
        s.late,
        `${s.percentage}%`
      ]),
      theme: 'grid',
      headStyles: { fillColor: [249, 115, 22] },
      margin: { left: 15, right: 15 },
      styles: { fontSize: 9 },
    });
  }
  
  return doc;
};

/**
 * Generate staff salary report PDF
 */
export const generateSalaryReport = (reportData) => {
  const doc = new jsPDF();
  
  // Header
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('LibraryManager', 105, 20, { align: 'center' });
  
  doc.setFontSize(14);
  doc.text('Staff Salary Report', 105, 30, { align: 'center' });
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Month: ${reportData.month || 'N/A'}`, 105, 40, { align: 'center' });
  
  // Salary table
  if (reportData.staff && reportData.staff.length > 0) {
    autoTable(doc, {
      startY: 55,
      head: [['Employee ID', 'Name', 'Role', 'Present Days', 'Salary (₹)', 'Status']],
      body: reportData.staff.map(s => [
        s.employeeId,
        s.name,
        s.role,
        `${s.presentDays}/${s.totalDays}`,
        s.salary,
        s.status
      ]),
      foot: [['', '', '', 'Total', `₹${reportData.totalSalary || 0}`, '']],
      theme: 'grid',
      headStyles: { fillColor: [249, 115, 22] },
      footStyles: { fillColor: [249, 115, 22], fontStyle: 'bold' },
      margin: { left: 15, right: 15 },
      styles: { fontSize: 9 },
    });
  }
  
  return doc;
};

/**
 * Download PDF utility
 */
export const downloadPDF = (doc, filename) => {
  doc.save(`${filename}.pdf`);
};

/**
 * Open PDF in new tab
 */
export const openPDFInNewTab = (doc) => {
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
};
