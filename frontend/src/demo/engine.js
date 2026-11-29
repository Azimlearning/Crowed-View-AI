// A browser port of the occupancy rules in backend/vision_engine.py.
// Detections are precomputed; everything decided from them happens here.

export function overlapFraction(seat, boxes) {
  const area = seat.width * seat.height;
  if (area <= 0) return 0;
  let covered = 0;
  for (const [x1, y1, x2, y2] of boxes) {
    const w = Math.min(seat.x + seat.width, x2) - Math.max(seat.x, x1);
    const h = Math.min(seat.y + seat.height, y2) - Math.max(seat.y, y1);
    if (w > 0 && h > 0) covered += w * h;
  }
  return Math.min(covered / area, 1);
}

/**
 * Advance one seat by one observation.
 * rules: { threshold, confirmSeconds, graceSeconds, actionableSeconds, testing }
 */
export function stepSeat(seat, overlap, now, rules) {
  const next = { ...seat, overlap_percentage: overlap };
  const covered = overlap >= rules.threshold;
  const stamp = new Date(now).toISOString();

  if (next.status === 'Empty') {
    if (!covered) {
      next.coveredSince = null;
    } else {
      next.coveredSince ??= now;
      if (rules.testing || (now - next.coveredSince) / 1000 >= rules.confirmSeconds) {
        next.status = 'Occupied';
        next.coveredSince = null;
        next.last_empty_time = null;
        next.vacancy_timer_start = null;
      }
    }
  } else if (covered) {
    next.vacancy_timer_start = null;
  } else {
    next.vacancy_timer_start ??= stamp;
    if (rules.testing || (now - Date.parse(next.vacancy_timer_start)) / 1000 >= rules.graceSeconds) {
      next.status = 'Empty';
      next.last_empty_time = stamp;
      next.vacancy_timer_start = null;
    }
  }

  if (next.status === 'Empty') {
    next.last_empty_time ??= stamp;
    const threshold = rules.testing ? 0 : rules.actionableSeconds;
    next.is_actionable = (now - Date.parse(next.last_empty_time)) / 1000 >= threshold;
  } else {
    next.is_actionable = false;
  }
  return next;
}

/** Person boxes at a given moment. Past the end of the recording, the last sample holds. */
export function boxesAt(recording, seconds) {
  const index = Math.min(Math.floor(seconds / recording.step), recording.frames.length - 1);
  return recording.frames[Math.max(index, 0)] ?? [];
}
