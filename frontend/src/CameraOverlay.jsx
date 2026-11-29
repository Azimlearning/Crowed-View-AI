import React, { useState, useRef } from 'react';
import { backend } from './api';
import { graceCountdown, isDetecting, seatTooltip } from './seatUtils';
import './CameraOverlay.css';

const percent = (value, whole) => `${(value / whole) * 100}%`;

const CameraOverlay = ({ seats = [], onSeatClick, config, isEditingLayout, onSeatUpdate, onSeatDelete, backgroundImageUrl, zones = [], selectedSeatId = null, setSelectedSeatId = null, feed = null }) => {
    const { width: frameWidth, height: frameHeight } = backend.frameSize;
    const containerRef = useRef(null);
    const [streamError, setStreamError] = useState(false);
    // The backend serves one persistent MJPEG stream, so the URL only changes on retry.
    const [streamSrc, setStreamSrc] = useState(() => backend.cameraStreamUrl?.());
    const [drag, setDrag] = useState(null); // { id, mode, startX, startY, seat }

    const rules = {
        threshold: config?.occupancy_overlap_threshold ?? 0.6,
        graceMinutes: config?.vacancy_grace_period_minutes ?? 20,
        confirmSeconds: config?.occupancy_confirmation_seconds ?? 30,
    };

    const handlePointerDown = (e, seat, mode) => {
        if (!isEditingLayout) return;
        e.preventDefault();
        e.stopPropagation();
        setDrag({ id: seat.id, mode, startX: e.clientX, startY: e.clientY, seat });
    };

    const handlePointerMove = (e) => {
        if (!isEditingLayout || !drag) return;
        const scale = frameWidth / containerRef.current.getBoundingClientRect().width;
        const dx = (e.clientX - drag.startX) * scale;
        const dy = (e.clientY - drag.startY) * scale;
        const current = seats.find(s => s.id === drag.id);
        if (!current) return;
        onSeatUpdate(drag.mode === 'resize'
            ? { ...current, width: Math.max(20, drag.seat.width + dx), height: Math.max(20, drag.seat.height + dy) }
            : { ...current, x: drag.seat.x + dx, y: drag.seat.y + dy });
    };

    const endDrag = () => setDrag(null);

    const seatClasses = (seat) => {
        const state = seat.is_actionable ? 'actionable'
            : seat.status === 'Occupied' ? 'occupied'
            : isDetecting(seat, rules.threshold) ? 'detecting' : 'empty';
        return `overlay-seat ${state}${seat.y < frameHeight * 0.3 ? ' tooltip-below' : ''}`;
    };

    if (streamError) {
        return (
            <div className="camera-overlay-container">
                <div className="camera-overlay-error">
                    <p>Live feed unavailable.</p>
                    <button
                        className="camera-overlay-retry"
                        onClick={() => {
                            setStreamError(false);
                            setStreamSrc(backend.cameraStreamUrl());
                        }}
                    >
                        Retry connection
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="camera-overlay-container">
            <div
                ref={containerRef}
                style={{ position: 'relative', width: '100%', aspectRatio: `${frameWidth} / ${frameHeight}`, touchAction: isEditingLayout ? 'none' : 'auto', overflow: 'hidden' }}
                onPointerMove={handlePointerMove}
                onPointerUp={endDrag}
                onPointerLeave={endDrag}
            >
                {feed ?? (
                    <img
                        src={streamSrc}
                        alt="Live camera feed with seat overlay"
                        className="camera-overlay-image"
                        onError={() => setStreamError(true)}
                    />
                )}

                {/* Reference background image overlay (shown during editing) */}
                {isEditingLayout && backgroundImageUrl && (
                    <img
                        src={backgroundImageUrl}
                        alt="Reference layout background"
                        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.45, pointerEvents: 'none' }}
                    />
                )}

                {seats.map(seat => {
                    const countdown = graceCountdown(seat, rules.graceMinutes);
                    const style = {
                        left: percent(seat.x, frameWidth),
                        top: percent(seat.y, frameHeight),
                        width: percent(seat.width, frameWidth),
                        height: percent(seat.height, frameHeight),
                        ...(isEditingLayout && {
                            // above its neighbours, so the editor panel is not covered by them
                            zIndex: drag?.id === seat.id || selectedSeatId === seat.id ? 100 : 1,
                            cursor: drag?.id === seat.id ? 'grabbing' : 'grab',
                            border: '2px dashed #2196f3',
                            boxShadow: '0 0 10px rgba(33, 150, 243, 0.5)',
                            backgroundColor: 'rgba(33, 150, 243, 0.2)',
                        }),
                        ...(!isEditingLayout && { cursor: seat.is_actionable ? 'pointer' : 'default' }),
                    };
                    const clickable = !isEditingLayout && seat.is_actionable;
                    const activate = () => {
                        if (isEditingLayout) setSelectedSeatId?.(selectedSeatId === seat.id ? null : seat.id);
                        else if (clickable) onSeatClick?.(seat);
                    };

                    return (
                        <div
                            key={seat.id}
                            className={seatClasses(seat)}
                            style={style}
                            data-tooltip={isEditingLayout ? 'Drag to move, corner to resize' : seatTooltip(seat, rules)}
                            role={clickable ? 'button' : undefined}
                            tabIndex={clickable ? 0 : undefined}
                            aria-label={clickable ? `Seat ${seat.id}, actionable, get suggestions` : undefined}
                            onClick={activate}
                            onKeyDown={(e) => {
                                if (clickable && (e.key === 'Enter' || e.key === ' ')) {
                                    e.preventDefault();
                                    activate();
                                }
                            }}
                            onPointerDown={(e) => handlePointerDown(e, seat, 'move')}
                        >
                            {isEditingLayout && (
                                <>
                                    <button
                                        type="button"
                                        className="seat-delete-dot"
                                        onClick={(e) => { e.stopPropagation(); onSeatDelete(seat.id); }}
                                        onPointerDown={(e) => e.stopPropagation()}
                                        aria-label={`Delete seat ${seat.id}`}
                                    >
                                        ×
                                    </button>
                                    <div
                                        className="seat-resize-dot"
                                        onPointerDown={(e) => handlePointerDown(e, seat, 'resize')}
                                        title="Resize seat"
                                    />
                                </>
                            )}

                            <div className="overlay-seat-indicator">{countdown ?? seat.id}</div>

                            {isEditingLayout && selectedSeatId === seat.id && (
                                <div className="seat-editor-panel" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <strong>{seat.id}</strong>
                                        <button type="button" className="seat-editor-close" onClick={() => setSelectedSeatId?.(null)} aria-label="Close seat editor">✕</button>
                                    </div>
                                    <label>
                                        Zone
                                        <select value={seat.zone} onChange={(e) => onSeatUpdate({ ...seat, zone: e.target.value })}>
                                            {zones.map(z => <option key={z.zone_name} value={z.zone_name}>{z.zone_name}</option>)}
                                        </select>
                                    </label>
                                    <div style={{ display: 'flex', gap: '8px' }}>
                                        {['width', 'height'].map(side => (
                                            <label key={side}>
                                                {side === 'width' ? 'W' : 'H'}
                                                <input type="number" value={Math.round(seat[side])} onChange={(e) => onSeatUpdate({ ...seat, [side]: Math.max(20, parseInt(e.target.value, 10) || 20) })} />
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default CameraOverlay;
