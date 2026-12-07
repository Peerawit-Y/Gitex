import React from 'react';
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { GitexLogo } from '../components/GitexLogo';
import { THEME } from '../theme';

const IDES = ['VS Code', 'Cursor', 'Windsurf', 'Antigravity'];

export const Scene2Reveal: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoScale = spring({ frame, fps, config: { damping: 12, stiffness: 150 } });
  const titleSpring = spring({ frame: Math.max(0, frame - 18), fps, config: { damping: 14, stiffness: 160 } });
  const subSpring = spring({ frame: Math.max(0, frame - 28), fps, config: { damping: 14, stiffness: 160 } });

  // Heroic Low-Angle Reveal: starts zoomed-in & tilted up, pulls back & orbits gently
  const camScale = interpolate(frame, [0, 32, 110, 134], [1.45, 1.0, 1.04, 1.25], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const camRotateX = interpolate(frame, [0, 36, 115], [26, 2, -6], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const camRotateY = interpolate(frame, [0, 65, 134], [-14, 6, 14], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.sin),
  });
  const exitOp = interpolate(frame, [118, 134], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        justifyContent: 'center',
        alignItems: 'center',
        padding: '0 64px',
        opacity: exitOp,
        fontFamily: THEME.fontSans,
        perspective: 1400,
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          transform: `scale(${camScale}) rotateX(${camRotateX}deg) rotateY(${camRotateY}deg)`,
          transformStyle: 'preserve-3d',
        }}
      >
        <div
          style={{
            fontFamily: THEME.fontMono,
            fontSize: 28,
            fontWeight: 600,
            letterSpacing: 6,
            color: THEME.sky,
            marginBottom: 48,
            opacity: interpolate(frame, [0, 16], [0, 1], { extrapolateRight: 'clamp' }),
          }}
        >
          INTRODUCING
        </div>

        <div style={{ transform: `scale(${logoScale}) translateZ(40px)`, marginBottom: 56 }}>
          <GitexLogo size={290} animate delay={4} />
        </div>

        <div
          style={{
            fontSize: 138,
            fontWeight: 900,
            letterSpacing: -4,
            background: `linear-gradient(135deg, #ffffff 10%, ${THEME.sky} 55%, ${THEME.violet} 100%)`,
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            lineHeight: 1,
            marginBottom: 28,
            opacity: titleSpring,
            transform: `translateY(${(1 - titleSpring) * 35}px)`,
          }}
        >
          Gitex
        </div>

        <div
          style={{
            fontSize: 42,
            fontWeight: 500,
            color: THEME.textSecondary,
            textAlign: 'center',
            lineHeight: 1.35,
            marginBottom: 72,
            opacity: subSpring,
            transform: `translateY(${(1 - subSpring) * 25}px)`,
          }}
        >
          Visual 2D Git &amp; PR Flow
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 18,
            maxWidth: 880,
          }}
        >
          {IDES.map((ide, idx) => {
            const pillSpring = spring({
              frame: Math.max(0, frame - 42 - idx * 6),
              fps,
              config: { damping: 14, stiffness: 180 },
            });
            return (
              <div
                key={ide}
                style={{
                  padding: '16px 32px',
                  borderRadius: 999,
                  background: 'rgba(15, 23, 42, 0.88)',
                  border: `1px solid ${THEME.borderGlow}`,
                  color: THEME.textPrimary,
                  fontSize: 28,
                  fontWeight: 600,
                  boxShadow: '0 8px 30px rgba(56, 189, 248, 0.14)',
                  opacity: pillSpring,
                  transform: `translateY(${(1 - pillSpring) * 24}px)`,
                }}
              >
                {ide}
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
