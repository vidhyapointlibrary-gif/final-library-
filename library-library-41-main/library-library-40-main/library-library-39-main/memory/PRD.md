# LibManage - Library Management System PRD

## Overview
LibManage is a comprehensive library management system for managing students, seats, attendance, staff, and finances in study libraries/reading rooms.

## User Personas
- **Library Owner/Admin**: Manages entire library operations, finances, staff
- **Staff**: Handles daily attendance, student queries, fee collection

## Core Features (Implemented)

### 1. Authentication
- JWT-based login with refresh tokens
- "Remember Me" functionality
- Demo credentials: admin@librarymanager.com / admin123

### 2. Student Management
- Student registration with roll numbers
- Profile management (personal, contact, study preferences)
- Fee tracking and payment history
- Seat allotment history

### 3. Seat Management
- Hall/Room creation and configuration
- Time-slot based seat assignments (Morning/Evening/Full Day)
- Visual seat grid (cinema-style booking)
- Seat availability recommendations
- **Floor Plan Mapping** - Upload actual hall layout with seat grid overlay (NEW)

### 4. Attendance Tracking
- Student check-in/check-out
- Staff attendance
- Attendance reports and analytics

### 5. Finance Management
- Payment collection with receipts
- Expense tracking
- Dashboard analytics (revenue, dues, profit)
- Monthly profit reports
- Invoice Details auto-fill from Student Profile

### 6. Staff Management
- Employee profiles
- Salary tracking and disbursement
- Bank details management

### 7. Reminders & Approvals
- Seat change requests
- Time slot change requests
- Waiting list management
- New admission requests
- **System Notifications** for settings changes (Holiday, Seat Setup, Time Slots, General Settings)

### 8. Dashboard
- Key metrics (active students, available seats, pending dues)
- Weekly traffic charts
- Fee breakdown visualization
- Monthly profit trends

### 9. Settings & Appearance
- Theme selection (Light/Dark)
- Language preferences
- Date format customization
- **Time Format** (12-Hour AM/PM or 24-Hour)
- Holiday Management with notifications
- Seat Setup (Halls) with floor plan upload
- Time Slot Settings with notifications
- System & Security settings (2FA, Session Timeout, Password Policy)

## Tech Stack
- **Backend**: FastAPI (Python)
- **Frontend**: React.js with Tailwind CSS
- **Database**: MongoDB
- **UI Components**: shadcn/ui

## What's Been Implemented

### Feb 11, 2026
- Full application deployed and running
- All features functional
- Demo account active

### Feb 12, 2026
- Fixed TimeSlotSelect component to auto-fill on student selection
- Fixed Invoice Details auto-fill when opened from Student Profile
- Added Time Format option in Settings > Appearance
- Made System & Security settings functional
- **Settings Change Notifications** for all settings categories
- **Floor Plan Mapping Feature** (NEW):
  - Settings > Seat Setup: Upload floor plan image for each hall
  - Configure grid rows/columns for seat overlay
  - Preview floor plan with grid overlay before upload
  - Mapping button in Seat Management opens modal with 3 views:
    - Floor Plan view: Shows uploaded image with seat numbers overlaid
    - Grid view: Color-coded seat cards organized by row
    - List view: Detailed seat cards with assignment info
  - Color-coded seat status: Available (green), Partial (orange), Full (red), Reserved (purple)
  - Hall filter dropdown to view specific halls
  - Click on any seat opens seat details modal

## Next Action Items
- P0: None - Core features working
- P1: Apply time format to attendance check-in/out times
- P2: Add data export (Excel/PDF reports)

## Future Enhancements
- WhatsApp integration for fee reminders
- Mobile app version
- Multi-library support (franchise model)
