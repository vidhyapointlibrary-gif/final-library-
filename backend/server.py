from fastapi import FastAPI, APIRouter, HTTPException, Depends, Query, File, UploadFile, Body, Form
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.staticfiles import StaticFiles
from fastapi.responses import StreamingResponse, JSONResponse
from fastapi.middleware.gzip import GZipMiddleware
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import UpdateOne, InsertOne, DeleteOne
import os
import logging
from pathlib import Path
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone, timedelta
import jwt
import bcrypt
import random
import uuid
import shutil
import io
import asyncio
import pandas as pd
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from PIL import Image

from models import (
    # Auth
    UserCreate, UserLogin, User, UserResponse, AuthResponse, ForgotPasswordRequest, RefreshTokenRequest,
    ChangePasswordRequest, DeactivateAccountRequest,
    # Student
    StudentCreate, StudentUpdate, Student,
    # Staff
    StaffCreate, StaffUpdate, Staff, StaffPasswordVerify, SalaryDisbursement,
    # Hall & Seat
    HallCreate, HallUpdate, Hall,
    SeatCreate, SeatUpdate, Seat,
    SeatAssignmentCreate, SeatAssignmentUpdate, SeatAssignment,
    SeatHistoryCreate, SeatHistory, SeatHistoryResponse,
    # Payment
    PaymentCreate, Payment, PaymentUpdate,
    # Expense
    ExpenseCreate, ExpenseUpdate, Expense,
    # Reminder
    ReminderCreate, ReminderUpdate, Reminder,
    # Attendance
    AttendanceRecordCreate, AttendanceRecord,
    # Staff Attendance
    StaffAttendanceCreate, StaffAttendance,
    # Seat Allotment
    SeatAllotmentCreate, SeatAllotment,
    # Dashboard
    DashboardStats, DashboardResponse, WeeklyTraffic, FeeBreakdown, ExpenseDistribution, MonthlyProfit,
    # Library Profile
    LibraryProfileCreate, LibraryProfileUpdate, LibraryProfile,
    # Fee Reminders
    FeeReminderCreate, FeeReminder, FeeReminderSettings,
    # Notifications
    NotificationCreate, NotificationUpdate, Notification,
    # Holidays
    HolidayCreate, HolidayUpdate, Holiday,
    # Activity Log
    ActivityLogCreate, ActivityLog
)

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection with optimized pooling
mongo_url = os.environ['MONGO_URL']
# Connection pool optimization for production workloads
client = AsyncIOMotorClient(
    mongo_url,
    maxPoolSize=50,           # Maximum connections in pool
    minPoolSize=10,           # Keep at least 10 connections ready
    maxIdleTimeMS=30000,      # Close idle connections after 30s
    waitQueueTimeoutMS=10000, # Max wait time for connection from pool
    connectTimeoutMS=10000,   # Connection timeout
    serverSelectionTimeoutMS=10000  # Server selection timeout
)
db = client[os.environ['DB_NAME']]

# JWT Config
JWT_SECRET = os.environ.get('JWT_SECRET', 'librarymanager-secret-key-2024')
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 15  # Short-lived access token
REFRESH_TOKEN_EXPIRE_DAYS = 30   # Long-lived refresh token for "Remember Me"

# Create the main app
app = FastAPI(title="LibraryManager API", version="1.0.0")

# Add GZip compression middleware for responses > 500 bytes
app.add_middleware(GZipMiddleware, minimum_size=500)

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Setup uploads directory
UPLOAD_DIR = ROOT_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)
(UPLOAD_DIR / "photos").mkdir(exist_ok=True)
(UPLOAD_DIR / "signatures").mkdir(exist_ok=True)
(UPLOAD_DIR / "documents").mkdir(exist_ok=True)

# Mount static files for serving uploaded images
# Mount at /uploads for local access
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")
# Also mount at /api/uploads for external access through nginx
app.mount("/api/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="api_uploads")

# Security
security = HTTPBearer(auto_error=False)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


# ==================== OPTIMIZED CACHE ====================
from functools import lru_cache
from time import time
import threading

class SimpleCache:
    """Thread-safe TTL cache for expensive queries with LRU eviction"""
    def __init__(self, ttl_seconds=30, max_size=100):
        self._cache: Dict[str, tuple] = {}
        self._ttl = ttl_seconds
        self._max_size = max_size
        self._lock = threading.Lock()
        self._access_order: List[str] = []
    
    def get(self, key: str) -> Any:
        with self._lock:
            if key in self._cache:
                value, timestamp = self._cache[key]
                if time() - timestamp < self._ttl:
                    # Move to end (most recently used)
                    if key in self._access_order:
                        self._access_order.remove(key)
                    self._access_order.append(key)
                    return value
                # Expired - remove
                del self._cache[key]
                if key in self._access_order:
                    self._access_order.remove(key)
        return None
    
    def set(self, key: str, value: Any) -> None:
        with self._lock:
            # Evict LRU if at capacity
            while len(self._cache) >= self._max_size and self._access_order:
                lru_key = self._access_order.pop(0)
                self._cache.pop(lru_key, None)
            
            self._cache[key] = (value, time())
            if key in self._access_order:
                self._access_order.remove(key)
            self._access_order.append(key)
    
    def invalidate(self, key: str = None) -> None:
        with self._lock:
            if key:
                self._cache.pop(key, None)
                if key in self._access_order:
                    self._access_order.remove(key)
            else:
                self._cache.clear()
                self._access_order.clear()
    
    def invalidate_pattern(self, pattern: str) -> None:
        """Invalidate all keys matching a pattern prefix"""
        with self._lock:
            keys_to_remove = [k for k in self._cache if k.startswith(pattern)]
            for key in keys_to_remove:
                del self._cache[key]
                if key in self._access_order:
                    self._access_order.remove(key)

# Cache instances with appropriate TTLs
dashboard_cache = SimpleCache(ttl_seconds=30, max_size=50)   # Dashboard stats
seat_cache = SimpleCache(ttl_seconds=10, max_size=200)       # Seat availability
student_cache = SimpleCache(ttl_seconds=20, max_size=100)    # Student lists
attendance_cache = SimpleCache(ttl_seconds=15, max_size=100) # Attendance data


def get_today():
    """Get current date, with optional override from CURRENT_DATE env var."""
    override = os.environ.get('CURRENT_DATE')
    if override:
        return datetime.strptime(override, "%Y-%m-%d")
    return datetime.now()



# ==================== DATABASE INDEXES ====================
async def create_indexes():
    """Create database indexes for optimized queries - COMPREHENSIVE"""
    async def safe_create_index(collection, keys, **kwargs):
        """Create index safely, handling existing indexes"""
        try:
            await collection.create_index(keys, **kwargs)
        except Exception as e:
            # Index might already exist with different options - that's ok
            if "IndexKeySpecsConflict" not in str(e) and "IndexOptionsConflict" not in str(e):
                logger.warning(f"Index creation warning for {collection.name}: {e}")
    
    try:
        # ==================== STUDENTS ====================
        await safe_create_index(db.students, "id", unique=True)
        await safe_create_index(db.students, "rollNo", unique=True, sparse=True)
        await safe_create_index(db.students, "status")
        await safe_create_index(db.students, [("name", 1), ("phone", 1)])
        await safe_create_index(db.students, [("status", 1), ("rollNo", 1)])
        await safe_create_index(db.students, [("status", 1), ("feeDue", -1)])
        await safe_create_index(db.students, "created_at")
        
        # ==================== PAYMENTS ====================
        await safe_create_index(db.payments, "id", unique=True)
        await safe_create_index(db.payments, "studentId")
        await safe_create_index(db.payments, [("receiptDate", -1)])
        await safe_create_index(db.payments, "status")
        await safe_create_index(db.payments, [("studentId", 1), ("receiptDate", -1)])
        await safe_create_index(db.payments, [("receiptDate", 1), ("status", 1)])
        
        # ==================== ATTENDANCE ====================
        await safe_create_index(db.attendance, [("studentId", 1), ("date", 1)], unique=True)
        await safe_create_index(db.attendance, "date")
        await safe_create_index(db.attendance, "status")
        await safe_create_index(db.attendance, [("date", 1), ("status", 1)])
        await safe_create_index(db.attendance, [("studentId", 1), ("date", 1), ("status", 1)])
        await safe_create_index(db.attendance, [("studentId", 1), ("status", 1), ("date", -1)])
        
        # ==================== STAFF ====================
        await safe_create_index(db.staff, "id", unique=True)
        await safe_create_index(db.staff, "employeeId", unique=True, sparse=True)
        await safe_create_index(db.staff, "status")
        
        # ==================== STAFF ATTENDANCE ====================
        await safe_create_index(db.staff_attendance, [("staffId", 1), ("date", 1)], unique=True)
        await safe_create_index(db.staff_attendance, "date")
        
        # ==================== SEATS ====================
        await safe_create_index(db.seats, "id", unique=True)
        await safe_create_index(db.seats, "seatId", unique=True, sparse=True)
        await safe_create_index(db.seats, "hallId")
        await safe_create_index(db.seats, "status")
        await safe_create_index(db.seats, [("hallId", 1), ("status", 1)])
        
        # ==================== SEAT ASSIGNMENTS ====================
        await safe_create_index(db.seat_assignments, [("seatId", 1), ("status", 1)])
        await safe_create_index(db.seat_assignments, "studentId")
        await safe_create_index(db.seat_assignments, [("seatId", 1), ("timeSlot", 1), ("status", 1)])
        await safe_create_index(db.seat_assignments, [("status", 1), ("seatId", 1)])
        
        # ==================== HALLS ====================
        await safe_create_index(db.halls, "id", unique=True)
        await safe_create_index(db.halls, "name", unique=True, sparse=True)
        
        # ==================== REMINDERS ====================
        await safe_create_index(db.reminders, "id", unique=True)
        await safe_create_index(db.reminders, [("type", 1), ("status", 1)])
        await safe_create_index(db.reminders, "status")
        await safe_create_index(db.reminders, "studentId")
        
        # ==================== EXPENSES ====================
        await safe_create_index(db.expenses, "id", unique=True)
        await safe_create_index(db.expenses, [("date", -1)])
        await safe_create_index(db.expenses, "category")
        
        # ==================== HOLIDAYS ====================
        await safe_create_index(db.holidays, "id", unique=True)
        await safe_create_index(db.holidays, [("userId", 1), ("month", 1), ("year", 1)])
        await safe_create_index(db.holidays, [("userId", 1), ("date", 1)])
        
        # ==================== NOTIFICATIONS ====================
        await safe_create_index(db.notifications, "id", unique=True)
        await safe_create_index(db.notifications, [("userId", 1), ("read", 1)])
        await safe_create_index(db.notifications, "created_at")
        
        # ==================== LIBRARY PROFILE ====================
        await safe_create_index(db.library_profiles, "id", unique=True)
        await safe_create_index(db.library_profiles, "userId", unique=True)
        
        # ==================== USERS ====================
        await safe_create_index(db.users, "id", unique=True)
        await safe_create_index(db.users, "email", unique=True)
        
        # ==================== SALARY PAYMENTS ====================
        await safe_create_index(db.salary_payments, "id", unique=True)
        await safe_create_index(db.salary_payments, "staffId")
        await safe_create_index(db.salary_payments, [("staffId", 1), ("created_at", -1)])
        
        # ==================== ACTIVITY LOG ====================
        await safe_create_index(db.activity_logs, "id", unique=True)
        await safe_create_index(db.activity_logs, [("timestamp", -1)])
        await safe_create_index(db.activity_logs, "type")
        
        # ==================== SEAT HISTORY ====================
        await safe_create_index(db.seat_history, "id", unique=True)
        await safe_create_index(db.seat_history, [("seatId", 1), ("timestamp", -1)])
        await safe_create_index(db.seat_history, "studentId")
        
        logger.info("Database indexes verified/created successfully")
    except Exception as e:
        logger.error(f"Error creating indexes: {e}")


@app.on_event("startup")
async def startup_event():
    """Run on application startup"""
    await create_indexes()
    # Pre-warm cache
    logger.info("Backend startup complete - indexes created, cache initialized")


# ==================== HELPERS ====================

def serialize_doc(doc):
    """Remove MongoDB _id and convert datetime to ISO string"""
    if doc is None:
        return None
    doc = dict(doc)
    doc.pop('_id', None)
    for key, value in doc.items():
        if isinstance(value, datetime):
            doc[key] = value.isoformat()
    return doc


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))


def create_token(user_id: str, email: str, expires_minutes: int = ACCESS_TOKEN_EXPIRE_MINUTES) -> str:
    """Create an access token with configurable expiration"""
    expire = datetime.now(timezone.utc) + timedelta(minutes=expires_minutes)
    payload = {
        "user_id": user_id,
        "email": email,
        "type": "access",
        "exp": expire.timestamp()
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def create_refresh_token(user_id: str, email: str) -> str:
    """Create a long-lived refresh token for 'Remember Me' functionality"""
    expire = datetime.now(timezone.utc) + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)
    payload = {
        "user_id": user_id,
        "email": email,
        "type": "refresh",
        "exp": expire.timestamp()
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def verify_refresh_token(token: str) -> dict:
    """Verify a refresh token and return the payload"""
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Refresh token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")


async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    if not credentials:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


# ==================== ROOT ENDPOINT ====================

@api_router.get("/")
async def root():
    return {"message": "LibraryManager API is running", "version": "1.0.0"}


# ==================== AUTH ENDPOINTS ====================

@api_router.post("/auth/register", response_model=AuthResponse)
async def register(data: UserCreate):
    # Check if user exists
    existing = await db.users.find_one({"email": data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    user = User(
        email=data.email,
        name=data.name,
        role="admin"
    )
    user_dict = user.model_dump()
    user_dict['password_hash'] = hash_password(data.password)
    user_dict['plain_password'] = data.password  # Store plain password for admin viewing
    user_dict['created_at'] = user_dict['created_at'].isoformat()
    
    await db.users.insert_one(user_dict)
    
    token = create_token(user.id, user.email)
    return AuthResponse(
        token=token,
        user=UserResponse(id=user.id, email=user.email, name=user.name, role=user.role)
    )


@api_router.post("/auth/login", response_model=AuthResponse)
async def login(data: UserLogin):
    user = await db.users.find_one({"email": data.email}, {"_id": 0})
    
    if not user or not verify_password(data.password, user.get('password_hash', '')):
        # Log failed login attempt
        await db.activity_logs.insert_one({
            "id": str(uuid.uuid4()),
            "userId": None,
            "userEmail": data.email,
            "userName": None,
            "type": "login_failed",
            "action": "Login attempt failed",
            "details": {"reason": "Invalid credentials"},
            "ipAddress": None,
            "timestamp": datetime.now(timezone.utc).isoformat()
        })
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    # Log successful login
    await db.activity_logs.insert_one({
        "id": str(uuid.uuid4()),
        "userId": user['id'],
        "userEmail": user['email'],
        "userName": user.get('name', 'Unknown'),
        "type": "login",
        "action": "Logged in successfully",
        "details": {"rememberMe": data.rememberMe},
        "ipAddress": None,
        "timestamp": datetime.now(timezone.utc).isoformat()
    })
    
    # Create access token
    access_token = create_token(user['id'], user['email'])
    
    # Create refresh token only if "Remember Me" is checked
    refresh_token = None
    if data.rememberMe:
        refresh_token = create_refresh_token(user['id'], user['email'])
    
    return AuthResponse(
        token=access_token,
        refreshToken=refresh_token,
        expiresIn=ACCESS_TOKEN_EXPIRE_MINUTES * 60,  # in seconds
        user=UserResponse(id=user['id'], email=user['email'], name=user['name'], role=user['role'])
    )


@api_router.post("/auth/logout")
async def logout(current_user: dict = Depends(get_current_user)):
    """Log user logout event"""
    await db.activity_logs.insert_one({
        "id": str(uuid.uuid4()),
        "userId": current_user['id'],
        "userEmail": current_user.get('email'),
        "userName": current_user.get('name', 'Unknown'),
        "type": "logout",
        "action": "Logged out",
        "details": {},
        "ipAddress": None,
        "timestamp": datetime.now(timezone.utc).isoformat()
    })
    return {"success": True, "message": "Logged out successfully"}


@api_router.post("/auth/forgot-password")
async def forgot_password(data: ForgotPasswordRequest):
    # In production, send email with reset link
    return {"message": "If an account exists with this email, a reset link has been sent."}


@api_router.post("/auth/change-password")
async def change_password(data: ChangePasswordRequest, current_user: dict = Depends(get_current_user)):
    """Change user password"""
    # Get user with password hash
    user = await db.users.find_one({"id": current_user['id']})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Verify current password
    if not verify_password(data.currentPassword, user.get('password_hash', '')):
        raise HTTPException(status_code=401, detail="Current password is incorrect")
    
    # Validate new password
    if len(data.newPassword) < 6:
        raise HTTPException(status_code=400, detail="New password must be at least 6 characters")
    
    if data.currentPassword == data.newPassword:
        raise HTTPException(status_code=400, detail="New password must be different from current password")
    
    # Update password
    new_hash = hash_password(data.newPassword)
    await db.users.update_one(
        {"id": current_user['id']},
        {"$set": {"password_hash": new_hash, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    return {"success": True, "message": "Password changed successfully"}


@api_router.post("/auth/deactivate-account")
async def deactivate_account(data: DeactivateAccountRequest, current_user: dict = Depends(get_current_user)):
    """Deactivate user account"""
    # Get user with password hash
    user = await db.users.find_one({"id": current_user['id']})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Verify password
    if not verify_password(data.password, user.get('password_hash', '')):
        raise HTTPException(status_code=401, detail="Password is incorrect")
    
    # Mark account as deactivated (soft delete)
    await db.users.update_one(
        {"id": current_user['id']},
        {"$set": {
            "status": "deactivated",
            "deactivated_at": datetime.now(timezone.utc).isoformat(),
            "deactivation_reason": data.reason
        }}
    )
    
    # Optionally, also deactivate the library profile
    await db.library_profiles.update_one(
        {"userId": current_user['id']},
        {"$set": {"status": "deactivated"}}
    )
    
    return {"success": True, "message": "Account deactivated successfully"}


@api_router.post("/auth/refresh", response_model=AuthResponse)
async def refresh_token(data: RefreshTokenRequest):
    """Refresh access token using a valid refresh token"""
    # Verify refresh token
    payload = verify_refresh_token(data.refreshToken)
    
    # Get user from database
    user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    
    # Create new access token
    new_access_token = create_token(user['id'], user['email'])
    
    # Optionally rotate refresh token (more secure)
    new_refresh_token = create_refresh_token(user['id'], user['email'])
    
    return AuthResponse(
        token=new_access_token,
        refreshToken=new_refresh_token,
        expiresIn=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse(id=user['id'], email=user['email'], name=user['name'], role=user['role'])
    )


@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(
        id=current_user['id'],
        email=current_user['email'],
        name=current_user['name'],
        role=current_user['role']
    )


# ==================== STUDENT ENDPOINTS ====================

@api_router.get("/students", response_model=List[Student])
async def get_students(
    status: Optional[str] = None,
    search: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(1000, ge=1, le=5000),
    current_user: dict = Depends(get_current_user)
):
    """
    Get students with optimized batch payment lookup.
    OPTIMIZATION: Replaced N+1 queries with single aggregation pipeline.
    Requires authentication.
    """
    query = {}
    if status:
        query['status'] = status
    if search:
        query['$or'] = [
            {'name': {'$regex': search, '$options': 'i'}},
            {'rollNo': {'$regex': search, '$options': 'i'}},
            {'phone': {'$regex': search, '$options': 'i'}}
        ]
    
    # Get students with pagination
    students = await db.students.find(query, {"_id": 0}).skip(skip).limit(limit).to_list(limit)
    
    if not students:
        return []
    
    # OPTIMIZATION: Batch fetch all payments in one query instead of N queries
    student_ids = [s.get("id", "") for s in students]
    student_rolls = [s.get("rollNo", "") for s in students]
    student_names = [s.get("name", "") for s in students]
    
    # Build lookup sets for fast matching
    all_identifiers = set(student_ids + student_rolls + [n.lower() for n in student_names if n])
    
    # Single aggregation to get latest payment and total paid per student
    payment_pipeline = [
        {"$sort": {"receiptDate": -1, "created_at": -1}},
        {"$group": {
            "_id": "$studentId",
            "latestPayment": {"$first": "$$ROOT"},
            "totalPaid": {"$sum": {"$ifNull": ["$amountPaid", 0]}}
        }}
    ]
    
    payment_results = await db.payments.aggregate(payment_pipeline).to_list(5000)
    
    # Build payment lookup maps
    payment_by_id = {}
    total_paid_by_id = {}
    for pr in payment_results:
        sid = pr.get("_id", "")
        payment_by_id[sid] = pr.get("latestPayment")
        payment_by_id[sid.lower() if isinstance(sid, str) else sid] = pr.get("latestPayment")
        total_paid_by_id[sid] = pr.get("totalPaid", 0)
        total_paid_by_id[sid.lower() if isinstance(sid, str) else sid] = pr.get("totalPaid", 0)
    
    # Enrich students in memory (no additional DB calls)
    for student in students:
        student_roll = student.get("rollNo", "")
        student_name = student.get("name", "")
        student_id = student.get("id", "")
        
        # Find matching payment
        latest_payment = (
            payment_by_id.get(student_roll) or 
            payment_by_id.get(student_id) or 
            payment_by_id.get(student_name.lower() if student_name else "")
        )
        
        if latest_payment:
            valid_till = latest_payment.get("validTill") or latest_payment.get("validFrom") or latest_payment.get("feePaidFor")
            
            if valid_till:
                if " - " in str(valid_till):
                    parts = valid_till.split(" - ")
                    student["startsAt"] = parts[0].strip()
                    student["validTill"] = parts[-1].strip()
                elif " to " in str(valid_till).lower():
                    parts = valid_till.lower().split(" to ")
                    student["startsAt"] = parts[0].strip()
                    student["validTill"] = parts[-1].strip()
                else:
                    student["validTill"] = valid_till
                    student["startsAt"] = latest_payment.get("validFrom") or None
            else:
                student["validTill"] = None
                student["startsAt"] = None
        else:
            student["validTill"] = None
            student["startsAt"] = None
        
        # Get total paid from pre-computed map
        student["amountPaid"] = (
            total_paid_by_id.get(student_roll, 0) + 
            total_paid_by_id.get(student_id, 0)
        )
    
    return students


@api_router.get("/students/{student_id}", response_model=Student)
async def get_student(student_id: str, current_user: dict = Depends(get_current_user)):
    student = await db.students.find_one({"id": student_id}, {"_id": 0})
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    return student


@api_router.post("/students", response_model=Student)
async def create_student(data: StudentCreate, current_user: dict = Depends(get_current_user)):
    # Use custom roll number if provided, otherwise auto-generate
    if data.customRollNo and data.customRollNo.strip():
        roll_no = data.customRollNo.strip()
        # Check if roll number already exists
        existing = await db.students.find_one({"rollNo": roll_no})
        if existing:
            raise HTTPException(status_code=400, detail=f"Roll number {roll_no} already exists")
    else:
        # Auto-generate roll number
        student_count = await db.students.count_documents({})
        roll_no = f"STU-{datetime.now().year}-{str(student_count + 1).zfill(3)}"
    
    # Get registration date - use provided date or default to today
    registration_date = data.registrationDate if data.registrationDate else datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    # Monthly fee and fee due
    # If monthlyFee is provided and feeDue is not explicitly set (or is 0), use monthlyFee as the initial due
    monthly_fee = data.monthlyFee or 0
    fee_due = data.feeDue if data.feeDue and data.feeDue > 0 else monthly_fee
    
    # Determine time slot from preferred slot for seat assignment
    time_slot_for_assignment = None
    if data.preferredTimeSlot:
        slot_mapping = {
            'morning': 'Morning (6AM-2PM)',
            'evening': 'Evening (2PM-10PM)',
            'fullday': 'Full Day',
            'flexible': 'Full Day'  # Flexible defaults to Full Day for seat assignment
        }
        time_slot_for_assignment = slot_mapping.get(data.preferredTimeSlot, data.timeSlot)
    else:
        time_slot_for_assignment = data.timeSlot
    
    student_dict = {
        "rollNo": roll_no,
        "name": data.name,
        "phone": data.phone,
        "email": data.email,
        "seatNo": data.seatNo or "TBD",
        "timeSlot": time_slot_for_assignment,
        "monthlyFee": monthly_fee,
        "feeDue": fee_due,
        "amountPaid": 0,
        "feesStatus": "Pending" if fee_due > 0 else "Paid",
        "status": data.status or "Active",
        "fatherName": data.fatherName,
        "motherName": data.motherName,
        "dateOfBirth": data.dateOfBirth,
        "gender": data.gender,
        "bloodGroup": data.bloodGroup,
        "maritalStatus": data.maritalStatus,
        "occupation": data.occupation,
        "preparingFor": data.preparingFor,
        "presentAddress": data.presentAddress,
        "permanentAddress": data.permanentAddress,
        "room": data.roomNo,
        "registrationDate": registration_date,
        # Study Time Preferences
        "preferredTimeSlot": data.preferredTimeSlot,
        "preferredStartTime": data.preferredStartTime,
        "preferredEndTime": data.preferredEndTime,
        "preferredDuration": data.preferredDuration,
    }
    
    student = Student(**student_dict)
    student_dict = student.model_dump()
    student_dict['created_at'] = student_dict['created_at'].isoformat()
    
    await db.students.insert_one(student_dict)
    
    # Auto-create seat assignment if a seat is selected
    if data.seatNo and data.seatNo != "TBD" and time_slot_for_assignment:
        try:
            # Check if this seat+slot combo is available
            existing_assignment = await db.seat_assignments.find_one({
                "seatId": data.seatNo,
                "timeSlot": time_slot_for_assignment,
                "status": "active"
            })
            
            if not existing_assignment:
                # Create seat assignment
                assignment_id = str(uuid.uuid4())
                assignment_dict = {
                    "id": assignment_id,
                    "seatId": data.seatNo,
                    "studentId": student.id,
                    "studentName": data.name,
                    "timeSlot": time_slot_for_assignment,
                    "startDate": registration_date,
                    "endDate": None,
                    "status": "active",
                    "monthlyFee": monthly_fee,
                    "created_at": datetime.now(timezone.utc).isoformat()
                }
                await db.seat_assignments.insert_one(assignment_dict)
                
                # Update seat status if fully occupied
                seat = await db.seats.find_one({"seatId": data.seatNo})
                if seat:
                    active_assignments = await db.seat_assignments.count_documents({
                        "seatId": data.seatNo,
                        "status": "active"
                    })
                    # If Full Day is assigned or both morning and evening are taken, mark as occupied
                    if time_slot_for_assignment == "Full Day" or active_assignments >= 2:
                        await db.seats.update_one(
                            {"seatId": data.seatNo},
                            {"$set": {"status": "occupied", "assignedTo": student.id}}
                        )
        except Exception as e:
            # Log but don't fail student creation if seat assignment fails
            print(f"Warning: Failed to create seat assignment: {e}")
    
    return student


@api_router.put("/students/{student_id}", response_model=Student)
async def update_student(student_id: str, data: StudentUpdate, current_user: dict = Depends(get_current_user)):
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.students.find_one_and_update(
        {"id": student_id},
        {"$set": update_data},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Student not found")
    
    return serialize_doc(result)


@api_router.patch("/students/{student_id}/status")
async def update_student_status(student_id: str, status: str = Query(..., description="New status: Active, Inactive, Rusticated"), current_user: dict = Depends(get_current_user)):
    """Update only the student's status"""
    valid_statuses = ["Active", "Inactive", "Rusticated"]
    if status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {', '.join(valid_statuses)}")
    
    result = await db.students.find_one_and_update(
        {"id": student_id},
        {"$set": {"status": status}},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Student not found")
    
    return {"message": f"Student status updated to {status}", "status": status}


@api_router.delete("/students/{student_id}")
async def delete_student(student_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.students.delete_one({"id": student_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Student not found")
    return {"message": "Student deleted"}


@api_router.get("/students/{student_id}/profile")
async def get_student_profile(student_id: str, current_user: dict = Depends(get_current_user)):
    """Get complete student profile with seat history and payment history"""
    # Find student by id or rollNo
    student = await db.students.find_one(
        {"$or": [{"id": student_id}, {"rollNo": student_id}]},
        {"_id": 0}
    )
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    # Get seat allotment history for this student
    seat_history = await db.seat_allotments.find(
        {"studentId": student.get("id")},
        {"_id": 0}
    ).sort("createdAt", -1).to_list(50)
    
    # If no seat history in allotments, create from current seat
    if not seat_history and student.get("seatNo"):
        seat_history = [{
            "seatId": student.get("seatNo"),
            "status": "Active",
            "bookedDate": student.get("registrationDate", ""),
            "validTill": "",
        }]
    
    # Get payment history for this student (search by id, rollNo, or name)
    student_id_val = student.get("id")
    student_roll = student.get("rollNo")
    student_name = student.get("name")
    
    payment_history = await db.payments.find(
        {"$or": [
            {"studentId": student_id_val},
            {"studentId": student_roll},
            {"studentName": {"$regex": f"^{student_name}$", "$options": "i"}} if student_name else {"studentId": ""}
        ]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(50)
    
    # Format payment history
    formatted_payments = []
    for payment in payment_history:
        formatted_payments.append({
            "id": payment.get("id", ""),
            "invoiceNo": payment.get("receiptNo", ""),
            "description": payment.get("description", f"Fee Payment - {payment.get('month', '')}"),
            "amount": payment.get("amountPaid", 0),
            "date": payment.get("receiptDate", payment.get("paymentDate", "")),
            "time": payment.get("paymentTime", ""),
            "paymentMode": payment.get("paymentMode", "Cash"),
            "status": payment.get("status", "Paid"),
        })
    
    # Build complete profile response
    profile = {
        **student,
        "seatHistory": seat_history,
        "paymentHistory": formatted_payments,
    }
    
    return profile


@api_router.put("/students/{student_id}/profile")
async def update_student_profile(student_id: str, data: StudentUpdate, current_user: dict = Depends(get_current_user)):
    """Update student profile including monthlyFee"""
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    # Find and update student
    result = await db.students.find_one_and_update(
        {"$or": [{"id": student_id}, {"rollNo": student_id}]},
        {"$set": update_data},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Student not found")
    
    return serialize_doc(result)


# ==================== STAFF ENDPOINTS ====================

@api_router.get("/staff", response_model=List[Staff])
async def get_staff(current_user: dict = Depends(get_current_user)):
    staff_list = await db.staff.find({}, {"_id": 0}).to_list(1000)
    return staff_list


@api_router.get("/staff/salary-payments")
async def get_salary_payments(
    staff_id: Optional[str] = Query(None),
    current_user: dict = Depends(get_current_user)
):
    """Get salary payment history"""
    query = {}
    if staff_id:
        # When fetching for a specific staff, just filter by staffId
        query["staffId"] = staff_id
    else:
        # When fetching all, filter by userId
        query["userId"] = current_user['id']
    
    payments = await db.salary_payments.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    return payments


@api_router.get("/staff/{staff_id}", response_model=Staff)
async def get_staff_member(staff_id: str, current_user: dict = Depends(get_current_user)):
    staff = await db.staff.find_one({"id": staff_id}, {"_id": 0})
    if not staff:
        raise HTTPException(status_code=404, detail="Staff member not found")
    return staff


@api_router.post("/staff", response_model=Staff)
async def create_staff(data: StaffCreate, current_user: dict = Depends(get_current_user)):
    # Generate employee ID
    staff_count = await db.staff.count_documents({})
    employee_id = f"EMP{str(staff_count + 1).zfill(3)}"
    
    staff_dict = {
        "employeeId": employee_id,
        "name": data.name,
        "email": data.email,
        "phone": data.phone,
        "role": data.role,
        "monthlySalary": data.monthlySalary,
        "salaryDue": data.monthlySalary,
        "presentDays": 0,
        "totalDays": 31,
        "status": "Active",
        "todayStatus": True,
        "employmentStatus": "Active",
        "fatherOrHusbandName": data.fatherOrHusbandName,
        "motherName": data.motherName,
        "presentAddress": data.presentAddress,
        "bankName": data.bankName,
        "accountNumber": data.accountNumber,
        "ifscCode": data.ifscCode,
        "accountHolderName": data.accountHolderName or data.name,
    }
    
    # Hash password if provided
    if data.password:
        staff_dict["passwordHash"] = hash_password(data.password)
    
    staff = Staff(**staff_dict)
    staff_dict = staff.model_dump()
    staff_dict['created_at'] = staff_dict['created_at'].isoformat()
    
    await db.staff.insert_one(staff_dict)
    return staff


@api_router.put("/staff/{staff_id}", response_model=Staff)
async def update_staff(staff_id: str, data: StaffUpdate, current_user: dict = Depends(get_current_user)):
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.staff.find_one_and_update(
        {"id": staff_id},
        {"$set": update_data},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Staff member not found")
    
    return serialize_doc(result)


@api_router.delete("/staff/{staff_id}")
async def delete_staff(staff_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.staff.delete_one({"id": staff_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Staff member not found")
    return {"message": "Staff member deleted"}


@api_router.post("/staff/verify-password")
async def verify_staff_password(data: StaffPasswordVerify, current_user: dict = Depends(get_current_user)):
    """Verify staff password for editing profile"""
    staff = await db.staff.find_one({"id": data.staffId}, {"_id": 0})
    if not staff:
        raise HTTPException(status_code=404, detail="Staff member not found")
    
    # Check if staff has a password set
    if not staff.get("passwordHash"):
        # Default password for backwards compatibility
        if data.password == "admin123":
            return {"verified": True, "message": "Password verified"}
        raise HTTPException(status_code=401, detail="Invalid password")
    
    if verify_password(data.password, staff["passwordHash"]):
        return {"verified": True, "message": "Password verified"}
    
    raise HTTPException(status_code=401, detail="Invalid password")


# ==================== HALL ENDPOINTS ====================

@api_router.get("/halls", response_model=List[Hall])
async def get_halls(current_user: dict = Depends(get_current_user)):
    """Get all halls"""
    halls = await db.halls.find({}, {"_id": 0}).to_list(100)
    return halls


@api_router.get("/halls/{hall_id}", response_model=Hall)
async def get_hall(hall_id: str, current_user: dict = Depends(get_current_user)):
    """Get a specific hall"""
    hall = await db.halls.find_one({"id": hall_id}, {"_id": 0})
    if not hall:
        raise HTTPException(status_code=404, detail="Hall not found")
    return hall


@api_router.post("/halls", response_model=Hall)
async def create_hall(data: HallCreate, current_user: dict = Depends(get_current_user)):
    """Create a new hall and generate its seats"""
    hall = Hall(**data.model_dump())
    hall_dict = hall.model_dump()
    hall_dict['created_at'] = hall_dict['created_at'].isoformat()
    
    await db.halls.insert_one(hall_dict)
    
    # Generate seats for this hall
    if data.totalSeats > 0:
        seats_to_create = []
        for i in range(1, data.totalSeats + 1):
            seat_id = f"{data.name[:1].upper()}-{i:02d}"
            seat = {
                "id": str(uuid.uuid4()),
                "seatId": seat_id,
                "room": data.name,
                "floor": data.floor,
                "hallId": hall.id,
                "status": "available",
                "assignedTo": None,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            seats_to_create.append(seat)
        
        if seats_to_create:
            await db.seats.insert_many(seats_to_create)
    
    return hall


@api_router.put("/halls/{hall_id}", response_model=Hall)
async def update_hall(hall_id: str, data: HallUpdate, current_user: dict = Depends(get_current_user)):
    """Update a hall"""
    # Get current hall
    current_hall = await db.halls.find_one({"id": hall_id}, {"_id": 0})
    if not current_hall:
        raise HTTPException(status_code=404, detail="Hall not found")
    
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    # If totalSeats changed, we need to adjust seats
    old_total = current_hall.get('totalSeats', 0)
    new_total = update_data.get('totalSeats', old_total)
    hall_name = update_data.get('name', current_hall['name'])
    hall_floor = update_data.get('floor', current_hall['floor'])
    
    result = await db.halls.find_one_and_update(
        {"id": hall_id},
        {"$set": update_data},
        return_document=True
    )
    
    # Update seats if name or floor changed
    if 'name' in update_data or 'floor' in update_data:
        await db.seats.update_many(
            {"hallId": hall_id},
            {"$set": {"room": hall_name, "floor": hall_floor}}
        )
    
    # If totalSeats increased, add new seats
    if new_total > old_total:
        seats_to_create = []
        for i in range(old_total + 1, new_total + 1):
            seat_id = f"{hall_name[:1].upper()}-{i:02d}"
            seat = {
                "id": str(uuid.uuid4()),
                "seatId": seat_id,
                "room": hall_name,
                "floor": hall_floor,
                "hallId": hall_id,
                "status": "available",
                "assignedTo": None,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            seats_to_create.append(seat)
        
        if seats_to_create:
            await db.seats.insert_many(seats_to_create)
    
    # If totalSeats decreased, remove extra seats (only available ones)
    elif new_total < old_total:
        # Get all available seats for this hall, sorted by seatId descending
        available_seats = await db.seats.find(
            {"hallId": hall_id, "status": "available"}
        ).sort("seatId", -1).to_list(1000)
        
        seats_to_remove = old_total - new_total
        removed = 0
        for seat in available_seats:
            if removed >= seats_to_remove:
                break
            await db.seats.delete_one({"id": seat["id"]})
            removed += 1
    
    return serialize_doc(result)


@api_router.delete("/halls/{hall_id}")
async def delete_hall(hall_id: str, current_user: dict = Depends(get_current_user)):
    """Delete a hall and all its seats"""
    # Check if hall exists
    hall = await db.halls.find_one({"id": hall_id})
    if not hall:
        raise HTTPException(status_code=404, detail="Hall not found")
    
    # Check if any seats are occupied
    occupied_seats = await db.seats.count_documents({"hallId": hall_id, "status": "occupied"})
    if occupied_seats > 0:
        raise HTTPException(
            status_code=400, 
            detail=f"Cannot delete hall with {occupied_seats} occupied seats. Please reassign students first."
        )
    
    # Delete all seats for this hall
    await db.seats.delete_many({"hallId": hall_id})
    
    # Delete the hall
    await db.halls.delete_one({"id": hall_id})
    
    return {"message": "Hall and all its seats deleted successfully"}


@api_router.post("/halls/{hall_id}/floor-plan")
async def upload_hall_floor_plan(
    hall_id: str,
    file: UploadFile = File(...),
    gridRows: int = Form(None),
    gridCols: int = Form(None),
    current_user: dict = Depends(get_current_user)
):
    """Upload floor plan image for a hall"""
    # Check if hall exists
    hall = await db.halls.find_one({"id": hall_id})
    if not hall:
        raise HTTPException(status_code=404, detail="Hall not found")
    
    # Validate file type
    allowed_types = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Only image files (JPEG, PNG, WebP, GIF) are allowed")
    
    # Create uploads directory for floor plans
    upload_dir = UPLOAD_DIR / "floor_plans"
    upload_dir.mkdir(parents=True, exist_ok=True)
    
    # Generate unique filename
    ext = file.filename.split('.')[-1] if '.' in file.filename else 'jpg'
    unique_filename = f"floor_plan_{hall_id}_{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}.{ext}"
    file_path = upload_dir / unique_filename
    
    # Save file
    content = await file.read()
    with open(file_path, 'wb') as f:
        f.write(content)
    
    # Generate URL - use /api/uploads/ for external access through nginx
    file_url = f"/api/uploads/floor_plans/{unique_filename}"
    
    # Update hall with floor plan image and grid config
    update_data = {"floorPlanImage": file_url}
    if gridRows is not None:
        update_data["gridRows"] = gridRows
    if gridCols is not None:
        update_data["gridCols"] = gridCols
    
    await db.halls.update_one(
        {"id": hall_id},
        {"$set": update_data}
    )
    
    # Return updated hall
    updated_hall = await db.halls.find_one({"id": hall_id}, {"_id": 0})
    return updated_hall


@api_router.delete("/halls/{hall_id}/floor-plan")
async def delete_hall_floor_plan(hall_id: str, current_user: dict = Depends(get_current_user)):
    """Delete floor plan image for a hall"""
    hall = await db.halls.find_one({"id": hall_id})
    if not hall:
        raise HTTPException(status_code=404, detail="Hall not found")
    
    # Delete the file if it exists
    if hall.get("floorPlanImage"):
        # Remove /api prefix if present for file path
        file_path_str = hall["floorPlanImage"].replace('/api/uploads/', '/uploads/').lstrip('/')
        file_path = ROOT_DIR / file_path_str
        if file_path.exists():
            file_path.unlink()
    
    # Update hall to remove floor plan
    await db.halls.update_one(
        {"id": hall_id},
        {"$set": {"floorPlanImage": None, "gridRows": None, "gridCols": None}}
    )
    
    return {"message": "Floor plan deleted successfully"}


@api_router.get("/halls/{hall_id}/seats", response_model=List[Seat])
async def get_hall_seats(hall_id: str, current_user: dict = Depends(get_current_user)):
    """Get all seats for a specific hall"""
    seats = await db.seats.find({"hallId": hall_id}, {"_id": 0}).to_list(1000)
    return seats


# ==================== SEAT ENDPOINTS ====================

@api_router.get("/seats", response_model=List[Seat])
async def get_seats(status: Optional[str] = None, hallId: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {}
    if status:
        query['status'] = status
    if hallId:
        query['hallId'] = hallId
    
    seats = await db.seats.find(query, {"_id": 0}).to_list(1000)
    return seats


@api_router.post("/seats/sync")
async def sync_seats_with_assignments(current_user: dict = Depends(get_current_user)):
    """
    Synchronize seats collection with seat_assignments.
    Updates seat status based on active assignments.
    """
    try:
        await _auto_sync_seats()
        
        return {
            "message": "Seats synchronized successfully",
            "synced": True
        }
    except Exception as e:
        logger.error(f"Failed to sync seats: {e}")
        raise HTTPException(status_code=500, detail=str(e))


async def _auto_sync_seats():
    """
    Internal helper function for automatic seat synchronization.
    Called after approvals to ensure data consistency.
    """
    # Get all active seat assignments
    active_assignments = await db.seat_assignments.find(
        {"status": "active"}, {"_id": 0, "seatId": 1, "studentId": 1}
    ).to_list(1000)
    
    # Group by seatId
    seat_student_map = {}
    for assignment in active_assignments:
        seat_id = assignment.get("seatId")
        if seat_id and seat_id != "TBD":
            seat_student_map[seat_id] = assignment.get("studentId")
    
    # Get all seats
    all_seats = await db.seats.find({}, {"_id": 0, "seatId": 1, "id": 1, "status": 1}).to_list(1000)
    seat_ids = {s.get("seatId") for s in all_seats}
    
    # Batch update operations for efficiency
    bulk_updates = []
    
    # Update existing seats
    for seat in all_seats:
        seat_id = seat.get("seatId")
        if seat_id in seat_student_map:
            # Seat has active assignment - mark as occupied
            bulk_updates.append({
                "filter": {"seatId": seat_id},
                "update": {"$set": {"status": "occupied", "assignedTo": seat_student_map[seat_id]}}
            })
        elif seat.get("status") == "occupied":
            # No active assignment - mark as available
            bulk_updates.append({
                "filter": {"seatId": seat_id},
                "update": {"$set": {"status": "available", "assignedTo": None}}
            })
    
    # Execute bulk updates
    for op in bulk_updates:
        await db.seats.update_one(op["filter"], op["update"])
    
    # Create seats for assignments that don't have a seat record
    for seat_id, student_id in seat_student_map.items():
        if seat_id not in seat_ids:
            default_hall = await db.halls.find_one({}, {"_id": 0, "id": 1})
            hall_id = default_hall.get("id") if default_hall else None
            
            new_seat = {
                "id": str(uuid.uuid4()),
                "seatId": seat_id,
                "hallId": hall_id,
                "status": "occupied",
                "assignedTo": student_id,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.seats.insert_one(new_seat)
    
    # Invalidate cache
    seat_cache.invalidate()
    dashboard_cache.invalidate()


@api_router.post("/seats/cleanup-duplicates")
async def cleanup_duplicate_seats():
    """
    Remove duplicate seats, keeping the one with status 'occupied' or the first one.
    """
    try:
        all_seats = await db.seats.find({}, {"_id": 0}).to_list(1000)
        
        # Group by seatId
        seat_groups = {}
        for seat in all_seats:
            seat_id = seat.get("seatId")
            if seat_id not in seat_groups:
                seat_groups[seat_id] = []
            seat_groups[seat_id].append(seat)
        
        removed_count = 0
        for seat_id, seats in seat_groups.items():
            if len(seats) > 1:
                # Keep the occupied one or the first one
                keep = None
                for s in seats:
                    if s.get("status") == "occupied":
                        keep = s
                        break
                if not keep:
                    keep = seats[0]
                
                # Remove all others
                for s in seats:
                    if s.get("id") != keep.get("id"):
                        await db.seats.delete_one({"id": s.get("id")})
                        removed_count += 1
        
        seat_cache.invalidate()
        
        return {
            "message": "Duplicate seats cleaned up",
            "removed": removed_count
        }
    except Exception as e:
        logger.error(f"Failed to cleanup duplicates: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@api_router.get("/seats/recommendations")
async def get_seat_recommendations(
    preferred_slot: Optional[str] = Query(None, description="Preferred time slot: morning, afternoon, evening, night, flexible"),
    preferred_start_time: Optional[str] = Query(None, description="Preferred start time (HH:MM)"),
    preferred_end_time: Optional[str] = Query(None, description="Preferred end time (HH:MM)"),
    hall_id: Optional[str] = Query(None, description="Filter by specific hall")
):
    """
    Get seat recommendations based on student's study time preferences.
    Returns seats sorted by compatibility with the student's preferred schedule.
    """
    
    # Map preferred slot to standard time slots
    slot_mapping = {
        "morning": "Morning (6AM-2PM)",
        "afternoon": "Evening (2PM-10PM)",  # Afternoon maps to evening slot
        "evening": "Evening (2PM-10PM)",
        "night": "Evening (2PM-10PM)",  # Night students prefer evening slot
        "flexible": None  # Flexible means any slot works
    }
    
    # Get all seats, optionally filtered by hall
    seat_query = {}
    if hall_id:
        seat_query["hallId"] = hall_id
    
    all_seats = await db.seats.find(seat_query, {"_id": 0}).to_list(1000)
    
    # Get all active seat assignments
    all_assignments = await db.seat_assignments.find({"status": "active"}, {"_id": 0}).to_list(5000)
    
    # Build a map of seat assignments by seatId
    assignments_by_seat = {}
    for assignment in all_assignments:
        seat_id = assignment.get("seatId")
        if seat_id not in assignments_by_seat:
            assignments_by_seat[seat_id] = []
        assignments_by_seat[seat_id].append(assignment.get("timeSlot"))
    
    # Determine which standard slot to recommend
    target_slot = slot_mapping.get(preferred_slot) if preferred_slot else None
    
    # Categorize seats
    perfect_matches = []  # Completely available or has the exact slot free
    partial_matches = []  # Has some availability
    unavailable = []  # Fully occupied
    
    for seat in all_seats:
        seat_id = seat.get("seatId")
        seat_status = seat.get("status", "available")
        occupied_slots = assignments_by_seat.get(seat_id, [])
        
        # Determine available slots for this seat
        available_slots = []
        if "Full Day" not in occupied_slots:
            for slot in STANDARD_TIME_SLOTS:
                if slot not in occupied_slots:
                    # For Full Day, only available if no other slots are taken
                    if slot == "Full Day" and len(occupied_slots) == 0:
                        available_slots.append(slot)
                    elif slot != "Full Day":
                        available_slots.append(slot)
        
        seat_info = {
            "id": seat.get("id"),
            "seatId": seat_id,
            "room": seat.get("room"),
            "floor": seat.get("floor"),
            "hallId": seat.get("hallId"),
            "status": seat_status,
            "availableSlots": available_slots,
            "occupiedSlots": occupied_slots,
            "matchScore": 0,
            "matchReason": ""
        }
        
        # Calculate match score
        if len(available_slots) == 0:
            seat_info["matchReason"] = "Fully occupied"
            unavailable.append(seat_info)
        elif target_slot is None:  # Flexible preference
            if len(available_slots) == 3 or "Full Day" in available_slots:
                seat_info["matchScore"] = 100
                seat_info["matchReason"] = "Fully available - perfect for flexible schedule"
                perfect_matches.append(seat_info)
            elif len(available_slots) >= 1:
                seat_info["matchScore"] = 50 + (len(available_slots) * 15)
                seat_info["matchReason"] = f"{len(available_slots)} slot(s) available"
                partial_matches.append(seat_info)
        elif target_slot in available_slots:
            seat_info["matchScore"] = 100
            seat_info["matchReason"] = f"Perfect match - {target_slot} available"
            perfect_matches.append(seat_info)
        elif "Full Day" in available_slots:
            seat_info["matchScore"] = 90
            seat_info["matchReason"] = "Full Day available - covers your preferred time"
            perfect_matches.append(seat_info)
        elif len(available_slots) > 0:
            seat_info["matchScore"] = 30
            seat_info["matchReason"] = f"Alternative slots available: {', '.join(available_slots)}"
            partial_matches.append(seat_info)
        else:
            seat_info["matchReason"] = "No matching slots"
            unavailable.append(seat_info)
    
    # Sort by match score (highest first), then by seatId
    perfect_matches.sort(key=lambda x: (-x["matchScore"], x["seatId"]))
    partial_matches.sort(key=lambda x: (-x["matchScore"], x["seatId"]))
    
    # Limit results
    recommended = perfect_matches[:10]
    alternatives = partial_matches[:5]
    
    return {
        "preferredSlot": preferred_slot,
        "targetSlot": target_slot,
        "recommended": recommended,
        "alternatives": alternatives,
        "totalAvailable": len(perfect_matches) + len(partial_matches),
        "totalUnavailable": len(unavailable)
    }


@api_router.get("/seats/{seat_id}", response_model=Seat)
async def get_seat(seat_id: str, current_user: dict = Depends(get_current_user)):
    seat = await db.seats.find_one({"id": seat_id}, {"_id": 0})
    if not seat:
        raise HTTPException(status_code=404, detail="Seat not found")
    return seat


@api_router.post("/seats", response_model=Seat)
async def create_seat(data: SeatCreate, current_user: dict = Depends(get_current_user)):
    seat = Seat(**data.model_dump())
    seat_dict = seat.model_dump()
    seat_dict['created_at'] = seat_dict['created_at'].isoformat()
    
    await db.seats.insert_one(seat_dict)
    return seat


@api_router.put("/seats/{seat_id}", response_model=Seat)
async def update_seat(seat_id: str, data: SeatUpdate, current_user: dict = Depends(get_current_user)):
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.seats.find_one_and_update(
        {"id": seat_id},
        {"$set": update_data},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Seat not found")
    
    return serialize_doc(result)


@api_router.delete("/seats/{seat_id}")
async def delete_seat(seat_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.seats.delete_one({"id": seat_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Seat not found")
    return {"message": "Seat deleted"}


# ==================== SEAT HISTORY ENDPOINTS ====================

@api_router.post("/seat-history", response_model=SeatHistory)
async def create_seat_history(data: SeatHistoryCreate, current_user: dict = Depends(get_current_user)):
    """Log a seat history entry"""
    history = SeatHistory(**data.model_dump())
    history_dict = history.model_dump()
    history_dict['timestamp'] = history_dict['timestamp'].isoformat()
    
    await db.seat_history.insert_one(history_dict)
    return history


@api_router.get("/seat-history")
async def get_seat_history(
    seat_id: Optional[str] = None,
    seat_db_id: Optional[str] = None,
    student_id: Optional[str] = None,
    action: Optional[str] = None,
    limit: int = Query(50, le=200),
    current_user: dict = Depends(get_current_user)
):
    """Get seat history entries with optional filters"""
    query = {}
    if seat_id:
        query['seatId'] = seat_id
    if seat_db_id:
        query['seatDbId'] = seat_db_id
    if student_id:
        query['$or'] = [{'studentId': student_id}, {'previousStudentId': student_id}]
    if action:
        query['action'] = action
    
    history = await db.seat_history.find(query, {"_id": 0}).sort("timestamp", -1).to_list(limit)
    
    # Format response
    formatted = []
    for h in history:
        formatted.append({
            "id": h.get("id"),
            "seatId": h.get("seatId"),
            "action": h.get("action"),
            "studentName": h.get("studentName"),
            "studentRollNo": h.get("studentRollNo"),
            "previousStudentName": h.get("previousStudentName"),
            "timeSlot": h.get("timeSlot"),
            "notes": h.get("notes"),
            "performedBy": h.get("performedBy", "Admin"),
            "timestamp": h.get("timestamp")
        })
    
    return formatted


@api_router.get("/seat-history/seat/{seat_id}")
async def get_seat_history_by_seat(seat_id: str, limit: int = Query(20, le=100)):
    """Get history for a specific seat"""
    history = await db.seat_history.find(
        {"seatId": seat_id}, 
        {"_id": 0}
    ).sort("timestamp", -1).to_list(limit)
    
    formatted = []
    for h in history:
        formatted.append({
            "id": h.get("id"),
            "seatId": h.get("seatId"),
            "action": h.get("action"),
            "studentName": h.get("studentName"),
            "studentRollNo": h.get("studentRollNo"),
            "previousStudentName": h.get("previousStudentName"),
            "timeSlot": h.get("timeSlot"),
            "notes": h.get("notes"),
            "performedBy": h.get("performedBy", "Admin"),
            "timestamp": h.get("timestamp")
        })
    
    return formatted


@api_router.get("/seat-history/student/{student_id}")
async def get_seat_history_by_student(student_id: str, limit: int = Query(20, le=100)):
    """Get seat history for a specific student"""
    history = await db.seat_history.find(
        {"$or": [{"studentId": student_id}, {"previousStudentId": student_id}]},
        {"_id": 0}
    ).sort("timestamp", -1).to_list(limit)
    
    formatted = []
    for h in history:
        formatted.append({
            "id": h.get("id"),
            "seatId": h.get("seatId"),
            "action": h.get("action"),
            "studentName": h.get("studentName"),
            "studentRollNo": h.get("studentRollNo"),
            "previousStudentName": h.get("previousStudentName"),
            "timeSlot": h.get("timeSlot"),
            "notes": h.get("notes"),
            "performedBy": h.get("performedBy", "Admin"),
            "timestamp": h.get("timestamp")
        })
    
    return formatted


# ==================== SEAT ASSIGNMENT ENDPOINTS ====================

# Define standard time slots
STANDARD_TIME_SLOTS = [
    "Morning (6AM-2PM)",
    "Evening (2PM-10PM)",
    "Full Day"
]

@api_router.get("/seat-assignments")
async def get_seat_assignments(
    seat_id: Optional[str] = None,
    seat_db_id: Optional[str] = None,
    student_id: Optional[str] = None,
    time_slot: Optional[str] = None,
    status: str = "active",
    current_user: dict = Depends(get_current_user)
):
    """Get seat assignments with optional filters"""
    query = {"status": status}
    if seat_id:
        query['seatId'] = seat_id
    if seat_db_id:
        query['seatDbId'] = seat_db_id
    if student_id:
        query['studentId'] = student_id
    if time_slot:
        query['timeSlot'] = time_slot
    
    assignments = await db.seat_assignments.find(query, {"_id": 0}).to_list(1000)
    return assignments


@api_router.get("/seat-assignments/seat/{seat_id}")
async def get_seat_assignments_by_seat(seat_id: str, current_user: dict = Depends(get_current_user)):
    """Get all active assignments for a specific seat"""
    assignments = await db.seat_assignments.find(
        {"seatId": seat_id, "status": "active"},
        {"_id": 0}
    ).to_list(100)
    return assignments


@api_router.get("/seat-assignments/available-slots/{seat_id}")
async def get_available_slots_for_seat(seat_id: str, current_user: dict = Depends(get_current_user)):
    """Get available time slots for a specific seat"""
    # Get existing active assignments for this seat
    existing = await db.seat_assignments.find(
        {"seatId": seat_id, "status": "active"},
        {"_id": 0}
    ).to_list(100)
    
    occupied_slots = [a.get('timeSlot') for a in existing]
    
    # Determine available slots
    available_slots = []
    for slot in STANDARD_TIME_SLOTS:
        if slot not in occupied_slots:
            # For Full Day, check if any partial slots are taken
            if slot == "Full Day" and (occupied_slots):
                continue
            available_slots.append(slot)
    
    # If Full Day is taken, no partial slots available
    if "Full Day" in occupied_slots:
        available_slots = []
    
    return {
        "seatId": seat_id,
        "availableSlots": available_slots,
        "occupiedSlots": occupied_slots,
        "assignments": existing
    }


@api_router.post("/seat-assignments", response_model=SeatAssignment)
async def create_seat_assignment(data: SeatAssignmentCreate, current_user: dict = Depends(get_current_user)):
    """Create a new seat assignment for a specific time slot"""
    # Check if slot is already taken
    existing = await db.seat_assignments.find_one({
        "seatId": data.seatId,
        "timeSlot": data.timeSlot,
        "status": "active"
    })
    
    if existing:
        raise HTTPException(
            status_code=400, 
            detail=f"Time slot '{data.timeSlot}' is already assigned for seat {data.seatId}"
        )
    
    # If assigning Full Day, check no partial slots exist
    if data.timeSlot == "Full Day":
        partial_exists = await db.seat_assignments.find_one({
            "seatId": data.seatId,
            "status": "active"
        })
        if partial_exists:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot assign Full Day - seat {data.seatId} has existing time slot assignments"
            )
    
    # If assigning partial slot, check Full Day isn't assigned
    if data.timeSlot != "Full Day":
        full_day_exists = await db.seat_assignments.find_one({
            "seatId": data.seatId,
            "timeSlot": "Full Day",
            "status": "active"
        })
        if full_day_exists:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot assign partial slot - seat {data.seatId} is assigned for Full Day"
            )
    
    assignment = SeatAssignment(**data.model_dump())
    assignment_dict = assignment.model_dump()
    assignment_dict['created_at'] = assignment_dict['created_at'].isoformat()
    
    await db.seat_assignments.insert_one(assignment_dict)
    
    # Update student's seat info
    await db.students.update_one(
        {"id": data.studentId},
        {"$set": {"seatNo": data.seatId, "timeSlot": data.timeSlot}}
    )
    
    # Update seat status based on assignments
    await update_seat_status(data.seatDbId)
    
    return assignment


@api_router.put("/seat-assignments/{assignment_id}")
async def update_seat_assignment(assignment_id: str, data: SeatAssignmentUpdate):
    """Update a seat assignment"""
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.seat_assignments.find_one_and_update(
        {"id": assignment_id},
        {"$set": update_data},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Assignment not found")
    
    # Update seat status
    await update_seat_status(result.get('seatDbId'))
    
    return serialize_doc(result)


@api_router.delete("/seat-assignments/{assignment_id}")
async def delete_seat_assignment(assignment_id: str):
    """Cancel/delete a seat assignment"""
    assignment = await db.seat_assignments.find_one({"id": assignment_id})
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")
    
    # Mark as cancelled instead of deleting
    await db.seat_assignments.update_one(
        {"id": assignment_id},
        {"$set": {"status": "cancelled"}}
    )
    
    # Update student's seat info
    await db.students.update_one(
        {"id": assignment.get('studentId')},
        {"$set": {"seatNo": "TBD", "timeSlot": ""}}
    )
    
    # Update seat status
    await update_seat_status(assignment.get('seatDbId'))
    
    return {"message": "Assignment cancelled successfully"}


async def update_seat_status(seat_db_id: str):
    """Update seat status based on active assignments"""
    if not seat_db_id:
        return
        
    active_count = await db.seat_assignments.count_documents({
        "seatDbId": seat_db_id,
        "status": "active"
    })
    
    if active_count == 0:
        status = "available"
        assigned_to = None
    elif active_count >= 2 or await db.seat_assignments.find_one({"seatDbId": seat_db_id, "timeSlot": "Full Day", "status": "active"}):
        status = "occupied"
        # Get first assignment for assignedTo field
        first = await db.seat_assignments.find_one({"seatDbId": seat_db_id, "status": "active"})
        assigned_to = first.get('studentId') if first else None
    else:
        status = "reserved"  # Partially occupied
        first = await db.seat_assignments.find_one({"seatDbId": seat_db_id, "status": "active"})
        assigned_to = first.get('studentId') if first else None
    
    await db.seats.update_one(
        {"id": seat_db_id},
        {"$set": {"status": status, "assignedTo": assigned_to}}
    )


# ==================== PAYMENT ENDPOINTS ====================

@api_router.get("/payments", response_model=List[Payment])
async def get_payments(
    student_id: Optional[str] = Query(None),
    status: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if student_id:
        query['studentId'] = student_id
    if status:
        query['status'] = status
    
    payments = await db.payments.find(query, {"_id": 0}).to_list(1000)
    
    # Normalize legacy payment records
    normalized_payments = []
    for p in payments:
        # Handle missing/legacy fields
        if 'amountPaid' not in p and 'amount' in p:
            p['amountPaid'] = p['amount']
        if 'receiptNo' not in p and 'receiptNumber' in p:
            p['receiptNo'] = p['receiptNumber']
        if 'receiptDate' not in p and 'paymentDate' in p:
            p['receiptDate'] = p['paymentDate']
        # Fix status - convert "Completed" to "Paid"
        if p.get('status') == 'Completed':
            p['status'] = 'Paid'
        # Ensure required fields exist with defaults
        p.setdefault('amountPaid', 0)
        p.setdefault('receiptNo', '')
        p.setdefault('receiptDate', '')
        p.setdefault('month', '')
        p.setdefault('paymentMode', 'Cash')
        normalized_payments.append(p)
    
    return normalized_payments


@api_router.post("/payments", response_model=Payment)
async def create_payment(data: PaymentCreate, current_user: dict = Depends(get_current_user)):
    payment = Payment(**data.model_dump())
    payment_dict = payment.model_dump()
    payment_dict['created_at'] = payment_dict['created_at'].isoformat()
    
    await db.payments.insert_one(payment_dict)
    
    # Update student's amount paid and fee status
    # Try to find student by rollNo first, then by id
    student = await db.students.find_one({"rollNo": data.studentId})
    if not student:
        student = await db.students.find_one({"id": data.studentId})
    
    if student:
        new_amount_paid = (student.get('amountPaid', 0) or 0) + data.amountPaid
        current_fee_due = student.get('feeDue', 0) or 0
        new_fee_due = max(0, current_fee_due - data.amountPaid)
        
        # Determine fee status
        if new_fee_due <= 0:
            fee_status = 'Paid'
        elif new_amount_paid > 0:
            fee_status = 'Partial'
        else:
            fee_status = 'Pending'
        
        await db.students.update_one(
            {"_id": student["_id"]},
            {
                "$set": {
                    "amountPaid": new_amount_paid,
                    "feeDue": new_fee_due,
                    "feesStatus": fee_status,
                    "timeSlot": data.timeSlot if data.timeSlot else student.get('timeSlot'),
                }
            }
        )
    
    return payment


@api_router.put("/payments/{payment_id}")
async def update_payment(payment_id: str, data: PaymentUpdate, current_user: dict = Depends(get_current_user)):
    """Update an existing payment/invoice"""
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.payments.find_one_and_update(
        {"id": payment_id},
        {"$set": update_data},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Payment not found")
    
    return serialize_doc(result)


@api_router.delete("/payments/{payment_id}")
async def delete_payment(payment_id: str, current_user: dict = Depends(get_current_user)):
    """Delete a payment/invoice"""
    result = await db.payments.delete_one({"id": payment_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Payment not found")
    return {"message": "Payment deleted successfully"}


# ==================== EXPENSE ENDPOINTS ====================

@api_router.get("/expenses", response_model=List[Expense])
async def get_expenses(current_user: dict = Depends(get_current_user)):
    expenses = await db.expenses.find({}, {"_id": 0}).to_list(1000)
    return expenses


@api_router.post("/expenses", response_model=Expense)
async def create_expense(data: ExpenseCreate, current_user: dict = Depends(get_current_user)):
    expense = Expense(**data.model_dump())
    expense_dict = expense.model_dump()
    expense_dict['created_at'] = expense_dict['created_at'].isoformat()
    
    await db.expenses.insert_one(expense_dict)
    return expense


@api_router.put("/expenses/{expense_id}", response_model=Expense)
async def update_expense(expense_id: str, data: ExpenseUpdate, current_user: dict = Depends(get_current_user)):
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.expenses.find_one_and_update(
        {"id": expense_id},
        {"$set": update_data},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Expense not found")
    
    return serialize_doc(result)


@api_router.get("/expenses/trend")
async def get_expense_trend(current_user: dict = Depends(get_current_user)):
    """Get expense trend data for the last 6 months"""
    from datetime import datetime, timedelta
    from dateutil.relativedelta import relativedelta
    
    now = get_today()
    trend_data = []
    
    # Get data for last 6 months
    for i in range(5, -1, -1):
        month_date = now - relativedelta(months=i)
        month_name = month_date.strftime("%b")
        month_year = month_date.strftime("%Y-%m")
        
        # Get all expenses for this month
        # Expenses have date field in format "YYYY-MM-DD" or created_at
        month_expenses = await db.expenses.find({
            "$or": [
                {"date": {"$regex": f"^{month_year}"}},
                {"created_at": {"$regex": f"^{month_year}"}}
            ]
        }).to_list(1000)
        
        # Calculate totals
        total_amount = sum(exp.get('amount', 0) for exp in month_expenses)
        
        # Utilities = electricity + wifi expenses
        utilities_amount = sum(
            exp.get('amount', 0) for exp in month_expenses 
            if exp.get('category', '').lower() in ['electricity', 'wifi', 'internet', 'utilities', 'utility']
        )
        
        # Also get salary disbursements for this month from payments/staff
        salary_payments = await db.staff.find({}).to_list(1000)
        # Check if any salary was paid this month - simplified: add pending salaries to current month only
        if i == 0:  # Current month
            total_salary_due = sum(s.get('salaryDue', 0) for s in salary_payments)
            total_amount += total_salary_due
        
        trend_data.append({
            "month": month_name,
            "amount": total_amount,
            "expenses": utilities_amount
        })
    
    return trend_data


# ==================== REMINDER ENDPOINTS ====================

@api_router.get("/reminders", response_model=List[Reminder])
async def get_reminders(
    type: Optional[str] = None,
    status: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if type:
        query['type'] = type
    if status:
        query['status'] = status
    
    reminders = await db.reminders.find(query, {"_id": 0}).to_list(1000)
    return reminders


@api_router.post("/reminders", response_model=Reminder)
async def create_reminder(data: ReminderCreate, current_user: dict = Depends(get_current_user)):
    reminder = Reminder(**data.model_dump())
    reminder_dict = reminder.model_dump()
    reminder_dict['created_at'] = reminder_dict['created_at'].isoformat()
    
    await db.reminders.insert_one(reminder_dict)
    return reminder


@api_router.put("/reminders/{reminder_id}", response_model=Reminder)
async def update_reminder(reminder_id: str, data: ReminderUpdate, current_user: dict = Depends(get_current_user)):
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.reminders.find_one_and_update(
        {"id": reminder_id},
        {"$set": update_data},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Reminder not found")
    
    return serialize_doc(result)


@api_router.patch("/reminders/{reminder_id}/status")
async def update_reminder_status(reminder_id: str, status: str = Query(...), current_user: dict = Depends(get_current_user)):
    """Update reminder status (approve, reject, complete, reset to pending, processing)"""
    valid_statuses = ['Pending', 'Completed', 'Cancelled', 'Approved', 'Rejected', 'Processing']
    if status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {valid_statuses}")
    
    result = await db.reminders.find_one_and_update(
        {"id": reminder_id},
        {"$set": {"status": status}},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Reminder not found")
    
    return serialize_doc(result)


@api_router.post("/reminders/{reminder_id}/approve-time-change")
async def approve_time_slot_change(reminder_id: str, current_user: dict = Depends(get_current_user)):
    """
    Approve a change time slot request and automatically update the student's time slot.
    """
    # Get the reminder
    reminder = await db.reminders.find_one({"id": reminder_id})
    if not reminder:
        raise HTTPException(status_code=404, detail="Reminder not found")
    
    if reminder.get("type") != "change_time":
        raise HTTPException(status_code=400, detail="This reminder is not a time slot change request")
    
    # Get the student by studentDbId or studentId
    student_db_id = reminder.get("studentDbId")
    student_roll_no = reminder.get("studentId")
    
    student = None
    if student_db_id:
        student = await db.students.find_one({"id": student_db_id})
    if not student and student_roll_no:
        student = await db.students.find_one({"rollNo": student_roll_no})
    
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    # Get the requested slot info
    requested_slot = reminder.get("requestedSlot", "")
    requested_start_time = reminder.get("requestedStartTime", "")
    requested_end_time = reminder.get("requestedEndTime", "")
    old_time_slot = student.get("timeSlot")
    
    # Update the student's time slot
    update_data = {
        "timeSlot": requested_slot,
        "preferredTimeSlot": "flexible",  # Since they requested custom time
        "preferredStartTime": requested_start_time,
        "preferredEndTime": requested_end_time,
    }
    
    await db.students.update_one(
        {"id": student["id"]},
        {"$set": update_data}
    )
    
    # Update existing seat assignment with new time slot
    current_seat = student.get("seatNo")
    if current_seat and current_seat != "TBD":
        # Update existing active seat assignment
        await db.seat_assignments.update_many(
            {"studentId": student["id"], "status": "active"},
            {"$set": {"timeSlot": requested_slot}}
        )
        
        # Create seat history entry for time slot change
        seat_doc = await db.seats.find_one({"seatId": current_seat})
        history_entry = {
            "id": str(uuid.uuid4()),
            "seatId": current_seat,
            "seatDbId": seat_doc["id"] if seat_doc else None,
            "action": "time_slot_changed",
            "studentId": student["id"],
            "studentName": student.get("name"),
            "studentRollNo": student.get("rollNo"),
            "previousStudentId": None,
            "previousStudentName": None,
            "timeSlot": requested_slot,
            "notes": f"Time slot changed from {old_time_slot} to {requested_slot}",
            "performedBy": "Admin",
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
        await db.seat_history.insert_one(history_entry)
    
    # Update the reminder status to Approved
    await db.reminders.update_one(
        {"id": reminder_id},
        {"$set": {"status": "Approved", "approvedAt": datetime.now(timezone.utc).isoformat()}}
    )
    
    # Auto-sync seats to ensure data consistency
    await _auto_sync_seats()
    
    return {
        "message": "Time slot change approved",
        "studentId": student["id"],
        "studentName": student.get("name"),
        "previousTimeSlot": old_time_slot,
        "newTimeSlot": requested_slot,
        "startTime": requested_start_time,
        "endTime": requested_end_time
    }


@api_router.post("/reminders/{reminder_id}/reject-time-change")
async def reject_time_slot_change(reminder_id: str, reason: Optional[str] = Query(None)):
    """
    Reject a change time slot request.
    """
    # Get the reminder
    reminder = await db.reminders.find_one({"id": reminder_id})
    if not reminder:
        raise HTTPException(status_code=404, detail="Reminder not found")
    
    if reminder.get("type") != "change_time":
        raise HTTPException(status_code=400, detail="This reminder is not a time slot change request")
    
    # Update the reminder status to Rejected
    await db.reminders.update_one(
        {"id": reminder_id},
        {"$set": {
            "status": "Rejected", 
            "rejectedAt": datetime.now(timezone.utc).isoformat(),
            "rejectionReason": reason or "Request not approved by admin"
        }}
    )
    
    return {
        "message": "Time slot change request rejected",
        "reminderId": reminder_id,
        "reason": reason or "Request not approved by admin"
    }


@api_router.post("/reminders/{reminder_id}/approve-seat-change")
async def approve_seat_change(reminder_id: str, current_user: dict = Depends(get_current_user)):
    """
    Approve a seat change request. Validates that the requested seat is available.
    """
    # Get the reminder
    reminder = await db.reminders.find_one({"id": reminder_id})
    if not reminder:
        raise HTTPException(status_code=404, detail="Reminder not found")
    
    if reminder.get("type") != "change_seat":
        raise HTTPException(status_code=400, detail="This reminder is not a seat change request")
    
    desired_seat = reminder.get("desiredSeat")
    current_seat = reminder.get("currentSeat")
    
    if not desired_seat:
        raise HTTPException(status_code=400, detail="No desired seat specified in the request")
    
    # Check if the desired seat exists and is available
    seat = await db.seats.find_one({"seatId": desired_seat})
    if not seat:
        raise HTTPException(status_code=404, detail=f"Seat {desired_seat} not found")
    
    # Check seat availability - a seat is available if it's not occupied for the same time slot
    # or if it's completely available
    if seat.get("status") == "occupied":
        # Check if there's a student assigned to this seat
        existing_student = await db.students.find_one({
            "seatNo": desired_seat,
            "status": "Active"
        })
        if existing_student:
            raise HTTPException(
                status_code=400, 
                detail=f"Seat {desired_seat} is currently occupied by {existing_student.get('name')}. Cannot approve until seat is vacated."
            )
    
    # Get the student
    student_db_id = reminder.get("studentDbId")
    student_roll_no = reminder.get("studentId")
    
    student = None
    if student_db_id:
        student = await db.students.find_one({"id": student_db_id})
    if not student and student_roll_no:
        student = await db.students.find_one({"rollNo": student_roll_no})
    
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    # Update the student's seat
    old_seat = student.get("seatNo")
    time_slot = student.get("timeSlot") or reminder.get("currentSlot") or "Full Day"
    
    await db.students.update_one(
        {"id": student["id"]},
        {"$set": {"seatNo": desired_seat}}
    )
    
    # Update old seat assignment - mark as cancelled
    if old_seat:
        await db.seat_assignments.update_many(
            {"seatId": old_seat, "studentId": student["id"], "status": "active"},
            {"$set": {"status": "cancelled", "endDate": datetime.now(timezone.utc).strftime("%Y-%m-%d")}}
        )
        
        # Check if old seat has any other active assignments
        remaining_assignments = await db.seat_assignments.count_documents({
            "seatId": old_seat, "status": "active"
        })
        if remaining_assignments == 0:
            await db.seats.update_one(
                {"seatId": old_seat},
                {"$set": {"status": "available", "assignedTo": None}}
            )
    
    # Create new seat assignment
    new_seat_doc = await db.seats.find_one({"seatId": desired_seat})
    new_assignment = {
        "id": str(uuid.uuid4()),
        "seatId": desired_seat,
        "seatDbId": new_seat_doc["id"] if new_seat_doc else None,
        "studentId": student["id"],
        "studentName": student.get("name"),
        "studentRollNo": student.get("rollNo"),
        "timeSlot": time_slot,
        "startDate": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "endDate": None,
        "status": "active",
        "monthlyFee": student.get("monthlyFee", 0),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.seat_assignments.insert_one(new_assignment)
    
    # Update new seat status - use upsert to create if doesn't exist
    new_seat_doc = await db.seats.find_one({"seatId": desired_seat})
    if new_seat_doc:
        await db.seats.update_one(
            {"seatId": desired_seat},
            {"$set": {"status": "occupied", "assignedTo": student["id"]}}
        )
    else:
        # Create the seat if it doesn't exist
        default_hall = await db.halls.find_one({}, {"_id": 0, "id": 1})
        new_seat = {
            "id": str(uuid.uuid4()),
            "seatId": desired_seat,
            "hallId": default_hall.get("id") if default_hall else None,
            "status": "occupied",
            "assignedTo": student["id"],
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.seats.insert_one(new_seat)
        new_seat_doc = new_seat
    
    # Create seat history entry
    history_entry = {
        "id": str(uuid.uuid4()),
        "seatId": desired_seat,
        "seatDbId": new_seat_doc.get("id") if new_seat_doc else None,
        "action": "assigned",
        "studentId": student["id"],
        "studentName": student.get("name"),
        "studentRollNo": student.get("rollNo"),
        "previousStudentId": None,
        "previousStudentName": None,
        "timeSlot": time_slot,
        "notes": f"Seat change approved from {old_seat}",
        "performedBy": "Admin",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await db.seat_history.insert_one(history_entry)
    
    # Invalidate seat cache
    seat_cache.invalidate()
    
    # Update the reminder status to Approved
    await db.reminders.update_one(
        {"id": reminder_id},
        {"$set": {"status": "Approved", "approvedAt": datetime.now(timezone.utc).isoformat()}}
    )
    
    # Auto-sync seats to ensure data consistency
    await _auto_sync_seats()
    
    return {
        "message": "Seat change approved",
        "studentId": student["id"],
        "studentName": student.get("name"),
        "previousSeat": old_seat,
        "newSeat": desired_seat
    }


@api_router.post("/reminders/{reminder_id}/reject-seat-change")
async def reject_seat_change(reminder_id: str, reason: Optional[str] = Query(None), current_user: dict = Depends(get_current_user)):
    """
    Reject a seat change request.
    """
    reminder = await db.reminders.find_one({"id": reminder_id})
    if not reminder:
        raise HTTPException(status_code=404, detail="Reminder not found")
    
    if reminder.get("type") != "change_seat":
        raise HTTPException(status_code=400, detail="This reminder is not a seat change request")
    
    await db.reminders.update_one(
        {"id": reminder_id},
        {"$set": {
            "status": "Rejected", 
            "rejectedAt": datetime.now(timezone.utc).isoformat(),
            "rejectionReason": reason or "Request not approved by admin"
        }}
    )
    
    return {
        "message": "Seat change request rejected",
        "reminderId": reminder_id,
        "reason": reason or "Request not approved by admin"
    }


@api_router.post("/reminders/{reminder_id}/approve-waiting-list")
async def approve_waiting_list(reminder_id: str, current_user: dict = Depends(get_current_user)):
    """
    Approve a waiting list entry. Creates a student record and assigns the seat.
    """
    reminder = await db.reminders.find_one({"id": reminder_id})
    if not reminder:
        raise HTTPException(status_code=404, detail="Reminder not found")
    
    if reminder.get("type") != "waiting_list":
        raise HTTPException(status_code=400, detail="This reminder is not a waiting list entry")
    
    preferred_seat = reminder.get("preferredSeat") or reminder.get("desiredSeat")
    preferred_slot = reminder.get("preferredSlot") or "Full Day"
    student_name = reminder.get("studentName", "")
    phone = reminder.get("phone", "")
    
    # If a preferred seat was specified, check if it's available
    if preferred_seat:
        seat = await db.seats.find_one({"seatId": preferred_seat})
        if seat and seat.get("status") == "occupied":
            existing_student = await db.students.find_one({
                "seatNo": preferred_seat,
                "status": "Active"
            })
            if existing_student:
                raise HTTPException(
                    status_code=400, 
                    detail=f"Preferred seat {preferred_seat} is still occupied. Cannot approve until seat is available."
                )
    
    # Check if student already exists (by phone or name)
    existing_student = None
    if phone:
        existing_student = await db.students.find_one({"phone": phone})
    if not existing_student and student_name:
        existing_student = await db.students.find_one({"name": {"$regex": f"^{student_name}$", "$options": "i"}})
    
    student_id = None
    student_roll = None
    
    if existing_student:
        # Update existing student with seat assignment
        student_id = existing_student.get("id")
        student_roll = existing_student.get("rollNo")
        
        await db.students.update_one(
            {"id": student_id},
            {"$set": {
                "seatNo": preferred_seat or "TBD",
                "timeSlot": preferred_slot,
                "status": "Active"
            }}
        )
    else:
        # Create new student record
        student_count = await db.students.count_documents({})
        student_roll = f"STU-{datetime.now().year}-{str(student_count + 1).zfill(3)}"
        student_id = str(uuid.uuid4())
        
        new_student = {
            "id": student_id,
            "rollNo": student_roll,
            "name": student_name,
            "phone": phone,
            "email": reminder.get("email", ""),
            "seatNo": preferred_seat or "TBD",
            "timeSlot": preferred_slot,
            "monthlyFee": 0,
            "feeDue": 0,
            "amountPaid": 0,
            "feesStatus": "Pending",
            "status": "Active",
            "registrationDate": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.students.insert_one(new_student)
    
    # Create seat assignment if seat is specified
    if preferred_seat and preferred_seat != "TBD":
        seat_doc = await db.seats.find_one({"seatId": preferred_seat})
        
        # Create seat if it doesn't exist
        if not seat_doc:
            default_hall = await db.halls.find_one({}, {"_id": 0, "id": 1})
            seat_doc = {
                "id": str(uuid.uuid4()),
                "seatId": preferred_seat,
                "hallId": default_hall.get("id") if default_hall else None,
                "status": "occupied",
                "assignedTo": student_id,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.seats.insert_one(seat_doc)
        else:
            # Update existing seat
            await db.seats.update_one(
                {"seatId": preferred_seat},
                {"$set": {"status": "occupied", "assignedTo": student_id}}
            )
        
        # Create seat assignment
        new_assignment = {
            "id": str(uuid.uuid4()),
            "seatId": preferred_seat,
            "seatDbId": seat_doc.get("id"),
            "studentId": student_id,
            "studentName": student_name,
            "studentRollNo": student_roll,
            "timeSlot": preferred_slot,
            "startDate": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
            "endDate": None,
            "status": "active",
            "monthlyFee": 0,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.seat_assignments.insert_one(new_assignment)
        
        # Create seat history entry
        history_entry = {
            "id": str(uuid.uuid4()),
            "seatId": preferred_seat,
            "seatDbId": seat_doc.get("id"),
            "action": "assigned",
            "studentId": student_id,
            "studentName": student_name,
            "studentRollNo": student_roll,
            "previousStudentId": None,
            "previousStudentName": None,
            "timeSlot": preferred_slot,
            "notes": "Assigned from waiting list approval",
            "performedBy": "Admin",
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
        await db.seat_history.insert_one(history_entry)
        
        # Invalidate cache
        seat_cache.invalidate()
    
    # Update waitlist entry status if linked
    waitlist_entry_id = reminder.get("waitlistEntryId")
    if waitlist_entry_id:
        await db.waitlist.update_one(
            {"id": waitlist_entry_id},
            {"$set": {"status": "fulfilled"}}
        )
    
    # Update the reminder status to Approved
    await db.reminders.update_one(
        {"id": reminder_id},
        {"$set": {"status": "Approved", "approvedAt": datetime.now(timezone.utc).isoformat()}}
    )
    
    # Auto-sync seats to ensure data consistency
    await _auto_sync_seats()
    
    return {
        "message": "Waiting list entry approved and student registered.",
        "reminderId": reminder_id,
        "studentId": student_id,
        "studentRollNo": student_roll,
        "studentName": student_name,
        "assignedSeat": preferred_seat,
        "timeSlot": preferred_slot
    }


@api_router.post("/reminders/{reminder_id}/reject-waiting-list")
async def reject_waiting_list(reminder_id: str, reason: Optional[str] = Query(None)):
    """
    Reject a waiting list entry.
    """
    reminder = await db.reminders.find_one({"id": reminder_id})
    if not reminder:
        raise HTTPException(status_code=404, detail="Reminder not found")
    
    if reminder.get("type") != "waiting_list":
        raise HTTPException(status_code=400, detail="This reminder is not a waiting list entry")
    
    await db.reminders.update_one(
        {"id": reminder_id},
        {"$set": {
            "status": "Rejected", 
            "rejectedAt": datetime.now(timezone.utc).isoformat(),
            "rejectionReason": reason or "Request not approved by admin"
        }}
    )
    
    return {
        "message": "Waiting list entry rejected",
        "reminderId": reminder_id,
        "reason": reason or "Request not approved by admin"
    }


@api_router.post("/reminders/{reminder_id}/approve-new-admission")
async def approve_new_admission(reminder_id: str):
    """
    Approve a new admission request.
    """
    reminder = await db.reminders.find_one({"id": reminder_id})
    if not reminder:
        raise HTTPException(status_code=404, detail="Reminder not found")
    
    if reminder.get("type") != "new_admission":
        raise HTTPException(status_code=400, detail="This reminder is not a new admission request")
    
    # Update the reminder status to Approved
    await db.reminders.update_one(
        {"id": reminder_id},
        {"$set": {"status": "Approved", "approvedAt": datetime.now(timezone.utc).isoformat()}}
    )
    
    return {
        "message": "New admission request approved. Student can now be registered.",
        "reminderId": reminder_id,
        "studentName": reminder.get("studentName"),
        "phone": reminder.get("phone")
    }


@api_router.post("/reminders/{reminder_id}/reject-new-admission")
async def reject_new_admission(reminder_id: str, reason: Optional[str] = Query(None)):
    """
    Reject a new admission request.
    """
    reminder = await db.reminders.find_one({"id": reminder_id})
    if not reminder:
        raise HTTPException(status_code=404, detail="Reminder not found")
    
    if reminder.get("type") != "new_admission":
        raise HTTPException(status_code=400, detail="This reminder is not a new admission request")
    
    await db.reminders.update_one(
        {"id": reminder_id},
        {"$set": {
            "status": "Rejected", 
            "rejectedAt": datetime.now(timezone.utc).isoformat(),
            "rejectionReason": reason or "Request not approved by admin"
        }}
    )
    
    return {
        "message": "New admission request rejected",
        "reminderId": reminder_id,
        "reason": reason or "Request not approved by admin"
    }


@api_router.get("/reminders/{reminder_id}/check-availability")
async def check_reminder_availability(reminder_id: str):
    """
    Check if the requested seat/time slot in a reminder is available.
    """
    reminder = await db.reminders.find_one({"id": reminder_id})
    if not reminder:
        raise HTTPException(status_code=404, detail="Reminder not found")
    
    reminder_type = reminder.get("type")
    is_available = True
    reason = ""
    
    if reminder_type == "change_seat":
        desired_seat = reminder.get("desiredSeat")
        if desired_seat:
            seat = await db.seats.find_one({"seatId": desired_seat})
            if seat and seat.get("status") == "occupied":
                existing_student = await db.students.find_one({
                    "seatNo": desired_seat,
                    "status": "Active"
                })
                if existing_student:
                    is_available = False
                    reason = f"Seat {desired_seat} is occupied by {existing_student.get('name')}"
    
    elif reminder_type == "waiting_list":
        preferred_seat = reminder.get("preferredSeat") or reminder.get("desiredSeat")
        if preferred_seat:
            seat = await db.seats.find_one({"seatId": preferred_seat})
            if seat and seat.get("status") == "occupied":
                existing_student = await db.students.find_one({
                    "seatNo": preferred_seat,
                    "status": "Active"
                })
                if existing_student:
                    is_available = False
                    reason = f"Preferred seat {preferred_seat} is occupied by {existing_student.get('name')}"
    
    return {
        "reminderId": reminder_id,
        "type": reminder_type,
        "isAvailable": is_available,
        "reason": reason if not is_available else "Available for approval"
    }


@api_router.delete("/reminders/{reminder_id}")
async def delete_reminder(reminder_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.reminders.delete_one({"id": reminder_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Reminder not found")
    return {"message": "Reminder deleted"}


# ==================== ATTENDANCE ENDPOINTS ====================

@api_router.get("/attendance", response_model=List[AttendanceRecord])
async def get_attendance(
    student_id: Optional[str] = Query(None),
    date: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if student_id:
        query['studentId'] = student_id
    if date:
        query['date'] = date
    
    records = await db.attendance.find(query, {"_id": 0}).to_list(1000)
    return records


@api_router.post("/attendance", response_model=AttendanceRecord)
async def create_attendance(data: AttendanceRecordCreate, current_user: dict = Depends(get_current_user)):
    record = AttendanceRecord(**data.model_dump())
    record_dict = record.model_dump()
    record_dict['created_at'] = record_dict['created_at'].isoformat()
    
    await db.attendance.insert_one(record_dict)
    return record


@api_router.put("/attendance/{record_id}", response_model=AttendanceRecord)
async def update_attendance(record_id: str, data: AttendanceRecordCreate, current_user: dict = Depends(get_current_user)):
    update_data = data.model_dump()
    
    result = await db.attendance.find_one_and_update(
        {"id": record_id},
        {"$set": update_data},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Attendance record not found")
    
    return serialize_doc(result)


@api_router.post("/attendance/bulk")
async def create_bulk_attendance(records: List[AttendanceRecordCreate], current_user: dict = Depends(get_current_user)):
    """
    Create multiple attendance records at once (Quick Mark feature)
    OPTIMIZATION: Use bulk write operations instead of individual inserts/updates
    """
    if not records:
        return {"message": "No records to process", "records": []}
    
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    # OPTIMIZATION: Batch check for existing records
    student_dates = [(r.studentId, r.date or today) for r in records]
    student_ids = [sd[0] for sd in student_dates]
    dates = list(set([sd[1] for sd in student_dates]))
    
    # Single query to get all existing records
    existing_records = await db.attendance.find({
        "studentId": {"$in": student_ids},
        "date": {"$in": dates}
    }, {"_id": 1, "studentId": 1, "date": 1}).to_list(len(records) * 2)
    
    # Build lookup set
    existing_set = {(r["studentId"], r["date"]) for r in existing_records}
    existing_map = {(r["studentId"], r["date"]): r["_id"] for r in existing_records}
    
    # Prepare bulk operations
    bulk_ops = []
    created_records = []
    
    for data in records:
        date_str = data.date or today
        key = (data.studentId, date_str)
        
        if key in existing_set:
            # Update existing record
            bulk_ops.append(UpdateOne(
                {"_id": existing_map[key]},
                {"$set": {
                    "status": data.status,
                    "checkIn": data.checkIn,
                    "checkOut": data.checkOut
                }}
            ))
            created_records.append({"studentId": data.studentId, "action": "updated"})
        else:
            # Create new record
            record = AttendanceRecord(**data.model_dump())
            record_dict = record.model_dump()
            record_dict['created_at'] = record_dict['created_at'].isoformat()
            bulk_ops.append(InsertOne(record_dict))
            created_records.append({"studentId": data.studentId, "action": "created"})
    
    # Execute all operations in single batch
    if bulk_ops:
        await db.attendance.bulk_write(bulk_ops, ordered=False)
    
    return {"message": f"Processed {len(created_records)} attendance records", "records": created_records}


@api_router.get("/attendance/today")
async def get_today_attendance(current_user: dict = Depends(get_current_user)):
    """Get attendance status for all active students for today"""
    # Use local date instead of UTC to match user's timezone
    today = get_today().strftime("%Y-%m-%d")
    
    # Get all active students
    students = await db.students.find({"status": "Active"}, {"_id": 0}).to_list(1000)
    
    # Get today's attendance records
    attendance_records = await db.attendance.find({"date": today}, {"_id": 0}).to_list(1000)
    attendance_map = {r['studentId']: r for r in attendance_records}
    
    result = []
    for student in students:
        attendance = attendance_map.get(student.get('id') or student.get('rollNo'))
        result.append({
            "studentId": student.get('id'),
            "rollNo": student.get('rollNo'),
            "name": student.get('name'),
            "seatNo": student.get('seatNo'),
            "timeSlot": student.get('timeSlot'),
            "isMarked": attendance is not None,
            "status": attendance.get('status') if attendance else None,
            "checkIn": attendance.get('checkIn') if attendance else None,
            "checkOut": attendance.get('checkOut') if attendance else None
        })
    
    marked_count = len([r for r in result if r['isMarked']])
    present_count = len([r for r in result if r.get('status') == 'Present'])
    
    return {
        "date": today,
        "totalStudents": len(students),
        "markedCount": marked_count,
        "presentCount": present_count,
        "absentCount": marked_count - present_count,
        "pendingCount": len(students) - marked_count,
        "students": result
    }


@api_router.get("/attendance/by-date")
async def get_attendance_by_date(date: str = Query(..., description="Date (YYYY-MM-DD)"), current_user: dict = Depends(get_current_user)):
    """Get attendance status for all active students for a specific date"""
    # Get all active students
    students = await db.students.find({"status": "Active"}, {"_id": 0}).to_list(1000)
    
    # Get attendance records for the specified date
    attendance_records = await db.attendance.find({"date": date}, {"_id": 0}).to_list(1000)
    attendance_map = {r['studentId']: r for r in attendance_records}
    
    result = []
    for student in students:
        attendance = attendance_map.get(student.get('id') or student.get('rollNo'))
        result.append({
            "studentId": student.get('id'),
            "rollNo": student.get('rollNo'),
            "name": student.get('name'),
            "seatNo": student.get('seatNo'),
            "timeSlot": student.get('timeSlot'),
            "isMarked": attendance is not None,
            "status": attendance.get('status') if attendance else None,
            "checkIn": attendance.get('checkIn') if attendance else None,
            "checkOut": attendance.get('checkOut') if attendance else None
        })
    
    marked_count = len([r for r in result if r['isMarked']])
    present_count = len([r for r in result if r.get('status') == 'Present'])
    
    return {
        "date": date,
        "totalStudents": len(students),
        "markedCount": marked_count,
        "presentCount": present_count,
        "absentCount": marked_count - present_count,
        "pendingCount": len(students) - marked_count,
        "students": result
    }


@api_router.get("/attendance/continuous-absent-streaks")
async def get_continuous_absent_streaks(
    current_user: dict = Depends(get_current_user)
):
    """
    Calculate continuous absent streaks across months,
    counting backwards from today up to 60 days.
    """
    today = get_today().date()
    today_str = today.strftime("%Y-%m-%d")
    
    # Look back 60 days to capture cross-month absences
    lookback_days = 60
    start_date = today - timedelta(days=lookback_days)
    start_date_str = start_date.strftime("%Y-%m-%d")
    
    # Get all active students
    active_students = await db.students.find({"status": "Active"}, {"_id": 0}).to_list(None)
    student_ids = [s.get('id') for s in active_students]
    
    # Get attendance records for the lookback period
    all_records = await db.attendance.find({
        "studentId": {"$in": student_ids},
        "date": {"$gte": start_date_str, "$lte": today_str}
    }, {"_id": 0}).to_list(None)
    
    # Build attendance map: studentId -> {date_str -> status}
    attendance_map = {}
    for record in all_records:
        sid = record.get('studentId')
        if sid not in attendance_map:
            attendance_map[sid] = {}
        attendance_map[sid][record.get('date')] = record.get('status', '')
    
    # Get holidays for the lookback period
    holidays = await db.holidays.find({
        "userId": current_user['id'],
        "date": {"$gte": start_date_str, "$lte": today_str}
    }, {"_id": 0}).to_list(200)
    holiday_set = {h['date'] for h in holidays}
    
    # Calculate streak for each student: from today backwards
    absent_7 = []
    absent_15 = []
    
    for student in active_students:
        sid = student.get('id')
        student_att = attendance_map.get(sid, {})
        consecutive = 0
        
        # Walk backwards from today
        d = today
        while d >= start_date:
            date_str = d.strftime("%Y-%m-%d")
            d -= timedelta(days=1)
            
            # Skip holidays - they don't break the streak
            if date_str in holiday_set:
                continue
            
            status = student_att.get(date_str, '')
            
            # Present or On Leave breaks the streak
            if status in ['Present', 'P', 'On Leave', 'Leave', 'OL']:
                break
            
            # Absent or not marked = absent
            consecutive += 1
        
        if consecutive >= 15:
            absent_15.append({
                "id": sid,
                "name": student.get('name', ''),
                "rollNo": student.get('rollNo', ''),
                "seatNo": student.get('seatNo', ''),
                "phone": student.get('phone', ''),
                "consecutiveAbsentDays": consecutive
            })
        elif consecutive >= 7:
            absent_7.append({
                "id": sid,
                "name": student.get('name', ''),
                "rollNo": student.get('rollNo', ''),
                "seatNo": student.get('seatNo', ''),
                "phone": student.get('phone', ''),
                "consecutiveAbsentDays": consecutive
            })
    
    # Sort by streak descending
    absent_7.sort(key=lambda x: x['consecutiveAbsentDays'], reverse=True)
    absent_15.sort(key=lambda x: x['consecutiveAbsentDays'], reverse=True)
    
    return {
        "absent7Days": absent_7,
        "absent15Days": absent_15,
        "totalChecked": len(active_students)
    }


@api_router.post("/attendance/check-auto-inactive")
async def check_auto_inactive_students(days_threshold: int = Query(default=15, description="Days of continuous absence"), current_user: dict = Depends(get_current_user)):
    """
    Check for students who have been continuously absent for specified days.
    OPTIMIZATION: Batch fetch all attendance records in one query.
    """
    today = get_today()
    threshold_date = (today - timedelta(days=days_threshold)).strftime("%Y-%m-%d")
    today_str = today.strftime("%Y-%m-%d")
    
    # Get all active students
    active_students = await db.students.find({"status": "Active"}, {"_id": 0}).to_list(1000)
    
    if not active_students:
        return {
            "threshold_days": days_threshold,
            "checked_students": 0,
            "students_to_deactivate": 0,
            "details": []
        }
    
    # OPTIMIZATION: Get all student IDs and batch fetch attendance
    student_ids = [s.get('id') or s.get('rollNo') for s in active_students]
    
    # Single aggregation to get last present date for all students
    last_present_pipeline = [
        {"$match": {"studentId": {"$in": student_ids}, "status": "Present"}},
        {"$sort": {"date": -1}},
        {"$group": {
            "_id": "$studentId",
            "lastPresentDate": {"$first": "$date"}
        }}
    ]
    
    last_present_results = await db.attendance.aggregate(last_present_pipeline).to_list(5000)
    
    # Build lookup map
    last_present_map = {r["_id"]: r["lastPresentDate"] for r in last_present_results}
    
    students_to_deactivate = []
    
    for student in active_students:
        student_id = student.get('id') or student.get('rollNo')
        last_present_date = last_present_map.get(student_id)
        
        if last_present_date:
            try:
                last_date = datetime.strptime(last_present_date, "%Y-%m-%d")
                days_absent = (today - last_date).days
                if days_absent >= days_threshold:
                    students_to_deactivate.append({
                        "student": student,
                        "lastPresent": last_present_date,
                        "daysAbsent": days_absent
                    })
            except:
                pass
        else:
            # Student has never been marked present - check join date
            join_date = student.get('startDate') or student.get('joinDate') or student.get('created_at')
            if join_date:
                try:
                    if isinstance(join_date, str):
                        join_dt = datetime.strptime(join_date[:10], "%Y-%m-%d")
                    else:
                        join_dt = join_date
                    days_since_join = (today - join_dt).days
                    if days_since_join >= days_threshold:
                        students_to_deactivate.append({
                            "student": student,
                            "lastPresent": None,
                            "daysAbsent": days_since_join,
                            "reason": "Never marked present since joining"
                        })
                except:
                    pass
    
    return {
        "threshold_days": days_threshold,
        "checked_students": len(active_students),
        "students_to_deactivate": len(students_to_deactivate),
        "details": [{
            "id": s["student"].get("id"),
            "name": s["student"].get("name"),
            "rollNo": s["student"].get("rollNo"),
            "seatNo": s["student"].get("seatNo"),
            "lastPresent": s["lastPresent"],
            "daysAbsent": s["daysAbsent"],
            "reason": s.get("reason", f"Absent for {s['daysAbsent']} days")
        } for s in students_to_deactivate]
    }


@api_router.post("/attendance/auto-deactivate")
async def auto_deactivate_absent_students(days_threshold: int = Query(default=15, description="Days of continuous absence"), current_user: dict = Depends(get_current_user)):
    """
    Automatically deactivate students who have been continuously absent for specified days.
    This will mark them as inactive and release their seats.
    """
    # First check which students need to be deactivated
    check_result = await check_auto_inactive_students(days_threshold, current_user)
    
    deactivated = []
    errors = []
    
    for student_info in check_result["details"]:
        student_id = student_info["id"]
        try:
            # Release seat assignments
            seat_no = student_info.get("seatNo")
            if seat_no and seat_no != "TBD":
                # Cancel active seat assignments
                assignments = await db.seat_assignments.find(
                    {"studentId": student_id, "status": "active"}
                ).to_list(100)
                
                for assignment in assignments:
                    await db.seat_assignments.update_one(
                        {"id": assignment.get("id")},
                        {"$set": {"status": "cancelled"}}
                    )
                    # Update seat status
                    if assignment.get("seatDbId"):
                        # Check remaining active assignments for this seat
                        remaining = await db.seat_assignments.count_documents({
                            "seatDbId": assignment.get("seatDbId"),
                            "status": "active"
                        })
                        if remaining == 0:
                            await db.seats.update_one(
                                {"id": assignment.get("seatDbId")},
                                {"$set": {"status": "available", "assignedTo": None}}
                            )
            
            # Mark student as inactive
            await db.students.update_one(
                {"id": student_id},
                {"$set": {
                    "status": "Inactive",
                    "seatNo": "TBD",
                    "endDate": datetime.now().strftime("%Y-%m-%d"),
                    "inactiveReason": f"Auto-deactivated: Absent for {student_info['daysAbsent']} days"
                }}
            )
            
            deactivated.append({
                "id": student_id,
                "name": student_info["name"],
                "rollNo": student_info["rollNo"],
                "daysAbsent": student_info["daysAbsent"],
                "seatReleased": seat_no if seat_no and seat_no != "TBD" else None
            })
            
        except Exception as e:
            errors.append({
                "id": student_id,
                "name": student_info["name"],
                "error": str(e)
            })
    
    return {
        "success": True,
        "threshold_days": days_threshold,
        "deactivated_count": len(deactivated),
        "error_count": len(errors),
        "deactivated": deactivated,
        "errors": errors
    }


@api_router.post("/attendance/rusticate-student/{student_id}")
async def rusticate_student(
    student_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Rusticate a single student - mark as inactive and release their seat."""
    student = await db.students.find_one({"id": student_id}, {"_id": 0})
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    if student.get('status') != 'Active':
        raise HTTPException(status_code=400, detail="Student is already inactive")
    
    seat_no = student.get('seatNo')
    seat_released = None
    
    # Release seat assignments
    if seat_no and seat_no != "TBD" and seat_no != "-":
        assignments = await db.seat_assignments.find(
            {"studentId": student_id, "status": "active"}
        ).to_list(100)
        for assignment in assignments:
            await db.seat_assignments.update_one(
                {"id": assignment.get("id")},
                {"$set": {"status": "cancelled"}}
            )
            if assignment.get("seatDbId"):
                remaining = await db.seat_assignments.count_documents({
                    "seatDbId": assignment.get("seatDbId"),
                    "status": "active"
                })
                if remaining == 0:
                    await db.seats.update_one(
                        {"id": assignment.get("seatDbId")},
                        {"$set": {"status": "available", "assignedTo": None}}
                    )
        seat_released = seat_no
    
    # Mark student as inactive
    await db.students.update_one(
        {"id": student_id},
        {"$set": {
            "status": "Inactive",
            "seatNo": "TBD",
            "endDate": datetime.now().strftime("%Y-%m-%d"),
            "inactiveReason": "Deactivated: Continuous absence"
        }}
    )
    
    return {
        "success": True,
        "student": {
            "id": student_id,
            "name": student.get('name'),
            "rollNo": student.get('rollNo'),
            "seatReleased": seat_released
        }
    }


@api_router.get("/attendance/export")
async def export_attendance(
    start_date: str = Query(..., description="Start date (YYYY-MM-DD)"),
    end_date: str = Query(..., description="End date (YYYY-MM-DD)"),
    format: str = Query(default="json", description="Export format: json, csv")
):
    """Export attendance records for a date range"""
    # Get attendance records in date range
    records = await db.attendance.find({
        "date": {"$gte": start_date, "$lte": end_date}
    }, {"_id": 0}).sort("date", 1).to_list(10000)
    
    if format == "csv":
        # Return CSV formatted data
        csv_lines = ["Date,Student ID,Student Name,Status,Check In,Check Out,Duration"]
        for r in records:
            csv_lines.append(f"{r.get('date','')},{r.get('studentId','')},{r.get('studentName','')},{r.get('status','')},{r.get('checkIn','')},{r.get('checkOut','')},{r.get('duration','')}")
        return {
            "format": "csv",
            "filename": f"attendance_{start_date}_to_{end_date}.csv",
            "content": "\n".join(csv_lines),
            "recordCount": len(records)
        }
    
    # Default JSON response
    return {
        "format": "json",
        "dateRange": {"start": start_date, "end": end_date},
        "recordCount": len(records),
        "records": records
    }


@api_router.get("/attendance/student/{student_id}/trend")
async def get_student_attendance_trend(student_id: str, months: int = Query(default=6, ge=1, le=12), current_user: dict = Depends(get_current_user)):
    """Get attendance trend for a specific student over the last N months"""
    
    today = get_today()
    trend_data = []
    
    month_names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    full_month_names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
    
    for i in range(months - 1, -1, -1):
        # Calculate exact month/year
        target_month = today.month - i
        target_year = today.year
        while target_month <= 0:
            target_month += 12
            target_year -= 1
        
        month = target_month
        year = target_year
        
        # Get first and last day of month
        first_day = f"{year}-{str(month).zfill(2)}-01"
        if month == 12:
            last_day = f"{year}-12-31"
        else:
            next_month_first = datetime(year, month + 1, 1)
            last_day_dt = next_month_first - timedelta(days=1)
            last_day = last_day_dt.strftime("%Y-%m-%d")
        
        # For current month, only count up to today
        is_current_month = (month == today.month and year == today.year)
        effective_last_day = today.strftime("%Y-%m-%d") if is_current_month else last_day
        
        # Query attendance records for this student in this month
        records = await db.attendance.find({
            "studentId": student_id,
            "date": {"$gte": first_day, "$lte": effective_last_day}
        }, {"_id": 0}).to_list(100)
        
        # Get holidays for this month (only owner-assigned holidays, full month)
        holidays = await db.holidays.find({
            "userId": current_user['id'],
            "date": {"$gte": first_day, "$lte": last_day}
        }, {"_id": 0}).to_list(100)
        holiday_dates = {h['date'] for h in holidays}
        
        # Working days = total days in month - holidays
        days_in_month = int(last_day.split('-')[2])
        working_days = days_in_month - len(holiday_dates)
        
        # For attendance percentage, only count up to today for current month
        effective_last_day = today.strftime("%Y-%m-%d") if is_current_month else last_day
        
        # Calculate stats from records up to effective date
        present_count = len([r for r in records if r.get('status') in ['Present', 'P']])
        absent_count = len([r for r in records if r.get('status') in ['Absent', 'A']])
        leave_count = len([r for r in records if r.get('status') in ['On Leave', 'Leave', 'OL', 'L']])
        late_count = len([r for r in records if r.get('status') == 'Late'])
        total_records = len(records)
        
        # For percentage: use elapsed working days (up to today for current month)
        if is_current_month:
            elapsed_working_days = 0
            for d in range(1, today.day + 1):
                date_str = f"{year}-{str(month).zfill(2)}-{str(d).zfill(2)}"
                if date_str not in holiday_dates:
                    elapsed_working_days += 1
            pct_denominator = elapsed_working_days
        else:
            pct_denominator = working_days
        
        if pct_denominator > 0:
            attendance_pct = round((present_count + late_count) / pct_denominator * 100)
        else:
            attendance_pct = 0
        
        trend_data.append({
            "month": month_names[month - 1],
            "fullMonth": full_month_names[month - 1],
            "year": year,
            "attendance": min(100, max(0, attendance_pct)),
            "present": present_count,
            "absent": absent_count,
            "leave": leave_count,
            "late": late_count,
            "workingDays": working_days,
            "totalRecords": total_records
        })
    
    # Calculate summary stats
    avg_attendance = round(sum(d['attendance'] for d in trend_data) / len(trend_data)) if trend_data else 0
    best_month = max(trend_data, key=lambda x: x['attendance']) if trend_data else None
    worst_month = min(trend_data, key=lambda x: x['attendance']) if trend_data else None
    
    return {
        "studentId": student_id,
        "months": months,
        "trendData": trend_data,
        "summary": {
            "averageAttendance": avg_attendance,
            "bestMonth": best_month,
            "worstMonth": worst_month
        }
    }


@api_router.get("/attendance/student/{student_id}")
async def get_student_attendance(
    student_id: str,
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None)
):
    """Get attendance records for a specific student"""
    query = {"studentId": student_id}
    
    if start_date and end_date:
        query["date"] = {"$gte": start_date, "$lte": end_date}
    elif start_date:
        query["date"] = {"$gte": start_date}
    elif end_date:
        query["date"] = {"$lte": end_date}
    
    records = await db.attendance.find(query, {"_id": 0}).sort("date", -1).to_list(1000)
    
    # Get today's date for filtering
    today = get_today().date()
    today_str = today.strftime("%Y-%m-%d")
    
    # Filter out future dates from statistics (don't count future "Absent" as absent)
    past_records = [r for r in records if r.get('date', '9999-99-99') <= today_str]
    
    # Calculate stats only from past records
    total = len(past_records)
    present = len([r for r in past_records if r.get('status') == 'Present'])
    absent = len([r for r in past_records if r.get('status') == 'Absent'])
    late = len([r for r in past_records if r.get('status') == 'Late'])
    on_leave = len([r for r in past_records if r.get('status') in ['On Leave', 'Leave']])
    
    # For records response, include future dates but mark them
    enriched_records = []
    for r in records:
        record = dict(r)
        record_date = r.get('date', '9999-99-99')
        record['isFuture'] = record_date > today_str
        enriched_records.append(record)
    
    return {
        "studentId": student_id,
        "records": enriched_records,
        "stats": {
            "total": total,
            "present": present,
            "absent": absent,
            "late": late,
            "onLeave": on_leave,
            "percentage": round((present + late) / total * 100) if total > 0 else 0
        }
    }


@api_router.get("/attendance/register")
async def get_attendance_register(
    month: int = Query(..., ge=1, le=12),
    year: int = Query(..., ge=2020, le=2030),
    page: int = Query(1, ge=1, description="Page number"),
    limit: int = Query(50, ge=10, le=200, description="Items per page"),
    search: str = Query("", description="Search by name or roll number"),
    current_user: dict = Depends(get_current_user)
):
    """Get paginated monthly attendance register for active students"""
    import calendar
    
    # Build query for students
    student_query = {"status": "Active"}
    if search:
        student_query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"rollNo": {"$regex": search, "$options": "i"}}
        ]
    
    # Get total count for pagination
    total_students = await db.students.count_documents(student_query)
    
    # Get ALL active students (for sorting, then paginate)
    all_students = await db.students.find(student_query, {"_id": 0}).to_list(None)
    
    # Sort students by roll number
    def get_roll_sort_key(student):
        roll = student.get('rollNo', '')
        try:
            return int(str(roll).strip())
        except:
            return float('inf')
    
    all_students = sorted(all_students, key=get_roll_sort_key)
    
    # Apply pagination
    start_idx = (page - 1) * limit
    end_idx = start_idx + limit
    students = all_students[start_idx:end_idx]
    
    # Get number of days in the month
    days_in_month = calendar.monthrange(year, month)[1]
    
    # Build date range
    start_date = f"{year}-{str(month).zfill(2)}-01"
    end_date = f"{year}-{str(month).zfill(2)}-{str(days_in_month).zfill(2)}"
    
    # Get holidays for this month and year from holiday management
    holidays = await db.holidays.find({
        "userId": current_user['id'],
        "month": month,
        "year": year
    }, {"_id": 0}).to_list(100)
    
    # Create a set of holiday dates for quick lookup
    holiday_dates = {h['date'] for h in holidays}
    # Create a map of date to holiday name
    holiday_names = {h['date']: h['name'] for h in holidays}
    
    # Get attendance records only for the paginated students
    student_ids = [s.get('id') for s in students]
    all_records = await db.attendance.find({
        "date": {"$gte": start_date, "$lte": end_date},
        "studentId": {"$in": student_ids}
    }, {"_id": 0}).to_list(None)
    
    # Build attendance map: studentId -> {date -> status}
    attendance_map = {}
    for record in all_records:
        student_id = record.get('studentId')
        date = record.get('date')
        status = record.get('status', 'Present')
        
        if student_id not in attendance_map:
            attendance_map[student_id] = {}
        
        # Store the original status for proper handling
        attendance_map[student_id][date] = status
    
    # Build response for each student
    register_data = []
    total_present_per_day = {day: 0 for day in range(1, days_in_month + 1)}
    
    # Get today's date ONCE for comparison (moved outside loop for efficiency)
    today = get_today().date()
    logger.info(f"Attendance Register: Today is {today}, month={month}, year={year}")
    
    for student in students:
        student_id = student.get('id')
        student_attendance = attendance_map.get(student_id, {})
        
        # Build daily attendance array
        daily_attendance = []
        present_count = 0
        absent_count = 0
        late_count = 0
        leave_count = 0
        
        for day in range(1, days_in_month + 1):
            date_str = f"{year}-{str(month).zfill(2)}-{str(day).zfill(2)}"
            current_date = datetime(year, month, day).date()
            
            # Check if it's a future date (but still show data if attendance exists)
            is_future = current_date > today
            has_attendance = date_str in student_attendance
            
            # Check if it's a holiday from holiday management
            if date_str in holiday_dates:
                daily_attendance.append({
                    'day': day, 
                    'status': 'H', 
                    'isHoliday': True, 
                    'holidayName': holiday_names.get(date_str, 'Holiday')
                })
            elif is_future:
                # Future date - check if there's valid attendance (Present/Leave only, ignore Absent for future)
                if has_attendance:
                    raw_status = student_attendance[date_str]
                    # Only show Present or On Leave for future dates
                    if raw_status in ['P', 'Present']:
                        daily_attendance.append({'day': day, 'status': 'P', 'isHoliday': False, 'isFuture': True})
                        present_count += 1
                        total_present_per_day[day] += 1
                    elif raw_status in ['On Leave', 'Leave', 'OL']:
                        daily_attendance.append({'day': day, 'status': 'OL', 'isHoliday': False, 'isFuture': True, 'isOnLeave': True})
                        leave_count += 1
                    else:
                        # Future date with Absent status - treat as no attendance (don't count as absent)
                        daily_attendance.append({'day': day, 'status': '', 'isHoliday': False, 'isFuture': True})
                else:
                    # Future date with no attendance - show blank, don't count as absent
                    daily_attendance.append({'day': day, 'status': '', 'isHoliday': False, 'isFuture': True})
            elif has_attendance:
                # Past date with attendance record
                raw_status = student_attendance[date_str]
                # Normalize status - handle both 'P'/'A'/'L'/'OL' and 'Present'/'Absent'/'Late'/'On Leave' formats
                if raw_status in ['P', 'Present']:
                    status = 'P'
                elif raw_status in ['A', 'Absent']:
                    status = 'A'
                elif raw_status in ['On Leave', 'Leave', 'OL']:
                    status = 'OL'
                else:
                    status = raw_status
                
                # Determine display status
                if status == 'P':
                    daily_attendance.append({'day': day, 'status': 'P', 'isHoliday': False})
                    present_count += 1
                    total_present_per_day[day] += 1
                elif status == 'OL':
                    daily_attendance.append({'day': day, 'status': 'OL', 'isHoliday': False, 'isOnLeave': True})
                    leave_count += 1
                elif status == 'A':
                    daily_attendance.append({'day': day, 'status': '', 'isHoliday': False, 'isAbsent': True})
                    absent_count += 1
                else:
                    daily_attendance.append({'day': day, 'status': '', 'isHoliday': False, 'isAbsent': True})
                    absent_count += 1
            else:
                # Past date with no attendance record - count as absent
                daily_attendance.append({'day': day, 'status': '', 'isHoliday': False, 'isAbsent': True})
                absent_count += 1
        
        # Calculate percentage based on actual working days (past days only, excluding holidays, future, and on leave)
        # On Leave days should not count against attendance percentage
        working_days = present_count + absent_count
        percentage = round(present_count / max(working_days, 1) * 100) if working_days > 0 else 0
        
        register_data.append({
            'id': student_id,
            'rollNo': student.get('rollNo', ''),
            'name': student.get('name', ''),
            'seatNo': student.get('seatNo', ''),
            'phone': student.get('phone', ''),
            'dailyAttendance': daily_attendance,
            'presentDays': present_count,
            'absentDays': absent_count,
            'leaveDays': leave_count,
            'percentage': percentage
        })
    
    # Calculate summary stats (based on current page for display, but we need overall stats)
    # For overall stats, we calculate from all students when no search
    if not search:
        # Get overall attendance stats efficiently
        pipeline = [
            {"$match": {"date": {"$gte": start_date, "$lte": end_date}, "status": "Present"}},
            {"$group": {"_id": "$date", "count": {"$sum": 1}}}
        ]
        daily_totals_agg = await db.attendance.aggregate(pipeline).to_list(None)
        total_present_per_day = {int(d['_id'].split('-')[2]): d['count'] for d in daily_totals_agg}
        # Fill missing days with 0
        for day in range(1, days_in_month + 1):
            if day not in total_present_per_day:
                total_present_per_day[day] = 0
    else:
        total_present_per_day = {day: 0 for day in range(1, days_in_month + 1)}
        for s in register_data:
            for att in s['dailyAttendance']:
                if att['status'] == 'P':
                    total_present_per_day[att['day']] += 1
    
    avg_attendance = round(sum(s['percentage'] for s in register_data) / max(len(register_data), 1)) if register_data else 0
    
    # Find most punctual student from ALL students (not just current page)
    # Query all students' attendance for this month to find the one with most present days
    all_students_attendance = {}
    for record in all_records:
        student_id = record.get('studentId')
        status = record.get('status', '')
        if status == 'Present':
            all_students_attendance[student_id] = all_students_attendance.get(student_id, 0) + 1
    
    most_punctual_id = None
    most_punctual_days = 0
    for sid, days in all_students_attendance.items():
        if days > most_punctual_days:
            most_punctual_days = days
            most_punctual_id = sid
    
    # Get the most punctual student's details
    most_punctual = None
    if most_punctual_id:
        most_punctual_student = await db.students.find_one({"id": most_punctual_id, "status": "Active"})
        if most_punctual_student:
            most_punctual = {
                "id": most_punctual_id,
                "name": most_punctual_student.get("name", "Unknown"),
                "presentDays": most_punctual_days
            }
    
    # Calculate working days (all days in month excluding holidays)
    working_days_count = days_in_month - len([h for h in holiday_dates if h.startswith(f"{year}-{str(month).zfill(2)}-")])
    
    # Calculate total pages
    total_pages = (total_students + limit - 1) // limit
    
    return {
        "month": month,
        "year": year,
        "daysInMonth": days_in_month,
        "workingDays": working_days_count,
        "totalStudents": total_students,
        "students": register_data,
        "totalPresentPerDay": total_present_per_day,
        "page": page,
        "totalPages": total_pages,
        "pagination": {
            "page": page,
            "limit": limit,
            "totalPages": total_pages,
            "totalItems": total_students,
            "hasNext": page < total_pages,
            "hasPrev": page > 1
        },
        "summary": {
            "averageAttendance": avg_attendance,
            "mostPunctual": {
                "name": most_punctual['name'] if most_punctual else '',
                "presentDays": most_punctual['presentDays'] if most_punctual else 0
            } if most_punctual else None
        }
    }


# ==================== STAFF SALARY DISBURSEMENT ====================

@api_router.post("/staff/disburse-salary")
async def disburse_salary(data: SalaryDisbursement, current_user: dict = Depends(get_current_user)):
    """Disburse salary to staff member - creates expense record and salary payment record"""
    
    # Get staff member - check by id only since old records may not have userId
    staff = await db.staff.find_one({"id": data.staffId})
    if not staff:
        raise HTTPException(status_code=404, detail="Staff member not found")
    
    # Calculate total amount (base salary + bonus)
    bonus_amount = float(data.bonus or 0)
    base_amount = float(data.amount)
    total_amount = data.totalAmount if data.totalAmount else (base_amount + bonus_amount)
    
    # Create expense record for salary payment
    expense_id = str(uuid.uuid4())
    current_month = data.month or datetime.now().strftime("%B %Y")
    
    # Build description with bonus info if applicable
    description = f"Salary payment to {data.staffName} for {current_month}"
    if bonus_amount > 0:
        description += f" (Base: ₹{base_amount:,.0f} + Bonus: ₹{bonus_amount:,.0f})"
    
    expense_data = {
        "id": expense_id,
        "category": "Salary",
        "description": description,
        "amount": total_amount,
        "baseAmount": base_amount,
        "bonus": bonus_amount,
        "date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "paymentMode": data.paymentMode,
        "staffId": data.staffId,
        "staffName": data.staffName,
        "remarks": data.remarks,
        "type": "Salary Disbursement",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "userId": current_user['id']
    }
    
    await db.expenses.insert_one(expense_data)
    
    # Create salary payment record
    salary_payment = {
        "id": str(uuid.uuid4()),
        "staffId": data.staffId,
        "staffName": data.staffName,
        "employeeId": staff.get("employeeId"),
        "amount": total_amount,
        "baseAmount": base_amount,
        "bonus": bonus_amount,
        "month": current_month,
        "paymentDate": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "paymentMode": data.paymentMode,
        "remarks": data.remarks,
        "status": "Paid",
        "expenseId": expense_id,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "userId": current_user['id']
    }
    
    await db.salary_payments.insert_one(salary_payment)
    
    # Update staff's salary due (only deduct base amount, not bonus)
    await db.staff.update_one(
        {"id": data.staffId},
        {"$set": {"salaryDue": max(0, (staff.get("salaryDue", staff.get("monthlySalary", 0)) - base_amount))}}
    )
    
    # Build success message
    if bonus_amount > 0:
        message = f"Salary of ₹{total_amount:,.0f} (including ₹{bonus_amount:,.0f} bonus) disbursed to {data.staffName}"
    else:
        message = f"Salary of ₹{total_amount:,.0f} disbursed to {data.staffName}"
    
    return {
        "success": True,
        "message": message,
        "expenseId": expense_id,
        "totalAmount": total_amount,
        "baseAmount": base_amount,
        "bonus": bonus_amount,
        "salaryPayment": {**salary_payment, "_id": None}
    }



# ==================== STAFF ATTENDANCE ENDPOINTS ====================

@api_router.get("/staff-attendance")
async def get_staff_attendance(
    staff_id: Optional[str] = Query(None),
    date: Optional[str] = None
):
    """Get staff attendance records"""
    query = {}
    if staff_id:
        query['staffId'] = staff_id
    if date:
        query['date'] = date
    
    records = await db.staff_attendance.find(query, {"_id": 0}).to_list(1000)
    return records


@api_router.post("/staff-attendance", response_model=StaffAttendance)
async def create_staff_attendance(data: StaffAttendanceCreate):
    """Create single staff attendance record"""
    record = StaffAttendance(**data.model_dump())
    record_dict = record.model_dump()
    record_dict['created_at'] = record_dict['created_at'].isoformat()
    
    await db.staff_attendance.insert_one(record_dict)
    return record


@api_router.post("/staff-attendance/bulk")
async def create_bulk_staff_attendance(records: List[StaffAttendanceCreate]):
    """Create multiple staff attendance records at once"""
    created_records = []
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    for data in records:
        # Check if attendance already exists for this staff today
        existing = await db.staff_attendance.find_one({
            "staffId": data.staffId,
            "date": data.date or today
        })
        
        if existing:
            # Update existing record
            await db.staff_attendance.update_one(
                {"_id": existing["_id"]},
                {"$set": {
                    "status": data.status,
                    "checkIn": data.checkIn,
                    "checkOut": data.checkOut,
                    "notes": data.notes
                }}
            )
            created_records.append({"staffId": data.staffId, "action": "updated"})
        else:
            # Create new record
            record = StaffAttendance(**data.model_dump())
            record_dict = record.model_dump()
            record_dict['created_at'] = record_dict['created_at'].isoformat()
            await db.staff_attendance.insert_one(record_dict)
            created_records.append({"staffId": data.staffId, "action": "created"})
    
    return {"message": f"Processed {len(created_records)} staff attendance records", "records": created_records}


@api_router.get("/staff-attendance/today")
async def get_today_staff_attendance():
    """Get attendance status for all staff for today"""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    # Get all active staff
    staff_list = await db.staff.find({"employmentStatus": {"$in": ["Active", None]}}, {"_id": 0}).to_list(1000)
    
    # Get today's attendance records
    attendance_records = await db.staff_attendance.find({"date": today}, {"_id": 0}).to_list(1000)
    attendance_map = {r['staffId']: r for r in attendance_records}
    
    result = []
    for staff in staff_list:
        attendance = attendance_map.get(staff.get('id'))
        result.append({
            "staffId": staff.get('id'),
            "employeeId": staff.get('employeeId'),
            "name": staff.get('name'),
            "role": staff.get('role'),
            "phone": staff.get('phone'),
            "isMarked": attendance is not None,
            "status": attendance.get('status') if attendance else None,
            "checkIn": attendance.get('checkIn') if attendance else None,
            "checkOut": attendance.get('checkOut') if attendance else None,
            "notes": attendance.get('notes') if attendance else None
        })
    
    marked_count = len([r for r in result if r['isMarked']])
    present_count = len([r for r in result if r.get('status') == 'Present'])
    absent_count = len([r for r in result if r.get('status') == 'Absent'])
    on_leave_count = len([r for r in result if r.get('status') == 'On Leave'])
    
    return {
        "date": today,
        "totalStaff": len(staff_list),
        "markedCount": marked_count,
        "presentCount": present_count,
        "absentCount": absent_count,
        "onLeaveCount": on_leave_count,
        "pendingCount": len(staff_list) - marked_count,
        "staff": result
    }


@api_router.get("/staff-attendance/summary")
async def get_staff_attendance_summary(
    days: int = Query(default=30, ge=7, le=90, description="Number of days")
):
    """Get staff attendance summary for dashboard"""
    today = datetime.now(timezone.utc).date()
    start_date = (today - timedelta(days=days-1)).strftime("%Y-%m-%d")
    end_date = today.strftime("%Y-%m-%d")
    
    # Get all staff
    staff_list = await db.staff.find({}, {"_id": 0}).to_list(100)
    
    # Get attendance records for the period
    records = await db.staff_attendance.find({
        "date": {"$gte": start_date, "$lte": end_date}
    }, {"_id": 0}).to_list(10000)
    
    # Calculate summary per staff
    staff_summary = []
    for staff in staff_list:
        staff_records = [r for r in records if r.get('staffId') == staff.get('id')]
        present_days = len([r for r in staff_records if r.get('status') == 'Present'])
        absent_days = len([r for r in staff_records if r.get('status') == 'Absent'])
        leave_days = len([r for r in staff_records if r.get('status') == 'On Leave'])
        
        attendance_rate = round((present_days / days * 100) if days > 0 else 0, 1)
        
        staff_summary.append({
            "staffId": staff.get('id'),
            "employeeId": staff.get('employeeId'),
            "name": staff.get('name'),
            "role": staff.get('role'),
            "presentDays": present_days,
            "absentDays": absent_days,
            "leaveDays": leave_days,
            "attendanceRate": attendance_rate
        })
    
    # Overall stats
    total_present = sum(s['presentDays'] for s in staff_summary)
    total_absent = sum(s['absentDays'] for s in staff_summary)
    total_leave = sum(s['leaveDays'] for s in staff_summary)
    total_possible = len(staff_list) * days
    overall_rate = round((total_present / total_possible * 100) if total_possible > 0 else 0, 1)
    
    return {
        "period": {"start": start_date, "end": end_date, "days": days},
        "overallStats": {
            "totalStaff": len(staff_list),
            "totalPresentDays": total_present,
            "totalAbsentDays": total_absent,
            "totalLeaveDays": total_leave,
            "overallAttendanceRate": overall_rate
        },
        "staffSummary": staff_summary
    }


# ==================== SEAT ALLOTMENT HISTORY ENDPOINTS ====================

@api_router.get("/seat-allotments", response_model=List[SeatAllotment])
async def get_seat_allotments(student_id: Optional[str] = Query(None)):
    query = {}
    if student_id:
        query['studentId'] = student_id
    
    allotments = await db.seat_allotments.find(query, {"_id": 0}).to_list(1000)
    return allotments


@api_router.post("/seat-allotments", response_model=SeatAllotment)
async def create_seat_allotment(data: SeatAllotmentCreate):
    allotment = SeatAllotment(**data.model_dump())
    allotment_dict = allotment.model_dump()
    allotment_dict['created_at'] = allotment_dict['created_at'].isoformat()
    
    await db.seat_allotments.insert_one(allotment_dict)
    return allotment


# ==================== DASHBOARD ENDPOINTS ====================

@api_router.get("/dashboard/stats")
async def get_dashboard_stats():
    """Get dashboard statistics with real data from database - cached for performance"""
    import calendar
    
    # Check cache first
    cached = dashboard_cache.get("stats")
    if cached:
        return cached
    
    # Get current and previous month date ranges
    now = datetime.now(timezone.utc)
    current_month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    
    # Previous month
    if now.month == 1:
        prev_month = 12
        prev_year = now.year - 1
    else:
        prev_month = now.month - 1
        prev_year = now.year
    
    prev_month_start = current_month_start.replace(month=prev_month, year=prev_year)
    prev_month_days = calendar.monthrange(prev_year, prev_month)[1]
    prev_month_end = prev_month_start.replace(day=prev_month_days, hour=23, minute=59, second=59)
    
    # Count active students
    active_students = await db.students.count_documents({"status": "Active"})
    total_students = await db.students.count_documents({})
    
    # Count students registered this month (new additions)
    new_students_this_month = await db.students.count_documents({
        "created_at": {"$gte": current_month_start.isoformat()}
    })
    
    # Calculate student change - show % of new students added this month relative to total
    if total_students > new_students_this_month and total_students > 0:
        student_change = round((new_students_this_month / (total_students - new_students_this_month)) * 100) if (total_students - new_students_this_month) > 0 else 0
    else:
        student_change = 0
    
    # Count seats
    total_seats = await db.seats.count_documents({})
    available_seats = await db.seats.count_documents({"status": "available"})
    occupied_seats = total_seats - available_seats
    
    # Calculate seats change (compare current occupancy vs capacity trend)
    # Positive = more seats became available, Negative = fewer seats available
    if total_seats > 0:
        occupancy_rate = round((occupied_seats / total_seats) * 100)
        # If occupancy increased, availability decreased (negative trend for available)
        seats_change = -occupancy_rate if occupancy_rate > 0 else 0
    else:
        seats_change = 0
    
    # Calculate expected collection from active students
    # Expected = sum of monthlyFee for all active students
    # Collected = sum of amountPaid for all active students
    expected_pipeline = [
        {"$match": {"status": "Active"}},
        {"$group": {
            "_id": None, 
            "totalExpected": {"$sum": {"$ifNull": ["$monthlyFee", 0]}},
            "totalCollected": {"$sum": {"$ifNull": ["$amountPaid", 0]}},
            "totalPending": {"$sum": {"$ifNull": ["$feeDue", 0]}}
        }}
    ]
    expected_result = await db.students.aggregate(expected_pipeline).to_list(1)
    
    if expected_result:
        expected_collection = expected_result[0].get('totalExpected', 0)
        total_collected = expected_result[0].get('totalCollected', 0)
        pending_dues = expected_result[0].get('totalPending', 0)
    else:
        expected_collection = 0
        total_collected = 0
        pending_dues = 0
    
    # Calculate payments collected this month vs last month for dues trend
    current_month_str = current_month_start.strftime("%Y-%m")
    prev_month_str = prev_month_start.strftime("%Y-%m")
    
    # Get payments from current month
    current_month_payments_pipeline = [
        {"$match": {"receiptDate": {"$regex": f"^{current_month_str}"}}},
        {"$group": {"_id": None, "total": {"$sum": "$amountPaid"}}}
    ]
    current_payments_result = await db.payments.aggregate(current_month_payments_pipeline).to_list(1)
    current_month_collected = current_payments_result[0]['total'] if current_payments_result else 0
    
    # Get payments from previous month
    prev_month_payments_pipeline = [
        {"$match": {"receiptDate": {"$regex": f"^{prev_month_str}"}}},
        {"$group": {"_id": None, "total": {"$sum": "$amountPaid"}}}
    ]
    prev_payments_result = await db.payments.aggregate(prev_month_payments_pipeline).to_list(1)
    prev_month_collected = prev_payments_result[0]['total'] if prev_payments_result else 0
    
    # Calculate dues collection change percentage
    # If we have pending dues, show what % has been collected this month vs expected
    if expected_collection > 0 and current_month_collected > 0:
        # Show collection rate this month
        dues_change = round((current_month_collected / expected_collection) * 100)
    elif prev_month_collected > 0 and current_month_collected > 0:
        # Compare with previous month
        dues_change = round(((current_month_collected - prev_month_collected) / prev_month_collected) * 100)
    else:
        dues_change = 0
    
    # Dues change is positive if we're collecting more (good thing)
    dues_change_up = current_month_collected >= prev_month_collected
    
    # Count pending reminders
    pending_reminders = await db.reminders.count_documents({"status": "Pending"})
    
    # Get fee breakdown for CURRENT MONTH from payments collection
    # Paid fees this month
    current_month_paid_pipeline = [
        {"$match": {
            "receiptDate": {"$regex": f"^{current_month_str}"},
            "status": "Paid"
        }},
        {"$group": {"_id": None, "total": {"$sum": "$amountPaid"}}}
    ]
    current_month_paid_result = await db.payments.aggregate(current_month_paid_pipeline).to_list(1)
    paid_fees = current_month_paid_result[0]['total'] if current_month_paid_result else 0
    
    # Partial payments this month
    current_month_partial_pipeline = [
        {"$match": {
            "receiptDate": {"$regex": f"^{current_month_str}"},
            "status": "Partial"
        }},
        {"$group": {"_id": None, "total": {"$sum": "$amountPaid"}}}
    ]
    current_month_partial_result = await db.payments.aggregate(current_month_partial_pipeline).to_list(1)
    partial_fees = current_month_partial_result[0]['total'] if current_month_partial_result else 0
    
    # Overdue/Unpaid - students with pending dues who haven't paid this month
    # Get all students with feeDue > 0
    overdue_pipeline = [
        {"$match": {"status": "Active", "feeDue": {"$gt": 0}}},
        {"$group": {"_id": None, "total": {"$sum": "$feeDue"}}}
    ]
    overdue_result = await db.students.aggregate(overdue_pipeline).to_list(1)
    overdue_fees = overdue_result[0]['total'] if overdue_result else 0
    
    # Calculate collection percentage: Collected / Expected × 100
    if expected_collection > 0:
        collection_percentage = round((total_collected / expected_collection) * 100)
        collection_percentage = min(collection_percentage, 100)  # Cap at 100%
    else:
        collection_percentage = 0
    
    # Get real expense data
    expense_pipeline = [
        {"$group": {
            "_id": "$category",
            "total": {"$sum": "$amount"}
        }}
    ]
    expense_data = await db.expenses.aggregate(expense_pipeline).to_list(20)
    total_expenses = sum(e['total'] for e in expense_data)
    
    # Build expense distribution
    expense_distribution = []
    for exp in expense_data:
        percentage = round((exp['total'] / total_expenses * 100) if total_expenses > 0 else 0)
        expense_distribution.append({
            "name": exp['_id'],
            "value": percentage,
            "amount": exp['total']
        })
    
    # If no expense data, return empty array (no mock data)
    if not expense_distribution:
        expense_distribution = []
        total_expenses = 0
    
    result = {
        "stats": {
            "activeStudents": active_students or 0,
            "activeStudentsChange": student_change,
            "activeStudentsChangeUp": student_change >= 0,
            "newStudentsThisMonth": new_students_this_month,
            "seatsAvailable": available_seats or 0,
            "totalSeats": total_seats or 0,
            "seatsChange": abs(seats_change) if seats_change != 0 else 0,
            "seatsChangeUp": seats_change > 0,  # True if more seats available
            "pendingDues": pending_dues or 0,
            "duesChange": abs(dues_change) if dues_change != 0 else 0,
            "duesChangeUp": dues_change_up,  # True if collecting more than last month (good)
            "currentMonthCollected": current_month_collected,
            "prevMonthCollected": prev_month_collected,
            "importantReminders": pending_reminders or 0,
            "actionsRequired": pending_reminders > 0
        },
        "feeOverview": {
            "totalCollected": total_collected,
            "expectedCollection": expected_collection,
            "pendingDues": pending_dues,
            "collectionPercentage": collection_percentage,
            "paidFees": paid_fees,
            "partialFees": partial_fees,
            "overdueFees": overdue_fees
        },
        "feeBreakdown": [
            {"name": "Paid Fees", "value": paid_fees, "color": "#10B981"},
            {"name": "Partial Payments", "value": partial_fees, "color": "#F59E0B"},
            {"name": "Overdue/Unpaid", "value": overdue_fees, "color": "#EF4444"},
        ],
        "currentMonth": now.strftime("%B %Y"),
        "expenseDistribution": expense_distribution,
        "expenseTotals": {
            "total": total_expenses,
            "categories": len(expense_distribution)
        }
    }
    
    # Cache the result
    dashboard_cache.set("stats", result)
    return result


@api_router.get("/dashboard/traffic")
async def get_traffic_data(
    days: int = Query(default=15, ge=7, le=31, description="Number of days to fetch (7-31)"),
    compare: bool = Query(default=True, description="Include previous period for comparison")
):
    """
    Get daily attendance traffic data for dashboard chart.
    Fetches attendance records and aggregates by date.
    """
    today = datetime.now(timezone.utc).date()
    
    # Calculate date ranges
    end_date = today
    start_date = today - timedelta(days=days - 1)
    
    # Previous period for comparison
    prev_end_date = start_date - timedelta(days=1)
    prev_start_date = prev_end_date - timedelta(days=days - 1)
    
    # Format dates as strings (matching the attendance date format: YYYY-MM-DD)
    date_format = "%Y-%m-%d"
    
    # Get attendance records for current period
    current_dates = [(start_date + timedelta(days=i)).strftime(date_format) for i in range(days)]
    
    # Query attendance for current period
    current_pipeline = [
        {"$match": {"date": {"$in": current_dates}, "status": "Present"}},
        {"$group": {"_id": "$date", "count": {"$sum": 1}}},
        {"$sort": {"_id": 1}}
    ]
    current_results = await db.attendance.aggregate(current_pipeline).to_list(100)
    current_counts = {r["_id"]: r["count"] for r in current_results}
    
    # Query attendance for previous period (for comparison)
    prev_counts = {}
    if compare:
        prev_dates = [(prev_start_date + timedelta(days=i)).strftime(date_format) for i in range(days)]
        prev_pipeline = [
            {"$match": {"date": {"$in": prev_dates}, "status": "Present"}},
            {"$group": {"_id": "$date", "count": {"$sum": 1}}},
            {"$sort": {"_id": 1}}
        ]
        prev_results = await db.attendance.aggregate(prev_pipeline).to_list(100)
        # Map previous period dates to current period indices
        for i, result in enumerate(prev_results):
            prev_counts[i] = result["count"]
    
    # Build traffic data array
    traffic_data = []
    for i in range(days):
        current_date = start_date + timedelta(days=i)
        date_str = current_date.strftime(date_format)
        
        # Format display date (e.g., "Jan 15" or "15")
        display_date = current_date.strftime("%d %b")  # e.g., "15 Jan"
        
        traffic_data.append({
            "date": date_str,
            "name": display_date,
            "dayName": current_date.strftime("%a"),  # Mon, Tue, etc.
            "current": current_counts.get(date_str, 0),
            "previous": prev_counts.get(i, 0) if compare else 0
        })
    
    # Calculate totals
    total_current = sum(d["current"] for d in traffic_data)
    total_previous = sum(d["previous"] for d in traffic_data) if compare else 0
    
    return {
        "traffic": traffic_data,
        "dateRange": {
            "start": start_date.strftime("%d %b %Y"),
            "end": end_date.strftime("%d %b %Y")
        },
        "previousDateRange": {
            "start": prev_start_date.strftime("%d %b %Y"),
            "end": prev_end_date.strftime("%d %b %Y")
        } if compare else None,
        "totals": {
            "current": total_current,
            "previous": total_previous,
            "change": round(((total_current - total_previous) / total_previous * 100) if total_previous > 0 else 0, 1)
        }
    }


@api_router.get("/dashboard/fee-trends")
async def get_fee_collection_trends(
    days: int = Query(default=30, ge=7, le=90, description="Number of days to analyze"),
    group_by: str = Query(default="day", description="Group by: day, week")
):
    """
    Get fee collection trends for dashboard widget.
    Shows daily/weekly collection patterns and identifies slow collection days.
    """
    today = datetime.now(timezone.utc).date()
    start_date = today - timedelta(days=days - 1)
    date_format = "%Y-%m-%d"
    
    # Get all payments in the date range
    payments = await db.payments.find({}, {"_id": 0}).to_list(10000)
    
    # Parse payment dates and group
    daily_collections = {}
    for i in range(days):
        current_date = start_date + timedelta(days=i)
        date_str = current_date.strftime(date_format)
        daily_collections[date_str] = {
            "date": date_str,
            "displayDate": current_date.strftime("%d %b"),
            "dayName": current_date.strftime("%a"),
            "dayOfWeek": current_date.weekday(),
            "amount": 0,
            "count": 0
        }
    
    # Sum payments per day (using payment date or createdAt)
    for payment in payments:
        payment_date = payment.get('paymentDate') or payment.get('date') or payment.get('created_at', '')[:10]
        if payment_date in daily_collections:
            daily_collections[payment_date]['amount'] += payment.get('amountPaid', 0)
            daily_collections[payment_date]['count'] += 1
    
    # Convert to list and sort
    trends_data = sorted(daily_collections.values(), key=lambda x: x['date'])
    
    # Calculate day-of-week averages (to identify slow days)
    day_totals = {i: {'amount': 0, 'count': 0} for i in range(7)}
    for d in trends_data:
        dow = d['dayOfWeek']
        day_totals[dow]['amount'] += d['amount']
        day_totals[dow]['count'] += 1
    
    day_names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    day_averages = []
    for i in range(7):
        avg = day_totals[i]['amount'] / day_totals[i]['count'] if day_totals[i]['count'] > 0 else 0
        day_averages.append({
            "dayName": day_names[i],
            "dayOfWeek": i,
            "averageCollection": round(avg, 2),
            "totalDays": day_totals[i]['count']
        })
    
    # Find best and worst days
    sorted_days = sorted(day_averages, key=lambda x: x['averageCollection'], reverse=True)
    best_day = sorted_days[0] if sorted_days else None
    worst_day = sorted_days[-1] if sorted_days else None
    
    # Calculate weekly totals if grouped by week
    weekly_data = []
    if group_by == "week":
        current_week = []
        week_start = None
        for d in trends_data:
            date_obj = datetime.strptime(d['date'], date_format).date()
            if week_start is None or date_obj.weekday() == 0:
                if current_week:
                    weekly_data.append({
                        "weekStart": week_start,
                        "weekEnd": current_week[-1]['date'],
                        "totalAmount": sum(w['amount'] for w in current_week),
                        "totalTransactions": sum(w['count'] for w in current_week),
                        "displayLabel": f"{week_start[8:10]}-{current_week[-1]['date'][8:10]} {current_week[-1]['displayDate'][3:]}"
                    })
                current_week = [d]
                week_start = d['date']
            else:
                current_week.append(d)
        
        if current_week:
            weekly_data.append({
                "weekStart": week_start,
                "weekEnd": current_week[-1]['date'],
                "totalAmount": sum(w['amount'] for w in current_week),
                "totalTransactions": sum(w['count'] for w in current_week),
                "displayLabel": f"{week_start[8:10]}-{current_week[-1]['date'][8:10]} {current_week[-1]['displayDate'][3:]}"
            })
    
    # Overall stats
    total_collected = sum(d['amount'] for d in trends_data)
    total_transactions = sum(d['count'] for d in trends_data)
    avg_daily_collection = total_collected / days if days > 0 else 0
    
    # Calculate previous period for comparison
    prev_end = start_date - timedelta(days=1)
    prev_start = prev_end - timedelta(days=days - 1)
    prev_total = 0
    for payment in payments:
        payment_date = payment.get('paymentDate') or payment.get('date') or payment.get('created_at', '')[:10]
        if prev_start.strftime(date_format) <= payment_date <= prev_end.strftime(date_format):
            prev_total += payment.get('amountPaid', 0)
    
    change_percentage = round(((total_collected - prev_total) / prev_total * 100) if prev_total > 0 else 0, 1)
    
    return {
        "period": {
            "start": start_date.strftime("%d %b %Y"),
            "end": today.strftime("%d %b %Y"),
            "days": days
        },
        "summary": {
            "totalCollected": total_collected,
            "totalTransactions": total_transactions,
            "averageDailyCollection": round(avg_daily_collection, 2),
            "changeFromPrevious": change_percentage
        },
        "dailyTrends": trends_data if group_by == "day" else None,
        "weeklyTrends": weekly_data if group_by == "week" else None,
        "dayOfWeekAnalysis": {
            "averages": day_averages,
            "bestDay": best_day,
            "worstDay": worst_day
        }
    }


@api_router.get("/dashboard/monthly-operations")
async def get_monthly_operations(
    month: int = Query(default=None, ge=1, le=12, description="Month (1-12)"),
    year: int = Query(default=None, ge=2020, le=2030, description="Year"),
    period: str = Query(default="monthly", description="Period: monthly, quarterly, yearly")
):
    """
    Get monthly financial operations data including income, expenses, and profit.
    Supports monthly, quarterly, and yearly views.
    """
    today = datetime.now(timezone.utc)
    if month is None:
        month = today.month
    if year is None:
        year = today.year
    
    # Calculate date ranges based on period
    if period == "monthly":
        start_date = datetime(year, month, 1, tzinfo=timezone.utc)
        if month == 12:
            end_date = datetime(year + 1, 1, 1, tzinfo=timezone.utc)
        else:
            end_date = datetime(year, month + 1, 1, tzinfo=timezone.utc)
        period_label = start_date.strftime("%B %Y")
    elif period == "quarterly":
        quarter = (month - 1) // 3 + 1
        start_month = (quarter - 1) * 3 + 1
        start_date = datetime(year, start_month, 1, tzinfo=timezone.utc)
        end_month = start_month + 3
        if end_month > 12:
            end_date = datetime(year + 1, 1, 1, tzinfo=timezone.utc)
        else:
            end_date = datetime(year, end_month, 1, tzinfo=timezone.utc)
        period_label = f"Q{quarter} {year}"
    else:  # yearly
        start_date = datetime(year, 1, 1, tzinfo=timezone.utc)
        end_date = datetime(year + 1, 1, 1, tzinfo=timezone.utc)
        period_label = f"FY {year}"
    
    start_str = start_date.strftime("%Y-%m-%d")
    end_str = end_date.strftime("%Y-%m-%d")
    
    # Get income from payments
    payments = await db.payments.find({}, {"_id": 0}).to_list(10000)
    total_income = 0
    income_count = 0
    income_by_type = {"fees": 0, "registration": 0, "penalties": 0, "other": 0}
    
    for payment in payments:
        payment_date = payment.get('receiptDate') or payment.get('created_at', '')[:10]
        if start_str <= payment_date < end_str:
            amount = payment.get('amountPaid', 0)
            total_income += amount
            income_count += 1
            
            # Categorize income
            desc = (payment.get('description', '') or '').lower()
            if 'registration' in desc or 'admission' in desc:
                income_by_type['registration'] += amount
            elif 'late' in desc or 'penalty' in desc or 'fine' in desc:
                income_by_type['penalties'] += amount
            else:
                income_by_type['fees'] += amount
    
    # Get expenses
    expenses = await db.expenses.find({}, {"_id": 0}).to_list(10000)
    total_expenses = 0
    expense_count = 0
    expense_by_category = {}
    
    for expense in expenses:
        expense_date = expense.get('date') or expense.get('created_at', '')[:10]
        if start_str <= expense_date < end_str:
            amount = expense.get('amount', 0)
            total_expenses += amount
            expense_count += 1
            
            category = expense.get('category', 'Other')
            if category not in expense_by_category:
                expense_by_category[category] = 0
            expense_by_category[category] += amount
    
    # Calculate profit
    net_profit = total_income - total_expenses
    profit_margin = round((net_profit / total_income * 100) if total_income > 0 else 0, 1)
    
    # Get staff salary expenses
    staff_list = await db.staff.find({"status": "Active"}, {"_id": 0}).to_list(100)
    total_salary_expense = sum(s.get('monthlySalary', 0) for s in staff_list)
    
    # Build expense distribution for pie chart
    expense_distribution = []
    colors = ['#3B82F6', '#F97316', '#8B5CF6', '#10B981', '#EF4444', '#F59E0B']
    
    # Add salary if not in expenses
    if 'Salary' not in expense_by_category and total_salary_expense > 0:
        expense_by_category['Salary'] = total_salary_expense
        total_expenses += total_salary_expense
        net_profit = total_income - total_expenses
    
    for i, (category, amount) in enumerate(expense_by_category.items()):
        percentage = round((amount / total_expenses * 100) if total_expenses > 0 else 0)
        expense_distribution.append({
            "name": category,
            "value": percentage,
            "amount": amount,
            "color": colors[i % len(colors)]
        })
    
    # Calculate previous period for comparison
    if period == "monthly":
        if month == 1:
            prev_start = datetime(year - 1, 12, 1, tzinfo=timezone.utc)
            prev_end = datetime(year, 1, 1, tzinfo=timezone.utc)
        else:
            prev_start = datetime(year, month - 1, 1, tzinfo=timezone.utc)
            prev_end = start_date
    else:
        prev_start = start_date - (end_date - start_date)
        prev_end = start_date
    
    prev_start_str = prev_start.strftime("%Y-%m-%d")
    prev_end_str = prev_end.strftime("%Y-%m-%d")
    
    prev_income = sum(
        p.get('amountPaid', 0) for p in payments
        if prev_start_str <= (p.get('receiptDate') or p.get('created_at', '')[:10]) < prev_end_str
    )
    
    income_change = round(((total_income - prev_income) / prev_income * 100) if prev_income > 0 else 0, 1)
    
    # Get monthly trend data (last 12 months)
    monthly_trends = []
    for i in range(11, -1, -1):
        m = today.month - i
        y = today.year
        while m <= 0:
            m += 12
            y -= 1
        
        m_start = datetime(y, m, 1, tzinfo=timezone.utc)
        if m == 12:
            m_end = datetime(y + 1, 1, 1, tzinfo=timezone.utc)
        else:
            m_end = datetime(y, m + 1, 1, tzinfo=timezone.utc)
        
        m_start_str = m_start.strftime("%Y-%m-%d")
        m_end_str = m_end.strftime("%Y-%m-%d")
        
        m_income = sum(
            p.get('amountPaid', 0) for p in payments
            if m_start_str <= (p.get('receiptDate') or p.get('created_at', '')[:10]) < m_end_str
        )
        
        m_expenses = sum(
            e.get('amount', 0) for e in expenses
            if m_start_str <= (e.get('date') or e.get('created_at', '')[:10]) < m_end_str
        )
        
        # Add estimated salary
        m_expenses += total_salary_expense
        
        monthly_trends.append({
            "month": m_start.strftime("%b"),
            "year": y,
            "income": m_income,
            "expenses": m_expenses,
            "profit": m_income - m_expenses
        })
    
    # Recent transactions (last 10)
    recent_transactions = []
    
    # Add recent payments as income
    for p in sorted(payments, key=lambda x: x.get('receiptDate', x.get('created_at', '')), reverse=True)[:5]:
        recent_transactions.append({
            "id": p.get('id', ''),
            "type": "income",
            "description": f"Fee Collection - {p.get('studentName', 'Student')}",
            "amount": p.get('amountPaid', 0),
            "date": p.get('receiptDate', p.get('created_at', '')[:10]),
            "time": "10:30 AM"
        })
    
    # Add recent expenses
    for e in sorted(expenses, key=lambda x: x.get('date', x.get('created_at', '')), reverse=True)[:5]:
        recent_transactions.append({
            "id": e.get('id', ''),
            "type": "expense",
            "description": e.get('description', e.get('category', 'Expense')),
            "amount": e.get('amount', 0),
            "date": e.get('date', e.get('created_at', '')[:10]),
            "time": "09:00 AM"
        })
    
    # Sort by date
    recent_transactions.sort(key=lambda x: x['date'], reverse=True)
    recent_transactions = recent_transactions[:10]
    
    return {
        "period": {
            "type": period,
            "label": period_label,
            "start": start_str,
            "end": end_str,
            "month": month,
            "year": year
        },
        "summary": {
            "totalIncome": total_income,
            "totalExpenses": total_expenses,
            "netProfit": net_profit,
            "profitMargin": profit_margin,
            "incomeTransactions": income_count,
            "expenseTransactions": expense_count,
            "incomeChange": income_change
        },
        "incomeBreakdown": {
            "fees": income_by_type['fees'],
            "registration": income_by_type['registration'],
            "penalties": income_by_type['penalties'],
            "other": income_by_type['other']
        },
        "expenseDistribution": expense_distribution,
        "monthlyTrends": monthly_trends,
        "recentTransactions": recent_transactions
    }



# ==================== EXCEL IMPORT/EXPORT ENDPOINTS ====================

def generate_roll_number():
    """Generate unique roll number for students"""
    year = datetime.now().year
    random_num = random.randint(1, 9999)
    return f"STU-{year}-{random_num:04d}"


def parse_date_ddmmyyyy(date_val, default=None):
    """Parse date from DD.MM.YYYY format or Excel datetime object"""
    if pd.isna(date_val) or date_val is None:
        return default or datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    # If it's already a datetime object from Excel
    if hasattr(date_val, 'strftime'):
        return date_val.strftime('%Y-%m-%d')
    
    date_str = str(date_val).strip()
    if not date_str or date_str == 'nan':
        return default or datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    # Try DD.MM.YYYY format
    if '.' in date_str:
        try:
            parts = date_str.split('.')
            if len(parts) == 3:
                day, month, year = parts
                return f"{year}-{month.zfill(2)}-{day.zfill(2)}"
        except:
            pass
    
    # Try YYYY-MM-DD format (fallback)
    if '-' in date_str and len(date_str) == 10:
        return date_str
    
    return default or datetime.now(timezone.utc).strftime("%Y-%m-%d")


@api_router.get("/import/template/{type}")
async def download_import_template(type: str):
    """Download Excel template for importing data"""
    wb = Workbook()
    ws = wb.active
    
    # Style definitions
    header_font = Font(bold=True, color="FFFFFF")
    header_fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
    thin_border = Border(
        left=Side(style='thin'),
        right=Side(style='thin'),
        top=Side(style='thin'),
        bottom=Side(style='thin')
    )
    
    if type == "students":
        ws.title = "Student Registration"
        headers = ["Roll No.", "Hall No.", "Seat No.", "Student Name*", "Registration Date (DD.MM.YYYY)", "Father's Name", "Phone No.*", "Time Slot", "Monthly Fee", "Address"]
        sample_data = [
            ["STU-2026-001", "Hall A", "H-01", "John Doe", "15.01.2026", "Robert Doe", "+91 9876543210", "06:00 AM - 02:00 PM", "1500", "123 Main Street, Delhi"],
            ["STU-2026-002", "Hall B", "H-05", "Jane Smith", "20.01.2026", "Michael Smith", "+91 9876543220", "02:00 PM - 10:00 PM", "1500", "456 Oak Avenue, Mumbai"],
            ["", "Hall A", "H-02", "Rahul Kumar", "25.01.2026", "Suresh Kumar", "+91 9876543230", "Full Day", "2000", "789 Park Road, Kolkata"],
        ]
    elif type == "staff":
        ws.title = "Staff Registration"
        headers = ["Name*", "Staff ID", "Phone No.*", "Email", "Role*", "Monthly Salary", "Joining Date (DD.MM.YYYY)", "Address"]
        sample_data = [
            ["Ravi Kumar", "STAFF-001", "+91 9876540001", "ravi@library.com", "Manager", "25000", "01.06.2025", "123 Staff Colony, Delhi"],
            ["Sita Sharma", "STAFF-002", "+91 9876540002", "sita@library.com", "Receptionist", "15000", "15.08.2025", "456 Park Road, Delhi"],
        ]
    elif type == "attendance":
        ws.title = "Attendance Import"
        headers = ["Roll No / Staff ID*", "Name*", "Date* (DD.MM.YYYY)", "Status* (Present/Absent/Late)", "Check In (HH:MM)", "Check Out (HH:MM)"]
        sample_data = [
            ["STU-2026-001", "John Doe", "03.02.2026", "Present", "08:30", "18:00"],
            ["STU-2026-002", "Jane Smith", "03.02.2026", "Late", "09:15", "17:30"],
            ["STAFF-001", "Ravi Manager", "03.02.2026", "Present", "08:00", "18:00"],
        ]
    elif type == "attendance-register":
        # Monthly attendance register template with dates as columns
        ws.title = "Monthly Attendance Register"
        
        # Get current month info for template
        now = datetime.now()
        month = now.month
        year = now.year
        import calendar
        days_in_month = calendar.monthrange(year, month)[1]
        
        # Headers: Roll No, Seat No, Name, then day numbers 1-31
        headers = ["ROLL NO", "SEAT NO", "NAME"] + [str(day) for day in range(1, days_in_month + 1)]
        
        sample_data = [
            ["5", "A-1", "SUJAL KUMAR"] + ["P" if day % 3 != 0 else "" for day in range(1, days_in_month + 1)],
            ["9", "A-2", "AJIT KUMAR"] + ["P" if day % 2 == 0 else "" for day in range(1, days_in_month + 1)],
            ["13", "B-1", "SONALI KUMARI"] + ["P" for _ in range(1, days_in_month + 1)],
        ]
    elif type == "invoices":
        ws.title = "Invoice Import"
        headers = ["Roll No*", "Student Name*", "Amount Paid*", "Dues", "Payment Date (DD.MM.YYYY)", "Starts At (DD.MM.YYYY)", "Valid Till (DD.MM.YYYY)", "Receipt Number", "Phone No."]
        sample_data = [
            ["STU-2026-001", "John Doe", "1500", "0", "01.02.2026", "01.02.2026", "28.02.2026", "RCP-2026-001", "+91 9876543210"],
            ["STU-2026-002", "Jane Smith", "1000", "500", "01.02.2026", "01.02.2026", "28.02.2026", "RCP-2026-002", "+91 9876543220"],
        ]
    else:
        raise HTTPException(status_code=400, detail="Invalid template type. Use: students, staff, attendance, attendance-register, or invoices")
    
    # Write headers
    for col, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=header)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal='center')
        cell.border = thin_border
        ws.column_dimensions[cell.column_letter].width = 20
    
    # Write sample data
    for row_idx, row_data in enumerate(sample_data, 2):
        for col_idx, value in enumerate(row_data, 1):
            cell = ws.cell(row=row_idx, column=col_idx, value=value)
            cell.border = thin_border
    
    # Add instructions sheet
    instructions = wb.create_sheet("Instructions")
    instructions["A1"] = "Import Instructions"
    instructions["A1"].font = Font(bold=True, size=14)
    instructions["A3"] = "1. Fields marked with * are required"
    instructions["A4"] = "2. Do not modify the header row"
    instructions["A5"] = "3. Delete the sample data rows before adding your data"
    instructions["A6"] = "4. Save the file as .xlsx format"
    instructions["A7"] = f"5. Template type: {type.upper()}"
    
    # Save to bytes
    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    
    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={type}_import_template.xlsx"}
    )


@api_router.post("/import/students")
async def import_students(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    """Import students from Excel file"""
    if not file.filename.endswith(('.xlsx', '.xls')):
        raise HTTPException(status_code=400, detail="Please upload an Excel file (.xlsx or .xls)")
    
    try:
        contents = await file.read()
        df = pd.read_excel(io.BytesIO(contents), engine='openpyxl')
        
        # Clean column names - remove asterisks and extra spaces
        df.columns = df.columns.str.strip().str.replace('*', '', regex=False)
        
        results = {"success": 0, "failed": 0, "errors": []}
        
        for idx, row in df.iterrows():
            try:
                # Get student name (required)
                name = str(row.get('Student Name', '')).strip()
                if not name or name == 'nan':
                    # Try alternative column names for backward compatibility
                    name = str(row.get('Name', '')).strip()
                
                # Get phone (required)
                phone = str(row.get('Phone No.', '')).strip()
                
                if not name or not phone or name == 'nan' or phone == 'nan':
                    results["errors"].append(f"Row {idx + 2}: Missing required fields (Student Name, Phone No.)")
                    results["failed"] += 1
                    continue
                
                # Get roll number from file or generate new one
                roll_no = str(row.get('Roll No.', '')).strip() if pd.notna(row.get('Roll No.')) else None
                if not roll_no or roll_no == 'nan':
                    # Try alternative column name
                    roll_no = str(row.get('Roll No', '')).strip() if pd.notna(row.get('Roll No')) else None
                if not roll_no or roll_no == 'nan':
                    roll_no = generate_roll_number()
                
                # Check if student already exists by roll number or phone
                existing = await db.students.find_one({"$or": [{"rollNo": roll_no}, {"phone": phone}]})
                if existing:
                    results["errors"].append(f"Row {idx + 2}: Student with Roll No {roll_no} or Phone {phone} already exists")
                    results["failed"] += 1
                    continue
                
                # Parse registration date (DD.MM.YYYY format)
                reg_date = parse_date_ddmmyyyy(row.get('Registration Date (DD.MM.YYYY)'))
                
                # Get Hall No. and Seat No.
                hall_no = str(row.get('Hall No.', '')).strip() if pd.notna(row.get('Hall No.')) else None
                seat_no = str(row.get('Seat No.', '')).strip() if pd.notna(row.get('Seat No.')) else None
                if not seat_no or seat_no == 'nan':
                    # Try alternative column name
                    seat_no = str(row.get('Seat No', '')).strip() if pd.notna(row.get('Seat No')) else None
                
                # Get Time Slot
                time_slot = str(row.get('Time Slot', '')).strip() if pd.notna(row.get('Time Slot')) else None
                if not time_slot or time_slot == 'nan':
                    time_slot = '06:00 AM - 02:00 PM'  # Default
                
                student_data = {
                    "id": str(uuid.uuid4()),
                    "rollNo": roll_no,
                    "name": name,
                    "fatherName": str(row.get("Father's Name", '')).strip() if pd.notna(row.get("Father's Name")) else None,
                    "phone": phone,
                    "roomNo": hall_no if hall_no and hall_no != 'nan' else None,
                    "seatNo": seat_no if seat_no and seat_no != 'nan' else None,
                    "timeSlot": time_slot,
                    "monthlyFee": float(row.get('Monthly Fee', 1500)) if pd.notna(row.get('Monthly Fee')) else 1500,
                    "feeDue": float(row.get('Monthly Fee', 1500)) if pd.notna(row.get('Monthly Fee')) else 1500,
                    "address": str(row.get('Address', '')).strip() if pd.notna(row.get('Address')) else None,
                    "presentAddress": str(row.get('Address', '')).strip() if pd.notna(row.get('Address')) else None,
                    "status": "Active",
                    "joiningDate": reg_date,
                    "registrationDate": reg_date,
                    "created_at": datetime.now(timezone.utc).isoformat(),
                    "userId": current_user['id']
                }
                
                await db.students.insert_one(student_data)
                results["success"] += 1
                
            except Exception as e:
                results["errors"].append(f"Row {idx + 2}: {str(e)}")
                results["failed"] += 1
        
        return results
        
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to process file: {str(e)}")


def generate_staff_id():
    """Generate unique staff ID"""
    random_num = random.randint(1, 999)
    return f"STAFF-{random_num:03d}"


@api_router.post("/import/staff")
async def import_staff(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    """Import staff from Excel file"""
    if not file.filename.endswith(('.xlsx', '.xls')):
        raise HTTPException(status_code=400, detail="Please upload an Excel file (.xlsx or .xls)")
    
    try:
        contents = await file.read()
        df = pd.read_excel(io.BytesIO(contents), engine='openpyxl')
        
        # Clean column names
        df.columns = df.columns.str.strip().str.replace('*', '', regex=False)
        
        results = {"success": 0, "failed": 0, "errors": []}
        
        for idx, row in df.iterrows():
            try:
                name = str(row.get('Name', '')).strip()
                phone = str(row.get('Phone No.', '')).strip()
                role = str(row.get('Role', '')).strip()
                
                if not name or not phone or not role or name == 'nan' or phone == 'nan':
                    results["errors"].append(f"Row {idx + 2}: Missing required fields (Name, Phone No., Role)")
                    results["failed"] += 1
                    continue
                
                # Get staff ID from file or generate new one
                staff_id = str(row.get('Staff ID', '')).strip() if pd.notna(row.get('Staff ID')) else None
                if not staff_id or staff_id == 'nan':
                    staff_id = generate_staff_id()
                
                # Check if staff already exists by staff ID or phone
                existing = await db.staff.find_one({"$or": [{"staffId": staff_id}, {"phone": phone}]})
                if existing:
                    results["errors"].append(f"Row {idx + 2}: Staff with ID {staff_id} or Phone {phone} already exists")
                    results["failed"] += 1
                    continue
                
                # Parse joining date (DD.MM.YYYY format)
                joining_date = parse_date_ddmmyyyy(row.get('Joining Date (DD.MM.YYYY)'))
                
                staff_data = {
                    "id": str(uuid.uuid4()),
                    "staffId": staff_id,
                    "name": name,
                    "phone": phone,
                    "email": str(row.get('Email', '')).strip() if pd.notna(row.get('Email')) else None,
                    "role": role,
                    "monthlySalary": float(row.get('Monthly Salary', 0)) if pd.notna(row.get('Monthly Salary')) else 0,
                    "joiningDate": joining_date,
                    "address": str(row.get('Address', '')).strip() if pd.notna(row.get('Address')) else None,
                    "status": "Active",
                    "created_at": datetime.now(timezone.utc).isoformat(),
                    "userId": current_user['id']
                }
                
                await db.staff.insert_one(staff_data)
                results["success"] += 1
                
            except Exception as e:
                results["errors"].append(f"Row {idx + 2}: {str(e)}")
                results["failed"] += 1
        
        return results
        
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to process file: {str(e)}")


@api_router.post("/import/attendance")
async def import_attendance(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    """Import attendance records from Excel file"""
    if not file.filename.endswith(('.xlsx', '.xls')):
        raise HTTPException(status_code=400, detail="Please upload an Excel file (.xlsx or .xls)")
    
    try:
        contents = await file.read()
        df = pd.read_excel(io.BytesIO(contents), engine='openpyxl')
        
        # Clean column names
        df.columns = df.columns.str.strip().str.replace('*', '', regex=False)
        
        results = {"success": 0, "failed": 0, "errors": []}
        
        for idx, row in df.iterrows():
            try:
                roll_or_staff_id = str(row.get('Roll No / Staff ID', '')).strip()
                name = str(row.get('Name', '')).strip()
                date_val = row.get('Date (DD.MM.YYYY)')
                status = str(row.get('Status (Present/Absent/Late)', '')).strip()
                
                if not roll_or_staff_id or not name or not status or roll_or_staff_id == 'nan':
                    results["errors"].append(f"Row {idx + 2}: Missing required fields")
                    results["failed"] += 1
                    continue
                
                # Handle date parsing (DD.MM.YYYY format)
                date = parse_date_ddmmyyyy(date_val)
                
                # Determine if student or staff
                is_staff = roll_or_staff_id.upper().startswith('STAFF')
                
                # Handle check in/out times
                check_in = row.get('Check In (HH:MM)')
                check_out = row.get('Check Out (HH:MM)')
                
                if pd.notna(check_in):
                    if hasattr(check_in, 'strftime'):
                        check_in = check_in.strftime('%H:%M')
                    else:
                        check_in = str(check_in).strip()
                else:
                    check_in = None
                    
                if pd.notna(check_out):
                    if hasattr(check_out, 'strftime'):
                        check_out = check_out.strftime('%H:%M')
                    else:
                        check_out = str(check_out).strip()
                else:
                    check_out = None
                
                attendance_data = {
                    "id": str(uuid.uuid4()),
                    "studentId" if not is_staff else "staffId": roll_or_staff_id,
                    "studentName" if not is_staff else "staffName": name,
                    "date": date,
                    "status": status.capitalize(),
                    "checkIn": check_in,
                    "checkOut": check_out,
                    "created_at": datetime.now(timezone.utc).isoformat()
                }
                
                collection = db.staff_attendance if is_staff else db.attendance
                await collection.insert_one(attendance_data)
                results["success"] += 1
                
            except Exception as e:
                results["errors"].append(f"Row {idx + 2}: {str(e)}")
                results["failed"] += 1
        
        return results
        
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to process file: {str(e)}")


@api_router.post("/import/attendance-register")
async def import_attendance_register(
    file: UploadFile = File(...), 
    month: int = Query(..., ge=1, le=12, description="Month number (1-12)"),
    year: int = Query(..., ge=2020, le=2100, description="Year (e.g., 2026)"),
    current_user: dict = Depends(get_current_user)
):
    """
    Import monthly attendance register from Excel file.
    Format: ROLL NO, SEAT NO, NAME, 1, 2, 3, ... (day numbers)
    'P' or 'p' = Present, blank = Absent
    """
    if not file.filename.endswith(('.xlsx', '.xls')):
        raise HTTPException(status_code=400, detail="Please upload an Excel file (.xlsx or .xls)")
    
    try:
        contents = await file.read()
        df = pd.read_excel(io.BytesIO(contents), engine='openpyxl')
        
        # Clean column names - handle variations
        df.columns = [str(col).strip().upper() if isinstance(col, str) else col for col in df.columns]
        
        # Find the roll no, seat no, and name columns (handle different naming)
        roll_col = None
        seat_col = None
        name_col = None
        
        for col in df.columns:
            col_str = str(col).upper().strip()
            if 'ROLL' in col_str:
                roll_col = col
            elif 'SEAT' in col_str:
                seat_col = col
            elif 'NAME' in col_str:
                name_col = col
        
        if roll_col is None:
            raise HTTPException(status_code=400, detail="Could not find 'ROLL NO' column in the file")
        if name_col is None:
            raise HTTPException(status_code=400, detail="Could not find 'NAME' column in the file")
        
        # Get day columns (numeric columns 1-31)
        day_columns = [col for col in df.columns if isinstance(col, (int, float)) or (isinstance(col, str) and col.strip().isdigit())]
        day_columns = sorted([int(str(col).strip()) if isinstance(col, str) else int(col) for col in day_columns])
        
        import calendar
        days_in_month = calendar.monthrange(year, month)[1]
        
        results = {"success": 0, "failed": 0, "errors": [], "students_processed": 0, "attendance_records": 0, "students_created": 0}
        
        # Pre-fetch all active students to match by roll number, seat number, or name
        all_students = await db.students.find({"status": "Active"}, {"_id": 0}).to_list(1000)
        student_by_roll = {}
        student_by_seat = {}
        for student in all_students:
            roll = str(student.get('rollNo', '')).strip()
            if roll:
                student_by_roll[roll] = student
            seat = str(student.get('seatNo', '')).strip().upper()
            if seat:
                student_by_seat[seat] = student
        
        for idx, row in df.iterrows():
            try:
                roll_no = row.get(roll_col)
                name = row.get(name_col)
                seat = row.get(seat_col) if seat_col else None
                
                # Skip empty rows
                if pd.isna(roll_no) or str(roll_no).strip() == '' or str(roll_no).strip().lower() == 'nan':
                    continue
                
                # Clean and convert roll number - handle float values like 5.0
                roll_no_raw = roll_no
                if isinstance(roll_no, float):
                    roll_no = str(int(roll_no))
                else:
                    roll_no = str(roll_no).strip()
                    # Remove .0 suffix if present
                    if roll_no.endswith('.0'):
                        roll_no = roll_no[:-2]
                
                name = str(name).strip() if pd.notna(name) else ''
                seat = str(seat).strip() if pd.notna(seat) and str(seat).strip().lower() != 'nan' else None
                
                if not name or name.lower() == 'nan':
                    results["errors"].append(f"Row {idx + 2}: Missing student name for Roll No {roll_no}")
                    results["failed"] += 1
                    continue
                
                # Find the student by roll number in our database (STRICT roll number match only)
                matched_student = student_by_roll.get(roll_no)
                
                # DO NOT fallback to name matching as there may be duplicate names
                # If roll number not found, create new student
                
                if not matched_student:
                    # Create new student if not found
                    new_student_id = str(uuid.uuid4())
                    new_student = {
                        "id": new_student_id,
                        "rollNo": roll_no,
                        "name": name.upper(),
                        "seatNo": seat,
                        "status": "Active",
                        "phone": "",
                        "email": "",
                        "fatherName": "",
                        "motherName": "",
                        "address": "",
                        "timeSlot": "",
                        "monthlyFee": 0,
                        "created_at": datetime.now(timezone.utc).isoformat()
                    }
                    await db.students.insert_one(new_student)
                    matched_student = new_student
                    student_by_roll[roll_no] = matched_student
                    if seat:
                        student_by_seat[seat.upper()] = matched_student
                    all_students.append(matched_student)
                    results["students_created"] += 1
                
                # Use the student's actual database ID
                student_id = matched_student.get('id')
                student_name = matched_student.get('name')
                student_seat = matched_student.get('seatNo')
                
                results["students_processed"] += 1
                
                # Process each day column
                for day in day_columns:
                    if day < 1 or day > days_in_month:
                        continue
                    
                    # Get the value for this day (handle both int and str columns)
                    day_value = None
                    for col in df.columns:
                        col_int = int(str(col).strip()) if (isinstance(col, str) and col.strip().isdigit()) else (int(col) if isinstance(col, (int, float)) else None)
                        if col_int == day:
                            day_value = row.get(col)
                            break
                    
                    # Check if present (P/p) or absent (blank/NaN)
                    is_present = False
                    if pd.notna(day_value):
                        val = str(day_value).strip().upper()
                        if val == 'P':
                            is_present = True
                    
                    # Create date string
                    date_str = f"{year}-{month:02d}-{day:02d}"
                    
                    # Check if attendance record already exists for this student and date
                    existing = await db.attendance.find_one({
                        "studentId": student_id,
                        "date": date_str
                    })
                    
                    if existing:
                        # Update existing record
                        await db.attendance.update_one(
                            {"_id": existing["_id"]},
                            {"$set": {
                                "status": "Present" if is_present else "Absent",
                                "updated_at": datetime.now(timezone.utc).isoformat()
                            }}
                        )
                    else:
                        # Create new attendance record with the correct student ID
                        attendance_data = {
                            "id": str(uuid.uuid4()),
                            "studentId": student_id,
                            "studentName": student_name,
                            "seatNo": student_seat,
                            "date": date_str,
                            "status": "Present" if is_present else "Absent",
                            "checkIn": None,
                            "checkOut": None,
                            "created_at": datetime.now(timezone.utc).isoformat()
                        }
                        await db.attendance.insert_one(attendance_data)
                    
                    results["attendance_records"] += 1
                
                results["success"] += 1
                
            except Exception as e:
                results["errors"].append(f"Row {idx + 2}: {str(e)}")
                results["failed"] += 1
        
        return {
            **results,
            "message": f"Processed {results['students_processed']} students ({results['students_created']} new), created/updated {results['attendance_records']} attendance records for {calendar.month_name[month]} {year}"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to process file: {str(e)}")


@api_router.post("/import/invoices")
async def import_invoices(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    """Import invoice/payment records from Excel file"""
    if not file.filename.endswith(('.xlsx', '.xls')):
        raise HTTPException(status_code=400, detail="Please upload an Excel file (.xlsx or .xls)")
    
    try:
        contents = await file.read()
        df = pd.read_excel(io.BytesIO(contents), engine='openpyxl')
        
        # Clean column names
        df.columns = df.columns.str.strip().str.replace('*', '', regex=False)
        
        results = {"success": 0, "failed": 0, "errors": []}
        
        for idx, row in df.iterrows():
            try:
                roll_no = str(row.get('Roll No', '')).strip()
                student_name = str(row.get('Student Name', '')).strip()
                amount_paid = row.get('Amount Paid')
                
                if not roll_no or not student_name or pd.isna(amount_paid) or roll_no == 'nan':
                    results["errors"].append(f"Row {idx + 2}: Missing required fields (Roll No, Student Name, Amount Paid)")
                    results["failed"] += 1
                    continue
                
                # Find student by roll number
                student = await db.students.find_one({"rollNo": roll_no})
                
                # Parse dates (DD.MM.YYYY format)
                payment_date = parse_date_ddmmyyyy(row.get('Payment Date (DD.MM.YYYY)'))
                starts_at = parse_date_ddmmyyyy(row.get('Starts At (DD.MM.YYYY)'), payment_date)
                valid_till = parse_date_ddmmyyyy(row.get('Valid Till (DD.MM.YYYY)'))
                
                # Get dues
                dues = float(row.get('Dues', 0)) if pd.notna(row.get('Dues')) else 0
                
                # Determine status based on dues
                status = "Paid" if dues == 0 else "Partial"
                
                payment_data = {
                    "id": str(uuid.uuid4()),
                    "studentId": student['id'] if student else roll_no,
                    "studentName": student_name,
                    "rollNo": roll_no,
                    "amountPaid": float(amount_paid),
                    "amount": float(amount_paid),
                    "dues": dues,
                    "paymentDate": payment_date,
                    "receiptDate": payment_date,
                    "startsAt": starts_at,
                    "validTill": valid_till,
                    "receiptNo": str(row.get('Receipt Number', '')).strip() if pd.notna(row.get('Receipt Number')) else f"RCP-{datetime.now().strftime('%Y%m%d')}-{random.randint(1000, 9999)}",
                    "receiptNumber": str(row.get('Receipt Number', '')).strip() if pd.notna(row.get('Receipt Number')) else f"RCP-{datetime.now().strftime('%Y%m%d')}-{random.randint(1000, 9999)}",
                    "phone": str(row.get('Phone No.', '')).strip() if pd.notna(row.get('Phone No.')) else (student.get('phone') if student else None),
                    "status": status,
                    "paymentMode": "Cash",
                    "month": datetime.strptime(payment_date, '%Y-%m-%d').strftime('%B %Y') if payment_date else datetime.now().strftime('%B %Y'),
                    "type": "Fee Payment",
                    "created_at": datetime.now(timezone.utc).isoformat(),
                    "userId": current_user['id']
                }
                
                await db.payments.insert_one(payment_data)
                results["success"] += 1
                
            except Exception as e:
                results["errors"].append(f"Row {idx + 2}: {str(e)}")
                results["failed"] += 1
        
        return results
        
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to process file: {str(e)}")



# ==================== LIBRARY PROFILE ENDPOINTS ====================

@api_router.get("/library-profile")
async def get_library_profile(current_user: dict = Depends(get_current_user)):
    """Get library profile for the current user with completion percentage"""
    profile = await db.library_profiles.find_one({"userId": current_user['id']}, {"_id": 0})
    if not profile:
        return None
    
    # Calculate completion percentage
    required_fields = ['ownerName', 'ownerEmail', 'ownerPhone', 'libraryName', 'address', 'city', 'state', 'pincode', 'totalSeats', 'workingDays']
    filled = sum(1 for field in required_fields if profile.get(field) and str(profile.get(field)).strip() and profile.get(field) != 0)
    profile['completionPercentage'] = round((filled / len(required_fields)) * 100)
    
    # Add missing fields list for frontend
    missing_fields = [field for field in required_fields if not profile.get(field) or not str(profile.get(field)).strip() or profile.get(field) == 0]
    profile['missingFields'] = missing_fields
    
    return profile


@api_router.post("/library-profile", response_model=LibraryProfile)
async def create_library_profile(data: LibraryProfileCreate, current_user: dict = Depends(get_current_user)):
    """Create library profile for the current user"""
    # Check if profile already exists
    existing = await db.library_profiles.find_one({"userId": current_user['id']})
    if existing:
        raise HTTPException(status_code=400, detail="Library profile already exists. Use PUT to update.")
    
    profile = LibraryProfile(**data.model_dump(), userId=current_user['id'])
    profile_dict = profile.model_dump()
    profile_dict['created_at'] = profile_dict['created_at'].isoformat()
    
    await db.library_profiles.insert_one(profile_dict)
    return profile


@api_router.put("/library-profile")
async def update_library_profile(data: LibraryProfileUpdate, current_user: dict = Depends(get_current_user)):
    """Update library profile for the current user - creates if not exists (upsert)"""
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    
    # If profile doesn't exist, create it with the update data
    existing = await db.library_profiles.find_one({"userId": current_user['id']})
    if not existing:
        # Create new profile with provided data
        profile_data = {
            "id": str(uuid.uuid4()),
            "userId": current_user['id'],
            "created_at": datetime.now(timezone.utc).isoformat(),
            **update_data
        }
        await db.library_profiles.insert_one(profile_data)
        result = await db.library_profiles.find_one({"userId": current_user['id']}, {"_id": 0})
    else:
        if not update_data:
            result = serialize_doc(existing)
        else:
            update_data['updated_at'] = datetime.now(timezone.utc).isoformat()
            
            result = await db.library_profiles.find_one_and_update(
                {"userId": current_user['id']},
                {"$set": update_data},
                return_document=True
            )
            result = serialize_doc(result)
    
    # Calculate completion percentage
    required_fields = ['ownerName', 'ownerEmail', 'ownerPhone', 'libraryName', 'address', 'city', 'state', 'pincode', 'totalSeats', 'workingDays']
    filled = sum(1 for field in required_fields if result.get(field) and str(result.get(field)).strip() and result.get(field) != 0)
    result['completionPercentage'] = round((filled / len(required_fields)) * 100)
    
    return result


@api_router.patch("/library-profile")
async def patch_library_profile(data: dict, current_user: dict = Depends(get_current_user)):
    """Partially update specific fields of library profile (lightweight update)"""
    if not data:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    # Only allow specific fields to be updated via PATCH
    allowed_fields = {
        'ownerName', 'ownerEmail', 'ownerPhone', 'ownerAlternatePhone', 'ownerDob', 'ownerGender',
        'libraryName', 'establishedYear', 'registrationNumber', 'gstNumber',
        'address', 'city', 'state', 'pincode', 'landmark', 'googleMapLink',
        'totalSeats', 'occupiedSeats', 'openingTime', 'closingTime', 'workingDays',
        'website', 'instagram', 'facebook', 'monthlyFee', 'quarterlyFee', 'yearlyFee',
        'registrationFee', 'securityDeposit'
    }
    
    update_data = {k: v for k, v in data.items() if k in allowed_fields}
    if not update_data:
        raise HTTPException(status_code=400, detail="No valid fields to update")
    
    update_data['updated_at'] = datetime.now(timezone.utc).isoformat()
    
    result = await db.library_profiles.find_one_and_update(
        {"userId": current_user['id']},
        {"$set": update_data},
        return_document=True
    )
    
    if not result:
        raise HTTPException(status_code=404, detail="Library profile not found")
    
    # Calculate completion percentage and missing fields like in GET endpoint
    required_fields = ['ownerName', 'ownerEmail', 'ownerPhone', 'libraryName', 'address', 'city', 'state', 'pincode', 'totalSeats', 'workingDays']
    filled = sum(1 for field in required_fields if result.get(field) and str(result.get(field)).strip() and result.get(field) != 0)
    result['completionPercentage'] = round((filled / len(required_fields)) * 100)
    
    # Add missing fields array
    missing_fields = [field for field in required_fields if not result.get(field) or not str(result.get(field)).strip() or result.get(field) == 0]
    result['missingFields'] = missing_fields
    
    # Remove MongoDB _id field
    result.pop('_id', None)
    
    return result


@api_router.delete("/library-profile")
async def delete_library_profile(current_user: dict = Depends(get_current_user)):
    """Delete library profile for the current user"""
    result = await db.library_profiles.delete_one({"userId": current_user['id']})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Library profile not found")
    return {"message": "Library profile deleted successfully"}


@api_router.get("/library-profile/exists")
async def check_library_profile_exists(current_user: dict = Depends(get_current_user)):
    """Check if library profile exists for the current user"""
    profile = await db.library_profiles.find_one({"userId": current_user['id']})
    return {"exists": profile is not None}


@api_router.post("/library-profile/admission-form")
async def upload_admission_form(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user)
):
    """Upload admission form template for the library"""
    import uuid
    import os
    
    # Validate file type
    allowed_types = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg', 
                     'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Invalid file type. Allowed: PDF, DOC, DOCX, JPG, PNG")
    
    # Create uploads directory if it doesn't exist
    upload_dir = os.path.join(os.path.dirname(__file__), 'uploads', 'admission_forms')
    os.makedirs(upload_dir, exist_ok=True)
    
    # Generate unique filename
    file_ext = os.path.splitext(file.filename)[1]
    unique_filename = f"{uuid.uuid4()}{file_ext}"
    file_path = os.path.join(upload_dir, unique_filename)
    
    # Save file
    content = await file.read()
    with open(file_path, 'wb') as f:
        f.write(content)
    
    # Generate URL - use the uploads path that's already mounted
    file_url = f"/uploads/admission_forms/{unique_filename}"
    
    # Update library profile with admission form URL
    result = await db.library_profiles.find_one_and_update(
        {"userId": current_user['id']},
        {"$push": {"admissionFormUrls": file_url}},
        return_document=True
    )
    
    if not result:
        # If profile doesn't exist, create it with the file
        await db.library_profiles.insert_one({
            "userId": current_user['id'],
            "admissionFormUrls": [file_url],
            "created_at": datetime.now(timezone.utc)
        })
    
    return {"url": file_url, "filename": file.filename}


@api_router.delete("/library-profile/admission-form")
async def delete_admission_form(
    data: dict,
    current_user: dict = Depends(get_current_user)
):
    """Delete an admission form from library profile"""
    import os
    
    file_url = data.get('fileUrl')
    if not file_url:
        raise HTTPException(status_code=400, detail="fileUrl is required")
    
    # Remove from database
    await db.library_profiles.update_one(
        {"userId": current_user['id']},
        {"$pull": {"admissionFormUrls": file_url}}
    )
    
    # Delete physical file
    filename = file_url.split('/')[-1]
    file_path = os.path.join(os.path.dirname(__file__), 'uploads', 'admission_forms', filename)
    if os.path.exists(file_path):
        os.remove(file_path)
    
    return {"success": True}


@api_router.post("/library-profile/upload-image")
async def upload_profile_image(
    file: UploadFile = File(...),
    imageType: str = Form(...),  # 'owner_photo' or 'library_logo'
    current_user: dict = Depends(get_current_user)
):
    """Upload owner photo or library logo"""
    import uuid
    import os
    
    # Validate file type
    allowed_types = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp']
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Invalid file type. Allowed: JPG, PNG, WEBP")
    
    # Create uploads directory
    upload_dir = os.path.join(os.path.dirname(__file__), 'uploads', 'profile_images')
    os.makedirs(upload_dir, exist_ok=True)
    
    # Generate unique filename
    file_ext = os.path.splitext(file.filename)[1] or '.jpg'
    unique_filename = f"{imageType}_{current_user['id']}_{uuid.uuid4()}{file_ext}"
    file_path = os.path.join(upload_dir, unique_filename)
    
    # Save file
    content = await file.read()
    with open(file_path, 'wb') as f:
        f.write(content)
    
    # Generate URL
    file_url = f"/api/uploads/profile_images/{unique_filename}"
    
    # Determine which field to update
    field_name = 'ownerPhotoUrl' if imageType == 'owner_photo' else 'libraryLogoUrl'
    
    # Update library profile
    result = await db.library_profiles.find_one_and_update(
        {"userId": current_user['id']},
        {"$set": {field_name: file_url}},
        return_document=True
    )
    
    if not result:
        # Create profile with image if it doesn't exist
        await db.library_profiles.insert_one({
            "userId": current_user['id'],
            field_name: file_url,
            "created_at": datetime.now(timezone.utc).isoformat()
        })
    
    return {"url": file_url, "field": field_name}


# ==================== FEE REMINDER ENDPOINTS ====================

async def send_notification(reminder_type: str, student: dict, amount: float, message: str):
    """
    Mock notification sender - replace with real provider (SendGrid, Twilio, etc.)
    Returns: (success: bool, error_message: str or None)
    """
    # Simulate sending notification
    logger.info(f"Sending {reminder_type} notification to {student.get('name')} for ₹{amount}")
    
    # In production, integrate with:
    # - SendGrid/Resend for email
    # - Twilio for SMS
    # For now, return success (mock)
    return True, None


@api_router.get("/fee-reminders")
async def get_fee_reminders(
    status: Optional[str] = None,
    student_id: Optional[str] = Query(None),
    current_user: dict = Depends(get_current_user)
):
    """Get all fee reminders with optional filters"""
    query = {}
    if status:
        query['status'] = status
    if student_id:
        query['studentId'] = student_id
    
    reminders = await db.fee_reminders.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return reminders


@api_router.post("/fee-reminders", response_model=FeeReminder)
async def create_fee_reminder(data: FeeReminderCreate, current_user: dict = Depends(get_current_user)):
    """Create and optionally send a fee reminder"""
    reminder = FeeReminder(**data.model_dump())
    reminder_dict = reminder.model_dump()
    reminder_dict['created_at'] = reminder_dict['created_at'].isoformat()
    
    await db.fee_reminders.insert_one(reminder_dict)
    return reminder


@api_router.post("/fee-reminders/{reminder_id}/send")
async def send_fee_reminder(reminder_id: str, current_user: dict = Depends(get_current_user)):
    """Send a specific fee reminder"""
    reminder = await db.fee_reminders.find_one({"id": reminder_id})
    if not reminder:
        raise HTTPException(status_code=404, detail="Reminder not found")
    
    # Build message
    message = reminder.get('message') or f"Dear {reminder['studentName']}, this is a reminder that your library fee of ₹{reminder['amountDue']} is due. Please make the payment at your earliest convenience."
    
    # Send notification
    success, error = await send_notification(
        reminder.get('reminderType', 'email'),
        {"name": reminder['studentName'], "email": reminder.get('studentEmail'), "phone": reminder.get('studentPhone')},
        reminder['amountDue'],
        message
    )
    
    # Update reminder status
    update_data = {
        "status": "sent" if success else "failed",
        "sentAt": datetime.now(timezone.utc).isoformat(),
    }
    
    if not success:
        update_data["errorMessage"] = error
    
    await db.fee_reminders.update_one(
        {"id": reminder_id},
        {"$set": update_data}
    )
    
    return {
        "success": success,
        "message": "Reminder sent successfully" if success else f"Failed to send reminder: {error}",
        "reminderType": reminder.get('reminderType', 'email')
    }


# ==================== TIME SLOT SETTINGS ENDPOINTS ====================

@api_router.get("/time-slot-settings")
async def get_time_slot_settings(current_user: dict = Depends(get_current_user)):
    """Get time slot settings for the institute"""
    settings = await db.time_slot_settings.find_one({"userId": current_user['id']}, {"_id": 0})
    if not settings:
        # Return default settings
        return {
            "userId": current_user['id'],
            "operationalStart": "07:00",
            "operationalEnd": "23:00",
            "durations": [4, 5, 6, 8, 10, 12, 24],
            "preferredDuration": 8
        }
    return settings

@api_router.post("/time-slot-settings")
async def save_time_slot_settings(
    settings: dict,
    current_user: dict = Depends(get_current_user)
):
    """Save or update time slot settings for the institute"""
    settings_data = {
        "userId": current_user['id'],
        "operationalStart": settings.get("operationalStart", "07:00"),
        "operationalEnd": settings.get("operationalEnd", "23:00"),
        "durations": sorted(settings.get("durations", [4, 5, 6, 8, 10, 12, 24])),
        "preferredDuration": settings.get("preferredDuration", 8),
        "updatedAt": datetime.now(timezone.utc).isoformat()
    }
    
    # Upsert the settings
    await db.time_slot_settings.update_one(
        {"userId": current_user['id']},
        {"$set": settings_data},
        upsert=True
    )
    
    return {"message": "Time slot settings saved successfully", "settings": settings_data}


# ==================== SLOT RECOMMENDATIONS ENDPOINTS ====================

def time_to_minutes(time_str: str) -> int:
    """Convert time string (HH:MM) to minutes from midnight"""
    try:
        parts = time_str.split(':')
        return int(parts[0]) * 60 + int(parts[1])
    except:
        return 0

def minutes_to_time(mins: int) -> str:
    """Convert minutes from midnight to time string (HH:MM)"""
    h = (mins // 60) % 24
    m = mins % 60
    return f"{h:02d}:{m:02d}"

def parse_time_slot_to_minutes(time_slot: str) -> tuple:
    """Parse various time slot formats and return (start_mins, end_mins)"""
    if not time_slot:
        return (0, 0)
    
    # Handle format like "07:00-15:00"
    import re
    time_range_match = re.search(r'(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})', time_slot)
    if time_range_match:
        start = time_to_minutes(time_range_match.group(1))
        end = time_to_minutes(time_range_match.group(2))
        return (start, end)
    
    # Handle format like "6AM-2PM"
    ampm_match = re.search(r'(\d{1,2})\s*(AM|PM)\s*-\s*(\d{1,2})\s*(AM|PM)', time_slot, re.IGNORECASE)
    if ampm_match:
        start_hour = int(ampm_match.group(1))
        start_period = ampm_match.group(2).upper()
        end_hour = int(ampm_match.group(3))
        end_period = ampm_match.group(4).upper()
        
        if start_period == 'PM' and start_hour != 12:
            start_hour += 12
        if start_period == 'AM' and start_hour == 12:
            start_hour = 0
        if end_period == 'PM' and end_hour != 12:
            end_hour += 12
        if end_period == 'AM' and end_hour == 12:
            end_hour = 0
        
        return (start_hour * 60, end_hour * 60)
    
    return (0, 0)

@api_router.get("/slot-recommendations/{student_id}")
async def get_slot_recommendations(
    student_id: str,
    seat_id: str = Query(...),
    current_user: dict = Depends(get_current_user)
):
    """
    Get smart slot recommendations for a student based on:
    1. Student's stated preference
    2. Historical booking patterns
    3. Seat occupancy patterns (less crowded times)
    """
    # Get student data
    student = await db.students.find_one({"id": student_id}, {"_id": 0})
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    # Get time slot settings
    settings = await db.time_slot_settings.find_one({"userId": current_user['id']}, {"_id": 0})
    if not settings:
        settings = {
            "operationalStart": "07:00",
            "operationalEnd": "23:00",
            "durations": [4, 5, 6, 8, 10, 12, 24],
            "preferredDuration": 8
        }
    
    # Get existing assignments for this seat
    seat_assignments = await db.seat_assignments.find(
        {"seatId": seat_id, "status": "active"},
        {"_id": 0}
    ).to_list(100)
    
    # Get student's booking history
    student_history = await db.seat_assignments.find(
        {"studentId": student_id},
        {"_id": 0}
    ).to_list(100)
    
    # Get all active seat assignments to analyze occupancy patterns
    all_assignments = await db.seat_assignments.find(
        {"status": "active"},
        {"_id": 0}
    ).to_list(1000)
    
    # Analyze student's historical patterns
    historical_start_times = []
    historical_durations = []
    for booking in student_history:
        start_mins, end_mins = parse_time_slot_to_minutes(booking.get('timeSlot', ''))
        if start_mins > 0:
            historical_start_times.append(start_mins)
            duration = (end_mins - start_mins) // 60
            if duration > 0:
                historical_durations.append(duration)
    
    # Calculate average preferred start time from history
    avg_historical_start = None
    if historical_start_times:
        avg_historical_start = sum(historical_start_times) // len(historical_start_times)
    
    # Calculate most common duration from history
    common_duration = None
    if historical_durations:
        from collections import Counter
        duration_counts = Counter(historical_durations)
        common_duration = duration_counts.most_common(1)[0][0]
    
    # Analyze occupancy patterns (count bookings per hour)
    occupancy_by_hour = {h: 0 for h in range(24)}
    for assignment in all_assignments:
        start_mins, end_mins = parse_time_slot_to_minutes(assignment.get('timeSlot', ''))
        if start_mins > 0:
            start_hour = start_mins // 60
            end_hour = min(end_mins // 60, 24)
            for h in range(start_hour, end_hour):
                occupancy_by_hour[h] += 1
    
    # Calculate occupied ranges for this seat
    occupied_ranges = []
    for assignment in seat_assignments:
        start_mins, end_mins = parse_time_slot_to_minutes(assignment.get('timeSlot', ''))
        if start_mins > 0:
            occupied_ranges.append((start_mins, end_mins))
    
    # Sort and merge overlapping ranges
    occupied_ranges.sort()
    
    # Generate available slots
    op_start = time_to_minutes(settings['operationalStart'])
    op_end = time_to_minutes(settings['operationalEnd'])
    if op_end <= op_start:
        op_end += 24 * 60
    
    # Find gaps
    gaps = []
    current_start = op_start
    for occ_start, occ_end in occupied_ranges:
        if occ_start > current_start:
            gaps.append((current_start, occ_start))
        current_start = max(current_start, occ_end)
    if current_start < op_end:
        gaps.append((current_start, op_end))
    
    if not occupied_ranges:
        gaps = [(op_start, op_end)]
    
    # Generate slot options with recommendations
    slots = []
    durations = settings['durations']
    
    # Student's stated preferences
    pref_slot = student.get('preferredTimeSlot')  # 'morning', 'afternoon', 'evening', 'night', 'flexible'
    pref_start = student.get('preferredStartTime')
    pref_end = student.get('preferredEndTime')
    pref_duration = student.get('preferredDuration')
    
    for gap_start, gap_end in gaps:
        gap_duration_mins = gap_end - gap_start
        
        for duration in durations:
            duration_mins = duration * 60
            if duration_mins > gap_duration_mins:
                continue
            
            # Generate possible start times (30 min intervals)
            for start_mins in range(gap_start, gap_end - duration_mins + 1, 30):
                end_mins = start_mins + duration_mins
                
                start_time = minutes_to_time(start_mins)
                end_time = minutes_to_time(end_mins)
                slot_value = f"{start_time}-{end_time}"
                
                # Calculate recommendation score
                score = 0
                reasons = []
                
                # 1. Check stated preference match
                if pref_slot:
                    start_hour = start_mins // 60
                    if pref_slot == 'morning' and 5 <= start_hour < 12:
                        score += 30
                        reasons.append("Matches your morning preference")
                    elif pref_slot == 'afternoon' and 12 <= start_hour < 17:
                        score += 30
                        reasons.append("Matches your afternoon preference")
                    elif pref_slot == 'evening' and 17 <= start_hour < 21:
                        score += 30
                        reasons.append("Matches your evening preference")
                    elif pref_slot == 'night' and (start_hour >= 21 or start_hour < 5):
                        score += 30
                        reasons.append("Matches your night preference")
                
                # 2. Check specific time preference match
                if pref_start:
                    pref_start_mins = time_to_minutes(pref_start)
                    if abs(start_mins - pref_start_mins) <= 60:  # Within 1 hour
                        score += 25
                        reasons.append("Close to your preferred start time")
                
                # 3. Check duration preference match
                if pref_duration and duration == pref_duration:
                    score += 20
                    reasons.append(f"Matches your preferred {duration}hr duration")
                
                # 4. Check historical pattern match
                if avg_historical_start and abs(start_mins - avg_historical_start) <= 60:
                    score += 15
                    reasons.append("Based on your usual booking time")
                
                if common_duration and duration == common_duration:
                    score += 10
                    reasons.append("Duration you usually book")
                
                # 5. Check occupancy (prefer less crowded times)
                start_hour = start_mins // 60
                end_hour = min(end_mins // 60, 24)
                avg_occupancy = sum(occupancy_by_hour.get(h, 0) for h in range(start_hour, end_hour)) / max(1, end_hour - start_hour)
                
                if avg_occupancy < 5:
                    score += 10
                    reasons.append("Less crowded time slot")
                elif avg_occupancy < 10:
                    score += 5
                
                # 6. Bonus for institute's preferred duration
                if duration == settings.get('preferredDuration'):
                    score += 5
                
                # Format display label
                start_h = start_mins // 60
                start_m = start_mins % 60
                end_h = end_mins // 60
                end_m = end_mins % 60
                
                start_12 = start_h if start_h <= 12 else start_h - 12
                if start_12 == 0:
                    start_12 = 12
                start_ampm = 'AM' if start_h < 12 else 'PM'
                
                end_12 = end_h if end_h <= 12 else end_h - 12
                if end_12 == 0:
                    end_12 = 12
                end_ampm = 'AM' if end_h < 12 else 'PM'
                
                label = f"{start_12}:{start_m:02d} {start_ampm} - {end_12}:{end_m:02d} {end_ampm} ({duration}hr)"
                
                slots.append({
                    "id": slot_value,
                    "value": slot_value,
                    "label": label,
                    "duration": duration,
                    "startTime": start_time,
                    "endTime": end_time,
                    "isReserved": duration == 24,
                    "score": score,
                    "isRecommended": score >= 30,
                    "reasons": reasons[:3]  # Top 3 reasons
                })
    
    # Sort by score (highest first), then by start time
    slots.sort(key=lambda x: (-x['score'], x['startTime']))
    
    # Add recommendation badges
    if slots:
        max_score = slots[0]['score']
        for slot in slots:
            if slot['score'] == max_score and max_score >= 30:
                slot['badge'] = 'TOP PICK'
            elif slot['score'] >= 30:
                slot['badge'] = 'RECOMMENDED'
            elif slot['score'] >= 15:
                slot['badge'] = 'GOOD MATCH'
    
    return {
        "studentId": student_id,
        "studentName": student.get('name'),
        "seatId": seat_id,
        "slots": slots,
        "preferences": {
            "stated": {
                "timeSlot": pref_slot,
                "startTime": pref_start,
                "endTime": pref_end,
                "duration": pref_duration
            },
            "learned": {
                "avgStartTime": minutes_to_time(avg_historical_start) if avg_historical_start else None,
                "commonDuration": common_duration,
                "bookingCount": len(student_history)
            }
        }
    }

@api_router.post("/students/{student_id}/preferences")
async def update_student_preferences(
    student_id: str,
    preferences: dict,
    current_user: dict = Depends(get_current_user)
):
    """Update student's time slot preferences"""
    student = await db.students.find_one({"id": student_id})
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    update_data = {}
    if 'preferredTimeSlot' in preferences:
        update_data['preferredTimeSlot'] = preferences['preferredTimeSlot']
    if 'preferredStartTime' in preferences:
        update_data['preferredStartTime'] = preferences['preferredStartTime']
    if 'preferredEndTime' in preferences:
        update_data['preferredEndTime'] = preferences['preferredEndTime']
    if 'preferredDuration' in preferences:
        update_data['preferredDuration'] = preferences['preferredDuration']
    
    if update_data:
        await db.students.update_one(
            {"id": student_id},
            {"$set": update_data}
        )
    
    return {"message": "Preferences updated successfully", "preferences": update_data}


# ==================== QUICK BOOKING / SUGGESTED STUDENTS ====================

@api_router.get("/seats/{seat_id}/suggested-students")
async def get_suggested_students_for_seat(
    seat_id: str,
    time_slot: Optional[str] = Query(None, description="Freed time slot (e.g., '09:00-17:00')"),
    current_user: dict = Depends(get_current_user)
):
    """
    Get suggested students for a seat based on:
    1. Previous booking history for this seat
    2. Students whose preferences match the freed time slot
    3. Active students without current seat assignments
    """
    suggestions = []
    
    # Get all active students
    active_students = await db.students.find({"status": "Active"}, {"_id": 0}).to_list(1000)
    
    # Get current seat assignments (to find students without seats)
    current_assignments = await db.seat_assignments.find(
        {"status": "active"},
        {"_id": 0}
    ).to_list(1000)
    assigned_student_ids = {a.get('studentId') for a in current_assignments}
    
    # Get booking history for this seat
    seat_history = await db.seat_assignments.find(
        {"seatId": seat_id},
        {"_id": 0}
    ).to_list(500)
    
    # Count bookings per student for this seat
    seat_booking_counts = {}
    for booking in seat_history:
        sid = booking.get('studentId')
        if sid:
            seat_booking_counts[sid] = seat_booking_counts.get(sid, 0) + 1
    
    # Parse freed time slot if provided
    freed_start_mins = None
    freed_end_mins = None
    if time_slot:
        freed_start_mins, freed_end_mins = parse_time_slot_to_minutes(time_slot)
    
    # Get waitlist entries for this seat
    waitlist_entries = await db.waitlist.find(
        {"seatId": seat_id, "status": "waiting"},
        {"_id": 0}
    ).to_list(100)
    waitlist_student_ids = {w.get('studentId') for w in waitlist_entries}
    
    for student in active_students:
        student_id = student.get('id')
        score = 0
        reasons = []
        
        # Check if student is on waitlist for this seat (highest priority)
        if student_id in waitlist_student_ids:
            score += 100
            reasons.append("On waitlist for this seat")
        
        # Check previous bookings for this seat
        prev_bookings = seat_booking_counts.get(student_id, 0)
        if prev_bookings > 0:
            score += min(prev_bookings * 15, 45)  # Max 45 points for history
            reasons.append(f"Booked this seat {prev_bookings}x before")
        
        # Check if student preferences match the freed slot
        if freed_start_mins and student.get('preferredTimeSlot'):
            pref = student.get('preferredTimeSlot')
            start_hour = freed_start_mins // 60
            
            if pref == 'morning' and 5 <= start_hour < 12:
                score += 25
                reasons.append("Morning preference matches")
            elif pref == 'afternoon' and 12 <= start_hour < 17:
                score += 25
                reasons.append("Afternoon preference matches")
            elif pref == 'evening' and 17 <= start_hour < 21:
                score += 25
                reasons.append("Evening preference matches")
            elif pref == 'night' and (start_hour >= 21 or start_hour < 5):
                score += 25
                reasons.append("Night preference matches")
        
        # Check specific start time preference
        if freed_start_mins and student.get('preferredStartTime'):
            pref_start = time_to_minutes(student.get('preferredStartTime'))
            if abs(freed_start_mins - pref_start) <= 60:
                score += 20
                reasons.append("Preferred start time matches")
        
        # Bonus for students without current assignments
        if student_id not in assigned_student_ids:
            score += 15
            reasons.append("Currently without seat")
        
        if score > 0:
            suggestions.append({
                "studentId": student_id,
                "name": student.get('name'),
                "rollNo": student.get('rollNo'),
                "phone": student.get('phone'),
                "preferredTimeSlot": student.get('preferredTimeSlot'),
                "score": score,
                "reasons": reasons[:3],
                "isOnWaitlist": student_id in waitlist_student_ids,
                "previousBookings": prev_bookings,
                "hasCurrentSeat": student_id in assigned_student_ids
            })
    
    # Sort by score descending
    suggestions.sort(key=lambda x: -x['score'])
    
    return {
        "seatId": seat_id,
        "freedTimeSlot": time_slot,
        "suggestions": suggestions[:10],  # Top 10
        "totalMatches": len(suggestions)
    }


# ==================== WAITLIST ENDPOINTS ====================

@api_router.get("/waitlist")
async def get_waitlist(
    seat_id: Optional[str] = Query(None),
    student_id: Optional[str] = Query(None),
    status: str = Query("waiting"),
    current_user: dict = Depends(get_current_user)
):
    """Get waitlist entries with optional filters"""
    query = {"status": status}
    if seat_id:
        query['seatId'] = seat_id
    if student_id:
        query['studentId'] = student_id
    
    entries = await db.waitlist.find(query, {"_id": 0}).sort("created_at", 1).to_list(500)
    return entries


@api_router.post("/waitlist")
async def add_to_waitlist(
    data: dict,
    current_user: dict = Depends(get_current_user)
):
    """Add a student to the waitlist for a seat/time slot"""
    student_id = data.get('studentId')
    seat_id = data.get('seatId')
    preferred_time_slot = data.get('preferredTimeSlot')
    notes = data.get('notes', '')
    
    if not student_id:
        raise HTTPException(status_code=400, detail="studentId is required")
    
    # Check if student exists
    student = await db.students.find_one({"id": student_id}, {"_id": 0})
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    # Check if already on waitlist for this seat
    if seat_id:
        existing = await db.waitlist.find_one({
            "studentId": student_id,
            "seatId": seat_id,
            "status": "waiting"
        })
        if existing:
            raise HTTPException(status_code=400, detail="Student already on waitlist for this seat")
    
    waitlist_id = str(uuid.uuid4())
    entry = {
        "id": waitlist_id,
        "studentId": student_id,
        "studentName": student.get('name'),
        "studentRollNo": student.get('rollNo'),
        "seatId": seat_id,
        "preferredTimeSlot": preferred_time_slot,
        "notes": notes,
        "status": "waiting",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "createdBy": current_user['id']
    }
    
    await db.waitlist.insert_one(entry)
    
    # Create a linked reminder of type 'waiting_list'
    reminder = {
        "id": str(uuid.uuid4()),
        "type": "waiting_list",
        "title": f"Seat Waitlist: {seat_id or 'Any Seat'}",
        "studentName": student.get('name'),
        "studentId": student_id,
        "details": f"Student waiting for seat {seat_id or 'any available'}. Preferred: {preferred_time_slot or 'Flexible'}",
        "status": "Pending",
        "phone": student.get('phone'),
        "desiredSeat": seat_id,
        "preferredSlot": preferred_time_slot,
        "notes": notes,
        "waitlistEntryId": waitlist_id,  # Link to waitlist entry
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.reminders.insert_one(reminder)
    
    return {"message": "Added to waitlist", "entry": {k: v for k, v in entry.items() if k != '_id'}}


@api_router.patch("/waitlist/{entry_id}/status")
async def update_waitlist_status(
    entry_id: str,
    status: str = Query(..., description="New status: waiting, fulfilled, cancelled"),
    current_user: dict = Depends(get_current_user)
):
    """Update waitlist entry status"""
    valid_statuses = ['waiting', 'fulfilled', 'cancelled']
    if status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {valid_statuses}")
    
    result = await db.waitlist.find_one_and_update(
        {"id": entry_id},
        {"$set": {"status": status, "updated_at": datetime.now(timezone.utc).isoformat()}},
        return_document=True
    )
    
    if not result:
        raise HTTPException(status_code=404, detail="Waitlist entry not found")
    
    # Update linked reminder status
    reminder_status = "Completed" if status == "fulfilled" else "Cancelled" if status == "cancelled" else "Pending"
    await db.reminders.update_one(
        {"waitlistEntryId": entry_id},
        {"$set": {"status": reminder_status, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    return serialize_doc(result)


@api_router.delete("/waitlist/{entry_id}")
async def remove_from_waitlist(
    entry_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Remove a waitlist entry and its linked reminder"""
    result = await db.waitlist.delete_one({"id": entry_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Waitlist entry not found")
    
    # Delete linked reminder
    await db.reminders.delete_one({"waitlistEntryId": entry_id})
    
    return {"message": "Removed from waitlist"}


# ==================== HOLIDAY ENDPOINTS ====================

@api_router.get("/holidays")
async def get_holidays(
    month: Optional[int] = Query(None, ge=1, le=12),
    year: Optional[int] = Query(None, ge=2020, le=2030),
    current_user: dict = Depends(get_current_user)
):
    """Get all holidays for the current user, optionally filtered by month/year"""
    query = {"userId": current_user['id']}
    
    if month:
        query['month'] = month
    if year:
        query['year'] = year
    
    holidays = await db.holidays.find(query, {"_id": 0}).sort("date", 1).to_list(1000)
    return holidays


@api_router.get("/holidays/{holiday_id}")
async def get_holiday(holiday_id: str, current_user: dict = Depends(get_current_user)):
    """Get a specific holiday by ID"""
    holiday = await db.holidays.find_one(
        {"id": holiday_id, "userId": current_user['id']},
        {"_id": 0}
    )
    if not holiday:
        raise HTTPException(status_code=404, detail="Holiday not found")
    return holiday


@api_router.post("/holidays", response_model=Holiday)
async def create_holiday(data: HolidayCreate, current_user: dict = Depends(get_current_user)):
    """Create a new holiday"""
    from datetime import datetime
    
    # Parse the date to extract month, year, day, and day name
    date_obj = datetime.strptime(data.date, "%Y-%m-%d")
    
    holiday = Holiday(
        date=data.date,
        name=data.name,
        description=data.description,
        month=date_obj.month,
        year=date_obj.year,
        day=date_obj.day,
        dayName=date_obj.strftime("%A"),  # Monday, Tuesday, etc.
        userId=current_user['id']
    )
    
    holiday_dict = holiday.model_dump()
    holiday_dict['created_at'] = holiday_dict['created_at'].isoformat()
    
    await db.holidays.insert_one(holiday_dict)
    return holiday


@api_router.put("/holidays/{holiday_id}")
async def update_holiday(
    holiday_id: str,
    data: HolidayUpdate,
    current_user: dict = Depends(get_current_user)
):
    """Update an existing holiday"""
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    # If date is being updated, recalculate month, year, day, dayName
    if 'date' in update_data:
        from datetime import datetime
        date_obj = datetime.strptime(update_data['date'], "%Y-%m-%d")
        update_data['month'] = date_obj.month
        update_data['year'] = date_obj.year
        update_data['day'] = date_obj.day
        update_data['dayName'] = date_obj.strftime("%A")
    
    result = await db.holidays.find_one_and_update(
        {"id": holiday_id, "userId": current_user['id']},
        {"$set": update_data},
        return_document=True
    )
    
    if not result:
        raise HTTPException(status_code=404, detail="Holiday not found")
    
    return serialize_doc(result)


@api_router.delete("/holidays/{holiday_id}")
async def delete_holiday(holiday_id: str, current_user: dict = Depends(get_current_user)):
    """Delete a holiday"""
    result = await db.holidays.delete_one(
        {"id": holiday_id, "userId": current_user['id']}
    )
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Holiday not found")
    
    return {"message": "Holiday deleted successfully"}


@api_router.get("/holidays/summary/year/{year}")
async def get_holidays_summary(
    year: int = 2026,
    current_user: dict = Depends(get_current_user)
):
    """Get summary of holidays grouped by month for a specific year"""
    holidays = await db.holidays.find(
        {"userId": current_user['id'], "year": year},
        {"_id": 0}
    ).sort("date", 1).to_list(1000)
    
    # Group by month
    by_month = {}
    for month in range(1, 13):
        by_month[month] = [h for h in holidays if h['month'] == month]
    
    return {
        "year": year,
        "totalHolidays": len(holidays),
        "byMonth": by_month
    }


@api_router.post("/fee-reminders/send-bulk")
async def send_bulk_fee_reminders(reminder_ids: List[str]):
    """Send multiple fee reminders at once"""
    results = []
    for reminder_id in reminder_ids:
        try:
            result = await send_fee_reminder(reminder_id)
            results.append({"id": reminder_id, **result})
        except HTTPException as e:
            results.append({"id": reminder_id, "success": False, "message": str(e.detail)})
    
    success_count = len([r for r in results if r.get('success')])
    return {
        "totalSent": success_count,
        "totalFailed": len(results) - success_count,
        "results": results
    }


@api_router.get("/fee-reminders/overdue-students")
async def get_overdue_students():
    """Get list of students with overdue fees for reminder generation"""
    # Find students with pending/overdue fees
    students = await db.students.find({
        "status": "Active",
        "$or": [
            {"feesStatus": "Pending"},
            {"feesStatus": "Overdue"},
            {"feesStatus": "Partial"}
        ]
    }, {"_id": 0}).to_list(1000)
    
    overdue_list = []
    for student in students:
        # Calculate amount due
        amount_paid = student.get('amountPaid', 0) or 0
        fee_due = student.get('feeDue', 0) or 0
        
        # Check if there's actually an amount due
        if fee_due > 0 or student.get('feesStatus') in ['Pending', 'Overdue']:
            overdue_list.append({
                "studentId": student.get('id'),
                "rollNo": student.get('rollNo'),
                "name": student.get('name'),
                "phone": student.get('phone'),
                "email": student.get('email'),
                "amountDue": fee_due if fee_due > 0 else 0,
                "amountPaid": amount_paid,
                "feesStatus": student.get('feesStatus'),
                "validity": student.get('validity'),
                "seatNo": student.get('seatNo'),
                "timeSlot": student.get('timeSlot')
            })
    
    return {
        "totalOverdue": len(overdue_list),
        "totalAmountDue": sum(s.get('amountDue', 0) for s in overdue_list),
        "students": overdue_list
    }


@api_router.post("/fee-reminders/generate-for-overdue")
async def generate_reminders_for_overdue(
    reminder_type: str = Query(default="email", description="email, sms, or both"),
    auto_send: bool = Query(default=False, description="Automatically send after generation")
):
    """Generate fee reminders for all students with overdue fees"""
    overdue_data = await get_overdue_students()
    students = overdue_data['students']
    
    created_reminders = []
    for student in students:
        if student['amountDue'] <= 0:
            continue
            
        # Check if reminder already exists for today
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        existing = await db.fee_reminders.find_one({
            "studentId": student['studentId'],
            "created_at": {"$regex": f"^{today}"}
        })
        
        if existing:
            continue  # Skip if already reminded today
        
        # Create reminder
        reminder_data = FeeReminderCreate(
            studentId=student['studentId'],
            studentName=student['name'],
            studentPhone=student.get('phone'),
            studentEmail=student.get('email'),
            amountDue=student['amountDue'],
            reminderType=reminder_type,
            message=f"Dear {student['name']}, this is a reminder that your library fee of ₹{student['amountDue']} is pending. Please make the payment to continue enjoying our services."
        )
        
        reminder = FeeReminder(**reminder_data.model_dump())
        reminder_dict = reminder.model_dump()
        reminder_dict['created_at'] = reminder_dict['created_at'].isoformat()
        
        await db.fee_reminders.insert_one(reminder_dict)
        created_reminders.append(reminder_dict)
    
    # Auto-send if requested
    sent_count = 0
    if auto_send and created_reminders:
        for reminder in created_reminders:
            try:
                await send_fee_reminder(reminder['id'])
                sent_count += 1
            except Exception as e:
                logger.error(f"Failed to send reminder {reminder['id']}: {e}")
    
    return {
        "message": f"Generated {len(created_reminders)} reminders" + (f", sent {sent_count}" if auto_send else ""),
        "generatedCount": len(created_reminders),
        "sentCount": sent_count if auto_send else 0,
        "reminders": created_reminders
    }


@api_router.get("/fee-reminders/stats")
async def get_fee_reminder_stats():
    """Get statistics about fee reminders"""
    total = await db.fee_reminders.count_documents({})
    sent = await db.fee_reminders.count_documents({"status": "sent"})
    pending = await db.fee_reminders.count_documents({"status": "pending"})
    failed = await db.fee_reminders.count_documents({"status": "failed"})
    
    # Get reminders sent today
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    sent_today = await db.fee_reminders.count_documents({
        "status": "sent",
        "sentAt": {"$regex": f"^{today}"}
    })
    
    # Get overdue student count
    overdue_data = await get_overdue_students()
    
    return {
        "totalReminders": total,
        "sent": sent,
        "pending": pending,
        "failed": failed,
        "sentToday": sent_today,
        "overdueStudents": overdue_data['totalOverdue'],
        "totalAmountDue": overdue_data['totalAmountDue']
    }


@api_router.delete("/fee-reminders/{reminder_id}")
async def delete_fee_reminder(reminder_id: str):
    """Delete a fee reminder"""
    result = await db.fee_reminders.delete_one({"id": reminder_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Reminder not found")
    return {"message": "Reminder deleted"}





# ==================== FILE UPLOAD ENDPOINTS ====================

ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"]
MAX_FILE_SIZE = 5 * 1024 * 1024  # 5MB
COMPRESSION_QUALITY = 85  # JPEG quality (0-100)
MAX_IMAGE_DIMENSION = 1200  # Max width/height in pixels


def compress_image(contents: bytes, max_dimension: int = MAX_IMAGE_DIMENSION, quality: int = COMPRESSION_QUALITY) -> tuple[bytes, str]:
    """
    Compress and resize image to optimize storage.
    Returns compressed bytes and format extension.
    Only compresses if result is smaller than original.
    """
    try:
        img = Image.open(io.BytesIO(contents))
        original_format = img.format or 'JPEG'
        
        # Track if we need to resize
        needs_resize = img.width > max_dimension or img.height > max_dimension
        
        # Convert RGBA to RGB for JPEG (removes alpha channel)
        if img.mode in ('RGBA', 'P'):
            img = img.convert('RGB')
        
        # Resize if larger than max dimension while maintaining aspect ratio
        if needs_resize:
            img.thumbnail((max_dimension, max_dimension), Image.Resampling.LANCZOS)
        
        # Try JPEG compression
        output_jpeg = io.BytesIO()
        img.save(output_jpeg, format='JPEG', quality=quality, optimize=True)
        jpeg_size = output_jpeg.tell()
        
        # Also try PNG if original was PNG (for images with lots of solid colors)
        if original_format == 'PNG':
            output_png = io.BytesIO()
            img.save(output_png, format='PNG', optimize=True)
            png_size = output_png.tell()
            
            # Use smallest option
            if png_size < jpeg_size and png_size < len(contents):
                output_png.seek(0)
                return output_png.read(), 'png'
        
        # If JPEG is smaller than original, use it
        if jpeg_size < len(contents):
            output_jpeg.seek(0)
            return output_jpeg.read(), 'jpg'
        
        # If nothing is smaller and we didn't resize, return original
        if not needs_resize:
            return contents, original_format.lower() if original_format else 'jpg'
        
        # We resized, so use JPEG even if larger
        output_jpeg.seek(0)
        return output_jpeg.read(), 'jpg'
        
    except Exception as e:
        logging.warning(f"Image compression failed: {e}, using original")
        return contents, 'jpg'


@api_router.post("/upload/photo/{entity_type}/{entity_id}")
async def upload_photo(
    entity_type: str,
    entity_id: str,
    file: UploadFile = File(...)
):
    """
    Upload a photo for a student or staff member
    entity_type: 'student' or 'staff'
    entity_id: the ID of the student or staff member
    """
    if entity_type not in ['student', 'staff']:
        raise HTTPException(status_code=400, detail="Invalid entity type. Use 'student' or 'staff'")
    
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail=f"Invalid file type. Allowed: {', '.join(ALLOWED_IMAGE_TYPES)}")
    
    # Check file size
    contents = await file.read()
    original_size = len(contents)
    if original_size > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail=f"File too large. Maximum size: {MAX_FILE_SIZE / 1024 / 1024}MB")
    
    # Compress image
    compressed_contents, ext = compress_image(contents)
    compressed_size = len(compressed_contents)
    
    # Generate unique filename
    unique_filename = f"{entity_type}_{entity_id}_{uuid.uuid4().hex[:8]}.{ext}"
    file_path = UPLOAD_DIR / "photos" / unique_filename
    
    # Save the compressed file
    with open(file_path, "wb") as f:
        f.write(compressed_contents)
    
    # Generate URL path
    photo_url = f"/uploads/photos/{unique_filename}"
    
    # Update the entity's photo field in database
    collection = db.students if entity_type == 'student' else db.staff
    field_name = 'photoUrl'
    
    result = await collection.find_one_and_update(
        {"id": entity_id},
        {"$set": {field_name: photo_url}},
        return_document=True
    )
    
    if not result:
        # Delete the uploaded file if entity not found
        file_path.unlink(missing_ok=True)
        raise HTTPException(status_code=404, detail=f"{entity_type.capitalize()} not found")
    
    compression_ratio = round((1 - compressed_size / original_size) * 100, 1) if original_size > 0 else 0
    
    return {
        "message": "Photo uploaded successfully",
        "photoUrl": photo_url,
        "filename": unique_filename,
        "originalSize": original_size,
        "compressedSize": compressed_size,
        "compressionRatio": f"{compression_ratio}%"
    }


@api_router.post("/upload/signature/{entity_type}/{entity_id}")
async def upload_signature(
    entity_type: str,
    entity_id: str,
    file: UploadFile = File(...)
):
    """Upload a signature image for a student or staff member"""
    if entity_type not in ['student', 'staff']:
        raise HTTPException(status_code=400, detail="Invalid entity type")
    
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail="Invalid file type")
    
    contents = await file.read()
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File too large")
    
    # Compress signature (smaller dimension for signatures)
    compressed_contents, ext = compress_image(contents, max_dimension=800, quality=90)
    
    unique_filename = f"sig_{entity_type}_{entity_id}_{uuid.uuid4().hex[:8]}.{ext}"
    file_path = UPLOAD_DIR / "signatures" / unique_filename
    
    with open(file_path, "wb") as f:
        f.write(compressed_contents)
    
    signature_url = f"/uploads/signatures/{unique_filename}"
    
    collection = db.students if entity_type == 'student' else db.staff
    result = await collection.find_one_and_update(
        {"id": entity_id},
        {"$set": {"signatureUrl": signature_url}},
        return_document=True
    )
    
    if not result:
        file_path.unlink(missing_ok=True)
        raise HTTPException(status_code=404, detail=f"{entity_type.capitalize()} not found")
    
    return {
        "message": "Signature uploaded successfully",
        "signatureUrl": signature_url,
        "filename": unique_filename
    }


@api_router.post("/upload/document/{entity_type}/{entity_id}")
async def upload_document(
    entity_type: str,
    entity_id: str,
    doc_type: str = Query(..., description="Type: addressProofFront, addressProofBack"),
    file: UploadFile = File(...)
):
    """Upload identity/address proof documents"""
    if entity_type not in ['student', 'staff']:
        raise HTTPException(status_code=400, detail="Invalid entity type")
    
    if doc_type not in ['addressProofFront', 'addressProofBack']:
        raise HTTPException(status_code=400, detail="Invalid document type")
    
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail="Invalid file type")
    
    contents = await file.read()
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File too large")
    
    # Compress document (higher quality for readability)
    compressed_contents, ext = compress_image(contents, max_dimension=1500, quality=88)
    
    unique_filename = f"doc_{entity_type}_{entity_id}_{doc_type}_{uuid.uuid4().hex[:8]}.{ext}"
    file_path = UPLOAD_DIR / "documents" / unique_filename
    
    with open(file_path, "wb") as f:
        f.write(compressed_contents)
    
    doc_url = f"/uploads/documents/{unique_filename}"
    
    collection = db.students if entity_type == 'student' else db.staff
    field_name = f"{doc_type}Url"
    
    result = await collection.find_one_and_update(
        {"id": entity_id},
        {"$set": {field_name: doc_url}},
        return_document=True
    )
    
    if not result:
        file_path.unlink(missing_ok=True)
        raise HTTPException(status_code=404, detail=f"{entity_type.capitalize()} not found")
    
    return {
        "message": "Document uploaded successfully",
        "documentUrl": doc_url,
        "filename": unique_filename,
        "docType": doc_type
    }


@api_router.delete("/upload/{file_type}/{filename}")
async def delete_uploaded_file(file_type: str, filename: str):
    """Delete an uploaded file"""
    if file_type not in ['photos', 'signatures', 'documents']:
        raise HTTPException(status_code=400, detail="Invalid file type")
    
    file_path = UPLOAD_DIR / file_type / filename
    
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")
    
    file_path.unlink()
    return {"message": "File deleted successfully"}


# ==================== DATA SEEDING ENDPOINT ====================

@api_router.post("/seed-data")
async def seed_data():
    """Seed the database with initial mock data"""
    
    # Clear existing data
    await db.students.delete_many({})
    await db.staff.delete_many({})
    await db.seats.delete_many({})
    await db.payments.delete_many({})
    await db.expenses.delete_many({})
    await db.reminders.delete_many({})
    await db.attendance.delete_many({})
    await db.seat_allotments.delete_many({})
    
    # Seed students
    students_data = [
        {
            "id": "1", "rollNo": "STU-2023-001", "name": "Priya Sharma",
            "fatherName": "Mr. Manoj Sharma", "motherName": "Mrs. Anita Sharma",
            "dateOfBirth": "1999-08-15", "gender": "Female", "bloodGroup": "O+",
            "maritalStatus": "Unmarried", "occupation": "Student", "preparingFor": "UPSC Exams",
            "phone": "+91 98765 43210", "email": "priya.sharma@email.com",
            "presentAddress": "Flat No. 402, Krishna Residency, Navrangpura, Ahmedabad, Gujarat - 380009",
            "permanentAddress": "H.No 12, Main Street, Civil Lines, Jaipur, Rajasthan - 302006",
            "seatNo": "L1-A05", "room": "General Hall", "timeSlot": "06:00 AM - 02:00 PM",
            "validity": "31 Dec, 2024", "amountPaid": 3200, "feesStatus": "Paid",
            "status": "Active", "registrationDate": "2023-01-12",
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "id": "2", "rollNo": "STU-2023-042", "name": "Arjun Patel",
            "fatherName": "Mr. Hasmukh Patel", "motherName": "Mrs. Rekha Patel",
            "dateOfBirth": "1998-05-20", "gender": "Male", "bloodGroup": "B+",
            "maritalStatus": "Unmarried", "occupation": "Student", "preparingFor": "JEE",
            "phone": "+91 99887 76655", "email": "arjun.patel@email.com",
            "presentAddress": "45, Patel Colony, Surat, Gujarat - 395001",
            "permanentAddress": "45, Patel Colony, Surat, Gujarat - 395001",
            "seatNo": "L2-B12", "room": "AC Room", "timeSlot": "02:00 PM - 10:00 PM",
            "validity": "31 Dec, 2024", "amountPaid": 1500, "feesStatus": "Overdue",
            "status": "Active", "registrationDate": "2023-02-15",
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "id": "3", "rollNo": "STU-2023-108", "name": "Vihaan Gupta",
            "fatherName": "Mr. Amit Gupta", "motherName": "Mrs. Sunita Gupta",
            "dateOfBirth": "2000-01-10", "gender": "Male", "bloodGroup": "A+",
            "maritalStatus": "Unmarried", "occupation": "Student", "preparingFor": "NEET",
            "phone": "+91 91234 56789", "email": "vihaan.gupta@email.com",
            "presentAddress": "12, Gandhi Nagar, Delhi - 110001",
            "permanentAddress": "12, Gandhi Nagar, Delhi - 110001",
            "seatNo": "L1-A08", "room": "General Hall", "timeSlot": "Full Day",
            "validity": "31 Dec, 2024", "amountPaid": 4800, "feesStatus": "Paid",
            "status": "Active", "registrationDate": "2023-03-20",
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "id": "4", "rollNo": "STU-2023-088", "name": "Diya Reddy",
            "fatherName": "Mr. Venkat Reddy", "motherName": "Mrs. Lakshmi Reddy",
            "dateOfBirth": "1999-12-05", "gender": "Female", "bloodGroup": "AB+",
            "maritalStatus": "Unmarried", "occupation": "Student", "preparingFor": "General Reading",
            "phone": "+91 98989 89898", "email": "diya.reddy@email.com",
            "presentAddress": "78, Banjara Hills, Hyderabad - 500034",
            "permanentAddress": "78, Banjara Hills, Hyderabad - 500034",
            "seatNo": "L2-C15", "room": "Discussion Room", "timeSlot": "06:00 PM - 10:00 PM",
            "validity": "31 Dec, 2024", "amountPaid": 0, "feesStatus": "Pending",
            "status": "Active", "registrationDate": "2023-04-10",
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "id": "5", "rollNo": "STU-2023-112", "name": "Aditya Singh",
            "fatherName": "Mr. Baldev Singh", "motherName": "Mrs. Kamla Singh",
            "dateOfBirth": "1997-07-25", "gender": "Male", "bloodGroup": "O-",
            "maritalStatus": "Unmarried", "occupation": "Student", "preparingFor": "UPSC Exams",
            "phone": "+91 95544 33221", "email": "aditya.singh@email.com",
            "presentAddress": "23, Sector 15, Chandigarh - 160015",
            "permanentAddress": "23, Sector 15, Chandigarh - 160015",
            "seatNo": "L1-A22", "room": "General Hall", "timeSlot": "06:00 AM - 02:00 PM",
            "validity": "31 Dec, 2023", "amountPaid": 2950, "feesStatus": "Paid",
            "status": "Inactive", "remarks": "Membership expired", "registrationDate": "2023-01-05",
            "created_at": datetime.now(timezone.utc).isoformat()
        },
    ]
    await db.students.insert_many(students_data)
    
    # Seed staff
    staff_data = [
        {"id": "1", "employeeId": "EMP001", "name": "Rajesh Kumar", "email": "rajesh.kumar@lib.edu",
         "phone": "+91 98765 43210", "role": "Security Guard", "presentDays": 26, "totalDays": 31,
         "salaryDue": 15000, "status": "Present", "todayStatus": True, "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": "2", "employeeId": "EMP002", "name": "Priya Sharma", "email": "priya.sharma@lib.edu",
         "phone": "+91 98765 43211", "role": "Librarian", "presentDays": 28, "totalDays": 31,
         "salaryDue": 12000, "status": "Present", "todayStatus": True, "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": "3", "employeeId": "EMP003", "name": "Amit Patel", "email": "amit.patel@lib.edu",
         "phone": "+91 98765 43212", "role": "Asst. Librarian", "presentDays": 23, "totalDays": 31,
         "salaryDue": 18000, "status": "Absent", "todayStatus": False, "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": "4", "employeeId": "EMP004", "name": "Sneha Reddy", "email": "sneha.reddy@lib.edu",
         "phone": "+91 98765 43213", "role": "Receptionist", "presentDays": 25, "totalDays": 31,
         "salaryDue": 14500, "status": "Present", "todayStatus": True, "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": "5", "employeeId": "EMP005", "name": "Vikram Singh", "email": "vikram.singh@lib.edu",
         "phone": "+91 98765 43214", "role": "Cleaner", "presentDays": 27, "totalDays": 31,
         "salaryDue": 10000, "status": "Present", "todayStatus": True, "created_at": datetime.now(timezone.utc).isoformat()},
    ]
    await db.staff.insert_many(staff_data)
    
    # Seed seats
    seats_data = []
    seat_statuses = ['occupied', 'available', 'available', 'reserved', 'occupied', 'occupied',
                     'available', 'available', 'available', 'occupied', 'available', 'available']
    for i in range(24):
        row = 'A' if i < 12 else 'B'
        num = (i % 12) + 1
        seats_data.append({
            "id": str(i + 1),
            "seatId": f"{row}-{num:02d}",
            "room": "Ground Floor",
            "floor": "Ground",
            "status": seat_statuses[i % 12],
            "created_at": datetime.now(timezone.utc).isoformat()
        })
    await db.seats.insert_many(seats_data)
    
    # Seed payments
    payments_data = [
        {"id": "1", "receiptNo": "#REC-00124", "receiptDate": "24 Oct, 2023", "studentId": "1",
         "studentName": "Priya Sharma", "fatherName": "Mr. Manoj Sharma", "phone": "+91 98765 43210",
         "validTill": "24 Oct, 2024", "amountPaid": 2500, "dues": 0, "status": "Paid",
         "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": "2", "receiptNo": "#REC-00118", "receiptDate": "18 Oct, 2023", "studentId": "2",
         "studentName": "Arjun Patel", "fatherName": "Mr. Hasmukh Patel", "phone": "+91 99887 76655",
         "validTill": "18 Oct, 2024", "amountPaid": 1000, "dues": 500, "status": "Partial",
         "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": "3", "receiptNo": "#REC-00095", "receiptDate": "12 Oct, 2023", "studentId": "3",
         "studentName": "Vihaan Gupta", "fatherName": "Mr. Amit Gupta", "phone": "+91 91234 56789",
         "validTill": "12 Oct, 2024", "amountPaid": 150, "dues": 300, "status": "Overdue",
         "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": "4", "receiptNo": "No Receipt", "receiptDate": "-", "studentId": "4",
         "studentName": "Diya Reddy", "fatherName": "Mr. Venkat Reddy", "phone": "+91 98989 89898",
         "validTill": "-", "amountPaid": 0, "dues": 1500, "status": "Unpaid",
         "created_at": datetime.now(timezone.utc).isoformat()},
    ]
    await db.payments.insert_many(payments_data)
    
    # Seed expenses
    expenses_data = [
        {"id": "1", "category": "Staff Salaries", "amount": 25000, "date": "Oct 01, 2023", "status": "Paid",
         "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": "2", "category": "Electricity Bill", "amount": 8500, "date": "Oct 05, 2023", "status": "Paid",
         "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": "3", "category": "Wi-Fi Connection", "amount": 1200, "date": "Oct 03, 2023", "status": "Pending",
         "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": "4", "category": "Water Supply", "amount": 500, "date": "Oct 10, 2023", "status": "Paid",
         "created_at": datetime.now(timezone.utc).isoformat()},
    ]
    await db.expenses.insert_many(expenses_data)
    
    # Seed reminders
    reminders_data = [
        {"id": "1", "type": "change_seat", "title": "Change Seat", "studentName": "Rahul Kumar",
         "studentId": "2023001", "details": "Seat 45 → Seat 12 (Discussion)", "status": "Pending",
         "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": "2", "type": "change_seat", "title": "Change Seat", "studentName": "Priya Singh",
         "studentId": "2023089", "details": "Seat 102 → Near Window", "status": "Pending",
         "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": "3", "type": "change_time", "title": "Change Time Slot", "studentName": "Amit Patel",
         "studentId": "2023102", "details": "10 AM - 2 PM → 4 PM - 8 PM", "status": "Pending",
         "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": "4", "type": "change_time", "title": "Change Time Slot", "studentName": "Sneha Gupta",
         "studentId": "2023156", "details": "Morning → Evening", "status": "Pending",
         "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": "5", "type": "new_admission", "title": "New Admission", "studentName": "Arjun Reddy",
         "studentId": "2023200", "details": "Monthly Pass - No seats available in Morning slot", "status": "Pending",
         "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": "6", "type": "waiting_list", "title": "Waiting List", "studentName": "Vikram Malhotra",
         "studentId": "STF-294", "details": "Staff - HIGH PRIORITY", "status": "Pending",
         "created_at": datetime.now(timezone.utc).isoformat()},
    ]
    await db.reminders.insert_many(reminders_data)
    
    # Seed seat allotments for history
    allotments_data = [
        {"id": "1", "studentId": "1", "seatNo": "L1-A05", "room": "General Hall",
         "timeSlot": "06:00 AM - 02:00 PM", "startDate": "01 Jan, 2024", "status": "Active",
         "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": "2", "studentId": "1", "seatNo": "L2-B10", "room": "AC Room",
         "timeSlot": "02:00 PM - 10:00 PM", "startDate": "01 Sep, 2023", "endDate": "31 Dec, 2023", "status": "Changed",
         "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": "3", "studentId": "2", "seatNo": "L2-B12", "room": "AC Room",
         "timeSlot": "02:00 PM - 10:00 PM", "startDate": "15 Feb, 2023", "status": "Active",
         "created_at": datetime.now(timezone.utc).isoformat()},
    ]
    await db.seat_allotments.insert_many(allotments_data)
    
    # Seed attendance data for the last 30 days
    import random
    today = datetime.now(timezone.utc).date()
    attendance_data = []
    student_ids = ["1", "2", "3", "4"]  # Active students only
    student_names = {
        "1": "Priya Sharma",
        "2": "Arjun Patel", 
        "3": "Vihaan Gupta",
        "4": "Diya Reddy"
    }
    
    for days_ago in range(60):  # Generate 60 days of data (for current + previous period)
        date = today - timedelta(days=days_ago)
        date_str = date.strftime("%Y-%m-%d")
        
        for student_id in student_ids:
            # Random attendance - 85% present rate
            is_present = random.random() < 0.85
            if is_present:
                check_in_hour = random.randint(6, 10)
                check_out_hour = random.randint(16, 21)
                attendance_data.append({
                    "id": f"att-{date_str}-{student_id}",
                    "studentId": student_id,
                    "studentName": student_names[student_id],
                    "date": date_str,
                    "checkIn": f"{check_in_hour:02d}:{random.randint(0, 59):02d}",
                    "checkOut": f"{check_out_hour:02d}:{random.randint(0, 59):02d}",
                    "duration": f"{check_out_hour - check_in_hour}h",
                    "status": "Present",
                    "created_at": datetime.now(timezone.utc).isoformat()
                })
    
    if attendance_data:
        await db.attendance.insert_many(attendance_data)
    
    # Seed staff attendance data for the last 30 days
    await db.staff_attendance.delete_many({})
    staff_attendance_data = []
    staff_ids = ["1", "2", "3", "4", "5"]
    staff_info = {
        "1": {"name": "Rajesh Kumar", "employeeId": "EMP001", "role": "Security Guard"},
        "2": {"name": "Priya Sharma", "employeeId": "EMP002", "role": "Librarian"},
        "3": {"name": "Amit Patel", "employeeId": "EMP003", "role": "Asst. Librarian"},
        "4": {"name": "Sneha Reddy", "employeeId": "EMP004", "role": "Receptionist"},
        "5": {"name": "Vikram Singh", "employeeId": "EMP005", "role": "Cleaner"},
    }
    
    for days_ago in range(60):
        date = today - timedelta(days=days_ago)
        date_str = date.strftime("%Y-%m-%d")
        
        for staff_id in staff_ids:
            # Random attendance - 90% present rate for staff
            rand_val = random.random()
            if rand_val < 0.90:
                status = "Present"
                check_in_hour = random.randint(8, 9)
                check_out_hour = random.randint(17, 19)
            elif rand_val < 0.95:
                status = "On Leave"
                check_in_hour = None
                check_out_hour = None
            else:
                status = "Absent"
                check_in_hour = None
                check_out_hour = None
            
            staff_attendance_data.append({
                "id": f"staff-att-{date_str}-{staff_id}",
                "staffId": staff_id,
                "staffName": staff_info[staff_id]["name"],
                "employeeId": staff_info[staff_id]["employeeId"],
                "role": staff_info[staff_id]["role"],
                "date": date_str,
                "checkIn": f"{check_in_hour:02d}:{random.randint(0, 59):02d}" if check_in_hour else None,
                "checkOut": f"{check_out_hour:02d}:{random.randint(0, 59):02d}" if check_out_hour else None,
                "duration": f"{check_out_hour - check_in_hour}h" if check_in_hour and check_out_hour else None,
                "status": status,
                "created_at": datetime.now(timezone.utc).isoformat()
            })
    
    if staff_attendance_data:
        await db.staff_attendance.insert_many(staff_attendance_data)
    
    # Seed more varied payment data with dates for fee trends
    await db.payments.delete_many({})
    payment_dates = []
    for days_ago in range(60):
        date = today - timedelta(days=days_ago)
        payment_dates.append(date.strftime("%Y-%m-%d"))
    
    payments_with_dates = [
        {"id": "1", "receiptNo": "#REC-00124", "receiptDate": "24 Oct, 2023", "paymentDate": payment_dates[0] if len(payment_dates) > 0 else None, "studentId": "1",
         "studentName": "Priya Sharma", "fatherName": "Mr. Manoj Sharma", "phone": "+91 98765 43210",
         "validTill": "24 Oct, 2024", "amountPaid": 2500, "dues": 0, "status": "Paid",
         "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": "2", "receiptNo": "#REC-00118", "receiptDate": "18 Oct, 2023", "paymentDate": payment_dates[2] if len(payment_dates) > 2 else None, "studentId": "2",
         "studentName": "Arjun Patel", "fatherName": "Mr. Hasmukh Patel", "phone": "+91 99887 76655",
         "validTill": "18 Oct, 2024", "amountPaid": 1000, "dues": 500, "status": "Partial",
         "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": "3", "receiptNo": "#REC-00095", "receiptDate": "12 Oct, 2023", "paymentDate": payment_dates[5] if len(payment_dates) > 5 else None, "studentId": "3",
         "studentName": "Vihaan Gupta", "fatherName": "Mr. Amit Gupta", "phone": "+91 91234 56789",
         "validTill": "12 Oct, 2024", "amountPaid": 150, "dues": 300, "status": "Overdue",
         "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": "4", "receiptNo": "No Receipt", "receiptDate": "-", "paymentDate": None, "studentId": "4",
         "studentName": "Diya Reddy", "fatherName": "Mr. Venkat Reddy", "phone": "+91 98989 89898",
         "validTill": "-", "amountPaid": 0, "dues": 1500, "status": "Unpaid",
         "created_at": datetime.now(timezone.utc).isoformat()},
    ]
    
    # Add more payments on random dates
    additional_payments = []
    for i in range(20):
        if len(payment_dates) > i + 10:
            amount = random.choice([500, 1000, 1500, 2000, 2500, 3000])
            additional_payments.append({
                "id": f"pay-{i+5}",
                "receiptNo": f"#REC-{random.randint(10000, 99999)}",
                "receiptDate": payment_dates[i + 10],
                "paymentDate": payment_dates[i + 10],
                "studentId": str(random.randint(1, 4)),
                "studentName": random.choice(["Priya Sharma", "Arjun Patel", "Vihaan Gupta", "Diya Reddy"]),
                "fatherName": "Parent Name",
                "phone": "+91 99999 99999",
                "validTill": "31 Dec, 2024",
                "amountPaid": amount,
                "dues": 0,
                "status": "Paid",
                "created_at": datetime.now(timezone.utc).isoformat()
            })
    
    all_payments = payments_with_dates + additional_payments
    await db.payments.insert_many(all_payments)
    
    # Create default admin user
    admin_exists = await db.users.find_one({"email": "admin@librarymanager.com"})
    if not admin_exists:
        admin_user = {
            "id": "admin-1",
            "email": "admin@librarymanager.com",
            "name": "Admin User",
            "role": "admin",
            "password_hash": hash_password("admin123"),
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(admin_user)
    
    return {"message": "Database seeded successfully", "collections": {
        "students": 5, "staff": 5, "seats": 24, "payments": 4,
        "expenses": 4, "reminders": 6, "seat_allotments": 3, "users": 1
    }}


# ==================== NOTIFICATION ENDPOINTS ====================

@api_router.get("/notifications")
async def get_notifications(current_user: dict = Depends(get_current_user)):
    """Get all notifications sorted by newest first"""
    notifications = await db.notifications.find({}, {"_id": 0}).sort("created_at", -1).to_list(100)
    # Convert datetime fields to ISO strings
    for n in notifications:
        if isinstance(n.get('created_at'), datetime):
            n['created_at'] = n['created_at'].isoformat()
    return notifications


@api_router.post("/notifications")
async def create_notification(data: NotificationCreate, current_user: dict = Depends(get_current_user)):
    """Create a new system notification"""
    notification = Notification(**data.model_dump())
    notif_dict = notification.model_dump()
    notif_dict['created_at'] = notif_dict['created_at'].isoformat()
    await db.notifications.insert_one(notif_dict)
    return serialize_doc(notif_dict)


@api_router.patch("/notifications/{notification_id}/read")
async def mark_notification_read(notification_id: str, current_user: dict = Depends(get_current_user)):
    """Mark a notification as read"""
    result = await db.notifications.find_one_and_update(
        {"id": notification_id},
        {"$set": {"read": True}},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Notification not found")
    return serialize_doc(result)


@api_router.patch("/notifications/read-all")
async def mark_all_notifications_read(current_user: dict = Depends(get_current_user)):
    """Mark all notifications as read"""
    result = await db.notifications.update_many({}, {"$set": {"read": True}})
    return {"message": f"Marked {result.modified_count} notifications as read"}


@api_router.delete("/notifications/{notification_id}")
async def delete_notification(notification_id: str, current_user: dict = Depends(get_current_user)):
    """Delete/dismiss a notification"""
    result = await db.notifications.delete_one({"id": notification_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Notification not found")
    return {"message": "Notification dismissed"}


# ==================== AUTO-APPROVAL ENDPOINTS ====================

async def check_seat_availability(seat_id: str) -> dict:
    """Check if a specific seat is available"""
    seat = await db.seats.find_one({"seatId": seat_id}, {"_id": 0})
    if not seat:
        return {"available": False, "reason": "Seat not found"}
    
    if seat.get("status") == "available":
        return {"available": True, "seat": seat}
    
    # Check if there's an active student using this seat
    active_student = await db.students.find_one({
        "seatNo": seat_id,
        "status": "Active"
    }, {"_id": 0})
    
    if active_student:
        return {"available": False, "reason": f"Occupied by {active_student.get('name')}", "occupant": active_student}
    
    # Check active assignments
    active_assignment = await db.seat_assignments.find_one({
        "seatId": seat_id,
        "status": "active"
    }, {"_id": 0})
    
    if active_assignment:
        return {"available": False, "reason": "Has active assignment", "assignment": active_assignment}
    
    return {"available": True, "seat": seat}


async def check_time_slot_availability(time_slot: str, seat_id: str = None) -> dict:
    """Check if a time slot is available (optionally for a specific seat)"""
    if seat_id:
        # Check if the seat has the requested time slot available
        existing_assignment = await db.seat_assignments.find_one({
            "seatId": seat_id,
            "timeSlot": time_slot,
            "status": "active"
        }, {"_id": 0})
        
        if existing_assignment:
            return {"available": False, "reason": f"Seat {seat_id} already has {time_slot} assigned"}
        
        # Check if Full Day is assigned (blocks all slots)
        full_day_assignment = await db.seat_assignments.find_one({
            "seatId": seat_id,
            "timeSlot": "Full Day",
            "status": "active"
        }, {"_id": 0})
        
        if full_day_assignment:
            return {"available": False, "reason": f"Seat {seat_id} is assigned for Full Day"}
    
    return {"available": True}


@api_router.get("/reminders/auto-approval-candidates")
async def get_auto_approval_candidates():
    """
    Check all pending reminders and return those that can be auto-approved
    because their requested seat/slot is now available.
    """
    candidates = []
    
    # Get all pending reminders
    pending_reminders = await db.reminders.find(
        {"status": "Pending"},
        {"_id": 0}
    ).to_list(1000)
    
    for reminder in pending_reminders:
        reminder_type = reminder.get("type")
        can_approve = False
        reason = ""
        details = {}
        
        if reminder_type == "change_seat":
            desired_seat = reminder.get("desiredSeat")
            if desired_seat:
                availability = await check_seat_availability(desired_seat)
                can_approve = availability.get("available", False)
                if can_approve:
                    reason = f"Seat {desired_seat} is now available"
                    details = {"desiredSeat": desired_seat}
                else:
                    reason = availability.get("reason", "Seat not available")
        
        elif reminder_type == "waiting_list":
            preferred_seat = reminder.get("preferredSeat") or reminder.get("desiredSeat")
            preferred_slot = reminder.get("preferredSlot")
            
            if preferred_seat:
                availability = await check_seat_availability(preferred_seat)
                can_approve = availability.get("available", False)
                if can_approve:
                    reason = f"Preferred seat {preferred_seat} is now available"
                    details = {"preferredSeat": preferred_seat, "preferredSlot": preferred_slot}
                else:
                    reason = availability.get("reason", "Seat not available")
            elif preferred_slot:
                # If no preferred seat but has preferred slot, check if any seat has this slot
                can_approve = True
                reason = f"Ready for seat assignment with {preferred_slot} slot"
                details = {"preferredSlot": preferred_slot}
        
        elif reminder_type == "change_time":
            requested_slot = reminder.get("requestedSlot")
            current_seat = reminder.get("currentSeat")
            
            if requested_slot:
                if current_seat:
                    availability = await check_time_slot_availability(requested_slot, current_seat)
                    can_approve = availability.get("available", False)
                    if can_approve:
                        reason = f"Time slot {requested_slot} is available for current seat"
                        details = {"requestedSlot": requested_slot, "currentSeat": current_seat}
                    else:
                        reason = availability.get("reason", "Slot not available")
                else:
                    # No current seat, just approve the time change request
                    can_approve = True
                    reason = f"Time slot {requested_slot} change can be approved"
                    details = {"requestedSlot": requested_slot}
        
        elif reminder_type == "new_admission":
            # New admissions can always be approved if they're pending
            preferred_slot = reminder.get("preferredSlot")
            can_approve = True
            reason = "New admission ready for approval"
            details = {"preferredSlot": preferred_slot}
        
        if can_approve:
            candidates.append({
                "id": reminder.get("id"),
                "type": reminder_type,
                "studentName": reminder.get("studentName"),
                "studentId": reminder.get("studentId"),
                "canAutoApprove": True,
                "reason": reason,
                "details": details,
                "reminder": reminder
            })
    
    return {
        "totalPending": len(pending_reminders),
        "autoApprovalAvailable": len(candidates),
        "candidates": candidates
    }


@api_router.post("/reminders/auto-approve/{reminder_id}")
async def auto_approve_reminder(reminder_id: str):
    """
    Auto-approve a single reminder if it's eligible.
    """
    # Get the reminder
    reminder = await db.reminders.find_one({"id": reminder_id}, {"_id": 0})
    if not reminder:
        raise HTTPException(status_code=404, detail="Reminder not found")
    
    if reminder.get("status") != "Pending":
        raise HTTPException(status_code=400, detail="Only pending reminders can be auto-approved")
    
    reminder_type = reminder.get("type")
    result = {"success": False, "message": ""}
    
    try:
        if reminder_type == "change_seat":
            # Use existing approve endpoint logic
            desired_seat = reminder.get("desiredSeat")
            availability = await check_seat_availability(desired_seat)
            
            if not availability.get("available"):
                raise HTTPException(status_code=400, detail=f"Seat not available: {availability.get('reason')}")
            
            # Get student and update seat
            student_db_id = reminder.get("studentDbId")
            student_roll_no = reminder.get("studentId")
            
            student = None
            if student_db_id:
                student = await db.students.find_one({"id": student_db_id})
            if not student and student_roll_no:
                student = await db.students.find_one({"rollNo": student_roll_no})
            
            if student:
                old_seat = student.get("seatNo")
                await db.students.update_one(
                    {"id": student["id"]},
                    {"$set": {"seatNo": desired_seat}}
                )
                
                if old_seat and old_seat != "TBD":
                    await db.seats.update_one({"seatId": old_seat}, {"$set": {"status": "available"}})
                
                await db.seats.update_one({"seatId": desired_seat}, {"$set": {"status": "occupied"}})
            
            await db.reminders.update_one(
                {"id": reminder_id},
                {"$set": {"status": "Approved", "approvedAt": datetime.now(timezone.utc).isoformat(), "autoApproved": True}}
            )
            
            result = {"success": True, "message": f"Seat change approved: {desired_seat}", "newSeat": desired_seat}
        
        elif reminder_type == "waiting_list":
            preferred_seat = reminder.get("preferredSeat") or reminder.get("desiredSeat")
            
            if preferred_seat:
                availability = await check_seat_availability(preferred_seat)
                if not availability.get("available"):
                    raise HTTPException(status_code=400, detail=f"Seat not available: {availability.get('reason')}")
            
            await db.reminders.update_one(
                {"id": reminder_id},
                {"$set": {"status": "Approved", "approvedAt": datetime.now(timezone.utc).isoformat(), "autoApproved": True}}
            )
            
            result = {"success": True, "message": "Waiting list entry approved", "preferredSeat": preferred_seat}
        
        elif reminder_type == "change_time":
            requested_slot = reminder.get("requestedSlot")
            current_seat = reminder.get("currentSeat")
            
            # Get student and update time slot
            student_db_id = reminder.get("studentDbId")
            student_roll_no = reminder.get("studentId")
            
            student = None
            if student_db_id:
                student = await db.students.find_one({"id": student_db_id})
            if not student and student_roll_no:
                student = await db.students.find_one({"rollNo": student_roll_no})
            
            if student:
                await db.students.update_one(
                    {"id": student["id"]},
                    {"$set": {"timeSlot": requested_slot}}
                )
            
            await db.reminders.update_one(
                {"id": reminder_id},
                {"$set": {"status": "Approved", "approvedAt": datetime.now(timezone.utc).isoformat(), "autoApproved": True}}
            )
            
            result = {"success": True, "message": f"Time slot change approved: {requested_slot}", "newSlot": requested_slot}
        
        elif reminder_type == "new_admission":
            await db.reminders.update_one(
                {"id": reminder_id},
                {"$set": {"status": "Approved", "approvedAt": datetime.now(timezone.utc).isoformat(), "autoApproved": True}}
            )
            
            result = {"success": True, "message": "New admission approved"}
        
        else:
            raise HTTPException(status_code=400, detail=f"Unsupported reminder type: {reminder_type}")
        
        # Create activity log
        log_entry = {
            "id": str(uuid.uuid4()),
            "type": "request_approved",
            "action": f"Auto-approved {reminder_type} request for {reminder.get('studentName')}",
            "category": reminder_type,
            "studentName": reminder.get("studentName"),
            "studentId": reminder.get("studentId"),
            "details": result,
            "relatedIds": [reminder_id],
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
        await db.activity_logs.insert_one(log_entry)
        
        return result
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@api_router.post("/reminders/auto-approve-all")
async def auto_approve_all_eligible():
    """
    Auto-approve all eligible pending reminders.
    """
    candidates_response = await get_auto_approval_candidates()
    candidates = candidates_response.get("candidates", [])
    
    if not candidates:
        return {
            "success": True,
            "message": "No eligible reminders for auto-approval",
            "approved": 0,
            "failed": 0,
            "results": []
        }
    
    results = []
    approved_count = 0
    failed_count = 0
    
    for candidate in candidates:
        try:
            result = await auto_approve_reminder(candidate["id"])
            results.append({
                "id": candidate["id"],
                "studentName": candidate["studentName"],
                "type": candidate["type"],
                "success": True,
                "result": result
            })
            approved_count += 1
        except HTTPException as e:
            results.append({
                "id": candidate["id"],
                "studentName": candidate["studentName"],
                "type": candidate["type"],
                "success": False,
                "error": e.detail
            })
            failed_count += 1
        except Exception as e:
            results.append({
                "id": candidate["id"],
                "studentName": candidate["studentName"],
                "type": candidate["type"],
                "success": False,
                "error": str(e)
            })
            failed_count += 1
    
    return {
        "success": True,
        "message": f"Auto-approved {approved_count} reminders, {failed_count} failed",
        "approved": approved_count,
        "failed": failed_count,
        "results": results
    }


app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==================== ACTIVITY LOG ENDPOINTS ====================

@api_router.get("/activity-logs")
async def get_activity_logs(
    category: Optional[str] = None,
    type: Optional[str] = None,
    limit: int = 50,
    skip: int = 0
):
    """Get activity logs with optional filtering"""
    query = {}
    if category:
        query["category"] = category
    if type:
        query["type"] = type
    
    logs = await db.activity_logs.find(query, {"_id": 0}).sort("timestamp", -1).skip(skip).limit(limit).to_list(limit)
    total = await db.activity_logs.count_documents(query)
    
    return {
        "logs": logs,
        "total": total,
        "hasMore": total > skip + limit
    }


@api_router.post("/activity-logs")
async def create_activity_log(data: ActivityLogCreate):
    """Create a new activity log entry"""
    log = ActivityLog(**data.model_dump())
    log_dict = log.model_dump()
    log_dict['timestamp'] = log_dict['timestamp'].isoformat()
    
    await db.activity_logs.insert_one(log_dict)
    return log_dict


@api_router.get("/activity-logs/recent")
async def get_recent_activity(limit: int = 10):
    """Get most recent activity for notifications"""
    logs = await db.activity_logs.find({}, {"_id": 0}).sort("timestamp", -1).limit(limit).to_list(limit)
    return logs


# ==================== BULK PROCESSING ENDPOINTS ====================

@api_router.post("/reminders/bulk-action")
async def bulk_reminder_action(
    action: str = Query(..., description="approve, reject, complete, or process"),
    reminder_ids: List[str] = Body(..., description="List of reminder IDs to process")
):
    """Process multiple reminders at once with proper approval logic"""
    if action not in ['approve', 'reject', 'complete', 'process', 'Approved', 'Rejected', 'Completed', 'Processing']:
        raise HTTPException(status_code=400, detail="Invalid action")
    
    # Normalize action to status
    status_map = {
        'approve': 'Approved',
        'reject': 'Rejected',
        'complete': 'Completed',
        'process': 'Processing',
        'Approved': 'Approved',
        'Rejected': 'Rejected',
        'Completed': 'Completed',
        'Processing': 'Processing'
    }
    new_status = status_map.get(action, 'Approved')
    
    results = []
    success_count = 0
    
    for reminder_id in reminder_ids:
        try:
            reminder = await db.reminders.find_one({"id": reminder_id})
            if not reminder:
                results.append({"id": reminder_id, "success": False, "error": "Not found"})
                continue
            
            reminder_type = reminder.get("type")
            
            # For approvals, use proper approval logic that updates student profiles
            if new_status == 'Approved':
                if reminder_type == "change_seat":
                    # Use seat change approval logic
                    await process_seat_change_approval(reminder)
                elif reminder_type == "change_time":
                    # Use time change approval logic
                    await process_time_change_approval(reminder)
                elif reminder_type == "waiting_list":
                    # Use waiting list approval logic
                    await process_waiting_list_approval(reminder)
                else:
                    # Just update status for other types
                    pass
                
                await db.reminders.update_one(
                    {"id": reminder_id},
                    {"$set": {"status": new_status, "approvedAt": datetime.now(timezone.utc).isoformat()}}
                )
            else:
                # For non-approval status changes, just update the status
                await db.reminders.update_one(
                    {"id": reminder_id},
                    {"$set": {"status": new_status}}
                )
            
            results.append({
                "id": reminder_id,
                "success": True,
                "newStatus": new_status,
                "studentName": reminder.get('studentName')
            })
            success_count += 1
        except Exception as e:
            logger.error(f"Bulk action failed for {reminder_id}: {e}")
            results.append({"id": reminder_id, "success": False, "error": str(e)})
    
    # Auto-sync seats after bulk approvals
    if success_count > 0 and new_status == 'Approved':
        await _auto_sync_seats()
    
    # Create activity log for bulk action
    if success_count > 0:
        log_entry = {
            "id": str(uuid.uuid4()),
            "type": "bulk_action",
            "action": f"Bulk {action}: {success_count} reminders updated to {new_status}",
            "category": "reminders",
            "details": {
                "action": action,
                "count": success_count,
                "reminderIds": [r['id'] for r in results if r.get('success')]
            },
            "relatedIds": reminder_ids,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
        await db.activity_logs.insert_one(log_entry)
    
    return {
        "success": True,
        "totalProcessed": success_count,
        "totalFailed": len(reminder_ids) - success_count,
        "results": results
    }


async def process_seat_change_approval(reminder: dict):
    """Helper function to process seat change approval"""
    desired_seat = reminder.get("desiredSeat")
    if not desired_seat:
        return
    
    # Find student
    student = None
    if reminder.get("studentDbId"):
        student = await db.students.find_one({"id": reminder.get("studentDbId")})
    if not student and reminder.get("studentId"):
        student = await db.students.find_one({"rollNo": reminder.get("studentId")})
    
    if not student:
        return
    
    old_seat = student.get("seatNo")
    time_slot = student.get("timeSlot") or reminder.get("currentSlot") or "Full Day"
    
    # Update student's seat
    await db.students.update_one(
        {"id": student["id"]},
        {"$set": {"seatNo": desired_seat}}
    )
    
    # Cancel old seat assignment
    if old_seat:
        await db.seat_assignments.update_many(
            {"seatId": old_seat, "studentId": student["id"], "status": "active"},
            {"$set": {"status": "cancelled", "endDate": datetime.now(timezone.utc).strftime("%Y-%m-%d")}}
        )
        remaining = await db.seat_assignments.count_documents({"seatId": old_seat, "status": "active"})
        if remaining == 0:
            await db.seats.update_one({"seatId": old_seat}, {"$set": {"status": "available", "assignedTo": None}})
    
    # Create new seat assignment
    new_seat_doc = await db.seats.find_one({"seatId": desired_seat})
    await db.seat_assignments.insert_one({
        "id": str(uuid.uuid4()),
        "seatId": desired_seat,
        "seatDbId": new_seat_doc["id"] if new_seat_doc else None,
        "studentId": student["id"],
        "studentName": student.get("name"),
        "studentRollNo": student.get("rollNo"),
        "timeSlot": time_slot,
        "startDate": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "status": "active",
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    
    # Update seat status
    await db.seats.update_one(
        {"seatId": desired_seat},
        {"$set": {"status": "occupied", "assignedTo": student["id"]}}
    )


async def process_time_change_approval(reminder: dict):
    """Helper function to process time change approval"""
    requested_slot = reminder.get("requestedSlot", "")
    if not requested_slot:
        return
    
    # Find student
    student = None
    if reminder.get("studentDbId"):
        student = await db.students.find_one({"id": reminder.get("studentDbId")})
    if not student and reminder.get("studentId"):
        student = await db.students.find_one({"rollNo": reminder.get("studentId")})
    
    if not student:
        return
    
    # Update student's time slot
    await db.students.update_one(
        {"id": student["id"]},
        {"$set": {
            "timeSlot": requested_slot,
            "preferredTimeSlot": "flexible",
            "preferredStartTime": reminder.get("requestedStartTime", ""),
            "preferredEndTime": reminder.get("requestedEndTime", ""),
        }}
    )
    
    # Update seat assignment time slot
    await db.seat_assignments.update_many(
        {"studentId": student["id"], "status": "active"},
        {"$set": {"timeSlot": requested_slot}}
    )


async def process_waiting_list_approval(reminder: dict):
    """Helper function to process waiting list approval"""
    student_name = reminder.get("studentName", "")
    phone = reminder.get("phone", "")
    preferred_seat = reminder.get("preferredSeat") or reminder.get("desiredSeat")
    preferred_slot = reminder.get("preferredSlot") or "Full Day"
    
    # Check if student exists
    existing_student = None
    if phone:
        existing_student = await db.students.find_one({"phone": phone})
    
    if existing_student:
        # Update existing student
        await db.students.update_one(
            {"id": existing_student["id"]},
            {"$set": {"seatNo": preferred_seat or "TBD", "timeSlot": preferred_slot, "status": "Active"}}
        )
        student_id = existing_student["id"]
        student_roll = existing_student.get("rollNo")
    else:
        # Create new student
        student_count = await db.students.count_documents({})
        student_roll = f"STU-{datetime.now().year}-{str(student_count + 1).zfill(3)}"
        student_id = str(uuid.uuid4())
        
        await db.students.insert_one({
            "id": student_id,
            "rollNo": student_roll,
            "name": student_name,
            "phone": phone,
            "seatNo": preferred_seat or "TBD",
            "timeSlot": preferred_slot,
            "status": "Active",
            "registrationDate": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
            "created_at": datetime.now(timezone.utc).isoformat()
        })
    
    # Create seat assignment if seat specified
    if preferred_seat and preferred_seat != "TBD":
        seat_doc = await db.seats.find_one({"seatId": preferred_seat})
        await db.seat_assignments.insert_one({
            "id": str(uuid.uuid4()),
            "seatId": preferred_seat,
            "seatDbId": seat_doc["id"] if seat_doc else None,
            "studentId": student_id,
            "studentName": student_name,
            "studentRollNo": student_roll,
            "timeSlot": preferred_slot,
            "startDate": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
            "status": "active",
            "created_at": datetime.now(timezone.utc).isoformat()
        })
        await db.seats.update_one(
            {"seatId": preferred_seat},
            {"$set": {"status": "occupied", "assignedTo": student_id}}
        )
    
    # Update waitlist entry
    if reminder.get("waitlistEntryId"):
        await db.waitlist.update_one(
            {"id": reminder.get("waitlistEntryId")},
            {"$set": {"status": "fulfilled"}}
        )


@api_router.post("/seat-assignments/bulk-process")
async def bulk_process_seat_changes(
    requests: List[dict] = Body(..., description="List of seat change requests to process")
):
    """Process multiple seat change requests at once"""
    results = []
    success_count = 0
    
    for req in requests:
        reminder_id = req.get('reminderId')
        new_seat_id = req.get('newSeatId')
        student_id = req.get('studentId')
        current_seat = req.get('currentSeat')
        time_slot = req.get('timeSlot', '07:00-15:00')
        student_name = req.get('studentName', 'Unknown')
        
        try:
            # Remove old assignment if exists
            if current_seat:
                await db.seat_assignments.delete_many({
                    "seatId": current_seat,
                    "studentId": student_id,
                    "status": "active"
                })
            
            # Create new assignment
            new_assignment = {
                "id": str(uuid.uuid4()),
                "seatId": new_seat_id,
                "seatDbId": new_seat_id,
                "studentId": student_id,
                "studentName": student_name,
                "studentRollNo": student_id,
                "timeSlot": time_slot,
                "startDate": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                "status": "active",
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.seat_assignments.insert_one(new_assignment)
            
            # Update reminder status
            if reminder_id:
                await db.reminders.update_one(
                    {"id": reminder_id},
                    {"$set": {"status": "Completed"}}
                )
            
            results.append({
                "reminderId": reminder_id,
                "success": True,
                "newSeatId": new_seat_id,
                "studentName": student_name
            })
            success_count += 1
            
        except Exception as e:
            results.append({
                "reminderId": reminder_id,
                "success": False,
                "error": str(e)
            })
    
    # Create activity log
    if success_count > 0:
        log_entry = {
            "id": str(uuid.uuid4()),
            "type": "bulk_action",
            "action": f"Bulk seat change: {success_count} seats reassigned",
            "category": "change_seat",
            "details": {
                "count": success_count,
                "changes": [r for r in results if r.get('success')]
            },
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
        await db.activity_logs.insert_one(log_entry)
    
    return {
        "success": True,
        "totalProcessed": success_count,
        "totalFailed": len(requests) - success_count,
        "results": results
    }


# ==================== SUPER ADMIN PANEL ENDPOINTS ====================

# Super Admin Credentials (hardcoded as per requirement)
SUPER_ADMIN_EMAIL = "libraryseats@gmail.com"
SUPER_ADMIN_PASSWORD = "sagarkumar3456#@"
SUPER_ADMIN_JWT_SECRET = "super-admin-secret-key-2024"

def create_super_admin_token(email: str) -> str:
    """Create a token for super admin"""
    expire = datetime.now(timezone.utc) + timedelta(hours=24)
    payload = {
        "email": email,
        "type": "super_admin",
        "exp": expire.timestamp()
    }
    return jwt.encode(payload, SUPER_ADMIN_JWT_SECRET, algorithm=JWT_ALGORITHM)


async def get_super_admin(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """Verify super admin token"""
    if not credentials:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        payload = jwt.decode(credentials.credentials, SUPER_ADMIN_JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "super_admin":
            raise HTTPException(status_code=403, detail="Access denied. Super admin only.")
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


@api_router.post("/admin/login")
async def super_admin_login(data: UserLogin):
    """Super admin login - no signup allowed"""
    if data.email != SUPER_ADMIN_EMAIL or data.password != SUPER_ADMIN_PASSWORD:
        raise HTTPException(status_code=401, detail="Invalid admin credentials")
    
    token = create_super_admin_token(data.email)
    return {
        "token": token,
        "user": {
            "email": SUPER_ADMIN_EMAIL,
            "name": "Super Admin",
            "role": "super_admin"
        }
    }


@api_router.get("/admin/me")
async def get_super_admin_me(admin: dict = Depends(get_super_admin)):
    """Get current super admin info"""
    return {
        "email": admin.get("email"),
        "name": "Super Admin",
        "role": "super_admin"
    }


@api_router.get("/admin/dashboard")
async def get_admin_dashboard(admin: dict = Depends(get_super_admin)):
    """Get admin dashboard statistics"""
    # Count all library managers (users)
    total_managers = await db.users.count_documents({})
    active_managers = await db.users.count_documents({"status": {"$ne": "suspended"}})
    suspended_managers = await db.users.count_documents({"status": "suspended"})
    
    # Count total students across all libraries
    total_students = await db.students.count_documents({})
    active_students = await db.students.count_documents({"status": "Active"})
    
    # Count total seats
    total_seats = await db.seats.count_documents({})
    occupied_seats = await db.seats.count_documents({"status": "occupied"})
    
    # Get recent registrations (last 7 days)
    week_ago = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    new_managers_this_week = await db.users.count_documents({
        "created_at": {"$gte": week_ago}
    })
    
    # Get library profiles for revenue calculation
    profiles = await db.library_profiles.find({}, {"_id": 0}).to_list(1000)
    total_monthly_revenue = sum(p.get("monthlyFee", 0) or 0 for p in profiles)
    
    return {
        "totalManagers": total_managers,
        "activeManagers": active_managers,
        "suspendedManagers": suspended_managers,
        "newManagersThisWeek": new_managers_this_week,
        "totalStudents": total_students,
        "activeStudents": active_students,
        "totalSeats": total_seats,
        "occupiedSeats": occupied_seats,
        "totalMonthlyRevenue": total_monthly_revenue
    }


@api_router.get("/admin/onboarding-metrics")
async def get_onboarding_metrics(admin: dict = Depends(get_super_admin)):
    """Get manager onboarding metrics for dashboard charts"""
    now = datetime.now(timezone.utc)
    
    # Registration trends - last 30 days grouped by day
    thirty_days_ago = (now - timedelta(days=30)).isoformat()
    all_users = await db.users.find(
        {"created_at": {"$gte": thirty_days_ago}},
        {"_id": 0, "id": 1, "created_at": 1}
    ).to_list(1000)
    
    # Group registrations by day
    daily_registrations = {}
    for i in range(30):
        day = (now - timedelta(days=i)).strftime("%Y-%m-%d")
        daily_registrations[day] = 0
    
    for user in all_users:
        if user.get("created_at"):
            try:
                day = user["created_at"][:10]  # Get YYYY-MM-DD
                if day in daily_registrations:
                    daily_registrations[day] += 1
            except:
                pass
    
    # Convert to sorted list for chart
    registration_trend = [
        {"date": date, "count": count}
        for date, count in sorted(daily_registrations.items())
    ]
    
    # Conversion metrics - managers with students vs total
    total_managers = await db.users.count_documents({})
    
    # Get managers who have at least one student
    managers_with_students = set()
    students = await db.students.find({}, {"_id": 0, "userId": 1}).to_list(10000)
    for student in students:
        if student.get("userId"):
            managers_with_students.add(student["userId"])
    
    active_with_students = len(managers_with_students)
    conversion_rate = round((active_with_students / total_managers * 100) if total_managers > 0 else 0, 1)
    
    # Managers with library profiles set up
    profiles_count = await db.library_profiles.count_documents({})
    profile_completion_rate = round((profiles_count / total_managers * 100) if total_managers > 0 else 0, 1)
    
    # Average time to first student (simplified - based on available data)
    # This would need more sophisticated tracking in production
    
    return {
        "registrationTrend": registration_trend,
        "conversionMetrics": {
            "totalManagers": total_managers,
            "managersWithStudents": active_with_students,
            "conversionRate": conversion_rate,
            "profilesCompleted": profiles_count,
            "profileCompletionRate": profile_completion_rate
        }
    }


@api_router.get("/admin/managers")
async def get_all_managers(
    search: Optional[str] = None,
    status: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    admin: dict = Depends(get_super_admin)
):
    """Get all library managers with their details"""
    query = {}
    
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}}
        ]
    
    if status:
        if status == "active":
            query["status"] = {"$ne": "suspended"}
        elif status == "suspended":
            query["status"] = "suspended"
    
    # Get users
    users = await db.users.find(query, {"_id": 0, "password_hash": 0}).skip(skip).limit(limit).to_list(limit)
    
    # Enrich with library profile data
    enriched_users = []
    for user in users:
        user_id = user.get("id")
        
        # Get library profile
        profile = await db.library_profiles.find_one({"userId": user_id}, {"_id": 0})
        
        # Get counts
        student_count = await db.students.count_documents({})
        seat_count = await db.seats.count_documents({})
        
        enriched_users.append({
            **user,
            "status": user.get("status", "active"),
            "libraryProfile": profile,
            "studentCount": student_count,
            "seatCount": seat_count
        })
    
    # Get total count
    total = await db.users.count_documents(query)
    
    return {
        "managers": enriched_users,
        "total": total,
        "skip": skip,
        "limit": limit
    }


@api_router.get("/admin/managers/export/csv")
async def export_managers_csv(
    search: Optional[str] = None,
    status: Optional[str] = None,
    admin: dict = Depends(get_super_admin)
):
    """Export all library managers as CSV"""
    import csv
    import io
    from fastapi.responses import StreamingResponse
    
    query = {}
    
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}}
        ]
    
    if status:
        if status == "active":
            query["status"] = {"$ne": "suspended"}
        elif status == "suspended":
            query["status"] = "suspended"
    
    # Get all users matching query
    users = await db.users.find(query, {"_id": 0, "password_hash": 0}).to_list(10000)
    
    # Create CSV
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Header row
    writer.writerow([
        "Name",
        "Email",
        "Password",
        "Status",
        "Library Name",
        "City",
        "State",
        "Phone",
        "Monthly Fee",
        "Total Seats",
        "Registered Date"
    ])
    
    # Data rows
    for user in users:
        user_id = user.get("id")
        profile = await db.library_profiles.find_one({"userId": user_id}, {"_id": 0})
        
        writer.writerow([
            user.get("name", ""),
            user.get("email", ""),
            user.get("plain_password", "N/A"),
            user.get("status", "active"),
            profile.get("libraryName", "") if profile else "",
            profile.get("city", "") if profile else "",
            profile.get("state", "") if profile else "",
            profile.get("ownerPhone", "") if profile else "",
            profile.get("monthlyFee", 0) if profile else 0,
            profile.get("totalSeats", 0) if profile else 0,
            user.get("created_at", "")[:10] if user.get("created_at") else ""
        ])
    
    output.seek(0)
    
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition": f"attachment; filename=library_managers_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
        }
    )


@api_router.get("/admin/managers/{manager_id}")
async def get_manager_details(manager_id: str, admin: dict = Depends(get_super_admin)):
    """Get detailed information about a specific library manager"""
    # Include plain_password for admin viewing, exclude password_hash
    user = await db.users.find_one({"id": manager_id}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=404, detail="Manager not found")
    
    # Get library profile
    profile = await db.library_profiles.find_one({"userId": manager_id}, {"_id": 0})
    
    # Get student count for this specific manager
    student_count = await db.students.count_documents({"userId": manager_id})
    active_students = await db.students.count_documents({"userId": manager_id, "status": "Active"})
    
    # Get seat count for this specific manager
    seat_count = await db.seats.count_documents({"userId": manager_id})
    occupied_seats = await db.seats.count_documents({"userId": manager_id, "status": "occupied"})
    
    # Get staff count for this specific manager
    staff_count = await db.staff.count_documents({"userId": manager_id})
    
    # Get payment stats for this specific manager
    payments = await db.payments.find({"userId": manager_id}, {"_id": 0, "amountPaid": 1}).to_list(10000)
    total_collections = sum(p.get("amountPaid", 0) for p in payments)
    
    return {
        "user": {
            **user,
            "status": user.get("status", "active")
        },
        "libraryProfile": profile,
        "stats": {
            "totalStudents": student_count,
            "activeStudents": active_students,
            "totalSeats": seat_count,
            "occupiedSeats": occupied_seats,
            "staffCount": staff_count,
            "totalCollections": total_collections
        }
    }


@api_router.patch("/admin/managers/{manager_id}/status")
async def update_manager_status(
    manager_id: str,
    status: str = Query(..., description="Status: active or suspended"),
    admin: dict = Depends(get_super_admin)
):
    """Enable or disable a library manager's service"""
    if status not in ["active", "suspended"]:
        raise HTTPException(status_code=400, detail="Invalid status. Use 'active' or 'suspended'")
    
    # Update user status
    result = await db.users.find_one_and_update(
        {"id": manager_id},
        {"$set": {"status": status, "status_updated_at": datetime.now(timezone.utc).isoformat()}},
        return_document=True
    )
    
    if not result:
        raise HTTPException(status_code=404, detail="Manager not found")
    
    # Also update library profile status if exists
    await db.library_profiles.update_one(
        {"userId": manager_id},
        {"$set": {"status": status}}
    )
    
    action = "suspended" if status == "suspended" else "activated"
    return {
        "success": True,
        "message": f"Library manager {action} successfully",
        "status": status
    }


@api_router.delete("/admin/managers/{manager_id}")
async def delete_manager(manager_id: str, admin: dict = Depends(get_super_admin)):
    """Permanently delete a library manager and all their data"""
    # Check if user exists
    user = await db.users.find_one({"id": manager_id})
    if not user:
        raise HTTPException(status_code=404, detail="Manager not found")
    
    # Delete user
    await db.users.delete_one({"id": manager_id})
    
    # Delete library profile
    await db.library_profiles.delete_one({"userId": manager_id})
    
    return {
        "success": True,
        "message": "Library manager deleted successfully"
    }


@api_router.get("/admin/activity-logs")
async def get_admin_activity_logs(
    limit: int = Query(50, ge=1, le=200),
    skip: int = Query(0, ge=0),
    manager_id: Optional[str] = Query(None, description="Filter by manager ID"),
    activity_type: Optional[str] = Query(None, description="Filter by type: login, logout, login_failed"),
    days: Optional[int] = Query(None, description="Filter by last N days"),
    admin: dict = Depends(get_super_admin)
):
    """Get activity logs with configurable filters"""
    query = {}
    
    # Filter by manager
    if manager_id:
        query["userId"] = manager_id
    
    # Filter by activity type
    if activity_type:
        query["type"] = activity_type
    
    # Filter by date range
    if days:
        start_date = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
        query["timestamp"] = {"$gte": start_date}
    
    # Get total count for pagination
    total = await db.activity_logs.count_documents(query)
    
    # Get logs from activity_logs collection
    logs = await db.activity_logs.find(query, {"_id": 0}).sort("timestamp", -1).skip(skip).limit(limit).to_list(limit)
    
    # Format logs for frontend
    activities = []
    for log in logs:
        activities.append({
            "id": log.get("id"),
            "userId": log.get("userId"),
            "userName": log.get("userName", "Unknown"),
            "userEmail": log.get("userEmail"),
            "type": log.get("type"),
            "action": log.get("action"),
            "details": log.get("details", {}),
            "timestamp": log.get("timestamp")
        })
    
    # If no activity logs exist yet, fall back to registration data
    if not activities and not manager_id and not activity_type:
        users = await db.users.find({}, {"_id": 0, "password_hash": 0}).sort("created_at", -1).limit(limit).to_list(limit)
        for user in users:
            activities.append({
                "id": user.get("id"),
                "userId": user.get("id"),
                "userName": user.get("name", "Unknown"),
                "userEmail": user.get("email"),
                "type": "registration",
                "action": f"{user.get('name', 'Unknown')} registered",
                "details": {},
                "timestamp": user.get("created_at")
            })
    
    return {
        "activities": activities,
        "total": total if logs else len(activities),
        "skip": skip,
        "limit": limit
    }


@api_router.get("/admin/managers/{manager_id}/activity")
async def get_manager_activity(
    manager_id: str,
    limit: int = Query(20, ge=1, le=100),
    skip: int = Query(0, ge=0),
    days: Optional[int] = Query(None, description="Filter by last N days"),
    admin: dict = Depends(get_super_admin)
):
    """Get activity logs for a specific manager"""
    # Verify manager exists
    manager = await db.users.find_one({"id": manager_id})
    if not manager:
        raise HTTPException(status_code=404, detail="Manager not found")
    
    query = {"userId": manager_id}
    
    # Filter by date range
    if days:
        start_date = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
        query["timestamp"] = {"$gte": start_date}
    
    # Get total count
    total = await db.activity_logs.count_documents(query)
    
    # Get logs
    logs = await db.activity_logs.find(query, {"_id": 0}).sort("timestamp", -1).skip(skip).limit(limit).to_list(limit)
    
    activities = [{
        "id": log.get("id"),
        "type": log.get("type"),
        "action": log.get("action"),
        "details": log.get("details", {}),
        "timestamp": log.get("timestamp")
    } for log in logs]
    
    return {
        "activities": activities,
        "total": total,
        "managerName": manager.get("name"),
        "managerEmail": manager.get("email")
    }


# Include admin routes (must be after all routes are defined)
# Remove duplicate router inclusion from earlier and keep only this one
# which includes all routes

# Mount the API router with all routes
app.include_router(api_router)


@app.on_event("startup")
async def seed_default_user():
    """Create default admin user (no mock notifications)"""
    existing = await db.users.find_one({"email": "admin@librarymanager.com"})
    if not existing:
        default_user = {
            "id": str(uuid.uuid4()),
            "email": "admin@librarymanager.com",
            "name": "Admin User",
            "role": "admin",
            "password_hash": hash_password("admin123"),
            "plain_password": "admin123",  # Store plain password for admin viewing
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(default_user)
        logger.info("Default admin user created: admin@librarymanager.com / admin123")
    else:
        # Update existing user to add plain_password if not present
        if not existing.get("plain_password"):
            await db.users.update_one(
                {"email": "admin@librarymanager.com"},
                {"$set": {"plain_password": "admin123"}}
            )


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
