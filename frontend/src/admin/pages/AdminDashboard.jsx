import React, { useState, useEffect } from 'react';
import {
  Users,
  Building2,
  TrendingUp,
  UserPlus,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  GraduationCap,
  Armchair,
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

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsData, activitiesData] = await Promise.all([
          adminDashboardAPI.getStats(),
          adminActivityAPI.getLogs(10),
        ]);
        setStats(statsData);
        setActivities(activitiesData);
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

  return (
    <div className="space-y-6" data-testid="admin-dashboard">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard Overview</h1>
        <p className="text-slate-400 mt-1">Monitor all library managers and their activity</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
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
          trend="+12%"
          trendUp={true}
        />
        <StatCard
          title="Total Students"
          value={stats?.totalStudents || 0}
          icon={GraduationCap}
          color="purple"
          subValue={`${stats?.activeStudents || 0} active`}
        />
      </div>

      {/* Secondary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          title="Total Seats"
          value={stats?.totalSeats || 0}
          icon={Armchair}
          color="cyan"
          subValue={`${stats?.occupiedSeats || 0} occupied`}
        />
        <StatCard
          title="Total Monthly Revenue"
          value={`Rs ${(stats?.totalMonthlyRevenue || 0).toLocaleString()}`}
          icon={TrendingUp}
          color="amber"
        />
        <StatCard
          title="Active Students"
          value={stats?.activeStudents || 0}
          icon={Activity}
          color="emerald"
        />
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
