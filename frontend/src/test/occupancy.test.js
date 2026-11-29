import { describe, expect, it } from 'vitest';
import { boxesAt, overlapFraction, stepSeat } from '../demo/engine';
import { graceCountdown, seatsToCsv, toZones, zoneStats } from '../seatUtils';

const seat = { id: 'A', zone: 'VIP', x: 0, y: 0, width: 100, height: 100, status: 'Empty', overlap_percentage: 0 };
const rules = { threshold: 0.6, confirmSeconds: 3, graceSeconds: 5, actionableSeconds: 4, testing: false };
const at = (seconds) => 1_700_000_000_000 + seconds * 1000;

describe('overlap', () => {
  it('adds up the boxes and caps at the whole seat', () => {
    expect(overlapFraction(seat, [[0, 0, 50, 100]])).toBe(0.5);
    expect(overlapFraction(seat, [[0, 0, 100, 100], [0, 0, 100, 100]])).toBe(1);
    expect(overlapFraction(seat, [[200, 200, 300, 300]])).toBe(0);
  });
});

describe('temporal rules (same as backend/vision_engine.py)', () => {
  it('needs sustained cover before a seat counts as occupied', () => {
    let s = stepSeat(seat, 0.9, at(0), rules);
    s = stepSeat(s, 0.9, at(2), rules);
    expect(s.status).toBe('Empty');
    s = stepSeat(s, 0.9, at(3), rules);
    expect(s.status).toBe('Occupied');
  });

  it('restarts the confirmation when the person only passes by', () => {
    let s = stepSeat(seat, 0.9, at(0), rules);
    s = stepSeat(s, 0, at(1), rules);
    s = stepSeat(s, 0.9, at(3), rules);
    expect(s.status).toBe('Empty');
  });

  it('holds the seat through the grace period, then flags it', () => {
    let s = stepSeat(seat, 1, at(0), { ...rules, testing: true });
    s = stepSeat(s, 0, at(1), rules);
    expect(s.status).toBe('Occupied');
    expect(s.vacancy_timer_start).not.toBeNull();
    s = stepSeat(s, 0, at(6), rules);
    expect(s.status).toBe('Empty');
    expect(s.is_actionable).toBe(false);
    s = stepSeat(s, 0, at(10), rules);
    expect(s.is_actionable).toBe(true);
  });

  it('testing mode changes everything at once', () => {
    const s = stepSeat(seat, 0, at(0), { ...rules, testing: true });
    expect(s.is_actionable).toBe(true);
    expect(stepSeat(s, 1, at(0), { ...rules, testing: true }).status).toBe('Occupied');
  });

  it('holds the last sample after the recording ends', () => {
    const recording = { step: 0.5, frames: [[1], [2]] };
    expect(boxesAt(recording, 0)).toEqual([1]);
    expect(boxesAt(recording, 60)).toEqual([2]);
  });
});

describe('seat helpers', () => {
  const seats = [
    { ...seat, x: 1.4, status: 'Occupied' },
    { ...seat, id: 'B', is_actionable: true },
  ];

  it('rounds positions and keeps empty zones', () => {
    const zones = toZones(seats, ['VIP', 'Standard']);
    expect(zones.map((z) => [z.name, z.seats.length])).toEqual([['VIP', 2], ['Standard', 0]]);
    expect(zones[0].seats[0].x).toBe(1);
  });

  it('counts each zone', () => {
    expect(zoneStats(seats, ['VIP'])[0]).toMatchObject({
      total_seats: 2, occupied_seats: 1, empty_seats: 1, actionable_seats: 1, empty_percentage: 50,
    });
  });

  it('exports CSV without letting a seat name act as a formula', () => {
    const csv = seatsToCsv([{ ...seat, id: '=1+1', zone: 'a,b' }], new Date('2026-01-01T00:00:00Z'));
    expect(csv.split('\n')[1]).toBe(`2026-01-01T00:00:00.000Z,'=1+1,"a,b",Empty,no,0`);
  });

  it('shows the grace countdown in seconds when under a minute', () => {
    const held = { status: 'Occupied', vacancy_timer_start: new Date(at(0)).toISOString() };
    expect(graceCountdown(held, 20, at(0))).toBe('-20m');
    expect(graceCountdown(held, 0.5, at(26))).toBe('-4s');
    expect(graceCountdown(held, 0.5, at(31))).toBeNull();
  });
});
