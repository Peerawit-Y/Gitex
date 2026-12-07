import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { THEME } from '../theme';

export const TechBackground: React.FC = () => {
  const frame = useCurrentFrame();

  // Subtle slow drift for ambient glowing orbs
  const orb1X = interpolate(Math.sin(frame / 70), [-1, 1], [-120, 120]);
  const orb1Y = interpolate(Math.cos(frame / 90), [-1, 1], [-80, 80]);
  const orb2X = interpolate(Math.cos(frame / 80), [-1, 1], [100, -100]);
  const orb2Y = interpolate(Math.sin(frame / 65), [-1, 1], [-100, 100]);
  const gridOffset = (frame * 0.7) % 64;

  return (
    <AbsoluteFill style={{ backgroundColor: THEME.bgDeep, overflow: 'hidden' }}>
      {/* Radial ambient glow - Sky */}
      <div
        style={{
          position: 'absolute',
          width: 900,
          height: 900,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(56,189,248,0.16) 0%, rgba(56,189,248,0) 70%)',
          top: -180 + orb1Y,
          left: -200 + orb1X,
        }}
      />

      {/* Radial ambient glow - Violet */}
      <div
        style={{
          position: 'absolute',
          width: 860,
          height: 860,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(167,139,250,0.14) 0%, rgba(167,139,250,0) 70%)',
          bottom: 120 + orb2Y,
          right: -240 + orb2X,
        }}
      />

      {/* Radial ambient glow - Emerald */}
      <div
        style={{
          position: 'absolute',
          width: 700,
          height: 700,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(52,211,153,0.10) 0%, rgba(52,211,153,0) 70%)',
          bottom: -200,
          left: 160 - orb1X * 0.5,
        }}
      />

      {/* Animated subtle tech grid */}
      <div
        style={{
          position: 'absolute',
          inset: -64,
          backgroundImage: `
            linear-gradient(to right, rgba(148, 163, 184, 0.055) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(148, 163, 184, 0.055) 1px, transparent 1px)
          `,
          backgroundSize: '64px 64px',
          transform: `translateY(${gridOffset}px)`,
        }}
      />

      {/* Vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 50% 45%, transparent 40%, rgba(2, 6, 23, 0.78) 100%)',
        }}
      />
    </AbsoluteFill>
  );
};
