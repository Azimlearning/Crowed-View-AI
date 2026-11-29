// Which part of the first-run flow this browser still needs: "intro", "tour" or "done".
// Shown on the public demo only, which has no sign-in, so there is one id per browser.
const INTRO_KEY = 'crowdview.intro.seen';
const TOUR_KEY = 'crowdview.tour.seen';
const subscribers = new Set();
const memory = new Set(); // survives blocked storage, for this visit

const keyFor = (base, id) => `${base}.${id}`;
const publish = () => subscribers.forEach((notify) => notify());

function seen(base, id) {
  const key = keyFor(base, id);
  if (memory.has(key)) return true;
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function mark(base, id) {
  const key = keyFor(base, id);
  memory.add(key);
  try {
    window.localStorage.setItem(key, '1');
  } catch {
    /* the memory mark covers this visit */
  }
  publish();
}

export function stageFor(id) {
  if (!seen(INTRO_KEY, id)) return 'intro';
  return seen(TOUR_KEY, id) ? 'done' : 'tour';
}

export const markIntroSeen = (id) => mark(INTRO_KEY, id);
export const markTourSeen = (id) => mark(TOUR_KEY, id);

export function replayIntro(id = 'visitor') {
  for (const base of [INTRO_KEY, TOUR_KEY]) {
    memory.delete(keyFor(base, id));
    try {
      window.localStorage.removeItem(keyFor(base, id));
    } catch {
      /* nothing stored */
    }
  }
  publish();
}

export function subscribeToIntro(notify) {
  subscribers.add(notify);
  window.addEventListener('storage', notify); // another tab replaying
  return () => {
    subscribers.delete(notify);
    window.removeEventListener('storage', notify);
  };
}

/** A reload drops the in-memory copy. */
export const forgetForTests = () => memory.clear();
