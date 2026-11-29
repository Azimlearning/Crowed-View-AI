import React, { useEffect, useRef, useState } from 'react';
import { handleDialogKeys } from './focusLoop';

const Chair = ({ x, y, tone, delay }) => (
  <rect
    x={x}
    y={y}
    width="34"
    height="40"
    rx="7"
    className="intro-pop"
    style={{ fill: `var(${tone})`, animationDelay: `${delay}s` }}
  />
);

const Frame = ({ children }) => (
  <svg viewBox="0 0 240 190" className="intro-art" aria-hidden="true">
    <rect x="8" y="8" width="224" height="174" rx="14" fill="var(--bg-surface)" />
    {children}
  </svg>
);

const Spotting = () => (
  <Frame>
    <Chair x={40} y={42} tone="--color-occupied" delay={0.3} />
    <Chair x={86} y={42} tone="--color-empty" delay={0.45} />
    <Chair x={132} y={42} tone="--color-occupied" delay={0.6} />
    <Chair x={40} y={108} tone="--color-empty" delay={0.75} />
    <Chair x={86} y={108} tone="--color-occupied" delay={0.9} />
    <Chair x={132} y={108} tone="--color-empty" delay={1.05} />
    <path
      d="M24 30 H182 V162 H24 Z"
      pathLength={1}
      className="intro-draw"
      fill="none"
      stroke="var(--color-primary)"
      strokeWidth="3"
      strokeLinecap="round"
    />
    <circle cx="206" cy="40" r="9" className="intro-pop" style={{ fill: 'var(--color-live)', animationDelay: '1.2s' }} />
  </Frame>
);

const Deciding = () => (
  <Frame>
    <Chair x={34} y={34} tone="--color-actionable" delay={0.2} />
    <path d="M52 78 C 52 120, 90 112, 112 112" pathLength={1} className="intro-draw" fill="none" stroke="var(--color-primary)" strokeWidth="3" strokeLinecap="round" />
    {[0, 1, 2].map((row) => (
      <g key={row} className="intro-rise" style={{ animationDelay: `${0.9 + row * 0.2}s` }}>
        <rect x="112" y={92 + row * 24} width="106" height="17" rx="5" fill="var(--color-primary-light)" />
        <rect x="118" y={98 + row * 24} width={74 - row * 14} height="5" rx="2.5" fill="var(--color-primary)" />
      </g>
    ))}
  </Frame>
);

const Honest = () => (
  <Frame>
    <g className="ob-float">
      <path d="M120 34 L172 52 V92 C172 126 148 148 120 158 C92 148 68 126 68 92 V52 Z" fill="var(--color-primary-light)" />
      <path d="M120 34 L172 52 V92 C172 126 148 148 120 158 C92 148 68 126 68 92 V52 Z" pathLength={1} className="intro-draw" fill="none" stroke="var(--color-primary)" strokeWidth="3" strokeLinejoin="round" />
      <path d="M96 96 L114 114 L146 78" pathLength={1} className="intro-draw" style={{ animationDelay: '0.9s' }} fill="none" stroke="var(--color-live)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  </Frame>
);

export const SLIDES = [
  {
    title: 'See which seats are taken',
    text: 'CrowdView watches a venue camera and marks every mapped seat as empty or occupied. You read the room at a glance instead of walking it.',
    picture: <Spotting />,
  },
  {
    title: 'Act on the seats that stay empty',
    text: 'A seat left empty too long turns orange. Click it to get energy and venue suggestions, and decide for yourself what to do.',
    picture: <Deciding />,
  },
  {
    title: 'What is real in this demo',
    text: 'The footage is recorded, with faces blurred, and its person detections were computed beforehand. Timers are sped up. Suggestions are written samples, not live AI.',
    picture: <Honest />,
  },
];

const Intro = ({ onTour, onSkip }) => {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState('next');
  const panel = useRef(null);
  const slide = SLIDES[index];
  const last = index === SLIDES.length - 1;

  useEffect(() => panel.current?.focus(), [index]);

  const go = (to) => {
    setDirection(to > index ? 'next' : 'back');
    setIndex(to);
  };

  return (
    <div className="ob-backdrop">
      <div
        ref={panel}
        className="ob-card"
        role="dialog"
        aria-modal="true"
        aria-label="Welcome to CrowdView AI"
        tabIndex={-1}
        onKeyDown={(e) => handleDialogKeys(e, panel.current, onSkip)}
      >
        <div className="ob-art-panel">
          <span className="ob-logo">CrowdView AI</span>
          <div key={index} className={`ob-in-${direction}`}>{slide.picture}</div>
        </div>
        <div className="ob-words">
          <div className="ob-top">
            <div className="ob-progress" aria-hidden="true">
              {SLIDES.map((s, i) => <span key={s.title} className={i <= index ? 'is-on' : ''} />)}
            </div>
            <button type="button" className="ob-link" onClick={onSkip}>Skip</button>
          </div>
          <div key={index} className={`ob-body ob-in-${direction}`}>
            <p className="ob-step">Step {index + 1} of {SLIDES.length}</p>
            <h2 className="ob-title">{slide.title}</h2>
            <p className="ob-text">{slide.text}</p>
          </div>
          <div className="ob-actions">
            {index > 0 && <button type="button" className="ob-btn" onClick={() => go(index - 1)}>Back</button>}
            <span className="ob-spacer" />
            {last ? (
              <>
                <button type="button" className="ob-btn" onClick={onSkip}>Skip the tour</button>
                <button type="button" className="ob-btn ob-btn--primary" onClick={onTour}>Take a quick tour</button>
              </>
            ) : (
              <button type="button" className="ob-btn ob-btn--primary" onClick={() => go(index + 1)}>Next</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Intro;
