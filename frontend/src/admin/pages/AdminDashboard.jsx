import React, { useState, useEffect } from 'react';
import {
  Users,
  Building2,
  UserPlus,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  GraduationCap,
  TrendingUp,
  CheckCircle2,
  UserCheck,
  LogIn,
  LogOut,
  AlertCircle,
  Filter,
} from 'lucide-react';
import { adminDashboardAPI, adminActivityAPI } from '../api';

const StatCard = ({ title, value, icon: Icon, trend, trendUp, color, subValue }) => {
  const colorClasses = {
    indigo: 'from-indigo-500 to-indigo-600',
    emerald: 'from-emerald-500 to-emerald-600',
    amber: 'from-amber-500 to-amber-600',
    rose: 'from-rose-500 to-rose-600',
    purple: 'from-purple-500 to-purple-600',
    cyan: 'from-cyan-500 to-cyan-600',
  };

  return (
    <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700/50 rounded-2xl p-6 hover:border-slate-600/50 transition-all">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-slate-400 text-sm font-medium">{title}</p>
          <h3 className="text-3xl font-bold text-white mt-2">{value}</h3>
          {subValue && (
            <p className="text-slate-500 text-sm mt-1">{subValue}</p>
          )}
          {trend && (
            <div className={`flex items-center gap-1 mt-2 ${trendUp ? 'text-emerald-400' : 'text-rose-400'}`}>
              {trendUp ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
              <span className="text-sm font-medium">{trend}</span>
            </div>
          )}
        </div>
        <div className={`p-3 rounded-xl bg-gradient-to-br ${colorClasses[color]} shadow-lg`}>
          <Icon className="w-6 h-6 text-white" />
        </div>
      </div>
    </div>
  );
};

// Simple bar chart component
const RegistrationChart = ({ data }) => {
  if (!data || data.length === 0) return null;
  
  const maxCount = Math.max(...data.map(d => d.count), 1);
  const last7Days = data.slice(-7);
  
  return (
    <div className="flex items-end justify-between gap-1 h-32">
      {last7Days.map((item, index) => {
        const height = (item.count / maxCount) * 100;
        const dayName = new Date(item.date).toLocaleDateString('en', { weekday: 'short' });
        
        return (
          <div key={item.date} className="flex-1 flex flex-col items-center gap-1">
            <div 
              className="w-full bg-indigo-500/80 rounded-t transition-all hover:bg-indigo-400"
              style={{ height: `${Math.max(height, 4)}%` }}
              title={`${item.date}: ${item.count} registrations`}
            />
            <span className="text-xs text-slate-500">{dayName}</span>
          </div>
        );
      })}
    </div>
  );
};

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [activities, setActivities] = useState([]);
  const [onboardingMetrics, setOnboardingMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activityFilter, setActivityFilter] = useState({ type: '', days: '' });

  const fetchActivities = async (filters = {}) => {
    try {
      const params = { limit: 20 };
      if (filters.type) params.activity_type = filters.type;
      if (filters.days) params.days = parseInt(filters.days);
      
      const data = await adminActivityAPI.getLogs(params);
      setActivities(data.activities || data || []);
    } catch (error) {
      console.error('Failed to fetch activities:', error);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsData, metricsData] = await Promise.all([
          adminDashboardAPI.getStats(),
          adminDashboardAPI.getOnboardingMetrics(),
        ]);
        setStats(statsData);
        setOnboardingMetrics(metricsData);
        await fetchActivities();
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const conversionMetrics = onboardingMetrics?.conversionMetrics || {};

  return (
    <div className="space-y-6" data-testid="admin-dashboard">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard Overview</h1>
        <p className="text-slate-400 mt-1">Monitor all library managers and their activity</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          title="Total Library Managers"
          value={stats?.totalManagers || 0}
          icon={Users}
          color="indigo"
          subValue={`${stats?.activeManagers || 0} active`}
        />
        <StatCard
          title="Suspended Managers"
          value={stats?.suspendedManagers || 0}
          icon={Building2}
          color="rose"
        />
        <StatCard
          title="New This Week"
          value={stats?.newManagersThisWeek || 0}
          icon={UserPlus}
          color="emerald"
          trend={stats?.newManagersThisWeek > 0 ? "Active growth" : ""}
          trendUp={stats?.newManagersThisWeek > 0}
        />
      </div>

      {/* Onboarding Metrics Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Registration Trend Chart */}
        <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700/50 rounded-2xl p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-400" />
            Registration Trend (Last 7 Days)
          </h2>
          <RegistrationChart data={onboardingMetrics?.registrationTrend} />
          <p className="text-slate-500 text-sm mt-4 text-center">
            {onboardingMetrics?.registrationTrend?.slice(-7).reduce((sum, d) => sum + d.count, 0) || 0} registrations this week
          </p>
        </div>

        {/* Conversion Metrics */}
        <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700/50 rounded-2xl p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-emerald-400" />
            Onboarding Metrics
          </h2>
          <div className="space-y-4">
            {/* Conversion Rate */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-slate-400 text-sm">Managers with Students</span>
                <span className="text-white font-semibold">{conversionMetrics.conversionRate || 0}%</span>
              </div>
              <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 rounded-full transition-all"
                  style={{ width: `${conversionMetrics.conversionRate || 0}%` }}
                />
              </div>
              <p className="text-slate-500 text-xs mt-1">
                {conversionMetrics.managersWithStudents || 0} of {conversionMetrics.totalManagers || 0} managers
              </p>
            </div>

            {/* Profile Completion */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-slate-400 text-sm">Profile Completion</span>
                <span className="text-white font-semibold">{conversionMetrics.profileCompletionRate || 0}%</span>
              </div>
              <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-indigo-500 to-indigo-400 rounded-full transition-all"
                  style={{ width: `${conversionMetrics.profileCompletionRate || 0}%` }}
                />
              </div>
              <p className="text-slate-500 text-xs mt-1">
                {conversionMetrics.profilesCompleted || 0} of {conversionMetrics.totalManagers || 0} profiles set up
              </p>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="bg-slate-900/50 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-emerald-400">{conversionMetrics.managersWithStudents || 0}</p>
                <p className="text-slate-500 text-xs">Active Libraries</p>
              </div>
              <div className="bg-slate-900/50 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-indigo-400">{conversionMetrics.profilesCompleted || 0}</p>
                <p className="text-slate-500 text-xs">Profiles Complete</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activity with Filters */}
      <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700/50 rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-indigo-400" />
            Activity Logs
          </h2>
          <div className="flex items-center gap-2">
            <select
              className="px-3 py-1.5 bg-slate-700/50 border border-slate-600/50 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
              value={activityFilter.type}
              onChange={(e) => {
                const newFilter = { ...activityFilter, type: e.target.value };
                setActivityFilter(newFilter);
                fetchActivities(newFilter);
              }}
              data-testid="activity-type-filter"
            >
              <option value="">All Types</option>
              <option value="login">Logins</option>
              <option value="logout">Logouts</option>
              <option value="login_failed">Failed Logins</option>
              <option value="registration">Registrations</option>
            </select>
            <select
              className="px-3 py-1.5 bg-slate-700/50 border border-slate-600/50 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
              value={activityFilter.days}
              onChange={(e) => {
                const newFilter = { ...activityFilter, days: e.target.value };
                setActivityFilter(newFilter);
                fetchActivities(newFilter);
              }}
              data-testid="activity-days-filter"
            >
              <option value="">All Time</option>
              <option value="7">Last 7 Days</option>
              <option value="30">Last 30 Days</option>
              <option value="90">Last 90 Days</option>
            </select>
          </div>
        </div>
        
        {activities.length === 0 ? (
          <p className="text-slate-400 text-center py-8">No activity logs yet. Manager login/logout events will appear here.</p>
        ) : (
          <div className="space-y-3">
            {activities.slice(0, 10).map((activity, index) => {
              const getActivityIcon = () => {
                switch (activity.type) {
                  case 'login':
                    return <LogIn className="w-4 h-4" />;
                  case 'logout':
                    return <LogOut className="w-4 h-4" />;
                  case 'login_failed':
                    return <AlertCircle className="w-4 h-4" />;
                  case 'registration':
                    return <UserPlus className="w-4 h-4" />;
                  default:
                    return <Activity className="w-4 h-4" />;
                }
              };
              
              const getActivityColor = () => {
                switch (activity.type) {
                  case 'login':
                    return 'bg-emerald-500/20 text-emerald-400';
                  case 'logout':
                    return 'bg-slate-500/20 text-slate-400';
                  case 'login_failed':
                    return 'bg-rose-500/20 text-rose-400';
                  case 'registration':
                    return 'bg-indigo-500/20 text-indigo-400';
                  default:
                    return 'bg-slate-500/20 text-slate-400';
                }
              };
              
              return (
                <div
                  key={activity.id || index}
                  className="flex items-center gap-4 p-3 bg-slate-900/30 rounded-xl hover:bg-slate-900/50 transition-colors"
                >
                  <div className={`p-2 rounded-lg ${getActivityColor()}`}>
                    {getActivityIcon()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-medium truncate">
                      {activity.action || activity.message || `${activity.userName} - ${activity.type}`}
                    </p>
                    <p className="text-slate-500 text-xs">
                      {activity.userEmail || activity.email || 'System'}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${getActivityColor()}`}>
                      {activity.type}
                    </span>
                    <p className="text-slate-500 text-xs mt-1">
                      {activity.timestamp ? new Date(activity.timestamp).toLocaleString() : 'Recently'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
