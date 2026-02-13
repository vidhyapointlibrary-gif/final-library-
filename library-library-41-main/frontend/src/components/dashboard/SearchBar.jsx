import React, { memo, useState, useRef, useEffect, useCallback } from 'react';
import { Search, X, User, GraduationCap, Phone } from 'lucide-react';
import { Input } from '../ui/input';
import { cn } from '../../lib/utils';
import { useDebounce } from '../../hooks/useOptimized';

const SearchBar = memo(function SearchBar({ 
  students = [], 
  onStudentClick, 
  onViewAll,
  placeholder = "Search students..."
}) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const debouncedQuery = useDebounce(query, 200);
  const searchRef = useRef(null);

  const results = React.useMemo(() => {
    if (debouncedQuery.length < 2) return [];
    const q = debouncedQuery.toLowerCase();
    return students.filter(s => 
      s.name?.toLowerCase().includes(q) ||
      s.rollNo?.toLowerCase().includes(q) ||
      s.fatherName?.toLowerCase().includes(q) ||
      s.phone?.includes(q)
    ).slice(0, 8);
  }, [students, debouncedQuery]);

  useEffect(() => {
    setIsOpen(results.length > 0 && debouncedQuery.length >= 2);
  }, [results, debouncedQuery]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = useCallback((student) => {
    setIsOpen(false);
    setQuery('');
    onStudentClick?.(student);
  }, [onStudentClick]);

  return (
    <div className="relative" ref={searchRef}>
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400 z-10" />
      <Input
        placeholder={placeholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => results.length > 0 && setIsOpen(true)}
        data-testid="student-search-input"
        className="pl-10 pr-8 w-72 bg-white border-stone-200 
                 rounded-xl focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
      />
      {query && (
        <button 
          onClick={() => { setQuery(''); setIsOpen(false); }}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
        >
          <X className="w-4 h-4" />
        </button>
      )}
      
      {isOpen && (
        <div className="absolute top-full mt-2 left-0 w-96 bg-white rounded-xl 
                      shadow-float border border-stone-200 z-50 overflow-hidden animate-scale-in">
          <div className="p-3 border-b border-stone-100 bg-stone-50">
            <p className="text-xs text-stone-500 font-medium">
              {results.length} student{results.length !== 1 ? 's' : ''} found
            </p>
          </div>
          
          {results.length === 0 ? (
            <div className="p-6 text-center">
              <User className="w-12 h-12 mx-auto mb-3 text-stone-300" />
              <p className="text-stone-500 font-medium">No students found</p>
              <p className="text-xs text-stone-400 mt-1">Try name, roll no, father's name or phone</p>
            </div>
          ) : (
            <div className="max-h-80 overflow-y-auto scrollbar-thin">
              {results.map((student) => (
                <div
                  key={student.id}
                  onClick={() => handleSelect(student)}
                  className="flex items-center gap-3 p-3 hover:bg-amber-50 
                           cursor-pointer border-b border-stone-50 last:border-0 transition-colors"
                  data-testid={`search-result-${student.id}`}
                >
                  <div className="w-10 h-10 bg-gradient-to-br from-amber-400 to-amber-600 rounded-full 
                                flex items-center justify-center flex-shrink-0 shadow-sm">
                    <span className="text-white font-semibold text-sm">
                      {student.name?.split(' ').map(n => n[0]).join('').substring(0, 2)}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-stone-900 truncate">{student.name}</p>
                    <div className="flex items-center gap-3 text-xs text-stone-500">
                      <span className="flex items-center gap-1">
                        <GraduationCap className="w-3 h-3" />
                        {student.rollNo}
                      </span>
                      {student.phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          {student.phone}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className={cn(
                    "px-2 py-1 rounded-full text-xs font-medium",
                    student.status === 'Active' 
                      ? 'bg-emerald-100 text-emerald-700 
                      : 'bg-stone-100 text-stone-600
                  )}>
                    {student.status}
                  </span>
                </div>
              ))}
            </div>
          )}
          
          {results.length > 0 && onViewAll && (
            <div className="p-2 border-t border-stone-100 bg-stone-50">
              <button 
                onClick={() => { onViewAll(); setIsOpen(false); }}
                className="w-full text-center text-sm text-amber-600 hover:text-amber-700 font-medium py-1"
              >
                View all in Students Directory →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
});

export default SearchBar;
