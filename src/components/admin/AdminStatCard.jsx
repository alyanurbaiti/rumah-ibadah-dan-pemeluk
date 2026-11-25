// src/components/admin/AdminStatCard.jsx
import React from 'react';
import { ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';

/**
 * AdminStatCard
 * Metric card with colored icon box, bold number, subtext, and YoY/growth indicator.
 */
export default function AdminStatCard({
  title = '',
  value = '0',
  unit = '',
  icon = null,
  iconColor = 'green', // 'blue' | 'green' | 'purple' | 'amber' | 'rose'
  subtext = '',
  trend = null,        // e.g. "+3.78%", "-1.2%", "0.0%" or number
  trendLabel = '',
  trendDirection = null, // 'up' | 'down' | 'neutral' | auto-detect
  className = '',
  onClick = null
}) {
  // Auto-detect direction if not provided
  let direction = trendDirection;
  if (!direction && trend !== null && trend !== undefined) {
    const str = String(trend).trim();
    if (str.startsWith('+') || (typeof trend === 'number' && trend > 0)) {
      direction = 'up';
    } else if (str.startsWith('-') || (typeof trend === 'number' && trend < 0)) {
      direction = 'down';
    } else {
      direction = 'neutral';
    }
  }

  const renderTrendIcon = () => {
    if (direction === 'up') return <ArrowUpRight size={13} />;
    if (direction === 'down') return <ArrowDownRight size={13} />;
    return <Minus size={13} />;
  };

  return (
    <div
      className={`admin-stat-card-v2 ${className}`.trim()}
      onClick={onClick}
      style={{ cursor: onClick ? 'pointer' : 'default' }}
    >
      <div className="stat-card-v2-header">
        <span className="stat-card-v2-label">{title}</span>
        {icon && (
          <div className={`stat-card-v2-icon-box icon-${iconColor}`}>
            {icon}
          </div>
        )}
      </div>

      <div className="stat-card-v2-body">
        <div className="stat-card-v2-value">
          {value}
          {unit && <span className="stat-card-v2-unit">{unit}</span>}
        </div>
      </div>

      {(subtext || trend !== null) && (
        <div className="stat-card-v2-footer">
          {subtext && <span className="stat-card-v2-subtext">{subtext}</span>}
          {trend !== null && trend !== undefined && (
            <div className={`trend-indicator-pill trend-${direction}`}>
              {renderTrendIcon()}
              <span>{typeof trend === 'number' && trend > 0 ? `+${trend}%` : (typeof trend === 'number' ? `${trend}%` : trend)}</span>
              {trendLabel && <span>{trendLabel}</span>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
