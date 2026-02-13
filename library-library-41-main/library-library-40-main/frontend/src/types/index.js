// Student Types - used as reference for PropTypes or JSDoc

/**
 * @typedef {Object} SeatHistory
 * @property {string} seatId
 * @property {'Active' | 'Expired' | 'Changed'} status
 * @property {string} bookedDate
 * @property {string} [validTill]
 * @property {string} [leftDate]
 */

/**
 * @typedef {Object} PaymentHistoryItem
 * @property {string} id
 * @property {string} description
 * @property {number} amount
 * @property {string} date
 * @property {string} time
 * @property {'Online' | 'Cash' | 'Card' | 'UPI'} paymentMode
 */

/**
 * @typedef {Object} Student
 * @property {string} id
 * @property {string} rollNo
 * @property {string} name
 * @property {string} fatherName
 * @property {string} motherName
 * @property {string} dateOfBirth
 * @property {string} gender
 * @property {string} bloodGroup
 * @property {string} maritalStatus
 * @property {string} occupation
 * @property {string} preparingFor
 * @property {string} phone
 * @property {string} email
 * @property {string} presentAddress
 * @property {string} permanentAddress
 * @property {string} seatNo
 * @property {string} room
 * @property {string} timeSlot
 * @property {string} validity
 * @property {number} amountPaid
 * @property {'Paid' | 'Partial' | 'Overdue' | 'Unpaid' | 'Pending'} feesStatus
 * @property {'Active' | 'Inactive' | 'Rusticated'} status
 * @property {string} [remarks]
 * @property {string} [photo]
 * @property {string} [signature]
 * @property {string[]} [addressProof]
 * @property {string} registrationDate
 * @property {SeatHistory[]} [seatHistory]
 * @property {PaymentHistoryItem[]} [paymentHistory]
 */

/**
 * @typedef {Object} Staff
 * @property {string} id
 * @property {string} employeeId
 * @property {string} name
 * @property {string} email
 * @property {string} phone
 * @property {string} role
 * @property {number} presentDays
 * @property {number} totalDays
 * @property {number} salaryDue
 * @property {'Present' | 'Absent' | 'OnLeave'} status
 * @property {boolean} todayStatus
 * @property {string} [photo]
 */

/**
 * @typedef {Object} Seat
 * @property {string} id
 * @property {string} seatId
 * @property {string} room
 * @property {string} floor
 * @property {'available' | 'occupied' | 'reserved' | 'offline'} status
 * @property {string} [studentId]
 * @property {string} [studentName]
 * @property {string} [timeSlot]
 */

/**
 * @typedef {Object} Payment
 * @property {string} id
 * @property {string} receiptNo
 * @property {string} receiptDate
 * @property {string} studentId
 * @property {string} studentName
 * @property {string} fatherName
 * @property {string} phone
 * @property {string} validTill
 * @property {number} amountPaid
 * @property {number} dues
 * @property {'Paid' | 'Partial' | 'Overdue' | 'Unpaid'} status
 */

/**
 * @typedef {Object} Expense
 * @property {string} id
 * @property {string} category
 * @property {number} amount
 * @property {string} date
 * @property {'Paid' | 'Pending'} status
 * @property {string} [note]
 */

/**
 * @typedef {Object} Reminder
 * @property {string} id
 * @property {'change_seat' | 'change_time' | 'new_admission' | 'waiting_list'} type
 * @property {string} title
 * @property {string} studentName
 * @property {string} studentId
 * @property {string} details
 * @property {'Pending' | 'Approved' | 'Rejected'} status
 */

/**
 * @typedef {Object} DashboardStats
 * @property {number} activeStudents
 * @property {number} activeStudentsChange
 * @property {number} seatsAvailable
 * @property {number} totalSeats
 * @property {number} seatsChange
 * @property {number} pendingDues
 * @property {number} duesChange
 * @property {number} importantReminders
 * @property {boolean} actionsRequired
 */

export {};
