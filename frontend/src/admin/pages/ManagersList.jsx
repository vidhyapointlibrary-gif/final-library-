import React, { useState, useEffect } from 'react';
import {
  Search,
  Users,
  Building2,
  Mail,
  Phone,
  Calendar,
  ToggleLeft,
  ToggleRight,
  Eye,
  EyeOff,
  Trash2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Armchair,
  X,
  MapPin,
  Clock,
  IndianRupee,
  Key,
  Copy,
  Check,
  Download,
  AlertTriangle,
  LogIn,
  LogOut,
  Activity,
} from 'lucide-react';
import { adminManagersAPI } from '../api';

// Delete Confirmation Modal
const DeleteConfirmModal = ({ manager, onClose, onConfirm, isDeleting }) => {
  if (!manager) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div 
        className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-md overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-6">
          <div className="flex items-center justify-center w-16 h-16 mx-auto mb-4 rounded-full bg-rose-500/20">
            <AlertTriangle className="w-8 h-8 text-rose-400" />
          </div>
          
          <h2 className="text-xl font-bold text-white text-center mb-2">Delete Manager</h2>
          <p className="text-slate-400 text-center mb-6">
            Are you sure you want to permanently delete <span className="text-white font-semibold">{manager.name}</span>?
            This action cannot be undone.
          </p>
          
          <div className="bg-slate-900/50 rounded-xl p-4 mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center text-white font-semibold">
                {manager.name?.charAt(0)?.toUpperCase() || '?'}
              </div>
              <div>
                <p className="text-white font-medium">{manager.name}</p>
                <p className="text-slate-400 text-sm">{manager.email}</p>
              </div>
            </div>
          </div>
          
          <div className="flex gap-3">
            <button
              onClick={onClose}
              disabled={isDeleting}
              className="flex-1 px-4 py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-xl font-medium transition-colors disabled:opacity-50"
              data-testid="cancel-delete-btn"
            >
              Cancel
            </button>
            <button
              onClick={() => onConfirm(manager.id)}
              disabled={isDeleting}
              className="flex-1 px-4 py-2.5 bg-rose-500 hover:bg-rose-600 text-white rounded-xl font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              data-testid="confirm-delete-btn"
            >
              {isDeleting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 className="w-4 h-4" />
                  Delete
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Manager Profile Modal
const ManagerProfileModal = ({ manager, onClose, onStatusChange }) => {
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState(false);
  const [activityLogs, setActivityLogs] = useState([]);
  const [loadingActivity, setLoadingActivity] = useState(false);
  const [activityDays, setActivityDays] = useState('30');

  useEffect(() => {
    if (manager?.user?.id) {
      fetchManagerActivity();
    }
  }, [manager?.user?.id, activityDays]);

  const fetchManagerActivity = async () => {
    if (!manager?.user?.id) return;
    setLoadingActivity(true);
    try {
      const data = await adminManagersAPI.getActivity(manager.user.id, { 
        limit: 10,
        days: parseInt(activityDays) || undefined
      });
      setActivityLogs(data.activities || []);
    } catch (error) {
      console.error('Failed to fetch activity:', error);
    } finally {
      setLoadingActivity(false);
    }
  };

  if (!manager) return null;

  const { user, libraryProfile, stats } = manager;
  const isActive = user.status !== 'suspended';

  const copyPassword = () => {
    if (user.plain_password) {
      navigator.clipboard.writeText(user.plain_password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const getActivityIcon = (type) => {
    switch (type) {
      case 'login': return <LogIn className="w-3 h-3" />;
      case 'logout': return <LogOut className="w-3 h-3" />;
      case 'login_failed': return <AlertCircle className="w-3 h-3" />;
      default: return <Activity className="w-3 h-3" />;
    }
  };

  const getActivityColor = (type) => {
    switch (type) {
      case 'login': return 'text-emerald-400 bg-emerald-500/20';
      case 'logout': return 'text-slate-400 bg-slate-500/20';
      case 'login_failed': return 'text-rose-400 bg-rose-500/20';
      default: return 'text-indigo-400 bg-indigo-500/20';
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div 
        className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 border-b border-slate-700 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-white">{user.name}</h2>
            <p className="text-slate-400 text-sm">{user.email}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-180px)]">
          {/* Status Badge */}
          <div className="mb-6 flex items-center justify-between">
            <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${
              isActive 
                ? 'bg-emerald-500/20 text-emerald-400' 
                : 'bg-rose-500/20 text-rose-400'
            }`}>
              <div className={`w-2 h-2 rounded-full ${isActive ? 'bg-emerald-400' : 'bg-rose-400'}`} />
              {isActive ? 'Active' : 'Suspended'}
            </div>
            <button
              onClick={() => onStatusChange(user.id, isActive ? 'suspended' : 'active')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-rose-500/20 text-rose-400 hover:bg-rose-500/30'
                  : 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
              }`}
              data-testid="toggle-manager-status"
            >
              {isActive ? (
                <>
                  <ToggleLeft className="w-4 h-4" />
                  Suspend Service
                </>
              ) : (
                <>
                  <ToggleRight className="w-4 h-4" />
                  Activate Service
                </>
              )}
            </button>
          </div>

          {/* Login Credentials Section */}
          <div className="mb-6 bg-slate-900/50 rounded-xl p-4 border border-slate-700/50">
            <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
              <Key className="w-4 h-4 text-amber-400" />
              Login Credentials
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-slate-500 text-xs uppercase tracking-wide">Email</label>
                <p className="text-white mt-1 flex items-center gap-2">
                  <Mail className="w-4 h-4 text-slate-400" />
                  {user.email}
                </p>
              </div>
              <div>
                <label className="text-slate-500 text-xs uppercase tracking-wide">Password</label>
                <div className="flex items-center gap-2 mt-1">
                  <div className="flex-1 flex items-center gap-2 bg-slate-800 rounded-lg px-3 py-2">
                    <span className="text-white font-mono text-sm">
                      {showPassword ? (user.plain_password || 'Not available') : '••••••••'}
                    </span>
                    <button
                      onClick={() => setShowPassword(!showPassword)}
                      className="p-1 hover:bg-slate-700 rounded transition-colors text-slate-400 hover:text-white"
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    {user.plain_password && (
                      <button
                        onClick={copyPassword}
                        className="p-1 hover:bg-slate-700 rounded transition-colors text-slate-400 hover:text-white"
                        title="Copy password"
                      >
                        {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      </button>
                    )}
                  </div>
                </div>
                {!user.plain_password && (
                  <p className="text-amber-400/70 text-xs mt-1">Password was set before tracking was enabled</p>
                )}
              </div>
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-slate-900/50 rounded-xl p-4 text-center">
              <GraduationCap className="w-6 h-6 text-indigo-400 mx-auto mb-2" />
              <p className="text-2xl font-bold text-white">{stats?.totalStudents || 0}</p>
              <p className="text-slate-400 text-sm">Students</p>
            </div>
            <div className="bg-slate-900/50 rounded-xl p-4 text-center">
              <Armchair className="w-6 h-6 text-emerald-400 mx-auto mb-2" />
              <p className="text-2xl font-bold text-white">{stats?.totalSeats || 0}</p>
              <p className="text-slate-400 text-sm">Seats</p>
            </div>
            <div className="bg-slate-900/50 rounded-xl p-4 text-center">
              <Users className="w-6 h-6 text-amber-400 mx-auto mb-2" />
              <p className="text-2xl font-bold text-white">{stats?.staffCount || 0}</p>
              <p className="text-slate-400 text-sm">Staff</p>
            </div>
            <div className="bg-slate-900/50 rounded-xl p-4 text-center">
              <IndianRupee className="w-6 h-6 text-purple-400 mx-auto mb-2" />
              <p className="text-2xl font-bold text-white">{(stats?.totalCollections || 0).toLocaleString()}</p>
              <p className="text-slate-400 text-sm">Collections</p>
            </div>
          </div>

          {/* Library Profile */}
          {libraryProfile && (
            <div className="bg-slate-900/30 rounded-xl p-5">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-indigo-400" />
                Library Details
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-slate-500 text-xs uppercase tracking-wide">Library Name</label>
                  <p className="text-white mt-1">{libraryProfile.libraryName || '-'}</p>
                </div>
                <div>
                  <label className="text-slate-500 text-xs uppercase tracking-wide">Owner Phone</label>
                  <p className="text-white mt-1 flex items-center gap-2">
                    <Phone className="w-4 h-4 text-slate-400" />
                    {libraryProfile.ownerPhone || '-'}
                  </p>
                </div>
                <div>
                  <label className="text-slate-500 text-xs uppercase tracking-wide">Location</label>
                  <p className="text-white mt-1 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-slate-400" />
                    {libraryProfile.city && libraryProfile.state 
                      ? `${libraryProfile.city}, ${libraryProfile.state}` 
                      : '-'}
                  </p>
                </div>
                <div>
                  <label className="text-slate-500 text-xs uppercase tracking-wide">Operating Hours</label>
                  <p className="text-white mt-1 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-400" />
                    {libraryProfile.openingTime && libraryProfile.closingTime
                      ? `${libraryProfile.openingTime} - ${libraryProfile.closingTime}`
                      : '-'}
                  </p>
                </div>
                <div className="md:col-span-2">
                  <label className="text-slate-500 text-xs uppercase tracking-wide">Address</label>
                  <p className="text-white mt-1">{libraryProfile.address || '-'}</p>
                </div>
                <div>
                  <label className="text-slate-500 text-xs uppercase tracking-wide">Monthly Collection</label>
                  <p className="text-white mt-1">Rs {(stats?.totalCollections || 0).toLocaleString()}</p>
                </div>
                <div>
                  <label className="text-slate-500 text-xs uppercase tracking-wide">Total Seats</label>
                  <p className="text-white mt-1">{libraryProfile.totalSeats || 0}</p>
                </div>
              </div>
            </div>
          )}

          {/* Activity Logs Section */}
          <div className="mt-6 bg-slate-900/30 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                <Activity className="w-5 h-5 text-amber-400" />
                Login Activity
              </h3>
              <select
                value={activityDays}
                onChange={(e) => setActivityDays(e.target.value)}
                className="px-2 py-1 bg-slate-700/50 border border-slate-600/50 rounded text-xs text-white focus:outline-none"
                data-testid="manager-activity-filter"
              >
                <option value="7">Last 7 Days</option>
                <option value="30">Last 30 Days</option>
                <option value="90">Last 90 Days</option>
              </select>
            </div>
            
            {loadingActivity ? (
              <div className="flex justify-center py-4">
                <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : activityLogs.length === 0 ? (
              <p className="text-slate-500 text-sm text-center py-4">No login activity recorded yet</p>
            ) : (
              <div className="space-y-2">
                {activityLogs.map((log, index) => (
                  <div key={log.id || index} className="flex items-center gap-3 py-2 px-3 bg-slate-800/50 rounded-lg">
                    <div className={`p-1.5 rounded ${getActivityColor(log.type)}`}>
                      {getActivityIcon(log.type)}
                    </div>
                    <div className="flex-1">
                      <p className="text-white text-sm capitalize">{log.type?.replace('_', ' ')}</p>
                      <p className="text-slate-500 text-xs">
                        {log.timestamp ? new Date(log.timestamp).toLocaleString() : 'Unknown'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Registration Info */}
          <div className="mt-4 flex items-center gap-2 text-slate-500 text-sm">
            <Calendar className="w-4 h-4" />
            Registered: {user.created_at ? new Date(user.created_at).toLocaleDateString() : 'Unknown'}
          </div>
        </div>
      </div>
    </div>
  );
};

const ManagersList = () => {
  const [managers, setManagers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [pagination, setPagination] = useState({ skip: 0, limit: 10, total: 0 });
  const [selectedManager, setSelectedManager] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchManagers = async () => {
    setLoading(true);
    try {
      const params = {
        skip: pagination.skip,
        limit: pagination.limit,
      };
      if (search) params.search = search;
      if (statusFilter !== 'all') params.status = statusFilter;

      const data = await adminManagersAPI.getAll(params);
      setManagers(data.managers);
      setPagination(prev => ({ ...prev, total: data.total }));
    } catch (error) {
      console.error('Failed to fetch managers:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchManagers();
  }, [pagination.skip, pagination.limit, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPagination(prev => ({ ...prev, skip: 0 }));
      fetchManagers();
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const handleViewProfile = async (managerId) => {
    setLoadingProfile(true);
    try {
      const data = await adminManagersAPI.getById(managerId);
      setSelectedManager(data);
    } catch (error) {
      console.error('Failed to fetch manager details:', error);
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleStatusChange = async (managerId, newStatus) => {
    try {
      await adminManagersAPI.updateStatus(managerId, newStatus);
      // Refresh the list
      fetchManagers();
      // Update modal if open
      if (selectedManager && selectedManager.user.id === managerId) {
        const updated = await adminManagersAPI.getById(managerId);
        setSelectedManager(updated);
      }
    } catch (error) {
      console.error('Failed to update status:', error);
      alert('Failed to update manager status');
    }
  };

  const handleDeleteManager = async (managerId) => {
    setIsDeleting(true);
    try {
      await adminManagersAPI.delete(managerId);
      setDeleteTarget(null);
      fetchManagers();
    } catch (error) {
      console.error('Failed to delete manager:', error);
      alert('Failed to delete manager');
    } finally {
      setIsDeleting(false);
    }
  };

  const totalPages = Math.ceil(pagination.total / pagination.limit);
  const currentPage = Math.floor(pagination.skip / pagination.limit) + 1;
  const [exporting, setExporting] = useState(false);

  const handleExportCSV = async () => {
    setExporting(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (statusFilter !== 'all') params.status = statusFilter;
      await adminManagersAPI.exportCSV(params);
    } catch (error) {
      console.error('Failed to export CSV:', error);
      alert('Failed to export managers list');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="managers-list">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Library Managers</h1>
          <p className="text-slate-400 mt-1">Manage all registered library managers</p>
        </div>
        <button
          onClick={handleExportCSV}
          disabled={exporting}
          className="flex items-center gap-2 px-4 py-2.5 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
          data-testid="export-csv-btn"
        >
          {exporting ? (
            <>
              <div className="w-4 h-4 border-2 border-emerald-400/30 border-t-emerald-400 rounded-full animate-spin" />
              Exporting...
            </>
          ) : (
            <>
              <Download className="w-4 h-4" />
              Export CSV
            </>
          )}
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-800/50 border border-slate-700/50 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            data-testid="search-managers"
          />
        </div>
        <div className="flex gap-2">
          {['all', 'active', 'suspended'].map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                statusFilter === status
                  ? 'bg-indigo-500 text-white'
                  : 'bg-slate-800/50 text-slate-400 hover:bg-slate-700/50'
              }`}
              data-testid={`filter-${status}`}
            >
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Managers Table */}
      <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700/50 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : managers.length === 0 ? (
          <div className="text-center py-12">
            <AlertCircle className="w-12 h-12 text-slate-500 mx-auto mb-3" />
            <p className="text-slate-400">No library managers found</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-700/50">
                    <th className="text-left px-6 py-4 text-xs font-medium text-slate-400 uppercase tracking-wide">Manager</th>
                    <th className="text-left px-6 py-4 text-xs font-medium text-slate-400 uppercase tracking-wide">Library</th>
                    <th className="text-left px-6 py-4 text-xs font-medium text-slate-400 uppercase tracking-wide">Students</th>
                    <th className="text-left px-6 py-4 text-xs font-medium text-slate-400 uppercase tracking-wide">Status</th>
                    <th className="text-right px-6 py-4 text-xs font-medium text-slate-400 uppercase tracking-wide">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/30">
                  {managers.map((manager) => {
                    const isActive = manager.status !== 'suspended';
                    return (
                      <tr key={manager.id} className="hover:bg-slate-700/20 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center text-white font-semibold">
                              {manager.name?.charAt(0)?.toUpperCase() || '?'}
                            </div>
                            <div>
                              <p className="text-white font-medium">{manager.name}</p>
                              <p className="text-slate-400 text-sm flex items-center gap-1">
                                <Mail className="w-3 h-3" />
                                {manager.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-white">
                            {manager.libraryProfile?.libraryName || '-'}
                          </p>
                          <p className="text-slate-400 text-sm">
                            {manager.libraryProfile?.city || '-'}
                          </p>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2 text-white">
                            <GraduationCap className="w-4 h-4 text-indigo-400" />
                            {manager.studentCount || 0}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                            isActive 
                              ? 'bg-emerald-500/20 text-emerald-400' 
                              : 'bg-rose-500/20 text-rose-400'
                          }`}>
                            <div className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                            {isActive ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleViewProfile(manager.id)}
                              className="p-2 hover:bg-slate-700/50 rounded-lg transition-colors text-slate-400 hover:text-white"
                              title="View Details"
                              data-testid={`view-manager-${manager.id}`}
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleStatusChange(manager.id, isActive ? 'suspended' : 'active')}
                              className={`p-2 rounded-lg transition-colors ${
                                isActive
                                  ? 'hover:bg-rose-500/20 text-slate-400 hover:text-rose-400'
                                  : 'hover:bg-emerald-500/20 text-slate-400 hover:text-emerald-400'
                              }`}
                              title={isActive ? 'Suspend Service' : 'Activate Service'}
                              data-testid={`toggle-status-${manager.id}`}
                            >
                              {isActive ? <ToggleLeft className="w-4 h-4" /> : <ToggleRight className="w-4 h-4" />}
                            </button>
                            <button
                              onClick={() => setDeleteTarget(manager)}
                              className="p-2 rounded-lg transition-colors hover:bg-rose-500/20 text-slate-400 hover:text-rose-400"
                              title="Delete Manager"
                              data-testid={`delete-manager-${manager.id}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="px-6 py-4 border-t border-slate-700/50 flex items-center justify-between">
                <p className="text-slate-400 text-sm">
                  Showing {pagination.skip + 1} to {Math.min(pagination.skip + pagination.limit, pagination.total)} of {pagination.total}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPagination(prev => ({ ...prev, skip: Math.max(0, prev.skip - prev.limit) }))}
                    disabled={currentPage === 1}
                    className="p-2 hover:bg-slate-700/50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-slate-400"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <span className="text-white text-sm">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    onClick={() => setPagination(prev => ({ ...prev, skip: prev.skip + prev.limit }))}
                    disabled={currentPage >= totalPages}
                    className="p-2 hover:bg-slate-700/50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-slate-400"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Profile Modal */}
      {selectedManager && (
        <ManagerProfileModal
          manager={selectedManager}
          onClose={() => setSelectedManager(null)}
          onStatusChange={handleStatusChange}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <DeleteConfirmModal
          manager={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleDeleteManager}
          isDeleting={isDeleting}
        />
      )}

      {/* Loading overlay for profile */}
      {loadingProfile && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}
    </div>
  );
};

export default ManagersList;
