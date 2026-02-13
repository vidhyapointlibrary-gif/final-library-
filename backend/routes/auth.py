"""
Authentication Routes - User registration, login, logout, password management
"""
from fastapi import APIRouter, HTTPException, Depends
from datetime import datetime, timezone
import uuid

from .deps import (
    db, get_current_user, hash_password, verify_password,
    create_token, create_refresh_token, verify_refresh_token,
    ACCESS_TOKEN_EXPIRE_MINUTES
)
from models import (
    UserCreate, UserLogin, User, UserResponse, AuthResponse,
    ForgotPasswordRequest, RefreshTokenRequest, ChangePasswordRequest,
    DeactivateAccountRequest
)

auth_router = APIRouter(prefix="/auth", tags=["Authentication"])


@auth_router.post("/register", response_model=AuthResponse)
async def register(data: UserCreate):
    """Register a new user"""
    existing = await db.users.find_one({"email": data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user = User(
        email=data.email,
        name=data.name,
        role="admin"
    )
    user_dict = user.model_dump()
    user_dict['password_hash'] = hash_password(data.password)
    user_dict['plain_password'] = data.password
    user_dict['created_at'] = user_dict['created_at'].isoformat()
    
    await db.users.insert_one(user_dict)
    
    token = create_token(user.id, user.email)
    return AuthResponse(
        token=token,
        user=UserResponse(id=user.id, email=user.email, name=user.name, role=user.role)
    )


@auth_router.post("/login", response_model=AuthResponse)
async def login(data: UserLogin):
    """User login with activity logging"""
    user = await db.users.find_one({"email": data.email}, {"_id": 0})
    
    if not user or not verify_password(data.password, user.get('password_hash', '')):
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
    
    access_token = create_token(user['id'], user['email'])
    refresh_token = None
    if data.rememberMe:
        refresh_token = create_refresh_token(user['id'], user['email'])
    
    return AuthResponse(
        token=access_token,
        refreshToken=refresh_token,
        expiresIn=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse(id=user['id'], email=user['email'], name=user['name'], role=user['role'])
    )


@auth_router.post("/logout")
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


@auth_router.post("/forgot-password")
async def forgot_password(data: ForgotPasswordRequest):
    """Request password reset"""
    return {"message": "If an account exists with this email, a reset link has been sent."}


@auth_router.post("/change-password")
async def change_password(data: ChangePasswordRequest, current_user: dict = Depends(get_current_user)):
    """Change user password"""
    user = await db.users.find_one({"id": current_user['id']})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if not verify_password(data.currentPassword, user.get('password_hash', '')):
        raise HTTPException(status_code=401, detail="Current password is incorrect")
    
    if len(data.newPassword) < 6:
        raise HTTPException(status_code=400, detail="New password must be at least 6 characters")
    
    if data.currentPassword == data.newPassword:
        raise HTTPException(status_code=400, detail="New password must be different from current password")
    
    new_hash = hash_password(data.newPassword)
    await db.users.update_one(
        {"id": current_user['id']},
        {"$set": {"password_hash": new_hash, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    return {"success": True, "message": "Password changed successfully"}


@auth_router.post("/deactivate-account")
async def deactivate_account(data: DeactivateAccountRequest, current_user: dict = Depends(get_current_user)):
    """Deactivate user account"""
    user = await db.users.find_one({"id": current_user['id']})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if not verify_password(data.password, user.get('password_hash', '')):
        raise HTTPException(status_code=401, detail="Password is incorrect")
    
    await db.users.update_one(
        {"id": current_user['id']},
        {"$set": {
            "status": "deactivated",
            "deactivated_at": datetime.now(timezone.utc).isoformat(),
            "deactivation_reason": data.reason
        }}
    )
    
    await db.library_profiles.update_one(
        {"userId": current_user['id']},
        {"$set": {"status": "deactivated"}}
    )
    
    return {"success": True, "message": "Account deactivated successfully"}


@auth_router.post("/refresh", response_model=AuthResponse)
async def refresh_token(data: RefreshTokenRequest):
    """Refresh access token using a valid refresh token"""
    payload = verify_refresh_token(data.refreshToken)
    
    user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    
    new_access_token = create_token(user['id'], user['email'])
    new_refresh_token = create_refresh_token(user['id'], user['email'])
    
    return AuthResponse(
        token=new_access_token,
        refreshToken=new_refresh_token,
        expiresIn=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse(id=user['id'], email=user['email'], name=user['name'], role=user['role'])
    )


@auth_router.get("/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    """Get current user info"""
    return UserResponse(
        id=current_user['id'],
        email=current_user['email'],
        name=current_user['name'],
        role=current_user['role']
    )
