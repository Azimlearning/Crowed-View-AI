import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { demoBackend } from '../demo/demoBackend';

// The real precomputed detections, so a change to the seats or rules that breaks the
// story the demo tells (occupied, then left, then actionable) fails here.
const recording = JSON.parse(readFileSync(join(process.cwd(), 'public', 'demo', 'detections.json'), 'utf-8'));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => recording }));
  demoBackend.reset();
});

afterEach(() => {
  demoBackend.reset();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const statuses = async () =>
  Object.fromEntries((await demoBackend.getSeats()).map((s) => [s.id, s.is_actionable ? 'actionable' : s.status]));

const advance = (seconds) => vi.advanceTimersByTimeAsync(seconds * 1000);

describe('demo replay', () => {
  it('marks the three people as occupied and leaves the other table empty', async () => {
    await demoBackend.getSeats();
    await advance(12);
    const now = await statuses();
    expect([now.V1, now.V2, now.V3]).toEqual(['Occupied', 'Occupied', 'Occupied']);
    expect([now.V4, now.S1, now.S2, now.S3, now.S4]).toEqual(Array(5).fill('actionable'));
  });

  it('flags the seats as actionable once everyone has left', async () => {
    await demoBackend.getSeats();
    await advance(demoBackend.videoDuration() + 9.5);
    const now = await statuses();
    expect(now.V2).toBe('actionable');
    expect(now.V3).toBe('actionable');
  });

  it('suggests for a zone and builds an honest summary', async () => {
    await demoBackend.getSeats();
    await advance(12);
    expect((await demoBackend.getSuggestions('Standard')).suggestions).toHaveLength(3);
    const report = await demoBackend.getAnalyticsInsights();
    expect(report.model).toBeNull();
    expect(report.insight).toContain('Standard: 0 of 4 seats occupied');
  });

  it('publishes an edited layout and manages profiles', async () => {
    await demoBackend.getSeats();
    await demoBackend.publishSeatingMap([{ name: 'VIP', seats: [{ id: 'X', x: 0, y: 0, width: 10, height: 10 }] }]);
    expect((await demoBackend.getSeats()).map((s) => s.id)).toEqual(['X']);
    await demoBackend.saveLayout('mine', []);
    await demoBackend.renameLayout('mine', 'ours');
    expect(await demoBackend.listLayouts()).toContain('ours');
    await demoBackend.deleteLayout('ours');
    await expect(demoBackend.loadLayout('ours')).rejects.toThrow('not found');
  });
});
