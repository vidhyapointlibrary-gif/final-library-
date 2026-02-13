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
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    
    return `${formattedDate} ${hours}:${minutes}`;
  } catch {
    return dateInput;
  }
};

export default formatDate;
