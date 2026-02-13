import React, { useState, useEffect } from 'react';
import {
  CalendarDays,
  Plus,
  X,
  Trash2,
  Edit3,
  Save,
  Calendar,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Download,
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { cn } from '../../lib/utils';
import api, { notificationAPI } from '../../services/api';
import { toast } from 'sonner';

// Helper function to create holiday change notification
const createHolidayNotification = async (action, holidayName, details = '') => {
  try {
    await notificationAPI.create({
      type: 'info',
      title: 'Holiday Settings Changed',
      message: `Holiday "${holidayName}" was ${action}${details ? `. ${details}` : ''}`,
    });
  } catch (error) {
    console.error('Failed to create notification:', error);
  }
};

const months = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export default function HolidayManagement() {
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1); // 1-12
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(false);
  const [newHolidayDate, setNewHolidayDate] = useState('');
  const [newHolidayName, setNewHolidayName] = useState('');
  const [newHolidayDesc, setNewHolidayDesc] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({});

  useEffect(() => {
    fetchHolidays();
  }, [selectedMonth, selectedYear]);

  const fetchHolidays = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/holidays?month=${selectedMonth}&year=${selectedYear}`);
      setHolidays(response.data);
    } catch (error) {
      console.error('Failed to fetch holidays:', error);
      toast.error('Failed to load holidays');
    } finally {
      setLoading(false);
    }
  };

  const addHoliday = async () => {
    if (!newHolidayDate || !newHolidayName.trim()) {
      toast.error('Please provide date and name');
      return;
    }

    try {
      setAdding(true);
      const response = await api.post('/holidays', {
        date: newHolidayDate,
        name: newHolidayName.trim(),
        description: newHolidayDesc.trim() || null
      });
      
      setHolidays(prev => [...prev, response.data].sort((a, b) => a.date.localeCompare(b.date)));
      
      // Create notification for holiday addition
      await createHolidayNotification('added', newHolidayName.trim(), `Date: ${newHolidayDate}`);
      
      setNewHolidayDate('');
      setNewHolidayName('');
      setNewHolidayDesc('');
      toast.success('Holiday added successfully');
    } catch (error) {
      console.error('Failed to add holiday:', error);
      toast.error('Failed to add holiday');
    } finally {
      setAdding(false);
    }
  };

  const deleteHoliday = async (holidayId) => {
    const holiday = holidays.find(h => h.id === holidayId);
    if (!confirm('Are you sure you want to delete this holiday?')) return;

    try {
      await api.delete(`/holidays/${holidayId}`);
      setHolidays(prev => prev.filter(h => h.id !== holidayId));
      
      // Create notification for holiday deletion
      if (holiday) {
        await createHolidayNotification('deleted', holiday.name, `Date: ${holiday.date}`);
      }
      
      toast.success('Holiday deleted');
    } catch (error) {
      console.error('Failed to delete holiday:', error);
      toast.error('Failed to delete holiday');
    }
  };

  const startEdit = (holiday) => {
    setEditingId(holiday.id);
    setEditData({
      date: holiday.date,
      name: holiday.name,
      description: holiday.description || ''
    });
  };

  const saveEdit = async (holidayId) => {
    const originalHoliday = holidays.find(h => h.id === holidayId);
    try {
      const response = await api.put(`/holidays/${holidayId}`, editData);
      setHolidays(prev => prev.map(h => h.id === holidayId ? response.data : h).sort((a, b) => a.date.localeCompare(b.date)));
      
      // Create notification for holiday update
      if (originalHoliday) {
        const changes = [];
        if (originalHoliday.name !== editData.name) changes.push(`Name: ${originalHoliday.name} → ${editData.name}`);
        if (originalHoliday.date !== editData.date) changes.push(`Date: ${originalHoliday.date} → ${editData.date}`);
        if (changes.length > 0) {
          await createHolidayNotification('updated', editData.name, changes.join(', '));
        }
      }
      
      setEditingId(null);
      setEditData({});
      toast.success('Holiday updated');
    } catch (error) {
      console.error('Failed to update holiday:', error);
      toast.error('Failed to update holiday');
    }
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditData({});
  };

  const getHolidaysForCurrentSelection = () => {
    return holidays.filter(h => h.month === selectedMonth && h.year === selectedYear);
  };

  const currentHolidays = getHolidaysForCurrentSelection();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-rose-100 flex items-center justify-center">
              <CalendarDays className="w-6 h-6 text-rose-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Holiday Management</h2>
              <p className="text-sm text-gray-500">Manage library closure days</p>
            </div>
          </div>
          <Badge className="bg-rose-100 text-rose-600 border-0 rounded-full px-4 py-1.5">
            {currentHolidays.length} {currentHolidays.length === 1 ? 'Holiday' : 'Holidays'}
          </Badge>
        </div>

        {/* Year Selector */}
        <div className="flex items-center gap-4 mb-4">
          <label className="text-sm font-medium text-gray-700">Year:</label>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
          >
            {[2024, 2025, 2026, 2027, 2028, 2029, 2030].map(year => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>
        </div>

        {/* Month Selection */}
        <div className="flex justify-center gap-2 mb-6 overflow-x-auto pb-2 flex-wrap">
          {months.map((month, index) => (
            <button
              key={month}
              onClick={() => setSelectedMonth(index + 1)}
              className={cn(
                "px-4 py-2.5 rounded-full text-sm font-medium whitespace-nowrap transition-all",
                selectedMonth === index + 1
                  ? "bg-rose-500 text-white shadow-sm"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              )}
            >
              {month.slice(0, 3)}
            </button>
          ))}
        </div>

        {/* Add Holiday Form */}
        <div className="bg-gray-50 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">
            Add Holiday for {months[selectedMonth - 1]} {selectedYear}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Date *</label>
              <Input
                type="date"
                value={newHolidayDate}
                onChange={(e) => setNewHolidayDate(e.target.value)}
                className="h-12 border-gray-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Holiday Name *</label>
              <Input
                placeholder="e.g. Diwali, Christmas"
                value={newHolidayName}
                onChange={(e) => setNewHolidayName(e.target.value)}
                className="h-12 border-gray-200 rounded-lg"
                onKeyPress={(e) => e.key === 'Enter' && addHoliday()}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Description (Optional)</label>
              <Input
                placeholder="Additional details"
                value={newHolidayDesc}
                onChange={(e) => setNewHolidayDesc(e.target.value)}
                className="h-12 border-gray-200 rounded-lg"
              />
            </div>
          </div>
          <Button
            onClick={addHoliday}
            className="bg-rose-500 hover:bg-rose-600 text-white h-12 px-6 rounded-lg w-full md:w-auto"
            disabled={!newHolidayDate || !newHolidayName.trim() || adding}
          >
            {adding ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Adding...
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 mr-2" />
                Add Holiday
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Holiday List */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
        <h3 className="text-base font-semibold text-gray-900 mb-4">
          {months[selectedMonth - 1]} {selectedYear} Holidays ({currentHolidays.length})
        </h3>

        {loading ? (
          <div className="text-center py-12">
            <Loader2 className="w-8 h-8 mx-auto text-rose-500 animate-spin mb-2" />
            <p className="text-sm text-gray-500">Loading holidays...</p>
          </div>
        ) : currentHolidays.length === 0 ? (
          <div className="text-center py-12 text-gray-500 bg-gray-50 rounded-xl">
            <CalendarDays className="w-16 h-16 mx-auto text-gray-300 mb-4" />
            <p className="font-medium text-lg">No holidays added for {months[selectedMonth - 1]}</p>
            <p className="text-sm mt-1">Add holidays using the form above</p>
          </div>
        ) : (
          <div className="space-y-3">
            {currentHolidays.map((holiday) => (
              <div
                key={holiday.id}
                className="flex items-center justify-between p-4 bg-rose-50 rounded-xl border border-rose-100 hover:shadow-sm transition-shadow"
              >
                {editingId === holiday.id ? (
                  <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-3">
                    <Input
                      type="date"
                      value={editData.date}
                      onChange={(e) => setEditData({ ...editData, date: e.target.value })}
                      className="h-10 border-gray-200"
                    />
                    <Input
                      value={editData.name}
                      onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                      className="h-10 border-gray-200"
                      placeholder="Holiday name"
                    />
                    <Input
                      value={editData.description}
                      onChange={(e) => setEditData({ ...editData, description: e.target.value })}
                      className="h-10 border-gray-200"
                      placeholder="Description"
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-4 flex-1">
                    <div className="w-14 h-14 rounded-lg bg-white border border-rose-200 flex flex-col items-center justify-center">
                      <span className="text-xl font-bold text-rose-600">{holiday.day}</span>
                      <span className="text-xs text-gray-500">{holiday.dayName.slice(0, 3)}</span>
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-gray-900 text-base">{holiday.name}</p>
                      <p className="text-sm text-gray-500">
                        {new Date(holiday.date).toLocaleDateString('en-US', {
                          weekday: 'long',
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric'
                        })}
                      </p>
                      {holiday.description && (
                        <p className="text-xs text-gray-400 mt-1">{holiday.description}</p>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  {editingId === holiday.id ? (
                    <>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-green-600 hover:text-green-700 hover:bg-green-100"
                        onClick={() => saveEdit(holiday.id)}
                      >
                        <Save className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-gray-600 hover:text-gray-700 hover:bg-gray-100"
                        onClick={cancelEdit}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-blue-600 hover:text-blue-700 hover:bg-blue-100"
                        onClick={() => startEdit(holiday)}
                      >
                        <Edit3 className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-rose-600 hover:text-rose-700 hover:bg-rose-100"
                        onClick={() => deleteHoliday(holiday.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
