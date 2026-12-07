import React from 'react';
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { THEME } from '../theme';

const REAL_GIT_LOG = [
  { graph: '*   ', hash: '9f3a1c2', ref: '(HEAD -> main, origin/main)', msg: "Merge pull request #41 from feat/auth" },
  { graph: '|\\  ', hash: '', ref: '', msg: '' },
  { graph: '| * ', hash: '7b2e8d1', ref: '(origin/feat/auth)', msg: 'fix: token refresh race condition' },
  { graph: '| * ', hash: '4c1a9f0', ref: '', msg: "Merge branch 'dev' into feat/auth" },
  { graph: '| |\\', hash: '', ref: '', msg: '' },
  { graph: '* | | ', hash: '8e4d2a3', ref: '(origin/hotfix/sso)', msg: 'chore: bump deps & sso hotfix' },
  { graph: '| |/  ', hash: '', ref: '', msg: '' },
  { graph: '|/|   ', hash: '', ref: '', msg: '' },
  { graph: '* | ', hash: '2a9f7c1', ref: '(origin/dev)', msg: 'refactor: middleware session store' },
  { graph: '|/  ', hash: '', ref: '', msg: '' },
  { graph: '*   ', hash: '1d0e5b4', ref: '', msg: 'feat: init oauth2 provider' },
] as const;

export const Scene1Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const title1Scale = spring({ frame, fps, config: { damping: 13, stiffness: 200 } });
  const title2Spring = spring({ frame: Math.max(0, frame - 12), fps, config: { damping: 13, stiffness: 180 } });
  const terminalSpring = spring({ frame: Math.max(0, frame - 18), fps, config: { damping: 14, stiffness: 160 } });

  // Dynamic 3D Camera: Dutch-angle tilt -> macro zoom into tangled ASCII rails -> whip straight
  const camScale = interpolate(frame, [0, 48, 74, 102, 122], [0.96, 1.0, 1.24, 1.26, 0.92], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const camTranslateY = interpolate(frame, [48, 74, 104], [0, -145, -145], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const camRotateY = interpolate(frame, [0, 48, 74, 106], [-12, -5, 9, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const camRotateX = interpolate(frame, [0, 48, 74, 106], [10, 5, -4, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const camRotateZ = interpolate(frame, [0, 48, 74, 106], [-2.5, -1.2, 1.6, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Cyan laser sweep clearing the chaos
  const sweepY = interpolate(frame, [104, 128], [-120, 2040], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const sceneOpacity = interpolate(frame, [120, 134], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        justifyContent: 'center',
        alignItems: 'center',
        padding: '0 56px',
        opacity: sceneOpacity,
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
          transform: `translateY(${camTranslateY}px) scale(${camScale}) rotateX(${camRotateX}deg) rotateY(${camRotateY}deg) rotateZ(${camRotateZ}deg)`,
          transformStyle: 'preserve-3d',
        }}
      >
        {/* Top pill */}
        <div
          style={{
            padding: '10px 26px',
            borderRadius: 999,
            border: '1px solid rgba(251, 113, 133, 0.45)',
            background: 'rgba(251, 113, 133, 0.12)',
            color: THEME.rose,
            fontFamily: THEME.fontMono,
            fontSize: 24,
            fontWeight: 700,
            letterSpacing: 3,
            marginBottom: 34,
            transform: `scale(${title1Scale})`,
          }}
        >
          GIT LOG --GRAPH
        </div>

        {/* Main kinetic headline */}
        <div
          style={{
            textAlign: 'center',
            fontSize: 88,
            fontWeight: 800,
            lineHeight: 1.06,
            letterSpacing: -2.5,
            color: THEME.textPrimary,
            transform: `translateY(${(1 - title1Scale) * 35}px)`,
          }}
        >
          STILL LOST IN
        </div>
        <div
          style={{
            textAlign: 'center',
            fontSize: 98,
            fontWeight: 900,
            lineHeight: 1.08,
            letterSpacing: -3,
            background: `linear-gradient(90deg, ${THEME.rose}, ${THEME.amber})`,
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            marginBottom: 52,
            opacity: title2Spring,
            transform: `scale(${0.86 + 0.14 * title2Spring})`,
          }}
        >
          MESSY BRANCHES?
        </div>

        {/* 100% Authentic CLI Terminal Card */}
        <div
          style={{
            width: '100%',
            background: 'rgba(9, 13, 26, 0.96)',
            border: '1.5px solid rgba(148, 163, 184, 0.28)',
            borderRadius: 28,
            padding: '26px 30px',
            boxShadow: '0 30px 90px rgba(0, 0, 0, 0.72)',
            opacity: terminalSpring,
            transform: `translateY(${(1 - terminalSpring) * 40}px)`,
          }}
        >
          {/* Window header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 11, marginBottom: 18 }}>
            <div style={{ width: 15, height: 15, borderRadius: '50%', background: '#ef4444' }} />
            <div style={{ width: 15, height: 15, borderRadius: '50%', background: '#f59e0b' }} />
            <div style={{ width: 15, height: 15, borderRadius: '50%', background: '#22c55e' }} />
            <span style={{ marginLeft: 10, fontFamily: THEME.fontMono, fontSize: 19, color: THEME.textMuted }}>
              zsh — ~/projects/app
            </span>
          </div>

          {/* Prompt command line */}
          <div style={{ fontFamily: THEME.fontMono, fontSize: 20, marginBottom: 14, color: THEME.textSecondary }}>
            <span style={{ color: THEME.emerald, fontWeight: 700 }}>➜</span>{' '}
            <span style={{ color: THEME.sky }}>app</span>{' '}
            <span style={{ color: THEME.textPrimary }}>git log --all --oneline --graph --decorate</span>
          </div>

          {/* Authentic git log lines */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {REAL_GIT_LOG.map((line, i) => {
              const lineOp = interpolate(frame, [20 + i * 2, 25 + i * 2], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              });
              return (
                <div
                  key={i}
                  style={{
                    fontFamily: THEME.fontMono,
                    fontSize: 20,
                    lineHeight: 1.44,
                    opacity: lineOp,
                    whiteSpace: 'pre',
                    display: 'flex',
                    alignItems: 'baseline',
                  }}
                >
                  <span style={{ color: i % 2 === 0 ? THEME.rose : THEME.sky, fontWeight: 700 }}>
                    {line.graph}
                  </span>
                  {line.hash && (
                    <span style={{ color: THEME.amber, fontWeight: 600, marginRight: 10 }}>
                      {line.hash}
                    </span>
                  )}
                  {line.ref && (
                    <span style={{ color: THEME.emerald, fontWeight: 700, marginRight: 10 }}>
                      {line.ref}
                    </span>
                  )}
                  {line.msg && (
                    <span
                      style={{
                        color: THEME.textSecondary,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {line.msg}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Cyan laser sweep */}
      {frame >= 104 && frame <= 130 && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: sweepY,
            height: 8,
            background: `linear-gradient(90deg, transparent, ${THEME.sky}, #ffffff, ${THEME.sky}, transparent)`,
            boxShadow: '0 0 60px 20px rgba(56, 189, 248, 0.75)',
          }}
        />
      )}
    </AbsoluteFill>
  );
};
