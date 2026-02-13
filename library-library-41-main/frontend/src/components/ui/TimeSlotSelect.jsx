import React, { useState, useEffect } from 'react';
import { Clock } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './select';
import { Input } from './input';

const PREDEFINED_SLOTS = [
  "06:00 AM - 02:00 PM",
  "02:00 PM - 10:00 PM",
  "06:00 PM - 10:00 PM",
  "Full Day",
];

export default function TimeSlotSelect({ value, onChange, placeholder = "Select time slot", className = "" }) {
  const [isCustom, setIsCustom] = useState(false);
  const [customValue, setCustomValue] = useState('');

  // Check if current value is a predefined slot or custom - respond to value changes
  useEffect(() => {
    if (value && !PREDEFINED_SLOTS.includes(value) && value !== 'custom') {
      setIsCustom(true);
      setCustomValue(value);
    } else if (value === 'custom') {
      setIsCustom(true);
    } else {
      setIsCustom(false);
      setCustomValue('');
    }
  }, [value]);

  const handleSelectChange = (selectedValue) => {
    if (selectedValue === 'custom') {
      setIsCustom(true);
      setCustomValue('');
      // Don't call onChange yet, wait for custom input
    } else {
      setIsCustom(false);
      setCustomValue('');
      onChange(selectedValue);
    }
  };

  const handleCustomChange = (e) => {
    const newValue = e.target.value;
    setCustomValue(newValue);
    onChange(newValue);
  };

  // Determine what to show in the select
  const selectValue = isCustom ? 'custom' : (PREDEFINED_SLOTS.includes(value) ? value : '');

  return (
    <div className={className}>
      {!isCustom ? (
        <Select value={selectValue} onValueChange={handleSelectChange}>
          <SelectTrigger className="h-10">
            <SelectValue placeholder={placeholder} />
          </SelectTrigger>
          <SelectContent>
            {PREDEFINED_SLOTS.map((slot) => (
              <SelectItem key={slot} value={slot}>{slot}</SelectItem>
            ))}
            <SelectItem value="custom">
              <span className="flex items-center gap-2">
                <Clock className="w-3 h-3" />
                Custom Time Slot
              </span>
            </SelectItem>
          </SelectContent>
        </Select>
      ) : (
        <div className="flex gap-2">
          <Input
            placeholder="e.g., 08:00 AM - 04:00 PM"
            value={customValue}
            onChange={handleCustomChange}
            className="h-10 flex-1"
            autoFocus
          />
          <button
            type="button"
            onClick={() => {
              setIsCustom(false);
              setCustomValue('');
              onChange('');
            }}
            className="px-3 h-10 text-xs text-gray-500 hover:text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}

// Export predefined slots for use elsewhere
export { PREDEFINED_SLOTS };
