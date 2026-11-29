import React from 'react';
import { Code, PlayCircle, RotateCcw } from 'lucide-react';
import { REPO_URL } from '../env';
import { replayIntro } from '../onboarding/introTour';
import { demoBackend } from './demoBackend';

/** Says plainly what the visitor is looking at. */
const DemoBar = ({ onRestart, showDetections, onToggleDetections }) => (
  <div className="demo-bar" data-tour="demobar">
    <p>
      <strong>Demo.</strong> Recorded footage with faces blurred. Detections are precomputed, timers are sped up and
      suggestions are samples.
    </p>
    <div className="demo-bar__actions">
      <button type="button" onClick={onToggleDetections} aria-pressed={showDetections}>
        {showDetections ? 'Hide' : 'Show'} detections
      </button>
      <button type="button" onClick={() => { demoBackend.restart(); onRestart(); }}>
        <RotateCcw size={14} aria-hidden="true" /> Restart
      </button>
      <button type="button" onClick={() => replayIntro()}>
        <PlayCircle size={14} aria-hidden="true" /> Show the intro again
      </button>
      <a href={REPO_URL} target="_blank" rel="noreferrer">
        <Code size={14} aria-hidden="true" /> GitHub
      </a>
    </div>
  </div>
);

export default DemoBar;
