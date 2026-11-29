import React from 'react';
import { MapPin } from 'lucide-react';

export const ZoneStats = ({ zones }) => (
  <div className="zones-summary" data-tour="zones">
    <h2>Zone Statistics</h2>
    {zones.map((zone) => (
      <div key={zone.zone_name} className="zone-stat-card">
        <div className="zone-stat-card__title">
          <MapPin size={14} />
          {zone.zone_name}
        </div>
        {[
          ['Total Seats', zone.total_seats],
          ['Occupied', zone.occupied_seats, '--color-occupied'],
          ['Empty', zone.empty_seats, '--color-empty'],
          ['Empty %', `${zone.empty_percentage.toFixed(1)}%`],
          ['Actionable', zone.actionable_seats, '--color-actionable'],
        ].map(([label, value, colour]) => (
          <div key={label} className="stat-row">
            <span>{label}</span>
            <strong style={colour && { color: `var(${colour})` }}>{value}</strong>
          </div>
        ))}
      </div>
    ))}
  </div>
);

export const SessionOverview = ({ zones }) => {
  const sum = (key) => zones.reduce((total, zone) => total + zone[key], 0);
  const total = sum('total_seats');
  if (!total) return null;

  const occupied = sum('occupied_seats');
  const actionable = sum('actionable_seats');
  const empty = total - occupied - actionable;
  const segments = [
    ['occupied', 'Occupied', occupied],
    ['actionable', 'Actionable', actionable],
    ['empty', 'Empty', empty],
  ];
  const percent = (n) => (n / total) * 100;

  return (
    <div className="session-overview" data-tour="overview">
      <div className="session-overview__title">Session Overview</div>
      <div className="session-bar" role="img" aria-label={`${percent(occupied).toFixed(0)}% of seats occupied`}>
        {segments.map(([key, label, count]) =>
          count > 0 ? (
            <div
              key={key}
              className={`session-bar__segment session-bar__segment--${key}`}
              style={{ width: `${percent(count)}%` }}
              title={`${label}: ${count} (${percent(count).toFixed(1)}%)`}
            >
              {percent(count) > 8 && `${percent(count).toFixed(0)}%`}
            </div>
          ) : null
        )}
      </div>
      <div className="session-bar-legend">
        {segments.map(([key, label, count]) => (
          <div key={key} className="session-bar-legend__item">
            <div className="session-bar-legend__dot" style={{ background: `var(--color-${key})` }} />
            <span>{label}: {count}</span>
          </div>
        ))}
        <div className="session-bar-legend__item">
          <span>Total: {total}</span>
        </div>
      </div>
    </div>
  );
};
