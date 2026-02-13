import React, { useState, useEffect } from 'react';
import AdminLogin from './pages/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';
import ManagersList from './pages/ManagersList';
import AdminSidebar from './components/AdminSidebar';
import { adminAuthAPI, adminTokenManager } from './api';

const AdminApp = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [admin, setAdmin] = useState(null);
  const [activePage, setActivePage] = useState('dashboard');
  const [loading, setLoading] = useState(true);

  // Check if already logged in
  useEffect(() => {
    const checkAuth = async () => {
      const token = adminTokenManager.getToken();
      if (token) {
        try {
          const adminData = await adminAuthAPI.getCurrentAdmin();
          setAdmin(adminData);
          setIsAuthenticated(true);
        } catch (error) {
          adminTokenManager.clearToken();
        }
      }
      setLoading(false);
    };
    checkAuth();
  }, []);

  const handleLogin = (adminData) => {
    setAdmin(adminData);
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    adminAuthAPI.logout();
    setIsAuthenticated(false);
    setAdmin(null);
    setActivePage('dashboard');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AdminLogin onLogin={handleLogin} />;
  }

  const renderContent = () => {
    switch (activePage) {
      case 'dashboard':
        return <AdminDashboard />;
      case 'managers':
        return <ManagersList />;
      default:
        return <AdminDashboard />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex">
      <AdminSidebar
        activePage={activePage}
        onNavigate={setActivePage}
        onLogout={handleLogout}
      />
      <main className="flex-1 p-6 lg:p-8 overflow-auto">
        <div className="max-w-7xl mx-auto">
          {renderContent()}
        </div>
      </main>
    </div>
  );
};

export default AdminApp;
