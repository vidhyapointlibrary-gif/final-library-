import React, { useState, useCallback, memo } from 'react';
import { 
  LayoutDashboard, 
  GraduationCap, 
  CalendarCheck, 
  Users, 
  Armchair, 
  IndianRupee, 
  Settings, 
  Menu,
  X,
  BookOpen,
  Bell,
  ChevronLeft,
  ChevronRight,
  LogOut
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useLocalStorage } from '../../hooks/useOptimized';

const menuItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'students', label: 'Students', icon: GraduationCap },
  { id: 'finance', label: 'Finance', icon: IndianRupee },
  { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
  { id: 'staff', label: 'Staff & Expense', icon: Users },
  { id: 'seats', label: 'Seat Management', icon: Armchair },
  { id: 'reminders', label: 'Reminders', icon: Bell },
];

const NavItem = memo(function NavItem({ item, isActive, isCollapsed, onClick }) {
  const Icon = item.icon;
  return (
    <button
      onClick={onClick}
      data-testid={`sidebar-nav-${item.id}`}
      className={cn(
        "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group relative",
        isActive 
          ? "bg-amber-500 text-white shadow-lg shadow-amber-500/20" 
          : "text-stone-400 hover:bg-stone-800/50 hover:text-white",
        isCollapsed && "justify-center px-3"
      )}
    >
      <Icon className={cn(
        "w-5 h-5 flex-shrink-0 transition-transform",
        !isActive && "group-hover:scale-110"
      )} />
      {!isCollapsed && (
        <span className="font-medium text-sm">{item.label}</span>
      )}
      {/* Active indicator */}
      {isActive && (
        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-amber-400 rounded-r-full -ml-4" />
      )}
      {/* Tooltip for collapsed state */}
      {isCollapsed && (
        <div className="absolute left-full ml-2 px-3 py-1.5 bg-stone-800 text-white text-sm rounded-lg 
                      opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50
                      shadow-lg border border-stone-700">
          {item.label}
        </div>
      )}
    </button>
  );
});

function Sidebar({ activePage, onNavigate, userName = 'Admin User', userEmail = 'admin@lib.edu' }) {
  const [isCollapsed, setIsCollapsed] = useLocalStorage('sidebar-collapsed', false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  
  const handleNavigation = useCallback((itemId) => {
    if (onNavigate) {
      onNavigate(itemId);
    }
    setIsMobileOpen(false);
  }, [onNavigate]);
  
  const isItemActive = useCallback((item) => {
    if (!activePage) return false;
    return activePage === item.id || 
      (activePage.startsWith('reminders-') && item.id === 'reminders') ||
      (activePage === 'attendance-register' && item.id === 'attendance') ||
      (activePage === 'net-income' && item.id === 'finance') ||
      (activePage === 'fee-reminders' && item.id === 'finance');
  }, [activePage]);

  const handleLogout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('tokenExpiry');
    window.location.reload();
  }, []);

  return (
    <>
      {/* Mobile Header */}
      <header className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-stone-900 flex items-center justify-between px-4 z-50 border-b border-stone-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-amber-500 rounded-xl flex items-center justify-center shadow-lg">
            <BookOpen className="w-5 h-5 text-white" />
          </div>
          <span className="text-white font-heading font-bold">LibraryManager</span>
        </div>
        <button
          onClick={() => setIsMobileOpen(!isMobileOpen)}
          data-testid="mobile-menu-toggle"
          className="text-white p-2 hover:bg-stone-800 rounded-lg transition-colors"
        >
          {isMobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </header>

      {/* Mobile Overlay */}
      {isMobileOpen && (
        <div 
          className="lg:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40 animate-fade-in"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed left-0 top-0 h-full bg-stone-900 z-50 transition-all duration-300 flex flex-col",
          isCollapsed ? "w-20" : "w-64",
          isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Logo */}
        <div className={cn(
          "h-16 flex items-center border-b border-stone-800 flex-shrink-0",
          isCollapsed ? "px-4 justify-center" : "px-6"
        )}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-500 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg shadow-amber-500/20">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            {!isCollapsed && (
              <span className="text-white font-heading font-bold text-lg tracking-tight">
                LibraryManager
              </span>
            )}
          </div>
        </div>

        {/* Toggle Button (Desktop) */}
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          data-testid="sidebar-collapse-toggle"
          className="hidden lg:flex absolute -right-3 top-[4.5rem] w-6 h-6 bg-stone-800 border border-stone-700 
                   rounded-full items-center justify-center text-stone-400 hover:text-white 
                   hover:bg-stone-700 transition-all shadow-lg z-10"
        >
          {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
        </button>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto scrollbar-thin">
          {menuItems.map((item) => (
            <NavItem
              key={item.id}
              item={item}
              isActive={isItemActive(item)}
              isCollapsed={isCollapsed}
              onClick={() => handleNavigation(item.id)}
            />
          ))}
        </nav>

        {/* Bottom Section */}
        <div className="p-3 border-t border-stone-800 space-y-2 flex-shrink-0">
          {/* Settings */}
          <NavItem
            item={{ id: 'settings', label: 'Settings', icon: Settings }}
            isActive={activePage === 'settings'}
            isCollapsed={isCollapsed}
            onClick={() => handleNavigation('settings')}
          />

          {/* User Profile */}
          <button
            onClick={() => handleNavigation('profile')}
            data-testid="sidebar-user-profile"
            className={cn(
              "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200",
              activePage === 'profile'
                ? "bg-amber-500/10 ring-1 ring-amber-500/50"
                : "hover:bg-stone-800/50",
              isCollapsed && "justify-center px-3"
            )}
          >
            <div className="w-9 h-9 bg-gradient-to-br from-amber-400 to-amber-600 rounded-full flex items-center justify-center flex-shrink-0 shadow-md">
              <span className="text-white font-bold text-xs">
                {userName.split(' ').map(n => n[0]).join('').slice(0, 2)}
              </span>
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
              "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200",
              "text-red-400 hover:bg-red-500/10 hover:text-red-300",
              isCollapsed && "justify-center px-3"
            )}
          >
            <LogOut className="w-5 h-5" />
            {!isCollapsed && <span className="font-medium text-sm">Logout</span>}
          </button>
        </div>
      </aside>

      {/* Spacer for desktop */}
      <div className={cn(
        "hidden lg:block flex-shrink-0 transition-all duration-300",
        isCollapsed ? "w-20" : "w-64"
      )} />
    </>
  );
}

export default memo(Sidebar);
