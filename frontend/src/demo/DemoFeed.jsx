import React, { useEffect, useRef, useState } from 'react';
import { demoBackend } from './demoBackend';

/** The recording, kept in step with the demo's clock, with the person boxes drawn over it. */
const DemoFeed = ({ showDetections }) => {
  const videoRef = useRef(null);
  const [boxes, setBoxes] = useState([]);
  const { width, height } = demoBackend.frameSize;

  useEffect(() => {
    const sync = () => {
      const video = videoRef.current;
      if (!video) return;
      const duration = demoBackend.videoDuration();
      if (!duration) return;
      const target = Math.min(demoBackend.position(), duration - 0.05);
      if (Math.abs(video.currentTime - target) > 0.4) video.currentTime = target;
      const holding = demoBackend.position() >= duration;
      if (holding && !video.paused) video.pause();
      if (!holding && video.paused) video.play()?.catch(() => {}); // autoplay may be blocked
      setBoxes(demoBackend.currentBoxes());
    };
    const timer = setInterval(sync, 250);
    return () => clearInterval(timer);
  }, []);

  return (
    <>
      <video
        ref={videoRef}
        className="camera-overlay-image"
        src={demoBackend.videoUrl}
        poster={demoBackend.posterUrl}
        muted
        playsInline
        preload="auto"
        aria-label="Recorded cafeteria footage with faces blurred"
      />
      {showDetections && (
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
          aria-hidden="true"
        >
          {boxes.map(([x1, y1, x2, y2, confidence], i) => (
            <g key={i}>
              <rect x={x1} y={y1} width={x2 - x1} height={y2 - y1} fill="none" stroke="#22d3ee" strokeWidth="3" />
              <text x={x1 + 6} y={y2 - 8} fill="#22d3ee" fontSize="18" fontWeight="700" stroke="#0f172a" strokeWidth="4" paintOrder="stroke">
                person {Math.round(confidence * 100)}%
              </text>
            </g>
          ))}
        </svg>
      )}
    </>
  );
};

export default DemoFeed;
