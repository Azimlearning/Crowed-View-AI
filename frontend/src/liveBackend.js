// Talks to the FastAPI backend. URLs are relative, so the Vite proxy handles them in
// development and preview. Set VITE_API_URL if the built files are served elsewhere.
const BASE = import.meta.env.VITE_API_URL ?? '';

export const frameSize = { width: 640, height: 480 };

async function request(path, { json, timeout = 15000, ...options } = {}) {
  let response;
  try {
    response = await fetch(`${BASE}${path}`, {
      ...options,
      signal: AbortSignal.timeout(timeout),
      ...(json !== undefined && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(json),
      }),
    });
  } catch {
    throw new Error('Could not reach the backend. Is it running on port 8000?');
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || `Server error ${response.status}`);
  }
  return response.json();
}

const AI = { timeout: 60000 };
const layoutPath = (name) => `/api/layouts/${encodeURIComponent(name)}`;
const form = (file) => {
  const data = new FormData();
  data.append('file', file);
  return data;
};

export const getSeats = async () => (await request('/api/seats')).seats;
export const getZones = () => request('/api/zones');
export const getConfig = () => request('/api/config');
export const updateConfig = (update) => request('/api/config', { method: 'POST', json: update });
export const getSuggestions = (zone) => request('/api/suggestions', { method: 'POST', json: { zone_name: zone }, ...AI });
export const getAnalyticsInsights = () => request('/api/analytics/insights', { method: 'POST', ...AI });
export const getCameraStatus = () => request('/api/rtsp-status', { timeout: 4000 });

export const listLayouts = async () => (await request('/api/layouts')).layouts ?? [];
export const loadLayout = (name) => request(`/api/layouts/load/${encodeURIComponent(name)}`);
export const saveLayout = (name, zones) => request('/api/layouts/save', { method: 'POST', json: { name, zones } });
export const renameLayout = (name, newName) =>
  request(`${layoutPath(name)}/rename`, { method: 'PATCH', json: { new_name: newName } });
export const deleteLayout = (name) => request(layoutPath(name), { method: 'DELETE' });
export const publishSeatingMap = (zones) => request('/api/seating-map', { method: 'POST', json: { zones } });

export const autoCalibrate = async (strategy) =>
  (await request(`/api/auto-calibrate?strategy=${strategy}`, { method: 'POST', ...AI })).boxes;
export const detectFromImage = (file) => request('/api/upload-layout-image', { method: 'POST', body: form(file), ...AI });
export const uploadBackground = (file) => request('/api/upload-background', { method: 'POST', body: form(file) });
export const removeBackground = () => request('/api/background', { method: 'DELETE' });
export const getBackgroundUrl = async () => {
  const url = `${BASE}/api/background-image`;
  const response = await fetch(url, { method: 'HEAD' }).catch(() => null);
  return response?.ok ? `${url}?t=${Date.now()}` : null;
};

export const cameraStreamUrl = () => `${BASE}/api/camera-stream?t=${Date.now()}`;

/** Live seat updates over a WebSocket that reconnects. Returns an unsubscribe function. */
export function subscribeSeats({ onSeats, onStatus }) {
  let socket;
  let timer;
  let closed = false;

  const connect = () => {
    onStatus('connecting');
    socket = new WebSocket(`${(BASE || window.location.origin).replace(/^http/, 'ws')}/ws/seats`);
    socket.onopen = () => !closed && onStatus('live');
    socket.onmessage = (event) => {
      if (closed) return;
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'seats_update' && Array.isArray(message.seats)) onSeats(message.seats);
      } catch (error) {
        console.warn('WebSocket parse error:', error);
      }
    };
    socket.onerror = () => !closed && onStatus('error');
    socket.onclose = () => {
      if (closed) return;
      onStatus('error');
      timer = setTimeout(connect, 3000);
    };
  };
  connect();

  return () => {
    closed = true;
    clearTimeout(timer);
    socket?.close();
  };
}
