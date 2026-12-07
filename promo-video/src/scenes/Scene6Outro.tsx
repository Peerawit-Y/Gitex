import React from 'react';
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { GitexLogo } from '../components/GitexLogo';
import { THEME } from '../theme';

export const Scene6Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoSpring = spring({ frame, fps, config: { damping: 12, stiffness: 150 } });
  const textSpring = spring({ frame: Math.max(0, frame - 14), fps, config: { damping: 14, stiffness: 160 } });
  const ctaSpring = spring({ frame: Math.max(0, frame - 26), fps, config: { damping: 12, stiffness: 170 } });
  const glowPulse = 0.8 + 0.2 * Math.sin(frame / 8);

  // Smooth Orbital Pullback Camera
  const camScale = interpolate(frame, [0, 40, 120], [1.22, 1.0, 0.98], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const camRotateY = interpolate(frame, [0, 60, 120], [-10, 4, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.sin),
  });
  const camRotateX = interpolate(frame, [0, 50], [12, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  return (
    <AbsoluteFill
      style={{
        justifyContent: 'center',
        alignItems: 'center',
        padding: '0 64px',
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
        <div style={{ transform: `scale(${logoSpring})`, marginBottom: 48 }}>
          <GitexLogo size={250} animate={false} />
        </div>

        <div
          style={{
            fontSize: 84,
            fontWeight: 900,
            color: THEME.textPrimary,
            textAlign: 'center',
            lineHeight: 1.1,
            letterSpacing: -2.5,
            marginBottom: 24,
            opacity: textSpring,
            transform: `translateY(${(1 - textSpring) * 30}px)`,
          }}
        >
          Upgrade Your
          <br />
          <span
            style={{
              background: `linear-gradient(90deg, ${THEME.sky}, ${THEME.violetBright}, ${THEME.emerald})`,
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Git Workflow
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            marginBottom: 56,
            opacity: textSpring,
          }}
        >
          <span style={{ fontSize: 28, color: THEME.textSecondary }}>Press</span>
          <span
            style={{
              padding: '10px 24px',
              borderRadius: 14,
              background: 'rgba(15, 23, 42, 0.9)',
              border: `1.5px solid ${THEME.borderGlow}`,
              fontFamily: THEME.fontMono,
              fontSize: 30,
              fontWeight: 700,
              color: THEME.sky,
            }}
          >
            ⌘ + ⌥ + G
          </span>
        </div>

        <div
          style={{
            padding: '28px 68px',
            borderRadius: 999,
            background: `linear-gradient(135deg, ${THEME.sky}, ${THEME.skyDark})`,
            color: '#050914',
            fontSize: 40,
            fontWeight: 900,
            letterSpacing: -0.5,
            boxShadow: `0 20px 60px rgba(56, 189, 248, ${0.45 * glowPulse})`,
            transform: `scale(${ctaSpring})`,
            marginBottom: 44,
          }}
        >
          Install Gitex Now
        </div>

        <div
          style={{
            fontFamily: THEME.fontMono,
            fontSize: 24,
            color: THEME.textMuted,
            letterSpacing: 1.5,
            opacity: ctaSpring,
          }}
        >
          VS Code • Cursor • Windsurf • Antigravity
        </div>
      </div>
    </AbsoluteFill>
  );
};
