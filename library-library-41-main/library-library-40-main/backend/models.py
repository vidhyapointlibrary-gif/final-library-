"""
Pydantic Models for LibraryManager API
"""
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import Optional, List, Literal
from datetime import datetime, timezone
import uuid


def generate_id():
    return str(uuid.uuid4())


def utc_now():
    return datetime.now(timezone.utc)


# ==================== AUTH MODELS ====================

class UserBase(BaseModel):
    email: EmailStr
    name: str
    role: str = "admin"


class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str
    phone: Optional[str] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str
    rememberMe: Optional[bool] = False


class User(UserBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=generate_id)
    created_at: datetime = Field(default_factory=utc_now)


class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    role: str


class AuthResponse(BaseModel):
    token: str
    refreshToken: Optional[str] = None
    expiresIn: Optional[int] = None
    user: UserResponse


class RefreshTokenRequest(BaseModel):
    refreshToken: str


class ChangePasswordRequest(BaseModel):
    currentPassword: str
    newPassword: str


class DeactivateAccountRequest(BaseModel):
    password: str
    reason: Optional[str] = None


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


# ==================== STUDENT MODELS ====================

class StudentBase(BaseModel):
    rollNo: str
    name: str
    fatherName: Optional[str] = None
    motherName: Optional[str] = None
    dateOfBirth: Optional[str] = None
    gender: Optional[str] = None
    bloodGroup: Optional[str] = None
    maritalStatus: Optional[str] = None
    occupation: Optional[str] = None
    preparingFor: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    presentAddress: Optional[str] = None
    permanentAddress: Optional[str] = None
    seatNo: Optional[str] = None
    room: Optional[str] = None
    timeSlot: Optional[str] = None
    validity: Optional[str] = None
    validTill: Optional[str] = None
    startsAt: Optional[str] = None
    monthlyFee: float = 0
    feeDue: float = 0
    amountPaid: float = 0
    feesStatus: Literal['Paid', 'Pending', 'Overdue', 'Partial'] = 'Pending'
    status: Literal['Active', 'Inactive', 'Rusticated'] = 'Active'
    remarks: Optional[str] = None
    registrationDate: Optional[str] = None
    # Study Time Preferences
    preferredTimeSlot: Optional[str] = None  # 'morning', 'afternoon', 'evening', 'night', 'flexible'
    preferredStartTime: Optional[str] = None  # e.g., '07:00'
    preferredEndTime: Optional[str] = None  # e.g., '15:00'
    preferredDuration: Optional[int] = None  # e.g., 8 (hours)


class StudentCreate(BaseModel):
    name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    seatNo: Optional[str] = None
    timeSlot: Optional[str] = None
    feeDue: Optional[float] = 0
    monthlyFee: Optional[float] = 0
    customRollNo: Optional[str] = None
    registrationDate: Optional[str] = None
    status: Optional[str] = 'Active'
    fatherName: Optional[str] = None
    motherName: Optional[str] = None
    dateOfBirth: Optional[str] = None
    gender: Optional[str] = None
    bloodGroup: Optional[str] = None
    maritalStatus: Optional[str] = None
    occupation: Optional[str] = None
    preparingFor: Optional[str] = None
    presentAddress: Optional[str] = None
    permanentAddress: Optional[str] = None
    roomNo: Optional[str] = None
    # Study Time Preferences
    preferredTimeSlot: Optional[str] = None
    preferredStartTime: Optional[str] = None
    preferredEndTime: Optional[str] = None
    preferredDuration: Optional[int] = None


class StudentUpdate(BaseModel):
    rollNo: Optional[str] = None
    name: Optional[str] = None
    fatherName: Optional[str] = None
    motherName: Optional[str] = None
    dateOfBirth: Optional[str] = None
    gender: Optional[str] = None
    bloodGroup: Optional[str] = None
    maritalStatus: Optional[str] = None
    occupation: Optional[str] = None
    preparingFor: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    presentAddress: Optional[str] = None
    permanentAddress: Optional[str] = None
    seatNo: Optional[str] = None
    room: Optional[str] = None
    timeSlot: Optional[str] = None
    validity: Optional[str] = None
    monthlyFee: Optional[float] = None
    amountPaid: Optional[float] = None
    feeDue: Optional[float] = None
    feesStatus: Optional[Literal['Paid', 'Pending', 'Overdue', 'Partial']] = None
    status: Optional[Literal['Active', 'Inactive']] = None
    remarks: Optional[str] = None
    registrationDate: Optional[str] = None
    # Study Time Preferences
    preferredTimeSlot: Optional[str] = None
    preferredStartTime: Optional[str] = None
    preferredEndTime: Optional[str] = None
    preferredDuration: Optional[int] = None


class Student(StudentBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=generate_id)
    created_at: datetime = Field(default_factory=utc_now)


# ==================== STAFF MODELS ====================

class StaffBase(BaseModel):
    employeeId: str
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    role: str
    presentDays: int = 0
    totalDays: int = 0
    salaryDue: float = 0
    monthlySalary: float = 0
    status: Literal['Present', 'Absent', 'Active', 'Inactive', 'On Leave'] = 'Active'
    todayStatus: bool = True
    # Personal details
    fatherOrHusbandName: Optional[str] = None
    motherName: Optional[str] = None
    dateOfBirth: Optional[str] = None
    gender: Optional[str] = None
    bloodGroup: Optional[str] = None
    maritalStatus: Optional[str] = None
    # Address
    presentAddress: Optional[str] = None
    permanentAddress: Optional[str] = None
    # Employment
    dateOfJoining: Optional[str] = None
    employmentStatus: Optional[str] = "Active"
    # Bank details
    bankName: Optional[str] = None
    accountNumber: Optional[str] = None
    ifscCode: Optional[str] = None
    accountHolderName: Optional[str] = None
    # Documents (file paths/urls)
    photoUrl: Optional[str] = None
    signatureUrl: Optional[str] = None
    addressProofFrontUrl: Optional[str] = None
    addressProofBackUrl: Optional[str] = None
    # Password for staff login (hashed)
    passwordHash: Optional[str] = None


class StaffCreate(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    role: str
    monthlySalary: float = 0
    fatherOrHusbandName: Optional[str] = None
    motherName: Optional[str] = None
    presentAddress: Optional[str] = None
    password: Optional[str] = None
    dateOfJoining: Optional[str] = None  # Date of Registration
    # Bank details
    bankName: Optional[str] = None
    accountNumber: Optional[str] = None
    ifscCode: Optional[str] = None
    accountHolderName: Optional[str] = None


class StaffUpdate(BaseModel):
    employeeId: Optional[str] = None
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    role: Optional[str] = None
    presentDays: Optional[int] = None
    totalDays: Optional[int] = None
    salaryDue: Optional[float] = None
    monthlySalary: Optional[float] = None
    status: Optional[str] = None
    todayStatus: Optional[bool] = None
    # Personal details
    fatherOrHusbandName: Optional[str] = None
    motherName: Optional[str] = None
    dateOfBirth: Optional[str] = None
    gender: Optional[str] = None
    bloodGroup: Optional[str] = None
    maritalStatus: Optional[str] = None
    # Address
    presentAddress: Optional[str] = None
    permanentAddress: Optional[str] = None
    # Employment
    dateOfJoining: Optional[str] = None
    employmentStatus: Optional[str] = None
    # Bank details
    bankName: Optional[str] = None
    accountNumber: Optional[str] = None
    ifscCode: Optional[str] = None
    accountHolderName: Optional[str] = None
    # Documents
    photoUrl: Optional[str] = None
    signatureUrl: Optional[str] = None
    addressProofFrontUrl: Optional[str] = None
    addressProofBackUrl: Optional[str] = None


class Staff(StaffBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=generate_id)
    created_at: datetime = Field(default_factory=utc_now)


# ==================== SEAT MODELS ====================

class HallBase(BaseModel):
    name: str
    floor: str
    totalSeats: int = 0
    description: Optional[str] = None
    # Floor plan configuration
    floorPlanImage: Optional[str] = None  # URL/path to floor plan image
    gridRows: Optional[int] = None  # Number of rows for seat grid
    gridCols: Optional[int] = None  # Number of columns for seat grid


class HallCreate(HallBase):
    pass


class HallUpdate(BaseModel):
    name: Optional[str] = None
    floor: Optional[str] = None
    totalSeats: Optional[int] = None
    description: Optional[str] = None
    floorPlanImage: Optional[str] = None
    gridRows: Optional[int] = None
    gridCols: Optional[int] = None


class Hall(HallBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=generate_id)
    created_at: datetime = Field(default_factory=utc_now)


class SeatBase(BaseModel):
    seatId: str
    room: str  # Hall name
    floor: str
    hallId: Optional[str] = None  # Reference to Hall
    status: Literal['available', 'occupied', 'reserved'] = 'available'
    assignedTo: Optional[str] = None  # Student ID


class SeatCreate(SeatBase):
    pass


class SeatUpdate(BaseModel):
    seatId: Optional[str] = None
    room: Optional[str] = None
    floor: Optional[str] = None
    hallId: Optional[str] = None
    status: Optional[Literal['available', 'occupied', 'reserved']] = None
    assignedTo: Optional[str] = None


class Seat(SeatBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=generate_id)
    created_at: datetime = Field(default_factory=utc_now)


# ==================== SEAT ASSIGNMENT MODELS ====================

class SeatAssignmentBase(BaseModel):
    seatId: str  # e.g., "P-01"
    seatDbId: str  # Reference to Seat document id
    studentId: str
    studentName: str
    studentRollNo: Optional[str] = None
    timeSlot: str  # e.g., "Morning (6AM-2PM)", "Evening (2PM-10PM)"
    startDate: Optional[str] = None
    endDate: Optional[str] = None
    status: Literal['active', 'expired', 'cancelled'] = 'active'
    notes: Optional[str] = None


class SeatAssignmentCreate(SeatAssignmentBase):
    pass


class SeatAssignmentUpdate(BaseModel):
    timeSlot: Optional[str] = None
    startDate: Optional[str] = None
    endDate: Optional[str] = None
    status: Optional[Literal['active', 'expired', 'cancelled']] = None
    notes: Optional[str] = None


class SeatAssignment(SeatAssignmentBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=generate_id)
    created_at: datetime = Field(default_factory=utc_now)


# ==================== SEAT HISTORY MODELS ====================

class SeatHistoryBase(BaseModel):
    seatId: str
    seatDbId: str  # Reference to Seat document id
    action: Literal['assigned', 'reassigned', 'released', 'updated']
    studentId: Optional[str] = None
    studentName: Optional[str] = None
    studentRollNo: Optional[str] = None
    previousStudentId: Optional[str] = None
    previousStudentName: Optional[str] = None
    timeSlot: Optional[str] = None
    notes: Optional[str] = None
    performedBy: Optional[str] = None  # Admin/user who performed the action


class SeatHistoryCreate(SeatHistoryBase):
    pass


class SeatHistory(SeatHistoryBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=generate_id)
    timestamp: datetime = Field(default_factory=utc_now)


class SeatHistoryResponse(BaseModel):
    id: str
    seatId: str
    action: str
    studentName: Optional[str] = None
    studentRollNo: Optional[str] = None
    previousStudentName: Optional[str] = None
    timeSlot: Optional[str] = None
    notes: Optional[str] = None
    performedBy: Optional[str] = None
    timestamp: str


# ==================== PAYMENT MODELS ====================

class PaymentBase(BaseModel):
    receiptNo: str
    receiptDate: str
    studentId: str
    studentName: str
    fatherName: Optional[str] = None
    phone: Optional[str] = None
    validFrom: Optional[str] = None
    validTill: Optional[str] = None
    timeSlot: Optional[str] = None
    amountPaid: float
    dues: float = 0
    paymentMode: Optional[str] = "Cash"
    status: Literal['Paid', 'Partial', 'Overdue', 'Unpaid'] = 'Paid'
    remarks: Optional[str] = None


class PaymentCreate(PaymentBase):
    pass


class PaymentUpdate(BaseModel):
    receiptNo: Optional[str] = None
    receiptDate: Optional[str] = None
    studentId: Optional[str] = None
    studentName: Optional[str] = None
    fatherName: Optional[str] = None
    phone: Optional[str] = None
    validFrom: Optional[str] = None
    validTill: Optional[str] = None
    timeSlot: Optional[str] = None
    amountPaid: Optional[float] = None
    dues: Optional[float] = None
    paymentMode: Optional[str] = None
    status: Optional[Literal['Paid', 'Partial', 'Overdue', 'Unpaid']] = None
    remarks: Optional[str] = None


class Payment(PaymentBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=generate_id)
    created_at: datetime = Field(default_factory=utc_now)


# ==================== EXPENSE MODELS ====================

class ExpenseBase(BaseModel):
    category: str
    amount: float
    date: str
    status: Literal['Paid', 'Pending'] = 'Pending'


class ExpenseCreate(ExpenseBase):
    pass


class ExpenseUpdate(BaseModel):
    category: Optional[str] = None
    amount: Optional[float] = None
    date: Optional[str] = None
    status: Optional[Literal['Paid', 'Pending']] = None


class Expense(ExpenseBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=generate_id)
    created_at: datetime = Field(default_factory=utc_now)


# ==================== REMINDER MODELS ====================

class ReminderBase(BaseModel):
    type: Literal['change_seat', 'change_time', 'new_admission', 'waiting_list']
    title: str
    studentName: str
    studentId: str
    details: str
    status: Literal['Pending', 'Completed', 'Cancelled', 'Approved', 'Rejected', 'Processing'] = 'Pending'
    # Additional fields for different reminder types
    phone: Optional[str] = None
    currentSeat: Optional[str] = None
    desiredSeat: Optional[str] = None
    preferredSeat: Optional[str] = None
    currentSlot: Optional[str] = None
    requestedSlot: Optional[str] = None
    preferredSlot: Optional[str] = None
    notes: Optional[str] = None
    reason: Optional[str] = None
    position: Optional[int] = None
    idNumber: Optional[str] = None
    date: Optional[str] = None
    studentDbId: Optional[str] = None
    requestedStartTime: Optional[str] = None
    requestedEndTime: Optional[str] = None


class ReminderCreate(BaseModel):
    type: Literal['change_seat', 'change_time', 'new_admission', 'waiting_list']
    title: str
    studentName: str
    studentId: str
    details: str
    status: Optional[str] = 'Pending'
    phone: Optional[str] = None
    currentSeat: Optional[str] = None
    desiredSeat: Optional[str] = None
    preferredSeat: Optional[str] = None
    currentSlot: Optional[str] = None
    requestedSlot: Optional[str] = None
    preferredSlot: Optional[str] = None
    notes: Optional[str] = None
    reason: Optional[str] = None
    studentDbId: Optional[str] = None
    requestedStartTime: Optional[str] = None
    requestedEndTime: Optional[str] = None


class ReminderUpdate(BaseModel):
    type: Optional[Literal['change_seat', 'change_time', 'new_admission', 'waiting_list']] = None
    title: Optional[str] = None
    studentName: Optional[str] = None
    studentId: Optional[str] = None
    details: Optional[str] = None
    status: Optional[Literal['Pending', 'Completed', 'Cancelled', 'Approved', 'Rejected', 'Processing']] = None
    phone: Optional[str] = None
    currentSeat: Optional[str] = None
    desiredSeat: Optional[str] = None
    currentSlot: Optional[str] = None
    requestedSlot: Optional[str] = None
    preferredSlot: Optional[str] = None
    notes: Optional[str] = None
    reason: Optional[str] = None


class Reminder(ReminderBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=generate_id)
    created_at: datetime = Field(default_factory=utc_now)


# ==================== ATTENDANCE MODELS ====================

class AttendanceRecordBase(BaseModel):
    studentId: str
    studentName: str
    date: str
    checkIn: Optional[str] = None
    checkOut: Optional[str] = None
    duration: Optional[str] = None
    status: Literal['Present', 'Absent', 'Late', 'On Leave'] = 'Present'


class AttendanceRecordCreate(AttendanceRecordBase):
    pass


class AttendanceRecord(AttendanceRecordBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=generate_id)
    created_at: datetime = Field(default_factory=utc_now)


# ==================== STAFF ATTENDANCE MODELS ====================

class StaffAttendanceBase(BaseModel):
    staffId: str
    staffName: str
    employeeId: Optional[str] = ""
    role: Optional[str] = ""
    date: str
    checkIn: Optional[str] = None
    checkOut: Optional[str] = None
    duration: Optional[str] = None
    status: Literal['Present', 'Absent', 'Late', 'Half Day', 'On Leave'] = 'Present'
    notes: Optional[str] = None


class StaffAttendanceCreate(BaseModel):
    staffId: str
    staffName: str
    employeeId: Optional[str] = ""
    role: Optional[str] = ""
    date: str
    checkIn: Optional[str] = None
    checkOut: Optional[str] = None
    duration: Optional[str] = None
    status: Literal['Present', 'Absent', 'Late', 'Half Day', 'On Leave'] = 'Present'
    notes: Optional[str] = None


class StaffAttendance(StaffAttendanceBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=generate_id)
    created_at: datetime = Field(default_factory=utc_now)


# ==================== SEAT ALLOTMENT HISTORY MODELS ====================

class SeatAllotmentBase(BaseModel):
    studentId: str
    seatNo: str
    room: str
    timeSlot: str
    startDate: str
    endDate: Optional[str] = None
    status: Literal['Active', 'Expired', 'Changed'] = 'Active'


class SeatAllotmentCreate(SeatAllotmentBase):
    pass


class SeatAllotment(SeatAllotmentBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=generate_id)
    created_at: datetime = Field(default_factory=utc_now)


# ==================== DASHBOARD MODELS ====================

class DashboardStats(BaseModel):
    activeStudents: int
    activeStudentsChange: float
    seatsAvailable: int
    totalSeats: int
    seatsChange: float
    pendingDues: float
    duesChange: float
    importantReminders: int
    actionsRequired: bool


class WeeklyTraffic(BaseModel):
    name: str
    current: int
    last: int


class FeeBreakdown(BaseModel):
    name: str
    value: float
    color: str


class ExpenseDistribution(BaseModel):
    name: str
    value: float
    amount: float


class MonthlyProfit(BaseModel):
    name: str
    collection: float
    expenses: float
    profit: float


class DashboardResponse(BaseModel):
    stats: DashboardStats
    weeklyTraffic: List[WeeklyTraffic]
    feeBreakdown: List[FeeBreakdown]
    expenseDistribution: List[ExpenseDistribution]
    monthlyProfit: List[MonthlyProfit]


# ==================== LIBRARY PROFILE MODELS ====================

class LibraryProfileBase(BaseModel):
    # Owner Details
    ownerName: str
    ownerEmail: str
    ownerPhone: str
    ownerAlternatePhone: Optional[str] = None
    ownerDob: Optional[str] = None
    ownerGender: Optional[str] = None
    ownerPhotoUrl: Optional[str] = None
    
    # Library Details
    libraryName: str
    libraryLogoUrl: Optional[str] = None
    establishedYear: Optional[str] = None
    registrationNumber: Optional[str] = None
    gstNumber: Optional[str] = None
    totalSeats: int = 0
    occupiedSeats: int = 0
    
    # Address
    address: str
    city: str
    state: str
    pincode: Optional[str] = None
    landmark: Optional[str] = None
    googleMapLink: Optional[str] = None
    
    # Operations
    openingTime: Optional[str] = "6:00 AM"
    closingTime: Optional[str] = "11:00 PM"
    workingDays: Optional[str] = "Monday - Sunday"
    
    # Fee Structure
    monthlyFee: Optional[float] = None
    quarterlyFee: Optional[float] = None
    yearlyFee: Optional[float] = None
    registrationFee: Optional[float] = None
    securityDeposit: Optional[float] = None
    
    # Social
    website: Optional[str] = None
    instagram: Optional[str] = None
    facebook: Optional[str] = None
    
    # Documents
    admissionFormUrls: Optional[List[str]] = []
    libraryImageUrls: Optional[List[str]] = []
    
    # Subscription
    plan: Optional[str] = "Free"
    planExpiry: Optional[str] = None
    planStatus: Optional[str] = "Active"


class LibraryProfileCreate(BaseModel):
    ownerName: str
    ownerEmail: str
    ownerPhone: str
    libraryName: str
    address: str
    city: str
    state: str
    totalSeats: Optional[int] = 0
    monthlyFee: Optional[float] = None
    ownerAlternatePhone: Optional[str] = None
    ownerDob: Optional[str] = None
    ownerGender: Optional[str] = None
    ownerPhotoUrl: Optional[str] = None
    libraryLogoUrl: Optional[str] = None
    establishedYear: Optional[str] = None
    registrationNumber: Optional[str] = None
    gstNumber: Optional[str] = None
    pincode: Optional[str] = None
    landmark: Optional[str] = None
    googleMapLink: Optional[str] = None
    openingTime: Optional[str] = "6:00 AM"
    closingTime: Optional[str] = "11:00 PM"
    workingDays: Optional[str] = "Monday - Sunday"
    quarterlyFee: Optional[float] = None
    yearlyFee: Optional[float] = None
    registrationFee: Optional[float] = None
    securityDeposit: Optional[float] = None
    website: Optional[str] = None
    instagram: Optional[str] = None
    facebook: Optional[str] = None


class LibraryProfileUpdate(BaseModel):
    ownerName: Optional[str] = None
    ownerEmail: Optional[str] = None
    ownerPhone: Optional[str] = None
    ownerAlternatePhone: Optional[str] = None
    ownerDob: Optional[str] = None
    ownerGender: Optional[str] = None
    libraryName: Optional[str] = None
    establishedYear: Optional[str] = None
    registrationNumber: Optional[str] = None
    gstNumber: Optional[str] = None
    totalSeats: Optional[int] = None
    occupiedSeats: Optional[int] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    landmark: Optional[str] = None
    googleMapLink: Optional[str] = None
    openingTime: Optional[str] = None
    closingTime: Optional[str] = None
    workingDays: Optional[str] = None
    monthlyFee: Optional[float] = None
    quarterlyFee: Optional[float] = None
    yearlyFee: Optional[float] = None
    registrationFee: Optional[float] = None
    securityDeposit: Optional[float] = None
    website: Optional[str] = None
    instagram: Optional[str] = None
    facebook: Optional[str] = None
    ownerPhotoUrl: Optional[str] = None
    libraryLogoUrl: Optional[str] = None
    admissionFormUrls: Optional[List[str]] = None
    admissionFormUrls: Optional[List[str]] = None
    libraryImageUrls: Optional[List[str]] = None


class LibraryProfile(LibraryProfileBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=generate_id)
    userId: str  # Link to the user who owns this profile
    created_at: datetime = Field(default_factory=utc_now)


# ==================== STAFF PASSWORD VERIFICATION ====================

class StaffPasswordVerify(BaseModel):
    staffId: str
    password: str

class SalaryDisbursement(BaseModel):
    staffId: str
    staffName: str
    amount: float
    bonus: Optional[float] = 0
    totalAmount: Optional[float] = None
    paymentMode: str
    remarks: Optional[str] = ""
    month: Optional[str] = None


# ==================== FEE REMINDER MODELS ====================

class FeeReminderBase(BaseModel):
    studentId: str
    studentName: str
    studentPhone: Optional[str] = None
    studentEmail: Optional[str] = None
    amountDue: float
    dueDate: Optional[str] = None
    reminderType: Literal['email', 'sms', 'both'] = 'email'
    status: Literal['pending', 'sent', 'failed', 'acknowledged'] = 'pending'
    message: Optional[str] = None
    sentAt: Optional[str] = None
    errorMessage: Optional[str] = None


class FeeReminderCreate(BaseModel):
    studentId: str
    studentName: str
    studentPhone: Optional[str] = None
    studentEmail: Optional[str] = None
    amountDue: float
    dueDate: Optional[str] = None
    reminderType: Literal['email', 'sms', 'both'] = 'email'
    message: Optional[str] = None


class FeeReminder(FeeReminderBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=generate_id)
    created_at: datetime = Field(default_factory=utc_now)


class FeeReminderSettings(BaseModel):
    autoRemindersEnabled: bool = True
    reminderDaysBefore: int = 3  # Days before due date to send reminder
    reminderDaysAfter: int = 1   # Days after due date (overdue reminder)
    defaultReminderType: Literal['email', 'sms', 'both'] = 'email'
    emailTemplate: Optional[str] = None
    smsTemplate: Optional[str] = None



# ==================== WIFI MANAGEMENT MODELS ====================

class WifiPlanBase(BaseModel):
    planName: str
    provider: str
    speed: str  # e.g., "100 Mbps", "50 Mbps"
    monthlyAmount: float
    validFrom: str
    validTill: str
    status: Literal['Active', 'Expired', 'Expiring Soon', 'Cancelled'] = 'Active'
    accountNumber: Optional[str] = None
    customerID: Optional[str] = None
    connectionType: Optional[str] = "Broadband"  # Broadband, Fiber, Leased Line
    notes: Optional[str] = None
    password: Optional[str] = None  # WiFi password for quick access


class WifiPlanCreate(BaseModel):
    planName: str
    provider: str
    speed: str
    monthlyAmount: float
    validFrom: str
    validTill: str
    status: Optional[str] = 'Active'
    accountNumber: Optional[str] = None
    customerID: Optional[str] = None
    connectionType: Optional[str] = "Broadband"
    notes: Optional[str] = None
    password: Optional[str] = None


class WifiPlanUpdate(BaseModel):
    planName: Optional[str] = None
    provider: Optional[str] = None
    speed: Optional[str] = None
    monthlyAmount: Optional[float] = None
    validFrom: Optional[str] = None
    validTill: Optional[str] = None
    status: Optional[str] = None
    accountNumber: Optional[str] = None
    customerID: Optional[str] = None
    connectionType: Optional[str] = None
    notes: Optional[str] = None
    password: Optional[str] = None


class WifiPlan(WifiPlanBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=generate_id)
    created_at: datetime = Field(default_factory=utc_now)


class WifiExpenseBase(BaseModel):
    planId: str
    planName: str
    provider: str
    amount: float
    billingMonth: str  # e.g., "January 2026"
    dueDate: str
    paidDate: Optional[str] = None
    status: Literal['Paid', 'Pending', 'Overdue'] = 'Pending'
    paymentMode: Optional[str] = None
    transactionId: Optional[str] = None
    invoiceNumber: Optional[str] = None
    notes: Optional[str] = None


class WifiExpenseCreate(BaseModel):
    planId: str
    planName: str
    provider: str
    amount: float
    billingMonth: str
    dueDate: str
    paidDate: Optional[str] = None
    status: Optional[str] = 'Pending'
    paymentMode: Optional[str] = None
    transactionId: Optional[str] = None
    invoiceNumber: Optional[str] = None
    notes: Optional[str] = None


class WifiExpenseUpdate(BaseModel):
    planId: Optional[str] = None
    planName: Optional[str] = None
    provider: Optional[str] = None
    amount: Optional[float] = None
    billingMonth: Optional[str] = None
    dueDate: Optional[str] = None
    paidDate: Optional[str] = None
    status: Optional[str] = None
    paymentMode: Optional[str] = None
    transactionId: Optional[str] = None
    invoiceNumber: Optional[str] = None
    notes: Optional[str] = None


class WifiExpense(WifiExpenseBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=generate_id)
    created_at: datetime = Field(default_factory=utc_now)


# ==================== NOTIFICATION MODELS ====================

class NotificationCreate(BaseModel):
    title: str
    message: str
    type: Literal['warning', 'success', 'info'] = 'info'


class NotificationUpdate(BaseModel):
    title: Optional[str] = None
    message: Optional[str] = None
    type: Optional[str] = None
    read: Optional[bool] = None


class Notification(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=generate_id)
    title: str
    message: str
    type: Literal['warning', 'success', 'info'] = 'info'
    read: bool = False
    created_at: datetime = Field(default_factory=utc_now)



# ==================== HOLIDAY MODELS ====================

class HolidayBase(BaseModel):
    date: str  # Format: YYYY-MM-DD
    name: str
    description: Optional[str] = None
    month: int  # 1-12
    year: int
    day: int  # Day of month
    dayName: str  # Monday, Tuesday, etc.


class HolidayCreate(BaseModel):
    date: str  # Format: YYYY-MM-DD
    name: str
    description: Optional[str] = None


class HolidayUpdate(BaseModel):
    date: Optional[str] = None
    name: Optional[str] = None
    description: Optional[str] = None


class Holiday(HolidayBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=generate_id)
    userId: str  # Link to the user who created this holiday
    created_at: datetime = Field(default_factory=utc_now)


# ==================== ACTIVITY LOG MODELS ====================

class ActivityLogBase(BaseModel):
    type: Literal['seat_change', 'seat_assignment', 'waitlist_fulfilled', 'request_approved', 'request_rejected', 'bulk_action']
    action: str  # Description of the action
    category: Optional[str] = None  # change_seat, waiting_list, etc.
    studentName: Optional[str] = None
    studentId: Optional[str] = None
    details: Optional[dict] = None  # Additional details as JSON
    performedBy: Optional[str] = None  # Admin name or ID
    relatedIds: Optional[List[str]] = None  # Related reminder/assignment IDs


class ActivityLogCreate(ActivityLogBase):
    pass


class ActivityLog(ActivityLogBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=generate_id)
    timestamp: datetime = Field(default_factory=utc_now)
