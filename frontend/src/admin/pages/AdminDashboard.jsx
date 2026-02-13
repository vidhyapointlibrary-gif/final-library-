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

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsData, activitiesData, metricsData] = await Promise.all([
          adminDashboardAPI.getStats(),
          adminActivityAPI.getLogs(10),
          adminDashboardAPI.getOnboardingMetrics(),
        ]);
        setStats(statsData);
        setActivities(activitiesData);
        setOnboardingMetrics(metricsData);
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

      {/* Recent Activity */}
      <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700/50 rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <Activity className="w-5 h-5 text-indigo-400" />
          Recent Activity
        </h2>
        
        {activities.length === 0 ? (
          <p className="text-slate-400 text-center py-8">No recent activity</p>
        ) : (
          <div className="space-y-3">
            {activities.slice(0, 8).map((activity, index) => (
              <div
                key={activity.id || index}
                className="flex items-center gap-4 p-3 bg-slate-900/30 rounded-xl hover:bg-slate-900/50 transition-colors"
              >
                <div className={`p-2 rounded-lg ${
                  activity.type === 'registration' 
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-indigo-500/20 text-indigo-400'
                }`}>
                  {activity.type === 'registration' ? (
                    <UserPlus className="w-4 h-4" />
                  ) : (
                    <GraduationCap className="w-4 h-4" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white text-sm font-medium truncate">
                    {activity.message}
                  </p>
                  <p className="text-slate-500 text-xs">
                    {activity.email || 'System'}
                  </p>
                </div>
                <span className="text-slate-500 text-xs whitespace-nowrap">
                  {activity.timestamp ? new Date(activity.timestamp).toLocaleDateString() : 'Recently'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
