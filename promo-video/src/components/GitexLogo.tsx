import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

interface GitexLogoProps {
  size?: number;
  animate?: boolean;
  delay?: number;
}

export const GitexLogo: React.FC<GitexLogoProps> = ({
  size = 240,
  animate = true,
  delay = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const f = Math.max(0, frame - delay);
  const drawProgress = animate
    ? interpolate(f, [0, 32], [0, 1], { extrapolateRight: 'clamp' })
    : 1;
  const nodeScale = animate
    ? spring({ frame: Math.max(0, f - 18), fps, config: { damping: 12, stiffness: 180 } })
    : 1;
  const pulse = animate ? 1 + Math.sin(f / 10) * 0.08 : 1;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      style={{
        borderRadius: size * 0.22,
        boxShadow: '0 24px 80px rgba(56, 189, 248, 0.28), 0 0 0 1px rgba(148,163,184,0.2)',
      }}
    >
      <defs>
        <linearGradient id="g-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
        <linearGradient id="g-sky" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0ea5e9" />
        </linearGradient>
        <linearGradient id="g-violet" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#c084fc" />
          <stop offset="100%" stopColor="#a78bfa" />
        </linearGradient>
        <linearGradient id="g-emerald" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#10b981" />
        </linearGradient>
      </defs>

      <rect x="0" y="0" width="512" height="512" fill="url(#g-bg)" />

      {/* Subtle swimlane rails */}
      <line x1="72" y1="156" x2="440" y2="156" stroke="#a78bfa" strokeOpacity="0.18" strokeWidth="4" strokeDasharray="10 10" />
      <line x1="72" y1="256" x2="440" y2="256" stroke="#38bdf8" strokeOpacity="0.22" strokeWidth="4" />
      <line x1="72" y1="356" x2="440" y2="356" stroke="#34d399" strokeOpacity="0.18" strokeWidth="4" strokeDasharray="10 10" />

      {/* Upper violet branch */}
      <path
        d="M 120 256 C 170 256, 170 156, 224 156 L 288 156 C 342 156, 342 256, 392 256"
        fill="none"
        stroke="url(#g-violet)"
        strokeWidth="18"
        strokeLinecap="round"
        strokeDasharray="420"
        strokeDashoffset={420 * (1 - drawProgress)}
      />

      {/* Lower emerald PR flow */}
      <path
        d="M 120 256 C 170 256, 170 356, 224 356 L 288 356"
        fill="none"
        stroke="url(#g-emerald)"
        strokeWidth="18"
        strokeLinecap="round"
        strokeDasharray="280"
        strokeDashoffset={280 * (1 - drawProgress)}
      />
      <path
        d="M 288 356 C 342 356, 342 256, 392 256"
        fill="none"
        stroke="url(#g-emerald)"
        strokeWidth="16"
        strokeLinecap="round"
        strokeDasharray="18 18"
        strokeOpacity={drawProgress}
      />

      {/* Main sky trunk */}
      <line
        x1="120"
        y1="256"
        x2={120 + 272 * drawProgress}
        y2="256"
        stroke="url(#g-sky)"
        strokeWidth="20"
        strokeLinecap="round"
      />

      {/* Nodes */}
      <circle cx="120" cy="256" r={28 * nodeScale} fill="#0f172a" stroke="#38bdf8" strokeWidth="14" />
      <circle cx="256" cy="156" r={26 * nodeScale} fill="#0f172a" stroke="#a78bfa" strokeWidth="14" />
      <circle cx="256" cy="356" r={26 * nodeScale} fill="#0f172a" stroke="#34d399" strokeWidth="14" />

      {/* Glowing merge target */}
      <circle cx="392" cy="256" r={44 * nodeScale * pulse} fill="#38bdf8" fillOpacity="0.22" />
      <circle cx="392" cy="256" r={28 * nodeScale} fill="#38bdf8" stroke="#e0f2fe" strokeWidth="8" />
    </svg>
  );
};
