import { useEffect, useRef, useState } from 'react';
import type { CommitNode } from '../../../shared/protocol';
import type { SwimlaneColumn } from '../utils/swimlaneBuilder';
import { GitPet, type PetSpecies } from './GitPet';

interface BottomDockProps {
  commits: CommitNode[];
  columns: SwimlaneColumn[];
  selectedHash: string | null;
  petEnabled: boolean;
  petSpecies: PetSpecies;
  showXpCard: boolean;
  showMinimap: boolean;
  scrollFraction: number;
  viewportFraction: number;
  onScrubTo: (fraction: number) => void;
}

function computePetLevel(totalCommits: number, mergeCount: number) {
  const xp = totalCommits * 10 + mergeCount * 25;
  const level = Math.floor(xp / 100) + 1;
  const progress = xp % 100;
  const titles = [
    'Seed',
    'Sprout',
    'Coder',
    'Committer',
    'Branch Master',
    'Merge Wizard',
    'Git Legend 👑',
  ];
  const title = titles[Math.min(level - 1, titles.length - 1)];
  return { level, progress, xp, title };
}

export function BottomDock({
  commits,
  columns,
  selectedHash,
  petEnabled,
  petSpecies,
  showXpCard,
  showMinimap,
  scrollFraction,
  viewportFraction,
  onScrubTo,
}: BottomDockProps) {
  const dockRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [dockWidth, setDockWidth] = useState(640);

  useEffect(() => {
    const el = dockRef.current;
    if (!el) return;
    const measure = () => setDockWidth(el.clientWidth || 640);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const mergeCount = commits.filter((c) => c.isMerge).length;
  const { level, progress, title } = computePetLevel(commits.length, mergeCount);
  const petEmoji = petSpecies === 'cat' ? '🐱' : petSpecies === 'dog' ? '🐶' : '🦊';
  const latestCommit = commits[commits.length - 1];

  const scrubFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    onScrubTo(frac);
  };

  const maxLane = Math.max(1, columns.length - 1);
  const vpWidthPct = Math.min(100, Math.max(8, viewportFraction * 100));
  const vpLeftPct = Math.min(100 - vpWidthPct, Math.max(0, scrollFraction * (100 - vpWidthPct)));

  return (
    <footer className="gitex-bottom-dock" ref={dockRef}>
      {petEnabled && (
        <GitPet
          species={petSpecies}
          trackY={22}
          maxX={dockWidth}
          latestCommitHash={latestCommit?.hash ?? null}
          latestIsMerge={Boolean(latestCommit?.isMerge)}
        />
      )}

      {petEnabled && showXpCard && (
        <div className="gitex-pet-xp-card">
          <div className="gitex-pet-xp-top">
            <span className="gitex-pet-xp-emoji">{petEmoji}</span>
            <span className="gitex-pet-xp-lvl">Lv.{level}</span>
            <span className="gitex-pet-xp-title">{title}</span>
          </div>
          <div className="gitex-xp-bar">
            <div className="gitex-xp-fill" style={{ width: `${progress}%` }} />
          </div>
          <div className="gitex-pet-xp-meta">
            <span>{commits.length} commits · {mergeCount} merges</span>
            <span>{progress}/100 XP</span>
          </div>
        </div>
      )}

      {showMinimap && (
        <div className="gitex-minimap-wrap">
        <div className="gitex-minimap-label">
          <span>Timeline Minimap</span>
          <span className="gitex-minimap-hint">Click or drag to jump</span>
        </div>
        <div
          ref={trackRef}
          className="gitex-minimap-track"
          onMouseDown={(e) => {
            setDragging(true);
            scrubFromClientX(e.clientX);
          }}
          onMouseMove={(e) => {
            if (dragging) scrubFromClientX(e.clientX);
          }}
          onMouseUp={() => setDragging(false)}
          onMouseLeave={() => setDragging(false)}
        >
          <svg
            className="gitex-minimap-svg"
            viewBox="0 0 1000 44"
            preserveAspectRatio="none"
          >
            {commits.map((c, idx) => {
              const x = commits.length > 1 ? (idx / (commits.length - 1)) * 980 + 10 : 500;
              const y = columns.length > 1 ? 8 + (c.lane / maxLane) * 28 : 22;
              const color = columns[c.lane]?.color ?? '#38bdf8';
              const isSelected = c.hash === selectedHash;
              return (
                <circle
                  key={c.hash}
                  cx={x}
                  cy={y}
                  r={isSelected ? 5 : c.isMerge ? 3.5 : 2.5}
                  fill={isSelected ? '#ffffff' : color}
                  fillOpacity={isSelected ? 1 : 0.85}
                />
              );
            })}
          </svg>
          <div
            className="gitex-minimap-viewport"
            style={{ left: `${vpLeftPct}%`, width: `${vpWidthPct}%` }}
          />
        </div>
      </div>
      )}
    </footer>
  );
}
