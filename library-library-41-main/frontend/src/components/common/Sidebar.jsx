import React, { useState, useCallback, memo, useMemo } from 'react';
import { 
  LayoutDashboard, 
  GraduationCap, 
  CalendarCheck, 
  Armchair, 
  IndianRupee, 
  Menu,
  X,
  BookOpen,
  Bell,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Settings,
  User,
  Users
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { authAPI } from '../../services/api';

// Static menu items - defined outside component to prevent re-creation
const MENU_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'students', label: 'Students', icon: GraduationCap },
  { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
  { id: 'seats', label: 'Seat Management', icon: Armchair },
  { id: 'finance', label: 'Finance', icon: IndianRupee },
  { id: 'staff', label: 'Staff & Expense', icon: Users },
  { id: 'reminders', label: 'Reminders', icon: Bell },
];

// Memoized NavItem component
const NavItem = memo(({ item, isActive, isCollapsed, onClick }) => {
  const Icon = item.icon;
  return (
    <button
      onClick={onClick}
      data-testid={`sidebar-nav-${item.id}`}
      className={cn(
        "w-full flex items-center gap-3 px-4 py-2.5 rounded-xl transition-colors group relative",
        isActive 
          ? "bg-amber-500 text-white shadow-lg shadow-amber-500/20" 
          : "text-stone-400 hover:bg-stone-800/50 hover:text-white",
        isCollapsed && "justify-center px-3"
      )}
    >
      <Icon className="w-5 h-5 flex-shrink-0" />
      {!isCollapsed && (
        <span className="font-medium text-sm">{item.label}</span>
      )}
      {isActive && !isCollapsed && (
        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-amber-400 rounded-r-full -ml-4" />
      )}
      {isCollapsed && (
        <div className="absolute left-full ml-2 px-2 py-1 bg-stone-800 text-white text-xs rounded-md 
                      opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50">
          {item.label}
        </div>
      )}
    </button>
  );
});

NavItem.displayName = 'NavItem';

function Sidebar({ activePage, onNavigate, userName = 'Admin User', userEmail = 'admin@lib.edu' }) {
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem('sidebar-collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const toggleCollapsed = useCallback(() => {
    setIsCollapsed(prev => {
      const newValue = !prev;
      try {
        localStorage.setItem('sidebar-collapsed', String(newValue));
      } catch {}
      return newValue;
    });
  }, []);

  const handleNavigation = useCallback((itemId) => {
    onNavigate?.(itemId);
    setIsMobileOpen(false);
  }, [onNavigate]);

  const handleLogout = useCallback(() => {
    authAPI.logout();
    window.location.href = '/';
  }, []);

  // Memoize active state check
  const activeStates = useMemo(() => {
    const states = {};
    MENU_ITEMS.forEach(item => {
      states[item.id] = activePage === item.id || 
        (item.id === 'finance' && ['finance', 'net-income', 'fee-reminders'].includes(activePage)) ||
        (item.id === 'attendance' && ['attendance', 'attendance-register', 'student-attendance'].includes(activePage)) ||
        (item.id === 'reminders' && ['reminders', 'requests'].includes(activePage));
    });
    return states;
  }, [activePage]);

  // Get user initials
  const userInitials = useMemo(() => {
    return userName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  }, [userName]);

  return (
    <>
      {/* Mobile Header */}
      <header className="lg:hidden fixed top-0 left-0 right-0 h-14 bg-stone-900 flex items-center justify-between px-4 z-50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-amber-500 rounded-lg flex items-center justify-center">
            <BookOpen className="w-4 h-4 text-white" />
          </div>
          <span className="text-white font-bold text-sm">LibraryManager</span>
        </div>
        <button
          onClick={() => setIsMobileOpen(!isMobileOpen)}
          data-testid="mobile-menu-toggle"
          className="text-white p-2"
        >
          {isMobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Overlay */}
      {isMobileOpen && (
        <div 
          className="lg:hidden fixed inset-0 bg-black/50 z-40"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed left-0 top-0 h-full bg-stone-900 flex flex-col z-50 transition-all duration-200",
          isCollapsed ? "w-16" : "w-56",
          isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Logo */}
        <div className={cn(
          "h-14 flex items-center border-b border-stone-800",
          isCollapsed ? "px-3 justify-center" : "px-4"
        )}>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-amber-500 rounded-lg flex items-center justify-center flex-shrink-0">
              <BookOpen className="w-4 h-4 text-white" />
            </div>
            {!isCollapsed && (
              <span className="text-white font-bold text-sm">LibraryManager</span>
            )}
          </div>
        </div>

        {/* Collapse Toggle (Desktop) */}
        <button
          onClick={toggleCollapsed}
          data-testid="sidebar-collapse-toggle"
          className="hidden lg:flex absolute -right-3 top-16 w-6 h-6 bg-stone-800 border border-stone-700 
                   rounded-full items-center justify-center text-stone-400 hover:text-white z-10"
        >
          {isCollapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
        </button>

        {/* Navigation */}
        <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
          {MENU_ITEMS.map((item) => (
            <NavItem
              key={item.id}
              item={item}
              isActive={activeStates[item.id]}
              isCollapsed={isCollapsed}
              onClick={() => handleNavigation(item.id)}
            />
          ))}
        </nav>

        {/* Bottom Section */}
        <div className="p-2 space-y-1 border-t border-stone-800">
          {/* Settings */}
          <button
            onClick={() => handleNavigation('settings')}
            data-testid="sidebar-settings"
            className={cn(
              "w-full flex items-center gap-3 px-4 py-2.5 rounded-xl transition-colors text-stone-400 hover:bg-stone-800/50 hover:text-white",
              activePage === 'settings' && "bg-stone-800 text-white",
              isCollapsed && "justify-center px-3"
            )}
          >
            <Settings className="w-5 h-5" />
            {!isCollapsed && <span className="font-medium text-sm">Settings</span>}
          </button>

          {/* User Profile */}
          <button
            onClick={() => handleNavigation('profile')}
            data-testid="sidebar-profile"
            className={cn(
              "w-full flex items-center gap-3 px-3 py-2 rounded-xl transition-colors",
              activePage === 'profile' ? "bg-amber-500/10" : "hover:bg-stone-800/50",
              isCollapsed && "justify-center"
            )}
          >
            <div className="w-8 h-8 bg-gradient-to-br from-amber-400 to-amber-600 rounded-full flex items-center justify-center flex-shrink-0">
              <span className="text-white font-bold text-xs">{userInitials}</span>
            </div>
            {!isCollapsed && (
              <div className="flex-1 min-w-0 text-left">
                <p className="text-white font-medium text-sm truncate">{userName}</p>
                <p className="text-stone-500 text-xs truncate">{userEmail}</p>
              </div>
            )}
          </button>

          {/* Logout */}
          <button
            onClick={handleLogout}
            data-testid="sidebar-logout"
            className={cn(
              "w-full flex items-center gap-3 px-4 py-2.5 rounded-xl transition-colors text-stone-400 hover:bg-red-500/10 hover:text-red-400",
              isCollapsed && "justify-center px-3"
            )}
          >
            <LogOut className="w-5 h-5" />
            {!isCollapsed && <span className="font-medium text-sm">Logout</span>}
          </button>
        </div>
      </aside>

      {/* Spacer for main content */}
      <div className={cn(
        "hidden lg:block flex-shrink-0 transition-all duration-200",
        isCollapsed ? "w-16" : "w-56"
      )} />
    </>
  );
}

export default memo(Sidebar);
