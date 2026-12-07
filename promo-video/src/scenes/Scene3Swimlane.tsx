import React from 'react';
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { THEME } from '../theme';

export const Scene3Swimlane: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerSpring = spring({ frame, fps, config: { damping: 14, stiffness: 160 } });
  const cardSpring = spring({ frame: Math.max(0, frame - 12), fps, config: { damping: 15, stiffness: 140 } });
  const pathProgress = interpolate(frame, [20, 88], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const scrubberX = interpolate(frame, [45, 165], [80, 480], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Isometric 3D Camera Pan-and-Zoom across the Swimlane:
  // 0-35: angled overview -> 35-90: zoom & pan left-to-right following commits -> 90-145: zoom to Working Tree -> 145-185: pull back wide
  const cardScale = interpolate(frame, [0, 35, 65, 115, 155, 194], [0.92, 1.0, 1.28, 1.32, 1.0, 0.94], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const cardPanX = interpolate(frame, [35, 65, 115, 155], [0, 150, -175, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const cardRotateY = interpolate(frame, [0, 45, 110, 160], [16, 10, -14, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const cardRotateX = interpolate(frame, [0, 45, 110, 160], [14, 6, 8, 2], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const exitOp = interpolate(frame, [178, 194], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const lanes = [
    { name: 'feat/auth', color: THEME.violet, badge: '↑3', y: 110 },
    { name: 'main', color: THEME.sky, badge: 'HEAD', y: 240 },
    { name: 'pr/ui-v2', color: THEME.emerald, badge: 'PR #42', y: 370 },
  ];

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
      {/* Section Badge */}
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
        01 / 2D BRANCH SWIMLANE
      </div>

      {/* Headline */}
      <div
        style={{
          fontSize: 74,
          fontWeight: 800,
          color: THEME.textPrimary,
          textAlign: 'center',
          lineHeight: 1.12,
          letterSpacing: -2,
          marginBottom: 20,
          opacity: headerSpring,
          transform: `translateY(${(1 - headerSpring) * 30}px)`,
        }}
      >
        See Every Branch.
        <br />
        <span style={{ color: THEME.sky }}>At a Glance.</span>
      </div>

      <div
        style={{
          fontSize: 32,
          color: THEME.textSecondary,
          textAlign: 'center',
          marginBottom: 56,
          opacity: headerSpring,
        }}
      >
        Sticky lanes • Ahead/Behind • Interactive Minimap
      </div>

      {/* 3D Camera-Tracked Swimlane UI Mockup Card */}
      <div
        style={{
          width: '100%',
          background: 'rgba(11, 18, 34, 0.94)',
          border: `1.5px solid ${THEME.borderGlow}`,
          borderRadius: 32,
          padding: '36px 28px',
          boxShadow: '0 36px 110px rgba(0, 0, 0, 0.75), 0 0 60px rgba(56, 189, 248, 0.14)',
          opacity: cardSpring,
          transform: `translateX(${cardPanX}px) scale(${cardScale}) rotateX(${cardRotateX}deg) rotateY(${cardRotateY}deg)`,
          transformStyle: 'preserve-3d',
        }}
      >
        {/* Toolbar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 28,
            paddingBottom: 20,
            borderBottom: `1px solid ${THEME.borderSubtle}`,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 14, height: 14, borderRadius: '50%', background: THEME.sky }} />
            <span style={{ fontFamily: THEME.fontMono, fontSize: 24, fontWeight: 700, color: THEME.textPrimary }}>
              ⎇ Gitex Graph
            </span>
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <span
              style={{
                padding: '6px 16px',
                borderRadius: 10,
                background: 'rgba(56,189,248,0.15)',
                color: THEME.sky,
                fontFamily: THEME.fontMono,
                fontSize: 20,
              }}
            >
              100%
            </span>
            <span
              style={{
                padding: '6px 16px',
                borderRadius: 10,
                background: 'rgba(148,163,184,0.12)',
                color: THEME.textSecondary,
                fontFamily: THEME.fontMono,
                fontSize: 20,
              }}
            >
              ⚙ View
            </span>
          </div>
        </div>

        {/* Swimlane Canvas */}
        <div style={{ position: 'relative', height: 470, width: '100%' }}>
          {lanes.map((lane, idx) => {
            const laneSpring = spring({
              frame: Math.max(0, frame - 18 - idx * 7),
              fps,
              config: { damping: 14, stiffness: 170 },
            });
            return (
              <div
                key={lane.name}
                style={{
                  position: 'absolute',
                  left: 0,
                  top: lane.y - 26,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '10px 18px',
                  borderRadius: 14,
                  background: 'rgba(15, 23, 42, 0.96)',
                  border: `1.5px solid ${lane.color}`,
                  boxShadow: `0 0 24px ${lane.color}33`,
                  opacity: laneSpring,
                  transform: `translateX(${(1 - laneSpring) * -30}px)`,
                  zIndex: 2,
                }}
              >
                <span style={{ fontFamily: THEME.fontMono, fontSize: 22, fontWeight: 700, color: lane.color }}>
                  {lane.name}
                </span>
                <span
                  style={{
                    fontFamily: THEME.fontMono,
                    fontSize: 16,
                    fontWeight: 800,
                    padding: '3px 8px',
                    borderRadius: 6,
                    background: lane.color,
                    color: '#050914',
                  }}
                >
                  {lane.badge}
                </span>
              </div>
            );
          })}

          <svg width="912" height="470" viewBox="0 0 912 470" style={{ position: 'absolute', inset: 0 }}>
            <line x1="250" y1="110" x2="890" y2="110" stroke={THEME.violet} strokeOpacity="0.16" strokeWidth="3" strokeDasharray="8 8" />
            <line x1="250" y1="240" x2="890" y2="240" stroke={THEME.sky} strokeOpacity="0.22" strokeWidth="3" />
            <line x1="250" y1="370" x2="890" y2="370" stroke={THEME.emerald} strokeOpacity="0.16" strokeWidth="3" strokeDasharray="8 8" />

            <line
              x1="280"
              y1="240"
              x2={280 + 490 * pathProgress}
              y2="240"
              stroke={THEME.sky}
              strokeWidth="8"
              strokeLinecap="round"
            />
            <path
              d="M 350 240 C 400 240, 400 110, 460 110 L 600 110 C 660 110, 660 240, 710 240"
              fill="none"
              stroke={THEME.violet}
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray="600"
              strokeDashoffset={600 * (1 - pathProgress)}
            />
            <path
              d="M 420 240 C 470 240, 470 370, 530 370 L 680 370"
              fill="none"
              stroke={THEME.emerald}
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray="400"
              strokeDashoffset={400 * (1 - pathProgress)}
            />
            <path
              d="M 680 370 C 730 370, 730 240, 770 240"
              fill="none"
              stroke={THEME.emerald}
              strokeWidth="6"
              strokeDasharray="12 10"
              strokeOpacity={pathProgress}
            />

            {[
              { cx: 350, cy: 240, color: THEME.sky, d: 28 },
              { cx: 460, cy: 110, color: THEME.violet, d: 42 },
              { cx: 590, cy: 110, color: THEME.violet, d: 54 },
              { cx: 530, cy: 370, color: THEME.emerald, d: 48 },
              { cx: 680, cy: 370, color: THEME.emerald, d: 64 },
              { cx: 710, cy: 240, color: THEME.sky, d: 74 },
              { cx: 770, cy: 240, color: THEME.sky, d: 84 },
            ].map((n, i) => {
              const s = spring({ frame: Math.max(0, frame - n.d), fps, config: { damping: 12, stiffness: 200 } });
              return (
                <circle
                  key={i}
                  cx={n.cx}
                  cy={n.cy}
                  r={14 * s}
                  fill="#0b1222"
                  stroke={n.color}
                  strokeWidth="6"
                />
              );
            })}
          </svg>

          <div
            style={{
              position: 'absolute',
              right: 12,
              top: 206,
              padding: '12px 20px',
              borderRadius: 14,
              background: 'rgba(251, 191, 36, 0.16)',
              border: `1.5px dashed ${THEME.amber}`,
              color: THEME.amber,
              fontFamily: THEME.fontMono,
              fontSize: 20,
              fontWeight: 700,
              opacity: interpolate(frame, [90, 108], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
            }}
          >
            ✎ 3 edits
          </div>
        </div>

        {/* Bottom Timeline Minimap Scrubber */}
        <div
          style={{
            marginTop: 18,
            height: 64,
            borderRadius: 16,
            background: 'rgba(5, 9, 20, 0.85)',
            border: `1px solid ${THEME.borderSubtle}`,
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            padding: '0 24px',
          }}
        >
          <div style={{ width: '100%', height: 4, background: 'rgba(56,189,248,0.25)', borderRadius: 2 }} />
          <div
            style={{
              position: 'absolute',
              left: scrubberX,
              top: 8,
              bottom: 8,
              width: 240,
              borderRadius: 10,
              background: 'rgba(56, 189, 248, 0.16)',
              border: `2px solid ${THEME.sky}`,
              boxShadow: '0 0 24px rgba(56, 189, 248, 0.35)',
            }}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};
