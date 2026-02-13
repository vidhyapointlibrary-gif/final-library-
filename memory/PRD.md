# Library Management System - Admin Panel PRD

## Original Problem Statement
Create an admin panel for the library manager website where:
- Admin username: libraryseats@gmail.com
- Admin password: sagarkumar3456#@
- Login page only (no signup required)
- Dashboard with analytics
- Library managers data management with ability to stop/continue services
- **View library manager passwords**

## User Personas
1. **Super Admin** - libraryseats@gmail.com - Can view and manage all library managers

## Core Requirements
- [x] Admin login page (no signup)
- [x] Hardcoded admin credentials
- [x] Dashboard with analytics (managers count, students, seats, revenue)
- [x] Library managers list with search/filter
- [x] Enable/disable manager services
- [x] View detailed manager profiles
- [x] **View manager passwords in profile modal**
- [x] **Delete manager with confirmation dialog**
- [x] **Onboarding metrics dashboard**
- [x] **Manager activity tracking (login/logout)**

## What's Been Implemented (Feb 13, 2026)

### Backend (server.py + routes/admin.py)
- `/api/admin/login` - Super admin login endpoint
- `/api/admin/me` - Get current admin info
- `/api/admin/dashboard` - Dashboard statistics
- `/api/admin/onboarding-metrics` - Registration trends and conversion metrics
- `/api/admin/managers` - List all managers with filtering (includes plain_password)
- `/api/admin/managers/{id}` - Get manager details with **per-manager stats** (includes plain_password)
- `/api/admin/managers/{id}/status` - Suspend/activate manager
- `/api/admin/managers/{id}` (DELETE) - Delete manager with cascade
- `/api/admin/managers/{id}/activity` - **NEW** Get manager's login activity
- `/api/admin/managers/export/csv` - Export managers list to CSV
- `/api/admin/activity-logs` - **ENHANCED** Activity logs with filters (type, days, manager)
- `/api/auth/login` - **ENHANCED** Now logs login events
- `/api/auth/logout` - **NEW** Logs logout events

### Frontend (React)
- `/admin` route for admin panel
- `AdminLogin.jsx` - Dark themed login page
- `AdminDashboard.jsx` - Stats cards, registration trend chart, onboarding metrics, **activity logs with filters**
- `ManagersList.jsx` - Table with search, filters, actions, password visibility, CSV export, delete with confirmation, **login activity in profile modal**
- `AdminSidebar.jsx` - Navigation sidebar
- `api.js` - Admin API service

### Features
1. **Login Page**: Professional dark themed login with Shield icon
2. **Dashboard**: 
   - Total/Active/Suspended managers count
   - **Registration Trend (Last 7 Days)** - Bar chart
   - **Onboarding Metrics** - Conversion rates and profile completion
   - **Activity Logs with filters** (All Types/Logins/Logouts/Failed/Registrations, All Time/7/30/90 days)
3. **Managers List**:
   - Search by name/email
   - Filter by status (All/Active/Suspended)
   - View profile modal with **per-manager stats** (Students, Seats, Staff, Collections)
   - **Login Credentials section showing email & password**
   - **Login Activity section** with date filter
   - Toggle suspend/activate services
   - **Export CSV button**
   - Pagination
4. **Manager Profile Modal**:
   - Stats filtered by manager's ID (not global)
   - "Monthly Collection" label shows actual collections amount

### Password Visibility Feature
- Passwords are stored in `plain_password` field during registration
- Profile modal shows "Login Credentials" section
- Password is masked by default (••••••••)
- Eye icon toggles password visibility
- Copy icon copies password to clipboard

### Manager Stats Fix (Feb 13, 2026)
- Backend `/api/admin/managers/{id}` now filters students, seats, staff, payments by manager's userId
- Frontend label changed from "Monthly Fee" to "Monthly Collection"
- Shows `totalCollections` from manager's payments instead of static monthlyFee

### Delete Confirmation & Onboarding Metrics (Feb 13, 2026)
- Added delete confirmation modal with manager preview
- Cascade delete removes all manager data (students, seats, payments, staff)
- Dashboard shows registration trend chart (last 7 days)
- Onboarding metrics: conversion rate, profile completion rate
- Created `/app/backend/routes/admin.py` for modular admin routes

## Tech Stack
- Backend: FastAPI + MongoDB
- Frontend: React + Tailwind CSS
- Authentication: JWT tokens (separate from regular users)

## Code Architecture
```
/app/backend/
├── server.py          # Main app with all routes (8500+ lines)
├── models.py          # Pydantic models
├── REFACTORING.md     # Refactoring guide and progress
├── routes/
│   ├── __init__.py    # Router exports
│   ├── deps.py        # Shared dependencies (db, auth, JWT)
│   ├── admin.py       # Admin panel routes (fully modular)
│   └── auth.py        # Auth routes (created, ready for integration)
└── uploads/           # File storage
```

## Refactoring Progress
- **Completed**: Admin routes (`routes/admin.py`), Auth routes (`routes/auth.py`)
- **Remaining**: Students, Payments, Attendance, Seats, Staff, Halls, Dashboard, Library Profile
- **Documentation**: See `/app/backend/REFACTORING.md` for detailed guide

## Prioritized Backlog

### P0 (Critical) - DONE
- [x] Admin authentication
- [x] Managers list view
- [x] Enable/disable services
- [x] View manager passwords
- [x] CSV export for managers list
- [x] Fix manager profile stats (per-manager filtering)
- [x] Label change: "Monthly Fee" → "Monthly Collection"
- [x] Delete confirmation dialog
- [x] Onboarding metrics dashboard
- [x] Manager activity tracking (login/logout events)
- [x] Begin server.py refactoring (admin.py, auth.py, deps.py)
- [x] **Mapping button changed to show only uploaded hall layout image** (Feb 13, 2026)

### P1 (High Priority) - Future
- [ ] Bulk actions on managers
- [ ] Email notifications when service is suspended

### P2 (Medium Priority) - Future
- [ ] Continue server.py refactoring (students, payments, etc.)

## Next Tasks
1. Continue server.py refactoring (students, payments, seats, etc.)
2. Add bulk select and actions for managers
3. Add email notification when manager service is suspended

## Recent Changes (Feb 13, 2026)
### Mapping Button & Floor Plan Upload Optimization
- **Changed**: "Mapping" button in Seat Management now displays uploaded hall layout images only
- **Simplified**: Floor plan upload removed grid configuration overlay - now direct upload with preview
- **Files Modified**: 
  - `/app/frontend/src/sections/seats/SeatManagement.jsx` - New `HallLayoutImageModal` component
  - `/app/frontend/src/sections/settings/SeatSetup.jsx` - Simplified upload (removed grid config)
- **Old Upload Behavior**: Selected image → Configure grid rows/cols → Upload
- **New Upload Behavior**: Select image → Preview → Upload (simpler!)
- **Mapping Modal Features**: Hall tabs, floor/seat info, "Open Full Size" button, clean image display
