import React, { useState, useEffect, useCallback } from 'react';
import { 
  TrendingUp, 
  TrendingDown,
  DollarSign,
  Calendar,
  ChevronDown,
  Loader2,
  ArrowUp,
  ArrowDown
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from 'recharts';
import { dashboardAPI } from '../../services/api';
import { cn } from '../../lib/utils';

export default function FeeCollectionWidget() {
  const [loading, setLoading] = useState(true);
  const [feeTrends, setFeeTrends] = useState(null);
  const [selectedDays, setSelectedDays] = useState(30);
  const [viewType, setViewType] = useState('day');
  const [showDaysDropdown, setShowDaysDropdown] = useState(false);

  const fetchFeeTrends = useCallback(async () => {
    try {
      setLoading(true);
      const data = await dashboardAPI.getFeeTrends(selectedDays, viewType);
      setFeeTrends(data);
    } catch (error) {
      console.error('Failed to fetch fee trends:', error);
    } finally {
      setLoading(false);
    }
  }, [selectedDays, viewType]);

  useEffect(() => {
    fetchFeeTrends();
  }, [fetchFeeTrends]);

  const daysOptions = [
    { label: 'Last 7 Days', value: 7 },
    { label: 'Last 30 Days', value: 30 },
    { label: 'Last 60 Days', value: 60 },
  ];

  const formatCurrency = (value) => {
    if (value >= 1000) {
      return '₹' + (value / 1000).toFixed(1) + 'K';
    }
    return '₹' + value;
  };

  const chartData = viewType === 'day' 
    ? (feeTrends?.dailyTrends?.slice(-14) || [])
    : (feeTrends?.weeklyTrends || []);

  return (
    <div className="bg-white rounded-2xl p-6 shadow-card" data-testid="fee-collection-widget">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-bold text-gray-900">Fee Collection Trends</h3>
          <p className="text-gray-500 text-sm">Daily and weekly collection patterns</p>
        </div>
        <div className="flex items-center gap-2">
          {/* View Toggle */}
          <div className="flex items-center bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setViewType('day')}
              className={cn(
                "px-3 py-1 text-sm rounded-md transition-all",
                viewType === 'day' ? "bg-white text-gray-900 shadow-sm" : "text-gray-500"
              )}
            >
              Daily
            </button>
            <button
              onClick={() => setViewType('week')}
              className={cn(
                "px-3 py-1 text-sm rounded-md transition-all",
                viewType === 'week' ? "bg-white text-gray-900 shadow-sm" : "text-gray-500"
              )}
            >
              Weekly
            </button>
          </div>
          
          {/* Days Dropdown */}
          <div className="relative">
            <button 
              className="flex items-center gap-2 px-3 py-2 bg-gray-100 rounded-lg text-sm text-gray-700 hover:bg-gray-200"
              onClick={() => setShowDaysDropdown(!showDaysDropdown)}
            >
              {daysOptions.find(o => o.value === selectedDays)?.label}
              <ChevronDown className="w-4 h-4" />
            </button>
            {showDaysDropdown && (
              <div className="absolute right-0 top-full mt-1 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-10 min-w-[130px]">
                {daysOptions.map((option) => (
                  <button
                    key={option.value}
                    className={cn(
                      "w-full text-left px-4 py-2 text-sm hover:bg-gray-50",
                      selectedDays === option.value ? "text-green-600 font-medium" : "text-gray-700"
                    )}
                    onClick={() => {
                      setSelectedDays(option.value);
                      setShowDaysDropdown(false);
                    }}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Summary Stats */}
      {feeTrends && (
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="bg-green-50 rounded-xl p-4">
            <div className="flex items-center gap-2 text-green-600 mb-1">
              <DollarSign className="w-4 h-4" />
              <span className="text-xs font-medium">Total Collected</span>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              ₹{(feeTrends.summary?.totalCollected || 0).toLocaleString()}
            </p>
            <div className={cn(
              "flex items-center gap-1 text-xs mt-1",
              (feeTrends.summary?.changeFromPrevious || 0) >= 0 ? "text-green-600" : "text-red-600"
            )}>
              {(feeTrends.summary?.changeFromPrevious || 0) >= 0 ? (
                <ArrowUp className="w-3 h-3" />
              ) : (
                <ArrowDown className="w-3 h-3" />
              )}
              {Math.abs(feeTrends.summary?.changeFromPrevious || 0)}% vs prev period
            </div>
          </div>
          
          <div className="bg-blue-50 rounded-xl p-4">
            <div className="flex items-center gap-2 text-blue-600 mb-1">
              <Calendar className="w-4 h-4" />
              <span className="text-xs font-medium">Daily Average</span>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              ₹{Math.round(feeTrends.summary?.averageDailyCollection || 0).toLocaleString()}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {feeTrends.summary?.totalTransactions || 0} transactions
            </p>
          </div>
          
          <div className="bg-purple-50 rounded-xl p-4">
            <div className="flex items-center gap-2 text-purple-600 mb-1">
              <TrendingUp className="w-4 h-4" />
              <span className="text-xs font-medium">Best Collection Day</span>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {feeTrends.dayOfWeekAnalysis?.bestDay?.dayName || 'N/A'}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              Avg ₹{Math.round(feeTrends.dayOfWeekAnalysis?.bestDay?.averageCollection || 0).toLocaleString()}
            </p>
          </div>
        </div>
      )}

      {/* Chart */}
      <div className="h-64">
        {loading ? (
          <div className="h-full flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-green-500" />
          </div>
        ) : chartData.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-gray-500">
            <DollarSign className="w-12 h-12 mb-2 text-gray-300" />
            <p>No collection data available</p>
          </div>
        ) : viewType === 'day' ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="colorAmount" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
              <XAxis 
                dataKey="displayDate" 
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#6B7280', fontSize: 10 }}
                interval={1}
              />
              <YAxis 
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#6B7280', fontSize: 12 }}
                tickFormatter={formatCurrency}
              />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: 'white', 
                  border: 'none', 
                  borderRadius: '8px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                }}
                formatter={(value) => ['₹' + value.toLocaleString(), 'Collected']}
              />
              <Area 
                type="monotone" 
                dataKey="amount" 
                stroke="#10B981" 
                strokeWidth={2}
                fillOpacity={1} 
                fill="url(#colorAmount)" 
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
              <XAxis 
                dataKey="displayLabel" 
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#6B7280', fontSize: 10 }}
              />
              <YAxis 
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#6B7280', fontSize: 12 }}
                tickFormatter={formatCurrency}
              />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: 'white', 
                  border: 'none', 
                  borderRadius: '8px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                }}
                formatter={(value) => ['₹' + value.toLocaleString(), 'Collected']}
              />
              <Bar 
                dataKey="totalAmount" 
                fill="#10B981" 
                radius={[4, 4, 0, 0]}
                maxBarSize={50}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
