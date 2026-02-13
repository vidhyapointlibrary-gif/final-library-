# Backend Modularization Guide

## Current Status (Feb 13, 2026)

The server.py file is 8500+ lines and has been partially refactored into modular route files.

## Completed Modules

### 1. routes/deps.py
Shared dependencies used by all route modules:
- Database connection (`db`)
- JWT utilities (`create_token`, `verify_refresh_token`)
- Password utilities (`hash_password`, `verify_password`)
- Auth dependency (`get_current_user`)
- Helper functions (`serialize_doc`)

### 2. routes/admin.py
Super admin panel routes:
- `/api/admin/login` - Admin authentication
- `/api/admin/me` - Get admin info
- `/api/admin/dashboard` - Dashboard stats
- `/api/admin/onboarding-metrics` - Onboarding analytics
- `/api/admin/managers` - List managers
- `/api/admin/managers/{id}` - Get/delete manager
- `/api/admin/managers/{id}/status` - Toggle status
- `/api/admin/managers/{id}/activity` - Manager activity
- `/api/admin/managers/export/csv` - Export CSV
- `/api/admin/activity-logs` - Activity logs

### 3. routes/auth.py (created, not yet integrated)
Authentication routes:
- `/api/auth/register`
- `/api/auth/login`
- `/api/auth/logout`
- `/api/auth/refresh`
- `/api/auth/me`
- `/api/auth/change-password`
- `/api/auth/deactivate-account`

## Remaining Modules to Create

### High Priority
- `routes/students.py` - Student CRUD (~350 lines)
- `routes/payments.py` - Payment management (~300 lines)
- `routes/attendance.py` - Attendance tracking (~400 lines)

### Medium Priority
- `routes/seats.py` - Seat management (~500 lines)
- `routes/staff.py` - Staff management (~120 lines)
- `routes/halls.py` - Hall management (~250 lines)
- `routes/dashboard.py` - Dashboard analytics (~700 lines)

### Lower Priority
- `routes/library_profile.py` - Library settings (~300 lines)
- `routes/reminders.py` - Fee reminders (~300 lines)
- `routes/notifications.py` - Notifications (~100 lines)
- `routes/uploads.py` - File uploads (~200 lines)
- `routes/import_export.py` - Excel import/export (~500 lines)

## Integration Notes

To integrate a new router into server.py:

1. Create the route file in `routes/`:
```python
from fastapi import APIRouter
from .deps import db, get_current_user

router = APIRouter(prefix="/endpoint", tags=["Tag"])

@router.get("/")
async def get_items():
    ...
```

2. Export from `routes/__init__.py`:
```python
from .new_module import router as new_router
```

3. In server.py, either:
   - Import and include the router
   - Or gradually move routes to the module

## Architecture Goal

```
/app/backend/
├── server.py           # App initialization, middleware, startup
├── models.py           # Pydantic models
├── routes/
│   ├── __init__.py     # Export all routers
│   ├── deps.py         # Shared dependencies
│   ├── admin.py        # Admin panel
│   ├── auth.py         # Authentication
│   ├── students.py     # Student management
│   ├── staff.py        # Staff management
│   ├── payments.py     # Payments
│   ├── attendance.py   # Attendance
│   ├── seats.py        # Seat management
│   ├── halls.py        # Hall management
│   ├── dashboard.py    # Dashboard analytics
│   ├── library.py      # Library profile
│   ├── reminders.py    # Fee reminders
│   └── uploads.py      # File uploads
└── utils/
    ├── cache.py        # Caching utilities
    └── notifications.py # Notification service
```

## Notes

- The existing code in server.py works and should not be modified without thorough testing
- New features should be added to the appropriate route module
- Routes in server.py can be migrated incrementally
- The admin routes are already fully modular and can serve as a template
