import React from 'react';
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { THEME } from '../theme';

export const Scene5EditorPet: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerSpring = spring({ frame, fps, config: { damping: 14, stiffness: 160 } });
  const editorSpring = spring({ frame: Math.max(0, frame - 12), fps, config: { damping: 14, stiffness: 150 } });
  const blameSpring = spring({ frame: Math.max(0, frame - 26), fps, config: { damping: 12, stiffness: 180 } });
  const petSpring = spring({ frame: Math.max(0, frame - 46), fps, config: { damping: 14, stiffness: 150 } });

  const xpPercent = interpolate(frame, [54, 114], [38, 92], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const petHop = Math.abs(Math.sin(frame / 5.5)) * -16;

  // Macro Tracking Shot: zoom in on Inline Blame pill -> pan & tilt down to Git Pet XP bar
  const camScale = interpolate(frame, [0, 28, 56, 86, 120], [0.96, 1.18, 1.05, 1.16, 1.0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const camY = interpolate(frame, [18, 48, 86, 122], [45, 45, -140, -40], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const camRotateY = interpolate(frame, [0, 48, 92, 130], [10, 8, -10, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const camRotateX = interpolate(frame, [0, 50, 95], [6, 2, -6], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const exitOp = interpolate(frame, [120, 134], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        justifyContent: 'center',
        alignItems: 'center',
        padding: '0 56px',
        opacity: exitOp,
        fontFamily: THEME.fontSans,
        perspective: 1400,
      }}
    >
      <div
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          transform: `translateY(${camY}px) scale(${camScale}) rotateX(${camRotateX}deg) rotateY(${camRotateY}deg)`,
          transformStyle: 'preserve-3d',
        }}
      >
        <div
          style={{
            padding: '12px 26px',
            borderRadius: 999,
            background: 'rgba(56, 189, 248, 0.12)',
            border: `1px solid ${THEME.borderGlow}`,
            color: THEME.sky,
            fontFamily: THEME.fontMono,
            fontSize: 24,
            fontWeight: 700,
            letterSpacing: 2.5,
            marginBottom: 28,
            opacity: headerSpring,
          }}
        >
          03 / EDITOR POWER + GIT PET
        </div>

        <div
          style={{
            fontSize: 72,
            fontWeight: 800,
            color: THEME.textPrimary,
            textAlign: 'center',
            lineHeight: 1.12,
            letterSpacing: -2,
            marginBottom: 48,
            opacity: headerSpring,
          }}
        >
          Built for Daily
          <br />
          <span style={{ color: THEME.violetBright }}>Developer Flow.</span>
        </div>

        {/* Inline Git Blame Editor Card */}
        <div
          style={{
            width: '100%',
            background: 'rgba(9, 13, 26, 0.95)',
            border: `1.5px solid ${THEME.borderGlow}`,
            borderRadius: 28,
            padding: '32px 34px',
            marginBottom: 34,
            boxShadow: '0 24px 80px rgba(0, 0, 0, 0.65)',
            opacity: editorSpring,
            transform: `translateY(${(1 - editorSpring) * 35}px)`,
          }}
        >
          <div style={{ fontFamily: THEME.fontMono, fontSize: 21, color: THEME.textMuted, marginBottom: 18 }}>
            src/graph/swimlane.ts • 14 commits • Last edit by Peerawit
          </div>
          <div style={{ fontFamily: THEME.fontMono, fontSize: 24, lineHeight: 1.8, color: THEME.textSecondary }}>
            <div>
              <span style={{ color: THEME.violetBright }}>export function</span>{' '}
              <span style={{ color: THEME.sky }}>layoutSwimlanes</span>(commits) {'{'}
            </div>
            <div
              style={{
                background: 'rgba(56, 189, 248, 0.12)',
                borderRadius: 10,
                padding: '6px 12px',
                margin: '6px -12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <span style={{ color: THEME.textPrimary }}>  return build2DGraph(commits);</span>
              <span
                style={{
                  padding: '6px 14px',
                  borderRadius: 999,
                  background: 'rgba(56, 189, 248, 0.24)',
                  border: `1px solid ${THEME.sky}`,
                  color: THEME.sky,
                  fontSize: 18,
                  fontWeight: 700,
                  opacity: blameSpring,
                  transform: `scale(${0.85 + 0.15 * blameSpring})`,
                  whiteSpace: 'nowrap',
                }}
              >
                ⎇ Peerawit • 2m ago
              </span>
            </div>
            <div>{'}'}</div>
          </div>
        </div>

        {/* Git Pet Companion Card */}
        <div
          style={{
            width: '100%',
            background: 'rgba(15, 23, 42, 0.92)',
            border: '1.5px solid rgba(167, 139, 250, 0.45)',
            borderRadius: 28,
            padding: '32px 36px',
            boxShadow: '0 24px 70px rgba(0, 0, 0, 0.6)',
            opacity: petSpring,
            transform: `translateY(${(1 - petSpring) * 35}px)`,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
              <div style={{ fontSize: 54, transform: `translateY(${petHop}px)` }}>🐱</div>
              <div>
                <div style={{ fontSize: 30, fontWeight: 800, color: THEME.textPrimary }}>
                  Git Pet Companion
                </div>
                <div style={{ fontFamily: THEME.fontMono, fontSize: 21, color: THEME.textSecondary }}>
                  Cat • Dog • Fox — Reacts to your commits
                </div>
              </div>
            </div>
            <div
              style={{
                padding: '8px 18px',
                borderRadius: 12,
                background: 'rgba(251, 191, 36, 0.16)',
                border: `1px solid ${THEME.amber}`,
                color: THEME.amber,
                fontFamily: THEME.fontMono,
                fontSize: 22,
                fontWeight: 800,
              }}
            >
              Lv.12 👑
            </div>
          </div>

          <div
            style={{
              height: 18,
              borderRadius: 999,
              background: 'rgba(5, 9, 20, 0.9)',
              border: `1px solid ${THEME.borderSubtle}`,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${xpPercent}%`,
                height: '100%',
                borderRadius: 999,
                background: `linear-gradient(90deg, ${THEME.sky}, ${THEME.violetBright}, ${THEME.emerald})`,
              }}
            />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
