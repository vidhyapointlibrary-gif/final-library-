import React, { useState, useEffect, useCallback } from 'react';
import {
  Clock,
  Plus,
  Trash2,
  Save,
  Loader2,
  Star,
  AlertCircle,
  Check,
  RefreshCw,
  Info
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select';
import { cn } from '../../lib/utils';
import api, { notificationAPI } from '../../services/api';
import { toast } from 'sonner';

// Helper function to create time slot change notification
const createTimeSlotNotification = async (action, slotName, details = '') => {
  try {
    await notificationAPI.create({
      type: 'info',
      title: 'Time Slot Settings Changed',
      message: `Time Slot "${slotName}" was ${action}${details ? `. ${details}` : ''}`,
    });
  } catch (error) {
    console.error('Failed to create notification:', error);
  }
};

// Generate time options in 30-minute intervals
const generateTimeOptions = () => {
  const options = [];
  for (let hour = 0; hour < 24; hour++) {
    for (let min = 0; min < 60; min += 30) {
      const h = hour.toString().padStart(2, '0');
      const m = min.toString().padStart(2, '0');
      const time24 = `${h}:${m}`;
      const hour12 = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
      const ampm = hour < 12 ? 'AM' : 'PM';
      const time12 = `${hour12}:${m.padStart(2, '0')} ${ampm}`;
      options.push({ value: time24, label: time12 });
    }
  }
  return options;
};

const TIME_OPTIONS = generateTimeOptions();

// Duration Card Component
function DurationCard({ duration, isPreferred, onSetPreferred, onRemove, canRemove }) {
  return (
    <div className={cn(
      "relative flex items-center justify-between p-4 rounded-xl border-2 transition-all",
      isPreferred 
        ? "border-amber-400 bg-gradient-to-r from-amber-50 to-orange-50" 
        : "border-gray-200 bg-white hover:border-gray-300"
    )}>
      {isPreferred && (
        <div className="absolute -top-2 -right-2 w-6 h-6 bg-amber-500 rounded-full flex items-center justify-center shadow-lg">
          <Star className="w-3.5 h-3.5 text-white fill-white" />
        </div>
      )}
      
      <div className="flex items-center gap-3">
        <div className={cn(
          "w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg",
          isPreferred ? "bg-amber-500 text-white" : "bg-gray-100 text-gray-700"
        )}>
          {duration}h
        </div>
        <div>
          <p className="font-medium text-gray-900">{duration} Hour{duration > 1 ? 's' : ''}</p>
          <p className="text-xs text-gray-500">
            {duration === 24 ? 'Full Day / Reserved' : `${duration} hour duration`}
          </p>
        </div>
      </div>
      
      <div className="flex items-center gap-2">
        {!isPreferred && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onSetPreferred(duration)}
            className="text-amber-600 hover:text-amber-700 hover:bg-amber-50"
          >
            <Star className="w-4 h-4 mr-1" />
            Set Preferred
          </Button>
        )}
        {isPreferred && (
          <span className="px-3 py-1 bg-amber-100 text-amber-700 text-xs font-medium rounded-full">
            Preferred
          </span>
        )}
        {canRemove && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onRemove(duration)}
            className="text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        )}
      </div>
    </div>
  );
}

export default function TimeSlotSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  // Settings state
  const [operationalStart, setOperationalStart] = useState('07:00');
  const [operationalEnd, setOperationalEnd] = useState('23:00');
  const [durations, setDurations] = useState([4, 5, 6, 8, 10, 12, 24]);
  const [preferredDuration, setPreferredDuration] = useState(8);
  const [newDuration, setNewDuration] = useState('');
  
  // Original values for tracking changes
  const [originalSettings, setOriginalSettings] = useState(null);
  
  // Calculate operational hours
  const calculateOperationalHours = useCallback(() => {
    const [startH, startM] = operationalStart.split(':').map(Number);
    const [endH, endM] = operationalEnd.split(':').map(Number);
    let hours = endH - startH;
    if (endM > startM) hours += 0.5;
    else if (endM < startM) hours -= 0.5;
    return hours > 0 ? hours : 24 + hours;
  }, [operationalStart, operationalEnd]);

  // Load settings
  useEffect(() => {
    const fetchSettings = async () => {
      setLoading(true);
      try {
        const response = await api.get('/time-slot-settings');
        const data = response.data;
        if (data) {
          setOperationalStart(data.operationalStart || '07:00');
          setOperationalEnd(data.operationalEnd || '23:00');
          setDurations(data.durations || [4, 5, 6, 8, 10, 12, 24]);
          setPreferredDuration(data.preferredDuration || 8);
          // Store original settings for change tracking
          setOriginalSettings({
            operationalStart: data.operationalStart || '07:00',
            operationalEnd: data.operationalEnd || '23:00',
            durations: data.durations || [4, 5, 6, 8, 10, 12, 24],
            preferredDuration: data.preferredDuration || 8
          });
        } else {
          // Set defaults as original
          setOriginalSettings({
            operationalStart: '07:00',
            operationalEnd: '23:00',
            durations: [4, 5, 6, 8, 10, 12, 24],
            preferredDuration: 8
          });
        }
      } catch (error) {
        console.error('Failed to load time slot settings:', error);
        // Use defaults if no settings exist
        setOriginalSettings({
          operationalStart: '07:00',
          operationalEnd: '23:00',
          durations: [4, 5, 6, 8, 10, 12, 24],
          preferredDuration: 8
        });
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  // Save settings
  const handleSave = async () => {
    setSaving(true);
    try {
      await api.post('/time-slot-settings', {
        operationalStart,
        operationalEnd,
        durations: durations.sort((a, b) => a - b),
        preferredDuration
      });
      
      // Create notification for changes
      if (originalSettings) {
        const changes = [];
        if (originalSettings.operationalStart !== operationalStart) {
          changes.push(`Operational Start: ${originalSettings.operationalStart} → ${operationalStart}`);
        }
        if (originalSettings.operationalEnd !== operationalEnd) {
          changes.push(`Operational End: ${originalSettings.operationalEnd} → ${operationalEnd}`);
        }
        if (originalSettings.preferredDuration !== preferredDuration) {
          changes.push(`Preferred Duration: ${originalSettings.preferredDuration}h → ${preferredDuration}h`);
        }
        const sortedDurations = [...durations].sort((a, b) => a - b);
        const sortedOriginal = [...originalSettings.durations].sort((a, b) => a - b);
        if (JSON.stringify(sortedDurations) !== JSON.stringify(sortedOriginal)) {
          changes.push(`Durations updated`);
        }
        
        if (changes.length > 0) {
          await createTimeSlotNotification('updated', 'Time Slot Settings', changes.join(', '));
        }
        
        // Update original settings after save
        setOriginalSettings({
          operationalStart,
          operationalEnd,
          durations: sortedDurations,
          preferredDuration
        });
      }
      
      toast.success('Time slot settings saved successfully!');
    } catch (error) {
      console.error('Failed to save settings:', error);
      toast.error('Failed to save settings. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // Add new duration
  const handleAddDuration = () => {
    const duration = parseInt(newDuration, 10);
    if (isNaN(duration) || duration < 1 || duration > 24) {
      toast.error('Please enter a valid duration between 1 and 24 hours');
      return;
    }
    if (durations.includes(duration)) {
      toast.error('This duration already exists');
      return;
    }
    setDurations([...durations, duration].sort((a, b) => a - b));
    setNewDuration('');
    toast.success(`${duration} hour duration added`);
  };

  // Remove duration
  const handleRemoveDuration = (duration) => {
    if (durations.length <= 1) {
      toast.error('You must have at least one duration');
      return;
    }
    if (duration === preferredDuration) {
      // If removing preferred, set the first remaining as preferred
      const remaining = durations.filter(d => d !== duration);
      setPreferredDuration(remaining[0]);
    }
    setDurations(durations.filter(d => d !== duration));
    toast.success(`${duration} hour duration removed`);
  };

  // Set preferred duration
  const handleSetPreferred = (duration) => {
    setPreferredDuration(duration);
    toast.success(`${duration} hour set as preferred duration`);
  };

  const operationalHours = calculateOperationalHours();

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="bg-gradient-to-r from-amber-500 to-orange-500 rounded-2xl p-6 text-white">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-white/20 rounded-xl flex items-center justify-center">
            <Clock className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl font-bold">Time Slot Configuration</h2>
            <p className="text-amber-100">Configure operational hours and available booking durations</p>
          </div>
        </div>
      </div>

      {/* Operational Hours Section */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
            <Clock className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">Operational Hours</h3>
            <p className="text-sm text-gray-500">Set when your institute is open</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <Label className="text-sm font-medium text-gray-700 mb-2 block">Opening Time</Label>
            <Select value={operationalStart} onValueChange={setOperationalStart}>
              <SelectTrigger className="h-12" data-testid="operational-start-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIME_OPTIONS.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-sm font-medium text-gray-700 mb-2 block">Closing Time</Label>
            <Select value={operationalEnd} onValueChange={setOperationalEnd}>
              <SelectTrigger className="h-12" data-testid="operational-end-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIME_OPTIONS.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Operational Hours Summary */}
        <div className="mt-6 p-4 bg-blue-50 rounded-xl border border-blue-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Info className="w-5 h-5 text-blue-600" />
              <span className="text-sm text-blue-700">Total Operational Hours</span>
            </div>
            <span className="text-lg font-bold text-blue-900">{operationalHours} hours/day</span>
          </div>
        </div>
      </div>

      {/* Available Durations Section */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center">
              <Clock className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Available Durations</h3>
              <p className="text-sm text-gray-500">Time durations students can book</p>
            </div>
          </div>
          
          {/* Add Duration */}
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min="1"
              max="24"
              value={newDuration}
              onChange={(e) => setNewDuration(e.target.value)}
              placeholder="Hours"
              className="w-24 h-10"
              data-testid="new-duration-input"
            />
            <Button
              onClick={handleAddDuration}
              disabled={!newDuration}
              className="bg-purple-600 hover:bg-purple-700 text-white h-10"
              data-testid="add-duration-btn"
            >
              <Plus className="w-4 h-4 mr-1" />
              Add
            </Button>
          </div>
        </div>

        {/* Duration Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {durations.map(duration => (
            <DurationCard
              key={duration}
              duration={duration}
              isPreferred={duration === preferredDuration}
              onSetPreferred={handleSetPreferred}
              onRemove={handleRemoveDuration}
              canRemove={durations.length > 1 && duration !== 24}
            />
          ))}
        </div>

        {/* 24hr Note */}
        <div className="mt-6 p-4 bg-violet-50 rounded-xl border border-violet-200">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-violet-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-violet-800">24 Hour Duration = Reserved Seat</p>
              <p className="text-xs text-violet-600 mt-1">
                When a student books a seat for 24 hours, it becomes reserved exclusively for them. 
                No other students can be assigned to that seat.
              </p>
            </div>
          </div>
        </div>

        {/* Preferred Duration Info */}
        <div className="mt-4 p-4 bg-amber-50 rounded-xl border border-amber-200">
          <div className="flex items-start gap-3">
            <Star className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5 fill-amber-600" />
            <div>
              <p className="text-sm font-medium text-amber-800">Preferred Duration: {preferredDuration} hours</p>
              <p className="text-xs text-amber-600 mt-1">
                This will be the default duration selected when booking a new seat. 
                Click "Set Preferred" on any duration to change it.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Time Slot Visualization */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
            <Clock className="w-5 h-5 text-green-600" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">Time Slot Preview</h3>
            <p className="text-sm text-gray-500">How slots work with preferred {preferredDuration}hr duration</p>
          </div>
        </div>

        {/* Visual Timeline */}
        <div className="relative">
          <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
            <span>{TIME_OPTIONS.find(t => t.value === operationalStart)?.label}</span>
            <span>{TIME_OPTIONS.find(t => t.value === operationalEnd)?.label}</span>
          </div>
          
          <div className="h-12 bg-gray-100 rounded-xl relative overflow-hidden">
            {/* Example slots based on preferred duration */}
            {(() => {
              const slots = [];
              const totalHours = operationalHours;
              const slotsCount = Math.floor(totalHours / preferredDuration);
              const slotWidth = 100 / slotsCount;
              
              for (let i = 0; i < slotsCount; i++) {
                const colors = [
                  'bg-emerald-500',
                  'bg-blue-500',
                  'bg-purple-500',
                  'bg-amber-500',
                  'bg-rose-500'
                ];
                slots.push(
                  <div
                    key={i}
                    className={cn(
                      "absolute top-1 bottom-1 rounded-lg flex items-center justify-center text-white text-xs font-medium",
                      colors[i % colors.length]
                    )}
                    style={{
                      left: `${i * slotWidth + 0.5}%`,
                      width: `${slotWidth - 1}%`
                    }}
                  >
                    Student {i + 1}
                  </div>
                );
              }
              return slots;
            })()}
          </div>
          
          <p className="text-xs text-gray-500 mt-3 text-center">
            With {preferredDuration}hr slots, a seat can accommodate up to {Math.floor(operationalHours / preferredDuration)} students per day
          </p>
        </div>
      </div>

      {/* Save Button */}
      <div className="flex justify-end gap-3">
        <Button
          variant="outline"
          onClick={() => window.location.reload()}
          disabled={saving}
          className="px-6"
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          Reset
        </Button>
        <Button
          onClick={handleSave}
          disabled={saving}
          className="bg-amber-500 hover:bg-amber-600 text-white px-8"
          data-testid="save-timeslot-settings-btn"
        >
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="w-4 h-4 mr-2" />
              Save Settings
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
