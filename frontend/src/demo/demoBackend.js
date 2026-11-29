// Stands in for the FastAPI backend on the public demo. Same interface as liveBackend.js.
import { boxesAt, overlapFraction, stepSeat } from './engine';
import { DEMO_SEATS, DEMO_ZONES, DEMO_LAYOUTS, DEMO_SUGGESTIONS, DEMO_FRAME } from './demoData';
import { blankSeat, toZones, zoneStats } from '../seatUtils';

const VIDEO_URL = '/demo/venue.mp4';
const POSTER_URL = '/demo/poster.jpg';
const HOLD_SECONDS = 10; // freeze on the last frame so emptied seats can be seen before the loop
const TICK_MS = 500;

const initialConfig = () => ({
  occupancy_overlap_threshold: 0.4,
  occupancy_confirmation_seconds: 2,
  vacancy_grace_period_minutes: 4 / 60,
  testing_mode: false,
  detection_interval_seconds: TICK_MS / 1000,
});

const zoneNames = DEMO_ZONES.map((zone) => zone.name);
const seatsFrom = (zones) =>
  zones.flatMap((zone) => zone.seats.map((seat) => blankSeat(seat, zone.name, seat.id)));

let config = initialConfig();
let seats = seatsFrom(DEMO_SEATS);
let layouts = structuredClone(DEMO_LAYOUTS);
let recording = null;
let startedAt = 0;
let timer = null;
const listeners = new Set();

/** Seconds into the current loop, including the hold at the end. */
function position(now = Date.now()) {
  if (!recording) return 0;
  return ((now - startedAt) / 1000) % (recording.duration + HOLD_SECONDS);
}

function tick(now = Date.now()) {
  const boxes = boxesAt(recording, position(now));
  seats = seats.map((seat) =>
    stepSeat(seat, overlapFraction(seat, boxes), now, {
      threshold: config.occupancy_overlap_threshold,
      confirmSeconds: config.occupancy_confirmation_seconds,
      graceSeconds: config.vacancy_grace_period_minutes * 60,
      actionableSeconds: DEMO_ZONES.find((zone) => zone.name === seat.zone)?.actionableSeconds ?? 6,
      testing: config.testing_mode,
    })
  );
  listeners.forEach((notify) => notify(seats));
}

let ready = null;
function start() {
  ready ??= fetch('/demo/detections.json')
    .then((response) => {
      if (!response.ok) throw new Error('Could not load the demo recording');
      return response.json();
    })
    .then((data) => {
      recording = data;
      startedAt = Date.now();
      tick();
      timer = setInterval(tick, TICK_MS);
    })
    .catch((error) => {
      ready = null;
      throw error;
    });
  return ready;
}

const copy = (value) => structuredClone(value);
const occupancy = () => zoneStats(seats, zoneNames);

function requireLayout(name) {
  if (!layouts[name]) throw new Error(`Layout '${name}' not found`);
  return layouts[name];
}

export const demoBackend = {
  frameSize: DEMO_FRAME,
  videoUrl: VIDEO_URL,
  posterUrl: POSTER_URL,
  position,
  videoDuration: () => recording?.duration ?? 0,
  currentBoxes: () => (recording ? boxesAt(recording, position()) : []),

  restart() {
    config = { ...config, testing_mode: false };
    seats = seatsFrom(toZones(seats, zoneNames));
    startedAt = Date.now();
    if (recording) tick();
  },

  /** Back to a clean slate, for tests. */
  reset() {
    clearInterval(timer);
    listeners.clear();
    config = initialConfig();
    seats = seatsFrom(DEMO_SEATS);
    layouts = structuredClone(DEMO_LAYOUTS);
    recording = null;
    ready = null;
  },

  async getSeats() {
    await start();
    return copy(seats);
  },
  getZones: async () => occupancy(),
  getConfig: async () => ({ ...config }),
  async updateConfig(update) {
    config = { ...config, ...update };
    if (recording) tick();
    return { current_config: { ...config } };
  },
  getCameraStatus: async () => ({ connected: true, source: 'recording', error: null }),

  async getSuggestions(zoneName) {
    const zone = occupancy().find((z) => z.zone_name === zoneName);
    if (!zone) throw new Error(`Zone '${zoneName}' not found`);
    const emptySince = seats
      .filter((s) => s.zone === zoneName && s.is_actionable && s.last_empty_time)
      .map((s) => (Date.now() - Date.parse(s.last_empty_time)) / 60000);
    return {
      zone_name: zoneName,
      suggestions: DEMO_SUGGESTIONS[zoneName] ?? DEMO_SUGGESTIONS.default,
      empty_percentage: zone.empty_percentage,
      empty_duration_minutes: emptySince.reduce((a, b) => a + b, 0) / (emptySince.length || 1),
    };
  },

  async getAnalyticsInsights() {
    const zones = occupancy().filter((z) => z.total_seats > 0);
    const lines = zones.map(
      (z) => `${z.zone_name}: ${z.occupied_seats} of ${z.total_seats} seats occupied, ${z.actionable_seats} actionable.`
    );
    const quietest = [...zones].sort((a, b) => b.empty_percentage - a.empty_percentage)[0];
    if (quietest) {
      lines.push(
        '',
        `Needs attention: ${quietest.zone_name} is ${quietest.empty_percentage.toFixed(0)}% empty. ` +
          'Consider seating new arrivals there or dimming that side of the venue.'
      );
    }
    return {
      insight: lines.join('\n') || 'No seats are mapped yet.',
      snapshot_count: 0,
      generated_at: new Date().toISOString().slice(0, 19),
      model: null,
    };
  },

  subscribeSeats({ onSeats, onStatus }) {
    let active = true;
    const notify = (next) => active && onSeats(copy(next));
    onStatus('connecting');
    start()
      .then(() => {
        if (!active) return;
        onStatus('live');
        listeners.add(notify);
        notify(seats);
      })
      .catch(() => active && onStatus('error'));
    return () => {
      active = false;
      listeners.delete(notify);
    };
  },

  listLayouts: async () => Object.keys(layouts).sort(),
  loadLayout: async (name) => ({ name, zones: copy(requireLayout(name)) }),
  async saveLayout(name, zones) {
    layouts[name] = copy(zones);
  },
  async renameLayout(name, newName) {
    if (layouts[newName]) throw new Error(`Layout '${newName}' already exists`);
    layouts[newName] = requireLayout(name);
    delete layouts[name];
  },
  async deleteLayout(name) {
    requireLayout(name);
    delete layouts[name];
  },
  async publishSeatingMap(zones) {
    seats = seatsFrom(zones);
    if (recording) tick();
  },

  getBackgroundUrl: async () => null,
};
