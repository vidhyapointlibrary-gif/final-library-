import React, { useState, useEffect } from 'react';
import {
  Plus,
  TrendingUp,
  TrendingDown,
  IndianRupee,
  FileText,
  Calendar,
  Eye,
  EyeOff,
  Download,
  Loader2,
  UserPlus,
  Users,
  Zap,
  Wifi,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  ArrowDownRight,
  MoreHorizontal,
  Search,
  Building2,
  Receipt,
  Wallet,
  CircleDollarSign,
  Activity,
  ChevronRight,
  Sparkles,
  BarChart3,
  Lock,
  Copy,
  MoreVertical,
  Trash2,
  Edit3,
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select';
import { staffAPI, expenseAPI, wifiAPI } from '../../services/api';
import { staff as mockStaff, expenses as mockExpenses } from '../../data/mockData';
import { cn } from '../../lib/utils';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import DisburseModal from '../../components/modals/DisburseModal';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';

export default function StaffExpenseManagement({ onAddStaff, onViewStaffProfile, onViewNetIncome }) {
  const [staff, setStaff] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [wifiPlans, setWifiPlans] = useState([]);
  const [trendData, setTrendData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState('February 2026');
  const [activeTab, setActiveTab] = useState('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [expenseForm, setExpenseForm] = useState({
    category: '',
    amount: '',
    date: new Date().toISOString().split('T')[0],
    note: '',
  });
  
  // WiFi Modal states
  const [isWifiModalOpen, setIsWifiModalOpen] = useState(false);
  const [editingWifi, setEditingWifi] = useState(null);
  const [wifiForm, setWifiForm] = useState({
    planName: '',
    provider: '',
    speed: '',
    monthlyAmount: '',
    validFrom: '',
    validTill: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [visiblePasswords, setVisiblePasswords] = useState({});
  
  // Modal states
  const [disburseModalOpen, setDisburseModalOpen] = useState(false);
  const [selectedStaffForDisburse, setSelectedStaffForDisburse] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [staffData, expensesData, wifiData, trendDataRes] = await Promise.all([
          staffAPI.getAll(),
          expenseAPI.getAll(),
          wifiAPI.getPlans().catch(() => []),
          expenseAPI.getTrend().catch(() => [])
        ]);
        setStaff(staffData);
        setExpenses(expensesData);
        setWifiPlans(wifiData);
        setTrendData(trendDataRes);
      } catch (error) {
        console.error('Failed to fetch data, using mock:', error);
        setStaff(mockStaff);
        setExpenses(mockExpenses);
        setWifiPlans([]);
        setTrendData([]);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // WiFi handlers
  const handleSaveWifi = async () => {
    try {
      if (editingWifi) {
        await wifiAPI.updatePlan(editingWifi.id, {
          ...wifiForm,
          monthlyAmount: parseFloat(wifiForm.monthlyAmount),
        });
      } else {
        await wifiAPI.createPlan({
          ...wifiForm,
          monthlyAmount: parseFloat(wifiForm.monthlyAmount),
          status: 'Active',
        });
      }
      setIsWifiModalOpen(false);
      resetWifiForm();
      const wifiData = await wifiAPI.getPlans();
      setWifiPlans(wifiData);
    } catch (error) {
      console.error('Failed to save WiFi plan:', error);
      alert('Failed to save WiFi plan');
    }
  };

  const handleDeleteWifi = async (planId) => {
    if (window.confirm('Are you sure you want to delete this WiFi plan?')) {
      try {
        await wifiAPI.deletePlan(planId);
        const wifiData = await wifiAPI.getPlans();
        setWifiPlans(wifiData);
      } catch (error) {
        console.error('Failed to delete WiFi plan:', error);
      }
    }
  };

  const resetWifiForm = () => {
    setWifiForm({
      planName: '',
      provider: '',
      speed: '',
      monthlyAmount: '',
      validFrom: '',
      validTill: '',
      password: '',
    });
    setEditingWifi(null);
    setShowPassword(false);
  };

  const openEditWifi = (plan) => {
    setEditingWifi(plan);
    setWifiForm({
      planName: plan.planName,
      provider: plan.provider,
      speed: plan.speed,
      monthlyAmount: plan.monthlyAmount.toString(),
      validFrom: plan.validFrom,
      validTill: plan.validTill,
      password: plan.password || '',
    });
    setIsWifiModalOpen(true);
  };

  const getWifiStatus = (validTill) => {
    const today = new Date().toISOString().split('T')[0];
    const expiryDate = new Date(validTill);
    const todayDate = new Date(today);
    const daysUntilExpiry = Math.ceil((expiryDate - todayDate) / (1000 * 60 * 60 * 24));
    
    if (daysUntilExpiry < 0) return { status: 'Expired', color: 'bg-red-500/10 text-red-600 border-red-500/20' };
    if (daysUntilExpiry <= 7) return { status: 'Expiring', color: 'bg-amber-500/10 text-amber-600 border-amber-500/20' };
    return { status: 'Active', color: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' };
  };

  const handleAddExpense = async () => {
    if (!expenseForm.category || !expenseForm.amount) {
      alert('Please fill all required fields');
      return;
    }
    try {
      const newExpense = await expenseAPI.create({
        category: expenseForm.category,
        amount: parseFloat(expenseForm.amount),
        date: expenseForm.date,
        status: 'Pending'
      });
      setExpenses([...expenses, newExpense]);
      // Refetch trend data after adding expense
      const newTrendData = await expenseAPI.getTrend().catch(() => []);
      setTrendData(newTrendData);
      alert('Expense added successfully!');
      setExpenseForm({ category: '', amount: '', date: new Date().toISOString().split('T')[0], note: '' });
    } catch (error) {
      console.error('Failed to add expense:', error);
      alert('Failed to add expense');
    }
  };

  const handleDisburse = (staffMember) => {
    setSelectedStaffForDisburse(staffMember);
    setDisburseModalOpen(true);
  };
  
  const handleDisburseSuccess = async (data) => {
    console.log('Salary disbursed:', data);
    // Refetch staff, expenses and trend data to reflect the disbursement
    try {
      const [staffData, expensesData, newTrendData] = await Promise.all([
        staffAPI.getAll(),
        expenseAPI.getAll(),
        expenseAPI.getTrend().catch(() => [])
      ]);
      setStaff(staffData);
      setExpenses(expensesData);
      setTrendData(newTrendData);
    } catch (error) {
      console.error('Failed to refetch data:', error);
    }
  };

  // Calculate stats
  const totalMonthlyOutflow = expenses.reduce((sum, exp) => sum + exp.amount, 0) + staff.reduce((sum, s) => sum + s.salaryDue, 0);
  const pendingSalaries = staff.reduce((sum, s) => sum + s.salaryDue, 0);
  
  // Get utility expenses
  const electricityExpenses = expenses.filter(e => 
    e.category?.toLowerCase().includes('electricity') || e.title?.toLowerCase().includes('electricity')
  );
  const wifiExpenses = expenses.filter(e => 
    e.category?.toLowerCase().includes('wi-fi') || e.category?.toLowerCase().includes('wifi') ||
    e.title?.toLowerCase().includes('wi-fi') || e.title?.toLowerCase().includes('wifi') || e.title?.toLowerCase().includes('internet')
  );
  
  // Miscellaneous expenses - everything not in electricity, wifi, or salary categories
  const miscExpenses = expenses.filter(e => {
    const cat = e.category?.toLowerCase() || '';
    const title = e.title?.toLowerCase() || '';
    const desc = e.description?.toLowerCase() || '';
    const isMisc = cat.includes('misc') || cat.includes('other') || desc.includes('misc') || title.includes('misc');
    const isElec = cat.includes('electricity') || title.includes('electricity');
    const isWifi = cat.includes('wi-fi') || cat.includes('wifi') || title.includes('wi-fi') || title.includes('wifi') || title.includes('internet');
    const isSalary = cat.includes('salary');
    return isMisc || (!isElec && !isWifi && !isSalary);
  });
  
  const electricityCost = electricityExpenses.reduce((sum, exp) => sum + (exp.amount || 0), 0);
  const wifiCost = wifiExpenses.reduce((sum, exp) => sum + (exp.amount || 0), 0);
  const miscCost = miscExpenses.reduce((sum, exp) => sum + (exp.amount || 0), 0);
  const totalUtilitiesCost = electricityCost + wifiCost + miscCost;
  
  const staffPresent = staff.filter(s => s.todayStatus).length;
  const staffAbsent = staff.filter(s => !s.todayStatus).length;

  // Filter staff by search
  const filteredStaff = staff.filter(s => 
    s.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.role?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Pie chart data
  const expenseChartData = [
    { name: 'Salaries', value: pendingSalaries || 0, color: '#f97316' },
    { name: 'Electricity', value: electricityCost || 0, color: '#eab308' },
    { name: 'Internet', value: wifiCost || 0, color: '#3b82f6' },
    { name: 'Miscellaneous', value: miscCost || 0, color: '#8b5cf6' },
  ].filter(item => item.value > 0);

  // Use fetched trend data, or show empty state if no data
  const chartTrendData = trendData.length > 0 ? trendData : [
    { month: 'No Data', amount: 0, expenses: 0 }
  ];

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-900 px-4 py-3 rounded-xl shadow-xl border border-slate-700">
          <p className="text-slate-400 text-xs font-medium mb-1">{label}</p>
          {payload.map((entry, index) => (
            <p key={index} className="text-white text-sm font-semibold">
              {entry.name}: ₹{entry.value.toLocaleString()}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-slate-100 to-orange-50/30" data-testid="monthly-operations">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-white/80 backdrop-blur-xl border-b border-slate-200/60">
        <div className="px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm text-slate-500 mb-1">
                <span className="hover:text-orange-500 cursor-pointer transition-colors">Home</span>
                <ChevronRight className="w-3 h-3" />
                <span className="text-slate-900 font-medium">Operations</span>
              </div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Monthly Operations</h1>
            </div>
            <div className="flex items-center gap-3">
              <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger className="w-44 bg-white border-slate-200 rounded-xl h-10">
                  <Calendar className="w-4 h-4 mr-2 text-slate-400" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="February 2026">February 2026</SelectItem>
                  <SelectItem value="January 2026">January 2026</SelectItem>
                  <SelectItem value="December 2025">December 2025</SelectItem>
                </SelectContent>
              </Select>
              <Button 
                variant="outline" 
                className="bg-white border-orange-500 text-orange-500 hover:bg-orange-50 rounded-xl h-10"
                onClick={onViewNetIncome}
                data-testid="view-net-income-btn"
              >
                <TrendingUp className="w-4 h-4 mr-2" />
                Net Income
              </Button>
              <Button variant="outline" className="bg-white border-slate-200 rounded-xl h-10 hover:bg-slate-50">
                <Download className="w-4 h-4 mr-2" />
                Export
              </Button>
              <Button 
                className="bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white rounded-xl h-10 shadow-lg shadow-orange-500/25"
                onClick={onAddStaff}
                data-testid="add-staff-btn"
              >
                <UserPlus className="w-4 h-4 mr-2" />
                Add Staff
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="px-6 lg:px-8 py-6">
        {/* Hero Stats Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {/* Total Outflow - Hero Card */}
          <div className="md:col-span-2 bg-gradient-to-r from-orange-500 via-orange-600 to-amber-500 rounded-3xl p-8 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
            <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2" />
            <div className="relative">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-white/20 backdrop-blur rounded-2xl flex items-center justify-center">
                  <Wallet className="w-6 h-6" />
                </div>
                <Badge className="bg-white/20 text-white border-white/30 rounded-full px-3">
                  <TrendingUp className="w-3 h-3 mr-1" />
                  +12% vs last month
                </Badge>
              </div>
              <p className="text-white/80 text-sm font-medium mb-2">Total Monthly Outflow</p>
              <p className="text-5xl font-bold tracking-tight">₹{totalMonthlyOutflow.toLocaleString()}</p>
            </div>
          </div>

          {/* Quick Stats Stack */}
          <div className="space-y-4">
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/60 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center">
                    <CircleDollarSign className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 font-medium">Pending Salaries</p>
                    <p className="text-xl font-bold text-slate-900">₹{(pendingSalaries / 1000).toFixed(0)}k</p>
                  </div>
                </div>
                <Badge className="bg-amber-50 text-amber-600 border-amber-200 rounded-full text-xs">
                  {staff.length} staff
                </Badge>
              </div>
            </div>
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/60 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
                    <Zap className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 font-medium">Utilities</p>
                    <p className="text-xl font-bold text-slate-900">₹{(totalUtilitiesCost / 1000).toFixed(1)}k</p>
                  </div>
                </div>
                <Badge className={cn(
                  "rounded-full text-xs",
                  totalUtilitiesCost > 0 ? "bg-emerald-50 text-emerald-600 border-emerald-200" : "bg-slate-50 text-slate-500 border-slate-200"
                )}>
                  {totalUtilitiesCost > 0 ? 'Paid' : 'None'}
                </Badge>
              </div>
            </div>
          </div>
        </div>

        {/* Two Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Expense Trend Chart */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200/60">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="font-semibold text-slate-900">Expense Trend</h3>
                <p className="text-sm text-slate-500">6 month overview</p>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-orange-500" />
                  <span className="text-xs text-slate-600">Total</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-blue-500" />
                  <span className="text-xs text-slate-600">Utilities</span>
                </div>
              </div>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartTrendData}>
                  <defs>
                    <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f97316" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorExpenses" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} tickFormatter={(v) => `₹${v/1000}k`} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="amount" name="Total" stroke="#f97316" strokeWidth={2} fillOpacity={1} fill="url(#colorTotal)" />
                  <Area type="monotone" dataKey="expenses" name="Utilities" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorExpenses)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Expense Distribution */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200/60">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-semibold text-slate-900">Expense Distribution</h3>
              <Button variant="ghost" size="sm" className="text-slate-400 hover:text-slate-600 -mr-2">
                <MoreHorizontal className="w-5 h-5" />
              </Button>
            </div>
            <div className="flex items-center gap-8">
              <div className="h-52 w-52 relative flex-shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseChartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={80}
                      paddingAngle={4}
                      dataKey="value"
                      strokeWidth={0}
                    >
                      {expenseChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-slate-900">₹{(totalMonthlyOutflow / 1000).toFixed(0)}k</p>
                    <p className="text-xs text-slate-500">Total</p>
                  </div>
                </div>
              </div>
              <div className="flex-1 space-y-3">
                {expenseChartData.map((item, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }} />
                    <span className="text-sm text-slate-600 flex-1">{item.name}</span>
                    <span className="text-sm font-bold text-slate-900">₹{(item.value / 1000).toFixed(0)}k</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Quick Add & Utilities Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {/* Quick Add Expense */}
          <div className="bg-slate-900 rounded-3xl p-6 text-white">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center">
                <Receipt className="w-5 h-5" />
              </div>
              <h3 className="font-semibold">Quick Add Expense</h3>
            </div>
            <div className="space-y-3">
              <Select
                value={expenseForm.category}
                onValueChange={(value) => setExpenseForm({ ...expenseForm, category: value })}
              >
                <SelectTrigger className="bg-white/10 border-white/20 text-white rounded-xl h-11 [&>span]:text-white" data-testid="expense-category-select">
                  <SelectValue placeholder="Select Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Electricity">Electricity</SelectItem>
                  <SelectItem value="Internet">Internet / WiFi</SelectItem>
                  <SelectItem value="Miscellaneous">Miscellaneous</SelectItem>
                </SelectContent>
              </Select>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">₹</span>
                <Input
                  type="number"
                  placeholder="Amount"
                  value={expenseForm.amount}
                  onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                  className="pl-8 bg-white/10 border-white/20 text-white placeholder:text-slate-400 rounded-xl h-11"
                />
              </div>
              <Input
                type="date"
                value={expenseForm.date}
                onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })}
                className="bg-white/10 border-white/20 text-white rounded-xl h-11"
              />
              <Button
                onClick={handleAddExpense}
                className="w-full bg-orange-500 hover:bg-orange-600 text-white rounded-xl h-11"
                data-testid="add-expense-btn"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Expense
              </Button>
            </div>
          </div>

          {/* Utilities Cards */}
          <div className="md:col-span-2 grid grid-cols-3 gap-4">
            {[
              { icon: Zap, label: 'Electricity', amount: electricityCost, color: 'amber', gradient: 'from-amber-500 to-orange-500' },
              { icon: Wifi, label: 'Internet', amount: wifiCost, color: 'blue', gradient: 'from-blue-500 to-indigo-500' },
              { icon: Receipt, label: 'Miscellaneous', amount: miscCost, color: 'violet', gradient: 'from-violet-500 to-purple-500' },
            ].map((util, idx) => (
              <div key={idx} className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/60 hover:shadow-lg transition-shadow">
                <div className={cn("w-12 h-12 rounded-2xl bg-gradient-to-br flex items-center justify-center mb-4", util.gradient)}>
                  <util.icon className="w-6 h-6 text-white" />
                </div>
                <p className="text-sm text-slate-500 font-medium mb-1">{util.label}</p>
                <p className="text-2xl font-bold text-slate-900">₹{util.amount.toLocaleString()}</p>
              </div>
            ))}
          </div>
        </div>

        {/* WiFi Section */}
        <div className="bg-gradient-to-br from-indigo-600 via-purple-600 to-violet-700 rounded-3xl overflow-hidden shadow-xl mb-8">
          <div className="p-6 border-b border-white/10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center">
                  <Wifi className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">WiFi Network Plans</h3>
                  <p className="text-sm text-white/70">Manage internet connections & passwords</p>
                </div>
              </div>
              <Button
                onClick={() => {
                  resetWifiForm();
                  setIsWifiModalOpen(true);
                }}
                className="bg-white/20 hover:bg-white/30 text-white border-0 rounded-xl px-4"
                data-testid="add-wifi-btn"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Plan
              </Button>
            </div>
          </div>
          <div className="p-6">
            {wifiPlans.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {wifiPlans.map((plan) => {
                  const statusInfo = getWifiStatus(plan.validTill);
                  const isPasswordVisible = visiblePasswords[plan.id];
                  return (
                    <div
                      key={plan.id}
                      className="bg-white/10 backdrop-blur rounded-2xl p-5 border border-white/10 hover:bg-white/15 transition-all"
                      data-testid={`wifi-plan-${plan.id}`}
                    >
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <p className="font-semibold text-white">{plan.planName}</p>
                          <p className="text-xs text-white/60">{plan.provider} • {plan.speed}</p>
                        </div>
                        <Badge className={cn("rounded-full text-xs border", statusInfo.color)}>
                          {statusInfo.status}
                        </Badge>
                      </div>
                      <div className="bg-white/5 rounded-xl p-3 mb-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs text-white/60">Password</span>
                          <div className="flex gap-1">
                            <Button variant="ghost" size="sm" onClick={() => setVisiblePasswords(prev => ({ ...prev, [plan.id]: !prev[plan.id] }))} className="h-6 w-6 p-0 text-white/60 hover:text-white hover:bg-white/10">
                              {isPasswordVisible ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            </Button>
                            {plan.password && (
                              <Button variant="ghost" size="sm" onClick={() => { navigator.clipboard.writeText(plan.password); alert('Copied!'); }} className="h-6 w-6 p-0 text-white/60 hover:text-white hover:bg-white/10">
                                <Copy className="w-3 h-3" />
                              </Button>
                            )}
                          </div>
                        </div>
                        <p className="font-mono text-sm text-white">{plan.password ? (isPasswordVisible ? plan.password : '••••••••') : <span className="text-white/40 italic">Not set</span>}</p>
                      </div>
                      <div className="flex items-center justify-between">
                        <p className="text-lg font-bold text-white">₹{plan.monthlyAmount?.toLocaleString()}<span className="text-sm font-normal text-white/60">/mo</span></p>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openEditWifi(plan)} className="h-8 px-2 text-white/70 hover:text-white hover:bg-white/10 rounded-lg">
                            <FileText className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDeleteWifi(plan.id)} className="h-8 w-8 p-0 text-red-300 hover:text-red-200 hover:bg-red-500/20 rounded-lg">
                            <AlertCircle className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-10">
                <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-white/10 flex items-center justify-center">
                  <Wifi className="w-8 h-8 text-white/50" />
                </div>
                <p className="text-white/80 font-medium">No WiFi plans added</p>
                <p className="text-white/50 text-sm mt-1">Click "Add Plan" to get started</p>
              </div>
            )}
          </div>
        </div>

        {/* Staff Directory - Full Width */}
        <div className="bg-white rounded-3xl shadow-sm border border-slate-200/60 overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">Staff Directory</h3>
                <p className="text-sm text-slate-500">{staff.length} team members • ₹{pendingSalaries.toLocaleString()} pending</p>
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input 
                  placeholder="Search staff..." 
                  className="pl-9 w-56 bg-slate-50 border-slate-200 rounded-xl"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  data-testid="staff-search"
                />
              </div>
            </div>
          </div>

          <div className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredStaff.map((member) => (
                <div 
                  key={member.id}
                  className="group bg-slate-50 hover:bg-white rounded-2xl p-5 border border-transparent hover:border-orange-200 hover:shadow-lg transition-all cursor-pointer"
                  onClick={() => onViewStaffProfile && onViewStaffProfile(member)}
                  data-testid={`staff-card-${member.id}`}
                >
                  <div className="flex items-start gap-4 mb-4">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center shadow-lg shadow-orange-500/20">
                      <span className="text-white font-bold">{member.name.split(' ').map(n => n[0]).join('').toUpperCase()}</span>
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-slate-900 group-hover:text-orange-600 transition-colors">{member.name}</p>
                      <p className="text-sm text-slate-500">{member.role}</p>
                      <Badge className={cn(
                        "mt-2 rounded-full text-xs",
                        member.todayStatus ? "bg-emerald-50 text-emerald-600 border-emerald-200" : "bg-red-50 text-red-600 border-red-200"
                      )}>
                        {member.todayStatus ? 'Present Today' : 'Absent'}
                      </Badge>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between pt-4 border-t border-slate-200">
                    <div>
                      <p className="text-xs text-slate-500">Salary Due</p>
                      <p className="text-lg font-bold text-slate-900">₹{member.salaryDue.toLocaleString()}</p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs rounded-xl border-orange-200 text-orange-600 hover:bg-orange-50"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDisburse(member);
                      }}
                      data-testid={`disburse-btn-${member.id}`}
                    >
                      <IndianRupee className="w-3 h-3 mr-1" />
                      Disburse
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      
      {/* Disburse Modal */}
      <DisburseModal
        isOpen={disburseModalOpen}
        onClose={() => {
          setDisburseModalOpen(false);
          setSelectedStaffForDisburse(null);
        }}
        staff={selectedStaffForDisburse}
        onSuccess={handleDisburseSuccess}
      />
      
      {/* WiFi Plan Modal */}
      <Dialog open={isWifiModalOpen} onOpenChange={setIsWifiModalOpen}>
        <DialogContent className="max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">{editingWifi ? 'Edit WiFi Plan' : 'Add WiFi Plan'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1.5 block">Plan Name *</label>
              <Input
                placeholder="e.g., Office WiFi"
                value={wifiForm.planName}
                onChange={(e) => setWifiForm({ ...wifiForm, planName: e.target.value })}
                className="rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1.5 block">Provider *</label>
                <Input
                  placeholder="e.g., Airtel"
                  value={wifiForm.provider}
                  onChange={(e) => setWifiForm({ ...wifiForm, provider: e.target.value })}
                  className="rounded-xl"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1.5 block">Speed</label>
                <Input
                  placeholder="e.g., 100 Mbps"
                  value={wifiForm.speed}
                  onChange={(e) => setWifiForm({ ...wifiForm, speed: e.target.value })}
                  className="rounded-xl"
                />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1.5 block">Monthly Amount *</label>
              <Input
                type="number"
                placeholder="e.g., 999"
                value={wifiForm.monthlyAmount}
                onChange={(e) => setWifiForm({ ...wifiForm, monthlyAmount: e.target.value })}
                className="rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1.5 block">Valid From *</label>
                <Input
                  type="date"
                  value={wifiForm.validFrom}
                  onChange={(e) => setWifiForm({ ...wifiForm, validFrom: e.target.value })}
                  className="rounded-xl"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1.5 block">Valid Till *</label>
                <Input
                  type="date"
                  value={wifiForm.validTill}
                  onChange={(e) => setWifiForm({ ...wifiForm, validTill: e.target.value })}
                  className="rounded-xl"
                />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1.5 block">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-slate-500" />
                  WiFi Password
                </div>
              </label>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter WiFi password"
                  value={wifiForm.password}
                  onChange={(e) => setWifiForm({ ...wifiForm, password: e.target.value })}
                  className="rounded-xl pr-20"
                  data-testid="wifi-password-input"
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 text-slate-400 hover:text-slate-600"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </Button>
                  {wifiForm.password && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 text-slate-400 hover:text-slate-600"
                      onClick={() => {
                        navigator.clipboard.writeText(wifiForm.password);
                        alert('Password copied!');
                      }}
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>
              <p className="text-xs text-slate-500 mt-1">Store WiFi password for quick access</p>
            </div>
            <div className="flex justify-end gap-3 pt-4">
              <Button variant="outline" onClick={() => setIsWifiModalOpen(false)} className="rounded-xl">
                Cancel
              </Button>
              <Button onClick={handleSaveWifi} className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 rounded-xl">
                {editingWifi ? 'Update' : 'Add Plan'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
