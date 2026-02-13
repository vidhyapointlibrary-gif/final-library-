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

## What's Been Implemented (Feb 13, 2026)

### Backend (server.py)
- `/api/admin/login` - Super admin login endpoint
- `/api/admin/me` - Get current admin info
- `/api/admin/dashboard` - Dashboard statistics
- `/api/admin/managers` - List all managers with filtering (includes plain_password)
- `/api/admin/managers/{id}` - Get manager details (includes plain_password)
- `/api/admin/managers/{id}/status` - Suspend/activate manager
- `/api/admin/activity-logs` - Recent activity logs

### Frontend (React)
- `/admin` route for admin panel
- `AdminLogin.jsx` - Dark themed login page
- `AdminDashboard.jsx` - Stats cards and activity feed
- `ManagersList.jsx` - Table with search, filters, actions, and **password visibility**
- `AdminSidebar.jsx` - Navigation sidebar
- `api.js` - Admin API service

### Features
1. **Login Page**: Professional dark themed login with Shield icon
2. **Dashboard**: 
   - Total/Active/Suspended managers count
   - Students and seats statistics
   - Monthly revenue display
   - Recent activity feed
3. **Managers List**:
   - Search by name/email
   - Filter by status (All/Active/Suspended)
   - View profile modal with detailed stats
   - **Login Credentials section showing email & password**
   - Toggle suspend/activate services
   - Pagination

### Password Visibility Feature
- Passwords are stored in `plain_password` field during registration
- Profile modal shows "Login Credentials" section
- Password is masked by default (••••••••)
- Eye icon toggles password visibility
- Copy icon copies password to clipboard

## Tech Stack
- Backend: FastAPI + MongoDB
- Frontend: React + Tailwind CSS
- Authentication: JWT tokens (separate from regular users)

## Prioritized Backlog

### P0 (Critical) - DONE
- [x] Admin authentication
- [x] Managers list view
- [x] Enable/disable services
- [x] View manager passwords

### P1 (High Priority) - Future
- [ ] Manager deletion confirmation dialog
- [ ] Bulk actions on managers
- [ ] Email notifications when service is suspended

### P2 (Medium Priority) - Future
- [ ] Export managers list to CSV
- [ ] Admin activity logging
- [ ] Manager onboarding metrics

## Next Tasks
1. Add email notification when manager service is suspended
2. Add bulk select and actions for managers
3. Implement admin audit logs
