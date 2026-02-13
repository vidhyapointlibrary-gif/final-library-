import React, { useState } from 'react';
import {
  Lock,
  Eye,
  EyeOff,
  Shield,
  AlertCircle,
  CheckCircle,
  TrendingUp,
  TrendingDown,
  IndianRupee,
  Calendar,
  Download,
  FileText,
  Users,
  Zap,
  Building2,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  PieChart,
  Activity,
  Target,
  RefreshCw
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { cn } from '../../lib/utils';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  BarChart,
  Bar,
  Cell,
  PieChart as RechartsPie,
  Pie
} from 'recharts';

// Password verification component
function PasswordGate({ onVerified }) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [attempts, setAttempts] = useState(0);

  const ACCOUNT_PASSWORD = 'admin123';
  const MAX_ATTEMPTS = 3;

  const handleVerify = async () => {
    if (!password.trim()) {
      setError('Please enter the password');
      return;
    }

    setLoading(true);
    setError('');

    await new Promise(resolve => setTimeout(resolve, 500));

    if (password === ACCOUNT_PASSWORD) {
      setLoading(false);
      onVerified();
    } else {
      const newAttempts = attempts + 1;
      setAttempts(newAttempts);
      setLoading(false);
      
      if (newAttempts >= MAX_ATTEMPTS) {
        setError(`Maximum attempts reached. Please try again later.`);
      } else {
        setError(`Incorrect password. ${MAX_ATTEMPTS - newAttempts} attempt(s) remaining.`);
      }
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && attempts < MAX_ATTEMPTS) {
      handleVerify();
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A0F] flex items-center justify-center p-6 relative overflow-hidden">
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-orange-500/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl animate-pulse delay-1000" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] border border-white/5 rounded-full" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] border border-white/5 rounded-full" />
      </div>

      <div className="w-full max-w-md relative z-10">
        {/* Security Icon */}
        <div className="flex justify-center mb-8">
          <div className="relative">
            <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center shadow-2xl shadow-orange-500/30">
              <Shield className="w-12 h-12 text-white" />
            </div>
            <div className="absolute -bottom-1 -right-1 w-8 h-8 bg-green-500 rounded-full flex items-center justify-center border-4 border-[#0A0A0F]">
              <Lock className="w-4 h-4 text-white" />
            </div>
          </div>
        </div>

        {/* Title */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white mb-3">Secure Access</h1>
          <p className="text-gray-500">Enter credentials to view financial reports</p>
        </div>

        {/* Password Form */}
        <div className="bg-white/5 backdrop-blur-xl rounded-3xl p-8 border border-white/10">
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-400 mb-3">
              Account Password
            </label>
            <div className="relative">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center">
                <Lock className="w-5 h-5 text-gray-400" />
              </div>
              <Input
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                onKeyPress={handleKeyPress}
                disabled={attempts >= MAX_ATTEMPTS}
                className="pl-16 pr-14 h-14 bg-white/5 border-white/10 text-white text-lg placeholder:text-gray-600 focus:border-orange-500 focus:ring-orange-500/20 rounded-xl"
                data-testid="net-income-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white transition-colors"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>

            {error && (
              <div className="flex items-center gap-2 mt-4 text-red-400 bg-red-500/10 px-4 py-3 rounded-xl">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <p className="text-sm">{error}</p>
              </div>
            )}

            {attempts > 0 && attempts < MAX_ATTEMPTS && (
              <div className="flex items-center gap-2 mt-4">
                {[...Array(MAX_ATTEMPTS)].map((_, i) => (
                  <div 
                    key={i}
                    className={cn(
                      "h-1.5 flex-1 rounded-full transition-all duration-300",
                      i < attempts ? "bg-red-500" : "bg-white/10"
                    )}
                  />
                ))}
              </div>
            )}
          </div>

          <Button
            onClick={handleVerify}
            disabled={loading || attempts >= MAX_ATTEMPTS || !password.trim()}
            className="w-full h-14 bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white font-semibold text-lg rounded-xl transition-all duration-300 hover:shadow-lg hover:shadow-orange-500/30"
            data-testid="verify-net-income-btn"
          >
            {loading ? (
              <>
                <RefreshCw className="w-5 h-5 mr-2 animate-spin" />
                Verifying...
              </>
            ) : (
              <>
                <CheckCircle className="w-5 h-5 mr-2" />
                Access Dashboard
              </>
            )}
          </Button>
        </div>

        <p className="text-center text-gray-600 text-sm mt-6">
          Protected data • Authorized personnel only
        </p>
      </div>
    </div>
  );
}

// Monthly trend data
const monthlyData = [
  { month: 'Jan', income: 125000, expenses: 38000, profit: 87000 },
  { month: 'Feb', income: 132000, expenses: 42000, profit: 90000 },
  { month: 'Mar', income: 128000, expenses: 40000, profit: 88000 },
  { month: 'Apr', income: 145000, expenses: 44000, profit: 101000 },
  { month: 'May', income: 155000, expenses: 46000, profit: 109000 },
  { month: 'Jun', income: 148000, expenses: 43000, profit: 105000 },
  { month: 'Jul', income: 162000, expenses: 48000, profit: 114000 },
  { month: 'Aug', income: 158000, expenses: 45000, profit: 113000 },
  { month: 'Sep', income: 168000, expenses: 47000, profit: 121000 },
  { month: 'Oct', income: 175000, expenses: 50000, profit: 125000 },
  { month: 'Nov', income: 150000, expenses: 45000, profit: 105000 },
];

// Expense breakdown
const expenseData = [
  { name: 'Salaries', value: 55, amount: 24750, color: '#3B82F6' },
  { name: 'Infrastructure', value: 20, amount: 9000, color: '#F97316' },
  { name: 'Utilities', value: 15, amount: 6750, color: '#8B5CF6' },
  { name: 'Miscellaneous', value: 10, amount: 4500, color: '#10B981' },
];

// Recent transactions
const transactions = [
  { id: 1, type: 'income', description: 'Student Fee Collection', amount: 45000, date: 'Today', time: '10:30 AM' },
  { id: 2, type: 'expense', description: 'Staff Salary - October', amount: 24750, date: 'Today', time: '09:00 AM' },
  { id: 3, type: 'income', description: 'Late Fee Penalties', amount: 3500, date: 'Yesterday', time: '04:15 PM' },
  { id: 4, type: 'expense', description: 'Electricity Bill', amount: 4200, date: 'Yesterday', time: '02:30 PM' },
  { id: 5, type: 'income', description: 'New Admissions', amount: 28000, date: '2 days ago', time: '11:00 AM' },
];

// Financial Dashboard
function FinancialDashboard() {
  const [selectedPeriod, setSelectedPeriod] = useState('monthly');
  const [selectedMonth, setSelectedMonth] = useState(new Date().toLocaleString('en-US', { month: 'long' }));
  const [selectedQuarter, setSelectedQuarter] = useState(`Q${Math.ceil((new Date().getMonth() + 1) / 3)}`);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
  const [loading, setLoading] = useState(false);
  const [apiData, setApiData] = useState(null);

  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const quarters = ['Q1 (Jan-Mar)', 'Q2 (Apr-Jun)', 'Q3 (Jul-Sep)', 'Q4 (Oct-Dec)'];
  const years = ['2026', '2025', '2024', '2023'];

  // Fetch data from backend
  React.useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const { dashboardAPI } = await import('../../services/api');
        const monthIndex = months.indexOf(selectedMonth) + 1;
        const data = await dashboardAPI.getMonthlyOperations(
          monthIndex,
          parseInt(selectedYear),
          selectedPeriod
        );
        setApiData(data);
      } catch (error) {
        console.error('Failed to fetch monthly operations:', error);
        setApiData(null);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [selectedPeriod, selectedMonth, selectedQuarter, selectedYear]);

  // Data based on selection - use API data if available, fallback to mock
  const getDataForPeriod = () => {
    if (apiData) {
      return {
        income: apiData.summary.totalIncome,
        expenses: apiData.summary.totalExpenses,
        profit: apiData.summary.netProfit,
        label: apiData.period.label,
        profitMargin: apiData.summary.profitMargin,
        incomeChange: apiData.summary.incomeChange,
        expenseDistribution: apiData.expenseDistribution,
        monthlyTrends: apiData.monthlyTrends,
        recentTransactions: apiData.recentTransactions
      };
    }
    
    // Fallback to mock data
    if (selectedPeriod === 'monthly') {
      const monthIndex = months.indexOf(selectedMonth);
      const data = monthlyData[monthIndex] || monthlyData[10];
      return {
        income: data.income,
        expenses: data.expenses,
        profit: data.profit,
        label: `${selectedMonth} ${selectedYear}`
      };
    } else if (selectedPeriod === 'quarterly') {
      const quarterIndex = quarters.findIndex(q => q.startsWith(selectedQuarter.split(' ')[0]));
      const startMonth = quarterIndex * 3;
      const quarterData = monthlyData.slice(startMonth, startMonth + 3);
      const totals = quarterData.reduce((acc, m) => ({
        income: acc.income + m.income,
        expenses: acc.expenses + m.expenses,
        profit: acc.profit + m.profit
      }), { income: 0, expenses: 0, profit: 0 });
      return {
        ...totals,
        label: `${selectedQuarter} ${selectedYear}`
      };
    } else {
      const totals = monthlyData.reduce((acc, m) => ({
        income: acc.income + m.income,
        expenses: acc.expenses + m.expenses,
        profit: acc.profit + m.profit
      }), { income: 0, expenses: 0, profit: 0 });
      return {
        ...totals,
        label: `FY ${selectedYear}`
      };
    }
  };

  const periodData = getDataForPeriod();
  const totalIncome = periodData.income || 0;
  const totalExpenses = periodData.expenses || 0;
  const netProfit = periodData.profit || 0;
  const profitMargin = periodData.profitMargin || (totalIncome > 0 ? Math.round((netProfit / totalIncome) * 100) : 0);
  const avgDailyIncome = selectedPeriod === 'monthly' ? Math.round(totalIncome / 30) : 
                         selectedPeriod === 'quarterly' ? Math.round(totalIncome / 90) :
                         Math.round(totalIncome / 365);
  
  // Use API data for trends and transactions if available
  const displayMonthlyData = periodData.monthlyTrends || monthlyData;
  const displayExpenseData = periodData.expenseDistribution || expenseData;
  const displayTransactions = periodData.recentTransactions || transactions;

  return (
    <div className="min-h-screen bg-[#0A0A0F] p-4 lg:p-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-8">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold text-white">Financial Analytics</h1>
          </div>
          <p className="text-gray-500">Real-time insights into your financial performance</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 mt-4 lg:mt-0">
          {/* Period Selector */}
          <div className="flex bg-white/5 rounded-xl p-1 border border-white/10">
            {['monthly', 'quarterly', 'yearly'].map((period) => (
              <button
                key={period}
                onClick={() => setSelectedPeriod(period)}
                className={cn(
                  "px-4 py-2 rounded-lg text-sm font-medium transition-all capitalize",
                  selectedPeriod === period 
                    ? "bg-gradient-to-r from-orange-500 to-red-600 text-white" 
                    : "text-gray-400 hover:text-white"
                )}
                data-testid={`period-${period}`}
              >
                {period}
              </button>
            ))}
          </div>

          {/* Month Selector - Show only for monthly */}
          {selectedPeriod === 'monthly' && (
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-white text-sm focus:outline-none focus:border-orange-500 cursor-pointer"
              data-testid="month-selector"
            >
              {months.map((month) => (
                <option key={month} value={month} className="bg-[#1a1a2e] text-white">
                  {month}
                </option>
              ))}
            </select>
          )}

          {/* Quarter Selector - Show only for quarterly */}
          {selectedPeriod === 'quarterly' && (
            <select
              value={selectedQuarter}
              onChange={(e) => setSelectedQuarter(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-white text-sm focus:outline-none focus:border-orange-500 cursor-pointer"
              data-testid="quarter-selector"
            >
              {quarters.map((quarter) => (
                <option key={quarter} value={quarter} className="bg-[#1a1a2e] text-white">
                  {quarter}
                </option>
              ))}
            </select>
          )}

          {/* Year Selector - Always show */}
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-white text-sm focus:outline-none focus:border-orange-500 cursor-pointer"
            data-testid="year-selector"
          >
            {years.map((year) => (
              <option key={year} value={year} className="bg-[#1a1a2e] text-white">
                {year}
              </option>
            ))}
          </select>

          <Button variant="outline" className="border-white/10 text-white hover:bg-white/5">
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Period Label */}
      <div className="mb-6">
        <div className="inline-flex items-center gap-2 bg-white/5 rounded-full px-4 py-2 border border-white/10">
          <Calendar className="w-4 h-4 text-orange-500" />
          <span className="text-sm text-white font-medium">Showing data for: {periodData.label}</span>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 mb-8">
        {/* Total Income */}
        <div className="relative group">
          <div className="absolute inset-0 bg-gradient-to-r from-green-500/20 to-emerald-500/20 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="relative bg-white/5 backdrop-blur-sm rounded-2xl p-6 border border-white/10 hover:border-green-500/30 transition-colors">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-xl bg-green-500/10 flex items-center justify-center">
                <Wallet className="w-6 h-6 text-green-500" />
              </div>
              <Badge className="bg-green-500/10 text-green-400 border-green-500/20">
                <ArrowUpRight className="w-3 h-3 mr-1" />
                +12.5%
              </Badge>
            </div>
            <p className="text-sm text-gray-500 mb-1">Total Income</p>
            <p className="text-3xl font-bold text-white">₹{totalIncome.toLocaleString('en-IN')}</p>
            <div className="mt-4 pt-4 border-t border-white/5">
              <p className="text-xs text-gray-500">Avg. daily: <span className="text-green-400">₹{avgDailyIncome.toLocaleString('en-IN')}</span></p>
            </div>
          </div>
        </div>

        {/* Total Expenses */}
        <div className="relative group">
          <div className="absolute inset-0 bg-gradient-to-r from-red-500/20 to-orange-500/20 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="relative bg-white/5 backdrop-blur-sm rounded-2xl p-6 border border-white/10 hover:border-red-500/30 transition-colors">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-xl bg-red-500/10 flex items-center justify-center">
                <IndianRupee className="w-6 h-6 text-red-500" />
              </div>
              <Badge className="bg-red-500/10 text-red-400 border-red-500/20">
                <ArrowDownRight className="w-3 h-3 mr-1" />
                -3.2%
              </Badge>
            </div>
            <p className="text-sm text-gray-500 mb-1">Total Expenses</p>
            <p className="text-3xl font-bold text-white">₹{totalExpenses.toLocaleString('en-IN')}</p>
            <div className="mt-4 pt-4 border-t border-white/5">
              <p className="text-xs text-gray-500">Budget used: <span className="text-red-400">75%</span></p>
            </div>
          </div>
        </div>

        {/* Net Profit */}
        <div className="relative group">
          <div className="absolute inset-0 bg-gradient-to-r from-orange-500/20 to-yellow-500/20 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="relative bg-gradient-to-br from-orange-500/10 to-red-500/10 backdrop-blur-sm rounded-2xl p-6 border border-orange-500/20 hover:border-orange-500/40 transition-colors">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-xl bg-orange-500/20 flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-orange-500" />
              </div>
              <Badge className="bg-orange-500/20 text-orange-400 border-orange-500/30">
                <ArrowUpRight className="w-3 h-3 mr-1" />
                +18.7%
              </Badge>
            </div>
            <p className="text-sm text-gray-400 mb-1">Net Profit</p>
            <p className="text-3xl font-bold text-white">₹{netProfit.toLocaleString('en-IN')}</p>
            <div className="mt-4 pt-4 border-t border-white/5">
              <p className="text-xs text-gray-400">Target: <span className="text-orange-400">₹1,20,000</span></p>
            </div>
          </div>
        </div>

        {/* Profit Margin */}
        <div className="relative group">
          <div className="absolute inset-0 bg-gradient-to-r from-purple-500/20 to-pink-500/20 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="relative bg-white/5 backdrop-blur-sm rounded-2xl p-6 border border-white/10 hover:border-purple-500/30 transition-colors">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center">
                <Target className="w-6 h-6 text-purple-500" />
              </div>
              <Badge className="bg-purple-500/10 text-purple-400 border-purple-500/20">
                Excellent
              </Badge>
            </div>
            <p className="text-sm text-gray-500 mb-1">Profit Margin</p>
            <p className="text-3xl font-bold text-white">{profitMargin}%</p>
            <div className="mt-4 pt-4 border-t border-white/5">
              <div className="w-full bg-white/10 rounded-full h-2">
                <div 
                  className="bg-gradient-to-r from-purple-500 to-pink-500 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${profitMargin}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* Revenue Trend Chart */}
        <div className="lg:col-span-2 bg-white/5 backdrop-blur-sm rounded-2xl p-6 border border-white/10">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-semibold text-white">Revenue Overview</h3>
              <p className="text-sm text-gray-500">Income vs Expenses trend</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-green-500" />
                <span className="text-xs text-gray-400">Income</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-red-500" />
                <span className="text-xs text-gray-400">Expenses</span>
              </div>
            </div>
          </div>
          
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={displayMonthlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="incomeGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22C55E" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#22C55E" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="expenseGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#EF4444" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#EF4444" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                <XAxis 
                  dataKey="month" 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#6B7280', fontSize: 12 }}
                />
                <YAxis 
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#6B7280', fontSize: 12 }}
                  tickFormatter={(value) => `₹${(value / 1000)}K`}
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: '#1F2937', 
                    border: '1px solid #374151',
                    borderRadius: '12px',
                    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
                  }}
                  labelStyle={{ color: '#9CA3AF' }}
                  formatter={(value) => [`₹${value.toLocaleString('en-IN')}`, '']}
                />
                <Area 
                  type="monotone" 
                  dataKey="income" 
                  stroke="#22C55E" 
                  strokeWidth={2}
                  fill="url(#incomeGradient)"
                  name="Income"
                />
                <Area 
                  type="monotone" 
                  dataKey="expenses" 
                  stroke="#EF4444" 
                  strokeWidth={2}
                  fill="url(#expenseGradient)"
                  name="Expenses"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Expense Distribution */}
        <div className="bg-white/5 backdrop-blur-sm rounded-2xl p-6 border border-white/10">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-semibold text-white">Expense Split</h3>
              <p className="text-sm text-gray-500">By category</p>
            </div>
            <PieChart className="w-5 h-5 text-gray-500" />
          </div>

          <div className="flex justify-center mb-6">
            <div className="relative w-40 h-40">
              <ResponsiveContainer width="100%" height="100%">
                <RechartsPie>
                  <Pie
                    data={displayExpenseData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {displayExpenseData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color || ['#3B82F6', '#F97316', '#8B5CF6', '#10B981', '#EF4444', '#F59E0B'][index % 6]} />
                    ))}
                  </Pie>
                </RechartsPie>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center">
                  <p className="text-2xl font-bold text-white">₹{(totalExpenses / 1000).toFixed(0)}K</p>
                  <p className="text-xs text-gray-500">Total</p>
                </div>
              </div>
            </div>
          </div>

          {displayExpenseData.length > 0 ? (
            <div className="space-y-3">
              {displayExpenseData.map((item, index) => (
                <div key={index} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color || ['#3B82F6', '#F97316', '#8B5CF6', '#10B981', '#EF4444', '#F59E0B'][index % 6] }} />
                    <span className="text-sm text-gray-400">{item.name}</span>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-white">₹{(item.amount || 0).toLocaleString('en-IN')}</p>
                    <p className="text-xs text-gray-500">{item.value}%</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-4">
              <p className="text-gray-500 text-sm">No expense data available</p>
              <p className="text-gray-600 text-xs mt-1">Add expenses to see the breakdown</p>
            </div>
          )}
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="bg-white/5 backdrop-blur-sm rounded-2xl p-6 border border-white/10">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-semibold text-white">Recent Transactions</h3>
            <p className="text-sm text-gray-500">Latest financial activities</p>
          </div>
          <Button variant="ghost" className="text-orange-500 hover:text-orange-400 hover:bg-orange-500/10">
            View All
          </Button>
        </div>

        {displayTransactions.length > 0 ? (
          <div className="space-y-4">
            {displayTransactions.map((tx, index) => (
              <div 
                key={tx.id || index} 
                className="flex items-center justify-between p-4 rounded-xl bg-white/5 hover:bg-white/10 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <div className={cn(
                    "w-12 h-12 rounded-xl flex items-center justify-center",
                    tx.type === 'income' ? "bg-green-500/10" : "bg-red-500/10"
                  )}>
                    {tx.type === 'income' ? (
                      <ArrowUpRight className="w-5 h-5 text-green-500" />
                    ) : (
                      <ArrowDownRight className="w-5 h-5 text-red-500" />
                    )}
                  </div>
                  <div>
                    <p className="font-medium text-white">{tx.description}</p>
                    <p className="text-sm text-gray-500">{tx.date} • {tx.time}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={cn(
                    "text-lg font-semibold",
                    tx.type === 'income' ? "text-green-500" : "text-red-500"
                  )}>
                    {tx.type === 'income' ? '+' : '-'}₹{(tx.amount || 0).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-white/5 flex items-center justify-center">
              <FileText className="w-8 h-8 text-gray-500" />
            </div>
            <p className="text-gray-400">No transactions found</p>
            <p className="text-gray-600 text-sm mt-1">Transactions will appear here when payments or expenses are recorded</p>
          </div>
        )}
      </div>
    </div>
  );
}

// Main Component
export default function MonthlyNetIncome({ onBack }) {
  const [isVerified, setIsVerified] = useState(false);

  if (!isVerified) {
    return <PasswordGate onVerified={() => setIsVerified(true)} />;
  }

  return <FinancialDashboard />;
}
