import React, { useRef, useState } from 'react';
import { backend } from './api';
import { graceCountdown, isDetecting, seatTooltip } from './seatUtils';
import './SeatGrid.css';

const percent = (value, whole) => `${(value / whole) * 100}%`;

const SeatGrid = ({ seats, onSeatClick, config, isEditingLayout, onSeatUpdate }) => {
  const { width: frameWidth, height: frameHeight } = backend.frameSize;
  const gridRef = useRef(null);
  const [drag, setDrag] = useState(null); // { id, startX, startY, x, y }

  const rules = {
    threshold: config?.occupancy_overlap_threshold ?? 0.6,
    graceMinutes: config?.vacancy_grace_period_minutes ?? 20,
    confirmSeconds: config?.occupancy_confirmation_seconds ?? 30,
  };

  const handlePointerDown = (e, seat) => {
    if (!isEditingLayout) return;
    e.preventDefault();
    setDrag({ id: seat.id, startX: e.clientX, startY: e.clientY, x: seat.x, y: seat.y });
  };

  const handlePointerMove = (e) => {
    if (!drag || !isEditingLayout) return;
    const scale = frameWidth / gridRef.current.getBoundingClientRect().width;
    const seat = seats.find((s) => s.id === drag.id);
    if (!seat) return;
    onSeatUpdate({
      ...seat,
      x: drag.x + (e.clientX - drag.startX) * scale,
      y: drag.y + (e.clientY - drag.startY) * scale,
    });
  };

  const endDrag = () => setDrag(null);

  return (
    <div
      ref={gridRef}
      className="seat-grid"
      style={{ aspectRatio: `${frameWidth} / ${frameHeight}` }}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerLeave={endDrag}
    >
      {seats.map((seat) => {
        const countdown = graceCountdown(seat, rules.graceMinutes);
        const clickable = !isEditingLayout && seat.is_actionable;
        const state = seat.is_actionable ? 'actionable' : seat.status === 'Occupied' ? 'occupied' : 'empty';
        const classes = ['seat', state];
        if (isDetecting(seat, rules.threshold)) classes.push('detecting');
        if (isEditingLayout) classes.push('editing');

        return (
          <div
            key={seat.id}
            className={classes.join(' ')}
            style={{
              left: percent(seat.x, frameWidth),
              top: percent(seat.y, frameHeight),
              width: percent(seat.width, frameWidth),
              height: percent(seat.height, frameHeight),
            }}
            title={isEditingLayout ? 'Drag to reposition' : seatTooltip(seat, rules)}
            role={clickable ? 'button' : undefined}
            tabIndex={clickable ? 0 : undefined}
            aria-label={clickable ? `Seat ${seat.id}, actionable, get suggestions` : undefined}
            onClick={() => clickable && onSeatClick?.(seat)}
            onKeyDown={(e) => {
              if (clickable && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onSeatClick?.(seat);
              }
            }}
            onPointerDown={(e) => handlePointerDown(e, seat)}
          >
            <span>{seat.id.replace(/^Seat-/, '#')}</span>
            <span className="seat-meta">{countdown ?? seat.zone}</span>
          </div>
        );
      })}
    </div>
  );
};

export default SeatGrid;
