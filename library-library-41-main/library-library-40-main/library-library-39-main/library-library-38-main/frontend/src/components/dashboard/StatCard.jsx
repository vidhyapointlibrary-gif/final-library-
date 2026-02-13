import React, { memo } from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '../../lib/utils';

const StatCard = memo(function StatCard({ 
  title, 
  value, 
  subtitle, 
  icon: Icon, 
  trend, 
  trendValue, 
  trendUp,
  color,
  delay = 0
}) {
  return (
    <div 
      className="card-stat group animate-fade-in"
      style={{ animationDelay: `${delay}ms` }}
      data-testid={`stat-card-${title.toLowerCase().replace(/\s+/g, '-')}`}
    >
      <div className="flex items-start justify-between mb-4">
        <div className={cn(
          "w-12 h-12 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110",
          color
        )}>
          <Icon className="w-6 h-6 text-white" />
        </div>
        {trend && (
          <div className={cn(
            "flex items-center gap-1 text-sm font-medium px-2 py-1 rounded-full",
            trendUp ? "text-emerald-600 bg-emerald-50" : "text-red-600 bg-red-50"
          )}>
            {trendUp ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
            {trend}
          </div>
        )}
      </div>
      <h3 className="text-stone-500 text-sm font-medium mb-1">{title}</h3>
      <div className="flex items-baseline gap-1">
        <span className="text-3xl font-heading font-bold text-stone-900">
          {value}
        </span>
        {subtitle && <span className="text-stone-400 text-lg">{subtitle}</span>}
      </div>
      {trendValue && (
        <p className={cn(
          "text-sm mt-2",
          trendUp ? "text-emerald-600" : "text-red-500"
        )}>
          {trendValue}
        </p>
      )}
    </div>
  );
});

export default StatCard;
