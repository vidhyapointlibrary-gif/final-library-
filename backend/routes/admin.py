"""
Admin Panel Routes - Super Admin functionality for managing library managers
"""
from fastapi import APIRouter, HTTPException, Depends, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse
from datetime import datetime, timezone, timedelta
from typing import Optional
import jwt
import io
import csv

from .deps import db, serialize_doc, JWT_ALGORITHM

# Router
admin_router = APIRouter(prefix="/admin", tags=["Admin Panel"])

# Security
security = HTTPBearer(auto_error=False)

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


# ==================== AUTH ENDPOINTS ====================

@admin_router.post("/login")
async def super_admin_login(email: str, password: str):
    """Super admin login - no signup allowed"""
    if email != SUPER_ADMIN_EMAIL or password != SUPER_ADMIN_PASSWORD:
        raise HTTPException(status_code=401, detail="Invalid admin credentials")
    
    token = create_super_admin_token(email)
    return {
        "token": token,
        "user": {
            "email": SUPER_ADMIN_EMAIL,
            "name": "Super Admin",
            "role": "super_admin"
        }
    }


@admin_router.get("/me")
async def get_super_admin_me(admin: dict = Depends(get_super_admin)):
    """Get current admin info"""
    return {
        "email": SUPER_ADMIN_EMAIL,
        "name": "Super Admin",
        "role": "super_admin"
    }


# ==================== DASHBOARD ENDPOINTS ====================

@admin_router.get("/dashboard")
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


@admin_router.get("/onboarding-metrics")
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


# ==================== MANAGERS ENDPOINTS ====================

@admin_router.get("/managers")
async def get_all_managers(
    search: Optional[str] = None,
    status: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    admin: dict = Depends(get_super_admin)
):
    """Get all library managers with optional filtering"""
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
    
    # Get total count
    total = await db.users.count_documents(query)
    
    # Get managers with pagination - include plain_password for admin viewing
    managers = await db.users.find(query, {"_id": 0, "password_hash": 0}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    
    # Enrich with library profile and student count
    enriched_managers = []
    for manager in managers:
        manager_id = manager.get("id")
        
        # Get library profile
        profile = await db.library_profiles.find_one({"userId": manager_id}, {"_id": 0})
        
        # Get student count
        student_count = await db.students.count_documents({"userId": manager_id})
        
        enriched_managers.append({
            **manager,
            "libraryProfile": profile,
            "studentCount": student_count,
            "status": manager.get("status", "active")
        })
    
    return {
        "managers": enriched_managers,
        "total": total,
        "skip": skip,
        "limit": limit
    }


@admin_router.get("/managers/export/csv")
async def export_managers_csv(
    search: Optional[str] = None,
    status: Optional[str] = None,
    admin: dict = Depends(get_super_admin)
):
    """Export managers list to CSV file"""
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
    
    # Get all managers matching query
    managers = await db.users.find(query, {"_id": 0, "password_hash": 0}).sort("created_at", -1).to_list(10000)
    
    # Create CSV in memory
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Write header
    writer.writerow([
        "Name", "Email", "Phone", "Status", "Library Name", "City", "State",
        "Student Count", "Registered Date"
    ])
    
    # Write data rows
    for manager in managers:
        manager_id = manager.get("id")
        profile = await db.library_profiles.find_one({"userId": manager_id}, {"_id": 0})
        student_count = await db.students.count_documents({"userId": manager_id})
        
        writer.writerow([
            manager.get("name", ""),
            manager.get("email", ""),
            manager.get("phone", ""),
            manager.get("status", "active"),
            profile.get("libraryName", "") if profile else "",
            profile.get("city", "") if profile else "",
            profile.get("state", "") if profile else "",
            student_count,
            manager.get("created_at", "")[:10] if manager.get("created_at") else ""
        ])
    
    # Prepare response
    output.seek(0)
    
    filename = f"library_managers_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@admin_router.get("/managers/{manager_id}")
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


@admin_router.patch("/managers/{manager_id}/status")
async def update_manager_status(
    manager_id: str,
    status: str = Query(..., description="Status: active or suspended"),
    admin: dict = Depends(get_super_admin)
):
    """Update library manager status (suspend/activate service)"""
    user = await db.users.find_one({"id": manager_id})
    if not user:
        raise HTTPException(status_code=404, detail="Manager not found")
    
    if status not in ["active", "suspended"]:
        raise HTTPException(status_code=400, detail="Invalid status. Use 'active' or 'suspended'")
    
    await db.users.update_one(
        {"id": manager_id},
        {"$set": {"status": status, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    return {
        "success": True,
        "message": f"Manager status updated to {status}",
        "managerId": manager_id,
        "newStatus": status
    }


@admin_router.delete("/managers/{manager_id}")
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
    
    # Optionally delete related data (students, seats, payments, etc.)
    await db.students.delete_many({"userId": manager_id})
    await db.seats.delete_many({"userId": manager_id})
    await db.payments.delete_many({"userId": manager_id})
    await db.staff.delete_many({"userId": manager_id})
    
    return {
        "success": True,
        "message": "Library manager and all associated data deleted successfully"
    }


# ==================== ACTIVITY LOGS ====================

@admin_router.get("/activity-logs")
async def get_admin_activity_logs(
    limit: int = Query(50, ge=1, le=200),
    admin: dict = Depends(get_super_admin)
):
    """Get recent activity across all libraries"""
    # Get recent user logins (simulated from users collection)
    users = await db.users.find({}, {"_id": 0, "password_hash": 0}).sort("created_at", -1).limit(limit).to_list(limit)
    
    activities = []
    for user in users:
        activities.append({
            "id": user.get("id"),
            "type": "registration",
            "message": f"{user.get('name', 'Unknown')} registered",
            "email": user.get("email"),
            "timestamp": user.get("created_at")
        })
    
    # Get recent students
    recent_students = await db.students.find({}, {"_id": 0}).sort("created_at", -1).limit(20).to_list(20)
    for student in recent_students:
        activities.append({
            "id": student.get("id"),
            "type": "student_added",
            "message": f"New student: {student.get('name', 'Unknown')}",
            "email": student.get("email", ""),
            "timestamp": student.get("created_at")
        })
    
    # Sort all activities by timestamp
    activities.sort(key=lambda x: x.get("timestamp") or "", reverse=True)
    
    return activities[:limit]
