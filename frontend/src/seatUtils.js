// Pure helpers shared by the dashboard, the two seat views and the demo.

/** Time left before an unoccupied-but-held seat turns empty, e.g. "-19m" or "-4s". */
export function graceCountdown(seat, graceMinutes, now = Date.now()) {
  if (!seat.vacancy_timer_start || seat.status !== 'Occupied') return null;
  const left = graceMinutes * 60 - (now - new Date(seat.vacancy_timer_start).getTime()) / 1000;
  if (left <= 0) return null;
  return left >= 60 ? `-${Math.round(left / 60)}m` : `-${Math.ceil(left)}s`;
}

export function isDetecting(seat, threshold) {
  return seat.status === 'Empty' && seat.overlap_percentage >= threshold;
}

export function seatTooltip(seat, { threshold, graceMinutes, confirmSeconds }, now = Date.now()) {
  const lines = [
    `Seat: ${seat.id}`,
    `Status: ${seat.status}`,
    `Zone: ${seat.zone}`,
    `Overlap: ${((seat.overlap_percentage ?? 0) * 100).toFixed(0)}%`,
  ];
  if (isDetecting(seat, threshold)) lines.push(`Confirming occupancy (needs ${confirmSeconds}s)`);
  const countdown = graceCountdown(seat, graceMinutes, now);
  if (countdown) lines.push(`Grace period, vacant in ${countdown.slice(1)}`);
  if (seat.is_actionable && seat.last_empty_time) {
    const minutes = Math.floor((now - new Date(seat.last_empty_time).getTime()) / 60000);
    if (minutes >= 1) lines.push(`Empty for ${minutes} min`);
    lines.push('Click for suggestions');
  }
  return lines.join('\n');
}

/** Seats grouped into the shape the backend stores. Zones with no seats are kept. */
export function toZones(seats, zoneNames = []) {
  const zones = new Map(zoneNames.map((name) => [name, []]));
  for (const seat of seats) {
    if (!zones.has(seat.zone)) zones.set(seat.zone, []);
    zones.get(seat.zone).push({
      id: seat.id,
      x: Math.round(seat.x),
      y: Math.round(seat.y),
      width: Math.round(seat.width),
      height: Math.round(seat.height),
    });
  }
  return [...zones].map(([name, list]) => ({ name, seats: list }));
}

export function blankSeat(box, zone, id) {
  return {
    id,
    zone,
    x: box.x,
    y: box.y,
    width: box.width,
    height: box.height,
    status: 'Empty',
    is_actionable: false,
    overlap_percentage: 0,
  };
}

export function newSeatId(prefix = 'Seat') {
  return `${prefix}-${crypto.randomUUID().slice(0, 6)}`;
}

/** Per-zone counts from the live seat list, so the numbers never lag behind the map. */
export function zoneStats(seats, zoneNames = []) {
  return toZones(seats, zoneNames).map(({ name }) => {
    const list = seats.filter((seat) => seat.zone === name);
    const occupied = list.filter((seat) => seat.status === 'Occupied').length;
    return {
      zone_name: name,
      total_seats: list.length,
      occupied_seats: occupied,
      empty_seats: list.length - occupied,
      actionable_seats: list.filter((seat) => seat.is_actionable).length,
      empty_percentage: list.length ? ((list.length - occupied) / list.length) * 100 : 0,
    };
  });
}

export function seatsToCsv(seats, at = new Date()) {
  const quote = (value) => {
    let text = String(value);
    if (/^[=+\-@]/.test(text)) text = `'${text}`; // stop spreadsheets running a seat name as a formula
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  const header = ['exported_at', 'seat_id', 'zone', 'status', 'actionable', 'overlap_percent'];
  const rows = seats.map((seat) => [
    at.toISOString(),
    seat.id,
    seat.zone,
    seat.status,
    seat.is_actionable ? 'yes' : 'no',
    Math.round((seat.overlap_percentage ?? 0) * 100),
  ]);
  return [header, ...rows].map((row) => row.map(quote).join(',')).join('\n');
}
