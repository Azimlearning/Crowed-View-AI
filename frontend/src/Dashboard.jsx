import React, { useState, useEffect, useRef } from 'react';
import {
  BarChart3, Zap, Sparkles, ScanLine, ImagePlus, Plus, Save, X, ImageOff, ChevronDown, Trash2, Video, VideoOff, Check, Download,
} from 'lucide-react';
import SeatGrid from './SeatGrid';
import CameraOverlay from './CameraOverlay';
import Modal from './components/Modal';
import LayoutMenu from './components/LayoutMenu';
import { SessionOverview, ZoneStats } from './components/Overview';
import DemoBar from './demo/DemoBar';
import DemoFeed from './demo/DemoFeed';
import { backend } from './api';
import { IS_DEMO } from './env';
import { blankSeat, newSeatId, seatsToCsv, toZones, zoneStats } from './seatUtils';
import './Dashboard.css';

const NEEDS_BACKEND = 'Needs the local backend. Not available in this demo.';
const VIEW_KEY = 'crowdview.view';

const savedView = () => {
  try {
    return window.localStorage.getItem(VIEW_KEY) === 'grid' ? 'grid' : 'camera';
  } catch {
    return 'camera';
  }
};

const Dashboard = () => {
  const [seats, setSeats] = useState([]);
  const [zoneNames, setZoneNames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null); // label of the action in progress
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const [config, setConfig] = useState(null);
  const [viewMode, setViewMode] = useState(savedView);
  const [connection, setConnection] = useState('connecting');
  const [camera, setCamera] = useState({ connected: false, error: null });
  const [suggestions, setSuggestions] = useState(null);
  const [report, setReport] = useState(null);
  const [showDetections, setShowDetections] = useState(true);

  // Layout editor
  const [editing, setEditing] = useState(false);
  const [editedSeats, setEditedSeats] = useState([]);
  const [selectedSeatId, setSelectedSeatId] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [showLayoutMenu, setShowLayoutMenu] = useState(false);
  const [backgroundUrl, setBackgroundUrl] = useState(null);
  const aiFileInput = useRef(null);
  const backgroundFileInput = useRef(null);

  const testingMode = Boolean(config?.testing_mode);
  const shownSeats = editing ? editedSeats : seats;
  const zones = zoneStats(seats, zoneNames);
  const defaultZone = zoneNames[0] ?? 'Default';
  const frame = backend.frameSize;

  const refreshZones = async () => {
    try {
      setZoneNames((await backend.getZones()).map((zone) => zone.zone_name));
    } catch (err) {
      console.error('Error fetching zones:', err);
    }
  };

  useEffect(() => {
    backend.getConfig().then(setConfig).catch((err) => console.error('Error loading config:', err));
  }, [connection]); // again after a reconnect

  // Seats stream in; paused while editing so the draft is not overwritten.
  useEffect(() => {
    if (editing) return undefined;
    return backend.subscribeSeats({
      onSeats: (next) => {
        setSeats(next);
        setLoading(false);
      },
      onStatus: (status) => {
        setConnection(status);
        if (status === 'error') setLoading(false);
      },
    });
  }, [editing]);

  useEffect(() => {
    if (!editing) refreshZones();
  }, [editing, connection]);

  useEffect(() => {
    const check = () =>
      backend.getCameraStatus().then(setCamera).catch(() => setCamera({ connected: false, error: 'Backend unreachable' }));
    check();
    const interval = setInterval(check, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const chooseView = (view) => {
    setViewMode(view);
    try {
      window.localStorage.setItem(VIEW_KEY, view);
    } catch {
      /* the choice lasts for this visit */
    }
  };

  const closeDialogs = () => {
    setSuggestions(null);
    setReport(null);
  };

  // Escape closes whatever is open; V switches between camera and grid.
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, select, textarea, .ob-backdrop, .ob-tour')) return;
      if (e.key === 'Escape') {
        closeDialogs();
        setShowLayoutMenu(false);
        setSelectedSeatId(null);
        setConfirmClear(false);
      } else if (e.key.toLowerCase() === 'v' && !e.ctrlKey && !e.metaKey && !suggestions && !report) {
        chooseView(viewMode === 'camera' ? 'grid' : 'camera');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewMode, suggestions, report]);

  /** Run an action, showing what is happening and any failure. */
  const run = async (label, action) => {
    setBusy(label);
    setError(null);
    try {
      await action();
    } catch (err) {
      console.error(err);
      setError(`${label} failed: ${err.message}`);
    } finally {
      setBusy(null);
    }
  };

  // ---- Layout editor ----
  const startEditing = () => {
    setEditedSeats(structuredClone(seats));
    setEditing(true);
    backend.getBackgroundUrl().then(setBackgroundUrl).catch(() => setBackgroundUrl(null));
  };

  const stopEditing = () => {
    setEditing(false);
    setShowLayoutMenu(false);
    setSelectedSeatId(null);
    setConfirmClear(false);
  };

  const currentZones = () => toZones(editedSeats, zoneNames);

  const publish = () =>
    run('Publishing the layout', async () => {
      await backend.publishSeatingMap(currentZones());
      setSeats(await backend.getSeats());
      stopEditing();
      setToast('Layout published');
    });

  const addBoxes = (boxes, prefix, scaleX = 1, scaleY = 1) => {
    const added = boxes.map((box) =>
      blankSeat(
        {
          x: Math.round(box.x * scaleX),
          y: Math.round(box.y * scaleY),
          width: Math.round(box.width * scaleX),
          height: Math.round(box.height * scaleY),
        },
        defaultZone,
        newSeatId(prefix)
      )
    );
    setEditedSeats((previous) => [...previous, ...added]);
    setToast(`Added ${added.length} detected seat${added.length === 1 ? '' : 's'}`);
  };

  const addSeat = () => {
    const size = Math.round(frame.width * 0.12);
    const box = { x: (frame.width - size) / 2, y: (frame.height - size) / 2, width: size, height: size };
    setEditedSeats((previous) => [...previous, blankSeat(box, defaultZone, newSeatId())]);
  };

  const detectFromCamera = () => run('Seat detection', async () => addBoxes(await backend.autoCalibrate('opencv'), 'Auto'));

  const withFile = (label, action) => async (event) => {
    const input = event.target;
    const file = input.files[0];
    if (!file) return;
    await run(label, () => action(file));
    input.value = '';
  };

  const detectFromImage = withFile('Gemini image analysis', async (file) => {
    const [data] = await Promise.all([backend.detectFromImage(file), backend.uploadBackground(file)]);
    setBackgroundUrl(await backend.getBackgroundUrl());
    addBoxes(data.boxes, 'Gemini', frame.width / data.image_width, frame.height / data.image_height);
  });

  const addBackground = withFile('Background upload', async (file) => {
    await backend.uploadBackground(file);
    setBackgroundUrl(await backend.getBackgroundUrl());
  });

  const removeBackground = () =>
    run('Removing the background', async () => {
      await backend.removeBackground();
      setBackgroundUrl(null);
    });

  // ---- Dashboard actions ----
  const handleSeatClick = (seat) => {
    if (editing) {
      setSelectedSeatId(seat.id === selectedSeatId ? null : seat.id);
    } else if (seat.is_actionable) {
      run('Getting suggestions', async () => setSuggestions(await backend.getSuggestions(seat.zone)));
    }
  };

  const toggleTesting = () =>
    run('Switching testing mode', async () => {
      await backend.updateConfig({ testing_mode: !testingMode });
      setConfig(await backend.getConfig());
    });

  const showReport = () => run('Analysing the venue', async () => setReport(await backend.getAnalyticsInsights()));

  const exportCsv = () => {
    const url = URL.createObjectURL(new Blob([seatsToCsv(seats)], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `crowdview-seats-${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setToast(`Exported ${seats.length} seats`);
  };

  const connectionLabel = { live: IS_DEMO ? 'Demo' : 'Live', connecting: 'Connecting…', error: 'Disconnected' }[connection];

  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="spinner" />
        <p>Loading venue data…</p>
      </div>
    );
  }

  const viewProps = {
    seats: shownSeats,
    onSeatClick: handleSeatClick,
    config,
    isEditingLayout: editing,
    onSeatUpdate: (seat) => setEditedSeats((previous) => previous.map((s) => (s.id === seat.id ? seat : s))),
  };

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h1>CrowdView AI</h1>

        <div className="dashboard-header-actions">
          <div className="ws-status" aria-live="polite">
            <span className={`ws-status-dot ws-status-dot--${connection}`} />
            <span>{connectionLabel}</span>
          </div>

          <div
            className={`ws-status camera-status ${camera.connected ? 'camera-status--on' : 'camera-status--off'}`}
            title={camera.connected ? `Source: ${camera.source}` : camera.error || 'Disconnected'}
          >
            {camera.connected ? <Video size={14} /> : <VideoOff size={14} />}
            <span>{camera.connected ? (IS_DEMO ? 'Recording' : 'Cam Live') : 'Cam Offline'}</span>
          </div>

          <button className="header-btn header-btn--analytics" onClick={showReport} disabled={Boolean(busy)} data-tour="analytics">
            <BarChart3 size={15} />
            Live Analytics
          </button>

          <button className="header-btn header-btn--analytics" onClick={exportCsv} disabled={!seats.length} title="Download the current seat status">
            <Download size={15} />
            Export CSV
          </button>

          <button
            className={`header-btn ${testingMode ? 'header-btn--testing-on' : 'header-btn--testing-off'}`}
            onClick={toggleTesting}
            aria-pressed={testingMode}
            data-tour="testing"
            title={testingMode ? 'Timers are bypassed; seats change instantly' : 'Normal confirmation and grace timers'}
          >
            <Zap size={15} />
            {testingMode ? 'Testing: ON' : 'Testing: OFF'}
          </button>
        </div>
      </header>

      {IS_DEMO && (
        <DemoBar
          showDetections={showDetections}
          onToggleDetections={() => setShowDetections((on) => !on)}
          onRestart={() => {
            stopEditing();
            backend.getConfig().then(setConfig);
            setToast('Demo restarted');
          }}
        />
      )}

      {(error || (!IS_DEMO && connection === 'error')) && (
        <div className="error-banner" role="alert">
          <span>{error ?? 'The backend is not reachable. Start it with: python backend/app.py'}</span>
          {error && (
            <button className="error-banner__dismiss" onClick={() => setError(null)} aria-label="Dismiss error">
              <X size={18} />
            </button>
          )}
        </div>
      )}

      <div className="dashboard-content">
        <aside className="dashboard-sidebar">
          <ZoneStats zones={zones} />
        </aside>

        <main className="dashboard-main" id="main" tabIndex={-1}>
          <SessionOverview zones={zones} />

          <div className="seat-visualization">
            <div className="seat-visualization__header">
              <h2>Seat Map</h2>

              <div className="edit-toolbar">
                <div className="view-toggle" role="group" aria-label="View mode" data-tour="views" title="Press V to switch">
                  {[['camera', 'Live Camera'], ['grid', 'Abstract Grid']].map(([mode, label]) => (
                    <button
                      key={mode}
                      className={`view-toggle__btn view-toggle__btn--${viewMode === mode ? 'active' : 'inactive'}`}
                      onClick={() => chooseView(mode)}
                      aria-pressed={viewMode === mode}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="edit-toolbar__divider" />

                {editing ? (
                  <>
                    <button className="edit-btn edit-btn--gemini" onClick={() => aiFileInput.current?.click()} disabled={IS_DEMO || Boolean(busy)} title={IS_DEMO ? NEEDS_BACKEND : 'Upload a photo and let Gemini find the seats'}>
                      <Sparkles size={13} /> Gemini
                    </button>
                    <button className="edit-btn edit-btn--opencv" onClick={detectFromCamera} disabled={IS_DEMO || Boolean(busy)} title={IS_DEMO ? NEEDS_BACKEND : 'Find seats in the current camera frame'}>
                      <ScanLine size={13} /> OpenCV
                    </button>
                    <button className="edit-btn edit-btn--upload" onClick={() => backgroundFileInput.current?.click()} disabled={IS_DEMO || Boolean(busy)} title={IS_DEMO ? NEEDS_BACKEND : 'Upload a reference image to place seats over'}>
                      <ImagePlus size={13} /> Upload BG
                    </button>
                    {backgroundUrl && (
                      <button className="edit-btn edit-btn--danger" onClick={removeBackground} disabled={Boolean(busy)}>
                        <ImageOff size={13} /> Remove BG
                      </button>
                    )}

                    <div className="edit-toolbar__divider" />

                    <button className="edit-btn edit-btn--add" onClick={addSeat}>
                      <Plus size={13} /> Add Seat
                    </button>
                    {confirmClear ? (
                      <span className="confirm-clear">
                        Clear all {editedSeats.length}?
                        <button className="icon-btn icon-btn--danger" onClick={() => { setEditedSeats([]); setConfirmClear(false); }} title="Confirm"><Check size={14} /></button>
                        <button className="icon-btn" onClick={() => setConfirmClear(false)} title="Cancel"><X size={14} /></button>
                      </span>
                    ) : (
                      <button className="edit-btn edit-btn--danger" onClick={() => setConfirmClear(true)}>
                        <Trash2 size={13} /> Clear All
                      </button>
                    )}

                    <div style={{ position: 'relative' }}>
                      <button className="edit-btn edit-btn--layout" onClick={() => setShowLayoutMenu((open) => !open)} aria-expanded={showLayoutMenu}>
                        Profiles <ChevronDown size={13} />
                      </button>
                      {showLayoutMenu && (
                        <LayoutMenu
                          currentZones={currentZones}
                          onLoad={setEditedSeats}
                          onNotice={setToast}
                          onError={setError}
                          onClose={() => setShowLayoutMenu(false)}
                        />
                      )}
                    </div>

                    <button className="edit-btn edit-btn--save" onClick={publish} disabled={Boolean(busy)}>
                      <Save size={13} /> Publish
                    </button>
                    <button className="edit-btn edit-btn--cancel" onClick={stopEditing}>
                      <X size={13} /> Cancel
                    </button>
                  </>
                ) : (
                  <button className="edit-btn edit-btn--layout" onClick={startEditing} data-tour="edit">
                    Edit Layout
                  </button>
                )}
              </div>
            </div>

            <input type="file" ref={aiFileInput} hidden accept="image/jpeg,image/png,image/webp" onChange={detectFromImage} />
            <input type="file" ref={backgroundFileInput} hidden accept="image/jpeg,image/png,image/webp" onChange={addBackground} />

            <div className="legend" role="list" aria-label="Seat status legend">
              {[['empty', 'Empty'], ['occupied', 'Occupied'], ['actionable', 'Actionable: click for suggestions']].map(([key, label]) => (
                <div key={key} className="legend-item" role="listitem">
                  <div className="legend-color" style={{ backgroundColor: `var(--color-${key})` }} aria-hidden="true" />
                  <span>{label}</span>
                </div>
              ))}
            </div>

            <div data-tour="seatmap">
              {viewMode === 'camera' ? (
                <CameraOverlay
                  {...viewProps}
                  onSeatDelete={(id) => setEditedSeats((previous) => previous.filter((s) => s.id !== id))}
                  backgroundImageUrl={backgroundUrl}
                  zones={zones}
                  selectedSeatId={selectedSeatId}
                  setSelectedSeatId={setSelectedSeatId}
                  feed={IS_DEMO ? <DemoFeed showDetections={showDetections} /> : null}
                />
              ) : (
                <SeatGrid {...viewProps} />
              )}
            </div>
          </div>
        </main>
      </div>

      <div className="toast-region" role="status">
        {(busy || toast) && <div className="toast">{busy ? `${busy}…` : toast}</div>}
      </div>

      {suggestions && (
        <Modal title={`Suggestions for ${suggestions.zone_name}`} label="Zone suggestions" onClose={closeDialogs}>
          <div className="suggestion-stats">
            {suggestions.empty_percentage.toFixed(1)}% empty
            {suggestions.empty_duration_minutes >= 0.1 && `, for ${suggestions.empty_duration_minutes.toFixed(1)} minutes`}
          </div>
          <ul className="suggestions-list">
            {suggestions.suggestions.map((suggestion, index) => {
              const tag = suggestion.match(/\[(Energy|Venue)\]/i)?.[1];
              return (
                <li key={index}>
                  {tag && <span className={`suggestion-tag suggestion-tag--${tag.toLowerCase()}`}>{tag}</span>}
                  {suggestion.replace(/^\d+\.\s*/, '').replace(/\[(Energy|Venue)\]\s*/i, '')}
                </li>
              );
            })}
          </ul>
          {IS_DEMO && <p className="analytics-footer">Sample suggestions written for this demo. The local app asks Gemini.</p>}
        </Modal>
      )}

      {report && (
        <Modal
          title="Live Event Analytics"
          label="Live event analytics"
          icon={<BarChart3 size={20} style={{ color: 'var(--color-primary)', flexShrink: 0 }} aria-hidden="true" />}
          onClose={closeDialogs}
        >
          {report.snapshot_count > 0 && (
            <div className="analytics-badge">
              Based on {report.snapshot_count} snapshot{report.snapshot_count !== 1 && 's'} this session
            </div>
          )}
          <div className="analytics-insight">{report.insight}</div>
          <div className="analytics-footer">
            Generated at {report.generated_at} ·{' '}
            {report.model ? `Powered by ${report.model}` : 'Demo summary built from live counts, not AI'}
          </div>
        </Modal>
      )}
    </div>
  );
};

export default Dashboard;
