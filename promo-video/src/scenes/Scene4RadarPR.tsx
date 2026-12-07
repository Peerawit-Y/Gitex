import React from 'react';
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { THEME } from '../theme';

export const Scene4RadarPR: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerSpring = spring({ frame, fps, config: { damping: 14, stiffness: 160 } });
  const radarSpring = spring({ frame: Math.max(0, frame - 14), fps, config: { damping: 14, stiffness: 150 } });
  const prSpring = spring({ frame: Math.max(0, frame - 48), fps, config: { damping: 14, stiffness: 150 } });
  const pulse = 0.75 + 0.25 * Math.sin(frame / 6);

  // Swing-Focus 3D Camera: tilts left & zooms into Conflict Radar -> swings right & shifts focus to PR Flow -> levels out
  const camRotateY = interpolate(frame, [0, 35, 82, 130, 175], [-14, -10, 12, 8, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const camRotateX = interpolate(frame, [0, 45, 90, 150], [8, 4, -6, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const camScale = interpolate(frame, [0, 30, 62, 100, 145], [0.95, 1.12, 1.02, 1.14, 1.0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const camY = interpolate(frame, [25, 58, 100, 148], [60, 60, -110, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const exitOp = interpolate(frame, [164, 179], [1, 0], {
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
            background: 'rgba(167, 139, 250, 0.14)',
            border: '1px solid rgba(167, 139, 250, 0.4)',
            color: THEME.violetBright,
            fontFamily: THEME.fontMono,
            fontSize: 24,
            fontWeight: 700,
            letterSpacing: 2.5,
            marginBottom: 28,
            opacity: headerSpring,
          }}
        >
          02 / RADAR &amp; PR FLOW
        </div>

        <div
          style={{
            fontSize: 70,
            fontWeight: 800,
            color: THEME.textPrimary,
            textAlign: 'center',
            lineHeight: 1.12,
            letterSpacing: -2,
            marginBottom: 52,
            opacity: headerSpring,
            transform: `translateY(${(1 - headerSpring) * 30}px)`,
          }}
        >
          Catch Conflicts
          <br />
          <span style={{ color: THEME.emerald }}>Before You Merge.</span>
        </div>

        {/* Card 1: Zero-Server Conflict Radar */}
        <div
          style={{
            width: '100%',
            background: 'rgba(15, 23, 42, 0.92)',
            border: '1.5px solid rgba(251, 191, 36, 0.45)',
            borderRadius: 28,
            padding: '34px 36px',
            marginBottom: 36,
            boxShadow: '0 24px 70px rgba(0, 0, 0, 0.55), 0 0 40px rgba(251, 191, 36, 0.12)',
            opacity: radarSpring,
            transform: `translateY(${(1 - radarSpring) * 40}px)`,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <div style={{ fontSize: 32, fontWeight: 700, color: THEME.textPrimary }}>
              Zero-Server Conflict Radar
            </div>
            <div
              style={{
                padding: '8px 20px',
                borderRadius: 999,
                background: 'rgba(251, 191, 36, 0.18)',
                border: `1.5px solid ${THEME.amber}`,
                color: THEME.amber,
                fontFamily: THEME.fontMono,
                fontSize: 22,
                fontWeight: 800,
                opacity: pulse,
              }}
            >
              ⚠ 2 conflicts
            </div>
          </div>
          <div style={{ fontFamily: THEME.fontMono, fontSize: 23, color: THEME.textSecondary, lineHeight: 1.5 }}>
            Dry-run via <span style={{ color: THEME.sky }}>git merge-tree</span> — zero changes to your working tree.
          </div>
        </div>

        {/* Card 2: Multi-Platform PR Flow */}
        <div
          style={{
            width: '100%',
            background: 'rgba(15, 23, 42, 0.92)',
            border: '1.5px solid rgba(52, 211, 153, 0.4)',
            borderRadius: 28,
            padding: '34px 36px',
            boxShadow: '0 24px 70px rgba(0, 0, 0, 0.55), 0 0 40px rgba(52, 211, 153, 0.14)',
            opacity: prSpring,
            transform: `translateY(${(1 - prSpring) * 40}px)`,
          }}
        >
          <div style={{ display: 'flex', gap: 14, marginBottom: 26 }}>
            {['GitHub', 'GitLab', 'Bitbucket'].map((p) => (
              <span
                key={p}
                style={{
                  padding: '8px 20px',
                  borderRadius: 999,
                  background: 'rgba(148, 163, 184, 0.12)',
                  border: `1px solid ${THEME.borderSubtle}`,
                  color: THEME.textPrimary,
                  fontSize: 22,
                  fontWeight: 600,
                }}
              >
                {p}
              </span>
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'rgba(5, 9, 20, 0.78)',
              border: `1px solid ${THEME.borderSubtle}`,
              borderRadius: 20,
              padding: '24px 26px',
            }}
          >
            <div>
              <div style={{ fontFamily: THEME.fontMono, fontSize: 26, fontWeight: 700, color: THEME.emerald, marginBottom: 8 }}>
                PR #42 • feat/oauth-flow
              </div>
              <div style={{ fontFamily: THEME.fontMono, fontSize: 21, color: THEME.textSecondary }}>
                feat/oauth-flow  ━━━▶  main
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-end' }}>
              <span
                style={{
                  padding: '6px 16px',
                  borderRadius: 10,
                  background: 'rgba(52, 211, 153, 0.18)',
                  color: THEME.emerald,
                  fontFamily: THEME.fontMono,
                  fontSize: 21,
                  fontWeight: 700,
                }}
              >
                CI ✓ Passing
              </span>
              <span
                style={{
                  padding: '6px 16px',
                  borderRadius: 10,
                  background: 'rgba(56, 189, 248, 0.18)',
                  color: THEME.sky,
                  fontFamily: THEME.fontMono,
                  fontSize: 21,
                  fontWeight: 700,
                }}
              >
                Review ✓ Approved
              </span>
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
