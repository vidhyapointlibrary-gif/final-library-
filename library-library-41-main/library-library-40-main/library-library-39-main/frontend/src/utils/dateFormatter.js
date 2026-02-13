/**
 * Date formatting utility that respects user's date format preference
 * Reads format from localStorage (app-date-format)
 */

/**
 * Get the user's preferred date format from localStorage
 * @returns {string} Date format string (DD/MM/YYYY, MM/DD/YYYY, YYYY-MM-DD, or DD-MMM-YYYY)
 */
export const getDateFormat = () => {
  return localStorage.getItem('app-date-format') || 'DD/MM/YYYY';
};

/**
 * Get the user's preferred time format from localStorage
 * @returns {string} Time format string ('12h' or '24h')
 */
export const getTimeFormat = () => {
  return localStorage.getItem('app-time-format') || '12h';
};

/**
 * Format a date string or Date object according to user's preference
 * @param {string|Date} dateInput - The date to format
 * @returns {string} Formatted date string
 */
export const formatDate = (dateInput) => {
  if (!dateInput || dateInput === '-') return '-';
  
  try {
    const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (isNaN(date.getTime())) return dateInput;
    
    const format = getDateFormat();
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthShort = monthNames[date.getMonth()];
    
    switch (format) {
      case 'DD/MM/YYYY':
        return `${day}/${month}/${year}`;
      case 'MM/DD/YYYY':
        return `${month}/${day}/${year}`;
      case 'YYYY-MM-DD':
        return `${year}-${month}-${day}`;
      case 'DD-MMM-YYYY':
        return `${day}-${monthShort}-${year}`;
      default:
        return `${day}/${month}/${year}`;
    }
  } catch {
    return dateInput;
  }
};

/**
 * Format a time string according to user's preference (12h or 24h)
 * @param {string} timeInput - Time string in various formats (HH:MM, HH:MM:SS, H, HAM/PM etc.)
 * @returns {string} Formatted time string
 */
export const formatTime = (timeInput) => {
  if (!timeInput || timeInput === '-') return '-';
  
  try {
    const format = getTimeFormat();
    const trimmed = timeInput.toString().trim();
    
    let hours, minutes = '00';
    
    // Match patterns: "2:30 PM", "14:30", "2PM", "2 PM", "14", "2"
    // Pattern 1: HH:MM AM/PM or HH:MM
    const fullMatch = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM|am|pm)?$/i);
    if (fullMatch) {
      hours = parseInt(fullMatch[1], 10);
      minutes = fullMatch[2];
      const period = fullMatch[3];
      
      if (period) {
        const isPM = period.toUpperCase() === 'PM';
        if (isPM && hours !== 12) hours += 12;
        if (!isPM && hours === 12) hours = 0;
      }
    } 
    // Pattern 2: H AM/PM or HAM/PM (like "2PM", "2 PM", "11AM")
    else {
      const shortMatch = trimmed.match(/^(\d{1,2})\s*(AM|PM|am|pm)?$/i);
      if (shortMatch) {
        hours = parseInt(shortMatch[1], 10);
        const period = shortMatch[2];
        
        if (period) {
          const isPM = period.toUpperCase() === 'PM';
          if (isPM && hours !== 12) hours += 12;
          if (!isPM && hours === 12) hours = 0;
        }
      } else {
        // Can't parse, return original
        return timeInput;
      }
    }
    
    if (isNaN(hours) || hours < 0 || hours > 23) return timeInput;
    
    if (format === '24h') {
      return `${String(hours).padStart(2, '0')}:${minutes}`;
    } else {
      // 12-hour format
      const period = hours >= 12 ? 'PM' : 'AM';
      const displayHours = hours % 12 || 12;
      return `${displayHours}:${minutes} ${period}`;
    }
  } catch {
    return timeInput;
  }
};

/**
 * Format a time range string (e.g., "11:00-19:00" or "8:00 AM - 4:00 PM")
 * @param {string} timeRange - Time range string
 * @returns {string} Formatted time range
 */
export const formatTimeRange = (timeRange) => {
  if (!timeRange || timeRange === '-') return '-';
  
  try {
    // Split by common separators
    const separators = [' - ', '-', ' to '];
    let parts = null;
    let separator = ' - ';
    
    for (const sep of separators) {
      if (timeRange.includes(sep)) {
        parts = timeRange.split(sep);
        separator = sep === '-' ? ' - ' : sep;
        break;
      }
    }
    
    if (!parts || parts.length !== 2) return timeRange;
    
    const startTime = formatTime(parts[0].trim());
    const endTime = formatTime(parts[1].trim());
    
    return `${startTime} - ${endTime}`;
  } catch {
    return timeRange;
  }
};

/**
 * Format date with time
 * @param {string|Date} dateInput - The date to format
 * @returns {string} Formatted date string with time
 */
export const formatDateTime = (dateInput) => {
  if (!dateInput || dateInput === '-') return '-';
  
  try {
    const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (isNaN(date.getTime())) return dateInput;
    
    const formattedDate = formatDate(date);
    const hours = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, '0');
    
    const format = getTimeFormat();
    
    if (format === '24h') {
      return `${formattedDate} ${String(hours).padStart(2, '0')}:${minutes}`;
    } else {
      const period = hours >= 12 ? 'PM' : 'AM';
      const displayHours = hours % 12 || 12;
      return `${formattedDate} ${displayHours}:${minutes} ${period}`;
    }
  } catch {
    return dateInput;
  }
};

export default formatDate;
