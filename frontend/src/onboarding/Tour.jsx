import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { handleDialogKeys } from './focusLoop';

export const STOPS = [
  { target: 'seatmap', title: 'The live seat map', text: 'Each box is a seat: grey is empty, red is occupied, orange needs your attention.' },
  { target: 'views', title: 'Two ways to look', text: 'Switch between the camera picture and a plain floor view.' },
  { target: 'overview', title: 'The room in one bar', text: 'How much of the venue is occupied, empty or actionable right now.' },
  { target: 'zones', title: 'Zone by zone', text: 'The same numbers for each zone, so you know where to look first.' },
  { target: 'analytics', title: 'A short report', text: 'Ask for a summary of the room and the zone that needs you most.' },
  { target: 'testing', title: 'Skip the waiting', text: 'Testing mode makes every seat change instantly.' },
  { target: 'edit', title: 'Map your own seats', text: 'Drag, resize, add or delete seats, then publish the layout.' },
  { target: 'demobar', title: 'Replay any time', text: 'Restart the recording or show this introduction again from here.' },
];

/** The marked control that is actually on screen (some are drawn once per layout). */
function find(target) {
  for (const el of document.querySelectorAll(`[data-tour="${target}"]`)) {
    const box = el.getBoundingClientRect();
    if (box.width > 0 && box.height > 0) return el;
  }
  return null;
}

const PAD = 6;
const MARGIN = 16;

const Tour = ({ onDone }) => {
  // The page behind may still be loading, so the stops are collected once it has drawn.
  const [stops, setStops] = useState(null);
  const [index, setIndex] = useState(0);
  const [box, setBox] = useState(null);
  const [bubbleSize, setBubbleSize] = useState({ width: 300, height: 170 });
  const bubble = useRef(null);
  const next = useRef(null);
  const stop = stops?.[index];

  useEffect(() => {
    let tries = 0;
    let timer;
    const collect = () => {
      const present = STOPS.filter((s) => find(s.target));
      if (present.length && (find('seatmap') || tries >= 20)) setStops(present);
      else if (tries++ < 40) timer = setTimeout(collect, 100);
      else onDone();
    };
    collect();
    return () => clearTimeout(timer);
  }, []); // once, on mount

  useLayoutEffect(() => {
    if (!stop) return undefined;
    const measure = () => {
      const rect = find(stop.target)?.getBoundingClientRect();
      if (!rect) return;
      setBox((previous) =>
        previous && ['top', 'left', 'width', 'height'].every((k) => previous[k] === rect[k])
          ? previous
          : { top: rect.top, left: rect.left, width: rect.width, height: rect.height }
      );
    };
    find(stop.target)?.scrollIntoView?.({ block: 'center', inline: 'nearest' });
    measure();
    const timer = setInterval(measure, 200); // live content moves the controls around
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      clearInterval(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [stop]);

  useLayoutEffect(() => {
    const rect = bubble.current?.getBoundingClientRect();
    if (rect?.height && (rect.height !== bubbleSize.height || rect.width !== bubbleSize.width)) {
      setBubbleSize({ width: rect.width, height: rect.height });
    }
  });

  useEffect(() => next.current?.focus(), [stop, Boolean(box)]);

  if (!stop || !box) return null;

  // Below the control if it fits, else above, else pinned to the foot of the window.
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  const clamp = (value, max) => Math.min(Math.max(value, MARGIN), Math.max(MARGIN, max));
  const below = box.top + box.height + PAD + 12;
  const above = box.top - PAD - 12 - bubbleSize.height;
  const top = below + bubbleSize.height <= viewport.height - MARGIN ? below
    : above >= MARGIN ? above
    : viewport.height - bubbleSize.height - MARGIN;
  const left = clamp(box.left + box.width / 2 - bubbleSize.width / 2, viewport.width - bubbleSize.width - MARGIN);
  const last = index === stops.length - 1;

  return (
    <div className="ob-tour">
      <div
        className="ob-spotlight"
        data-testid="spotlight"
        style={{ top: box.top - PAD, left: box.left - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 }}
      />
      <div
        ref={bubble}
        className="ob-bubble"
        style={{ top, left }}
        role="dialog"
        aria-modal="true"
        aria-label="Tour of CrowdView AI"
        aria-describedby="ob-bubble-text"
        onKeyDown={(e) => handleDialogKeys(e, bubble.current, onDone)}
      >
        <p className="ob-step">{index + 1} of {stops.length}</p>
        <h3 className="ob-bubble-title">{stop.title}</h3>
        <p id="ob-bubble-text" className="ob-bubble-text">{stop.text}</p>
        <div className="ob-actions">
          <button type="button" className="ob-link" onClick={onDone}>Skip tour</button>
          <span className="ob-spacer" />
          {index > 0 && <button type="button" className="ob-btn" onClick={() => setIndex(index - 1)}>Back</button>}
          <button ref={next} type="button" className="ob-btn ob-btn--primary" onClick={() => (last ? onDone() : setIndex(index + 1))}>
            {last ? 'Done' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Tour;
