import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { markIntroSeen, markTourSeen, stageFor, subscribeToIntro } from './introTour';
import Intro from './Intro';
import Tour from './Tour';
import './onboarding.css';

/** Mounted once around the app. The page behind is inert while the intro or tour shows. */
const OnboardingGate = ({ userId = 'visitor', children }) => {
  const stage = useSyncExternalStore(subscribeToIntro, () => stageFor(userId), () => 'done');
  const active = stage !== 'done';
  const wasActive = useRef(active);

  useEffect(() => {
    // Give focus back to the page when it ends.
    if (wasActive.current && !active) document.getElementById('main')?.focus();
    wasActive.current = active;
  }, [active]);

  return (
    <>
      <div inert={active ? '' : undefined} data-testid="page">{children}</div>
      {stage === 'intro' && (
        <Intro
          onTour={() => markIntroSeen(userId)}
          onSkip={() => {
            markIntroSeen(userId);
            markTourSeen(userId);
          }}
        />
      )}
      {stage === 'tour' && <Tour onDone={() => markTourSeen(userId)} />}
    </>
  );
};

export default OnboardingGate;
