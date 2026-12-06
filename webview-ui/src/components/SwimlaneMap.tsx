import { useEffect, useMemo, useRef, useState } from 'react';
import type { CommitFileChange, CommitNode, PullRequestNode } from '../../../shared/protocol';
import { computeAncestorSet, type SwimlaneData } from '../utils/swimlaneBuilder';
import { GitPet, type PetSpecies } from './GitPet';
import { BottomDock } from './BottomDock';

const SIDEBAR_WIDTH = 190;
const LANE_HEIGHT = 104;
const STEP_WIDTH = 228;
const CARD_WIDTH = 186;
const CARD_HEIGHT = 66;
const LEFT_PAD = 28;
const TOP_PAD = 20;

interface SwimlaneMapProps {
  data: SwimlaneData;
  prsByCommit: Map<string, PullRequestNode[]>;
  uncommittedFiles: CommitFileChange[];
  petSettings: { enabled: boolean; species: PetSpecies };
  selectedHash: string | null;
  compareHash: string | null;
  onSelectCommit: (commit: CommitNode, shiftKey: boolean) => void;
  onCreateBranch: (hash: string) => void;
  onCherryPick: (hash: string) => void;
  onRevertCommit: (hash: string) => void;
  onCheckoutBranch: (branch: string) => void;
  onPullBranch: () => void;
  onMergeBranch: (branch: string) => void;
  onOpenExternal: (url: string) => void;
  hasMore: boolean;
  onLoadMore: () => void;
}

function formatShortDate(iso: string): string {
  if (!iso) return '';
  const diffSec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diffSec < 60) return 'now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d`;
  return new Date(iso).toLocaleDateString();
}

export function SwimlaneMap({
  data,
  prsByCommit,
  uncommittedFiles,
  petSettings,
  selectedHash,
  compareHash,
  onSelectCommit,
  onCreateBranch,
  onCherryPick,
  onRevertCommit,
  onCheckoutBranch,
  onPullBranch,
  onMergeBranch,
  onOpenExternal,
  hasMore,
  onLoadMore,
}: SwimlaneMapProps) {
  const [zoom, setZoom] = useState<number>(1);
  const [tracePath, setTracePath] = useState<boolean>(true);
  const [compact, setCompact] = useState<boolean>(false);
  const [namedOnly, setNamedOnly] = useState<boolean>(false);
  const [focusedLane, setFocusedLane] = useState<number | null>(null);
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);
  const [viewMenuOpen, setViewMenuOpen] = useState<boolean>(false);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    commit: CommitNode;
  } | null>(null);
  const [petEnabled, setPetEnabled] = useState<boolean>(petSettings.enabled);
  const [petSpecies, setPetSpecies] = useState<PetSpecies>(petSettings.species);
  const [scrollFrac, setScrollFrac] = useState<number>(1);
  const [viewportFrac, setViewportFrac] = useState<number>(0.3);
  const panStart = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const { columns: allColumns, commits: allCommits, edges, openPrs, laneByBranch } = data;

  // Sync live with VS Code Sidebar Pet Settings
  useEffect(() => {
    setPetEnabled(petSettings.enabled);
    setPetSpecies(petSettings.species);
  }, [petSettings.enabled, petSettings.species]);

  // Close context menu on any outside click
  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [contextMenu]);

  const laneHeight = compact ? 64 : LANE_HEIGHT;
  const cardHeight = compact ? 44 : CARD_HEIGHT;

  // Filter visible lanes when Named Only or Focus Mode is active
  const visibleColumns = useMemo(() => {
    let cols = allColumns;
    if (namedOnly) {
      cols = cols.filter((c) => c.lane === 0 || c.hasRealBranch);
    }
    if (focusedLane !== null) {
      cols = cols.filter((c) => c.lane === 0 || c.lane === focusedLane);
    }
    return cols;
  }, [allColumns, namedOnly, focusedLane]);

  const visibleLaneSet = useMemo(() => new Set(visibleColumns.map((c) => c.lane)), [visibleColumns]);
  const rowIndexByLane = useMemo(() => {
    const map = new Map<number, number>();
    visibleColumns.forEach((col, rowIdx) => map.set(col.lane, rowIdx));
    return map;
  }, [visibleColumns]);

  // Order oldest -> newest from Left -> Right for natural horizontal reading
  const orderedCommits = useMemo(
    () => [...allCommits].filter((c) => visibleLaneSet.has(c.lane)).reverse(),
    [allCommits, visibleLaneSet],
  );

  const indexByHash = useMemo(() => {
    const map = new Map<string, number>();
    orderedCommits.forEach((c, idx) => map.set(c.hash, idx));
    return map;
  }, [orderedCommits]);

  const ancestorSet = useMemo(
    () =>
      tracePath && selectedHash ? computeAncestorSet(allCommits, selectedHash) : new Set<string>(),
    [allCommits, selectedHash, tracePath],
  );
  const isTracing = tracePath && Boolean(selectedHash) && ancestorSet.size > 0;

  const hasWorkingTree = uncommittedFiles.length > 0;
  const prExtraWidth = (openPrs.length > 0 ? 180 : 40) + (hasWorkingTree ? STEP_WIDTH : 0);
  const canvasWidth = Math.max(orderedCommits.length * STEP_WIDTH + LEFT_PAD * 2 + prExtraWidth, 720);
  const canvasHeight = Math.max(visibleColumns.length * laneHeight + TOP_PAD * 2, 220);

  const commitCenterX = (idx: number) => LEFT_PAD + idx * STEP_WIDTH + CARD_WIDTH / 2;
  const laneCenterY = (lane: number) => {
    const rowIdx = rowIndexByLane.get(lane) ?? 0;
    return TOP_PAD + rowIdx * laneHeight + laneHeight / 2;
  };

  const clampZoom = (value: number) => Math.min(2, Math.max(0.3, Math.round(value * 100) / 100));

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = -e.deltaY * 0.002;
      setZoom((prev) => clampZoom(prev + delta));
    }
  };

  const handlePanStart = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('.lane-card, .hswim-lane-header, button, input, .swimlane-pr-arrow-group')) {
      return;
    }
    const el = scrollRef.current;
    if (!el) return;
    setIsPanning(true);
    panStart.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop };
  };

  const handlePanMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isPanning || !panStart.current || !scrollRef.current) return;
    const dx = e.clientX - panStart.current.x;
    const dy = e.clientY - panStart.current.y;
    scrollRef.current.scrollLeft = panStart.current.left - dx;
    scrollRef.current.scrollTop = panStart.current.top - dy;
  };

  const handlePanEnd = () => {
    setIsPanning(false);
    panStart.current = null;
  };

  const handleCopySha = (e: React.MouseEvent, commit: CommitNode) => {
    e.stopPropagation();
    void navigator.clipboard?.writeText(commit.hash);
    setToast(`Copied ${commit.shortHash} ✓`);
    setTimeout(() => setToast((cur) => (cur === `Copied ${commit.shortHash} ✓` ? null : cur)), 1600);
  };

  // Keyboard navigation: Left/Right to step commits, +/-/0 for zoom
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === '=' || e.key === '+') {
        setZoom((z) => clampZoom(z + 0.15));
      } else if (e.key === '-') {
        setZoom((z) => clampZoom(z - 0.15));
      } else if (e.key === '0') {
        setZoom(1);
      } else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && orderedCommits.length > 0) {
        e.preventDefault();
        const curIdx = selectedHash ? (indexByHash.get(selectedHash) ?? orderedCommits.length - 1) : orderedCommits.length - 1;
        const nextIdx =
          e.key === 'ArrowRight'
            ? Math.min(orderedCommits.length - 1, curIdx + 1)
            : Math.max(0, curIdx - 1);
        onSelectCommit(orderedCommits[nextIdx], false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [orderedCommits, selectedHash, indexByHash, onSelectCommit]);

  const updateScrollMetrics = () => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = Math.max(1, el.scrollWidth - el.clientWidth);
    setScrollFrac(Math.min(1, Math.max(0, el.scrollLeft / maxScroll)));
    setViewportFrac(Math.min(1, el.clientWidth / Math.max(1, el.scrollWidth)));
  };

  const handleScrubTo = (fraction: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    el.scrollLeft = fraction * maxScroll;
    updateScrollMetrics();
  };

  const scrollToLatest = () => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' });
    }
  };

  // Auto-scroll to latest commits on right when repo first loads
  useEffect(() => {
    const el = scrollRef.current;
    if (el && orderedCommits.length > 0) {
      el.scrollLeft = el.scrollWidth;
      updateScrollMetrics();
    }
  }, [orderedCommits.length]);

  return (
    <div className="swimlane-wrapper">
      {/* Controls & Color Legend */}
      <div className="swimlane-controls">
        <div className="swimlane-legend">
          <span className="legend-chip legend-trunk">━━ Commit</span>
          <span className="legend-chip" style={{ color: '#60a5fa' }}>╰━ Branch (Fork)</span>
          <span className="legend-chip legend-merge">┄▶ Merge</span>
          <span className="legend-chip" style={{ color: '#facc15' }}>◆ Squash</span>
          <span className="legend-chip legend-open">┄▶ Open PR</span>
        </div>
        <div className="swimlane-zoom">
          {hasMore && (
            <button type="button" className="gitex-btn" onClick={onLoadMore}>
              ← Earlier
            </button>
          )}
          <button type="button" className="gitex-btn" onClick={scrollToLatest}>
            Latest ➔
          </button>
          {focusedLane !== null && (
            <button
              type="button"
              className="gitex-btn gitex-btn-active"
              onClick={() => setFocusedLane(null)}
              title="Exit branch focus mode"
            >
              Show All Lanes ✕
            </button>
          )}
          <div className="gitex-view-menu-wrap">
            <button
              type="button"
              className={`gitex-btn ${viewMenuOpen ? 'gitex-btn-active' : ''}`}
              onClick={() => setViewMenuOpen((o) => !o)}
              title="View options"
            >
              ⚙ View
            </button>
            {viewMenuOpen && (
              <div className="gitex-view-popover">
                <label className="gitex-pop-row">
                  <input
                    type="checkbox"
                    checked={tracePath}
                    onChange={(e) => setTracePath(e.target.checked)}
                  />
                  <span>Path Tracer</span>
                </label>
                <label className="gitex-pop-row">
                  <input
                    type="checkbox"
                    checked={namedOnly}
                    onChange={(e) => setNamedOnly(e.target.checked)}
                  />
                  <span>Named Branches Only</span>
                </label>
                <label className="gitex-pop-row">
                  <input
                    type="checkbox"
                    checked={compact}
                    onChange={(e) => setCompact(e.target.checked)}
                  />
                  <span>Compact Rows</span>
                </label>
                <label className="gitex-pop-row">
                  <input
                    type="checkbox"
                    checked={petEnabled}
                    onChange={(e) => setPetEnabled(e.target.checked)}
                  />
                  <span>🐾 Git Pet</span>
                  {petEnabled && (
                    <button
                      type="button"
                      className="gitex-btn"
                      style={{ marginLeft: 'auto', padding: '1px 6px' }}
                      onClick={(e) => {
                        e.preventDefault();
                        setPetSpecies((s) => (s === 'cat' ? 'dog' : s === 'dog' ? 'fox' : 'cat'));
                      }}
                    >
                      {petSpecies === 'cat' ? '🐱' : petSpecies === 'dog' ? '🐶' : '🦊'}
                    </button>
                  )}
                </label>
              </div>
            )}
          </div>
          <button
            type="button"
            className="gitex-btn"
            onClick={() => setZoom((z) => clampZoom(z - 0.15))}
            title="Zoom out"
          >
            −
          </button>
          <input
            type="range"
            min={30}
            max={200}
            step={5}
            value={Math.round(zoom * 100)}
            onChange={(e) => setZoom(clampZoom(Number(e.target.value) / 100))}
            style={{ width: 84, accentColor: '#38bdf8', cursor: 'pointer' }}
            title="Free zoom (30% - 200%) · Tip: Cmd/Ctrl + Scroll or Pinch"
          />
          <button
            type="button"
            className="gitex-btn"
            onClick={() => setZoom((z) => clampZoom(z + 0.15))}
            title="Zoom in"
          >
            +
          </button>
          <button
            type="button"
            className="gitex-btn"
            onClick={() => setZoom(1)}
            title="Reset zoom to 100%"
          >
            {Math.round(zoom * 100)}%
          </button>
        </div>
      </div>

      {/* Horizontal Scrollable 2D Swimlane (Drag-to-Pan + Pinch Zoom) */}
      <div
        className={`hswim-scroll ${isPanning ? 'hswim-panning' : ''}`}
        ref={scrollRef}
        onScroll={updateScrollMetrics}
        onWheel={handleWheelZoom}
        onMouseDown={handlePanStart}
        onMouseMove={handlePanMove}
        onMouseUp={handlePanEnd}
        onMouseLeave={handlePanEnd}
      >
        <div
          className="hswim-stage"
          style={{
            width: SIDEBAR_WIDTH + canvasWidth * zoom,
            height: canvasHeight * zoom,
          }}
        >
          {/* Sticky Left Branch Lane Headers */}
          <div
            className="hswim-sidebar"
            style={{
              width: SIDEBAR_WIDTH,
              height: canvasHeight,
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
            }}
          >
            {visibleColumns.map((col, rowIdx) => (
              <div
                key={col.lane}
                className={`hswim-lane-header ${col.isCurrent ? 'hswim-lane-current' : ''} ${
                  focusedLane === col.lane ? 'hswim-lane-focused' : ''
                }`}
                style={{
                  top: TOP_PAD + rowIdx * laneHeight,
                  height: laneHeight,
                  cursor: 'pointer',
                }}
                onClick={() =>
                  setFocusedLane((prev) => (prev === col.lane ? null : col.lane))
                }
                title="Click to focus this branch (+ main). Click again to show all."
              >
                <div className="hswim-lane-title">
                  <span className="swimlane-col-dot" style={{ background: col.color }} />
                  <span className="swimlane-col-name" title={col.name}>
                    {col.name}
                  </span>
                  {col.isCurrent && <span className="swimlane-head-badge">HEAD</span>}
                </div>
                {!compact && (
                  <div className="swimlane-col-stats">
                    <span>{col.commitCount} commits</span>
                    {(col.ahead ?? 0) > 0 && (
                      <span
                        className="swimlane-ahead-badge"
                        title={`${col.ahead} commit(s) ahead`}
                      >
                        ↑{col.ahead}
                      </span>
                    )}
                    {(col.behind ?? 0) > 0 && (
                      <span
                        className="swimlane-behind-badge"
                        title={`${col.behind} commit(s) behind — consider merging/rebasing`}
                      >
                        ↓{col.behind}
                      </span>
                    )}
                    {col.conflictFiles && col.conflictFiles.length > 0 && (
                      <span
                        className="swimlane-conflict-badge"
                        title={`Merge conflict detected with base branch:\n${col.conflictFiles.join('\n')}`}
                      >
                        ⚠ {col.conflictFiles.length} conflict{col.conflictFiles.length === 1 ? '' : 's'}
                      </span>
                    )}
                    {col.worktreeFolder && (
                      <span className="swimlane-wt-badge" title={`Worktree: ${col.worktreeFolder}`}>
                        🌲 {col.worktreeFolder}
                      </span>
                    )}
                  </div>
                )}
                {!compact && col.hasRealBranch && (
                  <div className="swimlane-col-actions" onClick={(e) => e.stopPropagation()}>
                    {col.isCurrent ? (
                      <button
                        type="button"
                        className="swimlane-action-btn"
                        onClick={onPullBranch}
                      >
                        ↓ Pull
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="swimlane-action-btn"
                          onClick={() => onCheckoutBranch(col.name)}
                        >
                          Checkout
                        </button>
                        <button
                          type="button"
                          className="swimlane-action-btn"
                          onClick={() => onMergeBranch(col.name)}
                        >
                          Merge
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Horizontal Timeline Canvas */}
          <div
            className="hswim-canvas"
            style={{
              left: SIDEBAR_WIDTH,
              width: canvasWidth,
              height: canvasHeight,
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
            }}
          >
            {/* Background Horizontal Lane Rails */}
            {visibleColumns.map((col, rowIdx) => (
              <div
                key={`hrail-${col.lane}`}
                className="hswim-track"
                style={{
                  top: TOP_PAD + rowIdx * laneHeight,
                  height: laneHeight,
                  width: canvasWidth,
                }}
              >
                <div className="hswim-track-line" style={{ background: col.color }} />
              </div>
            ))}

            {/* SVG Edges & Arrows Layer */}
            <svg className="swimlane-svg" width={canvasWidth} height={canvasHeight}>
              <defs>
                {allColumns.map((col) => (
                  <marker
                    key={`harrow-${col.lane}`}
                    id={`harrow-lane-${col.lane}`}
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill={col.color} />
                  </marker>
                ))}
                <marker
                  id="harrow-pr"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#34d399" />
                </marker>
              </defs>

              {/* Commit-to-Parent Horizontal Edges (parent on left -> child on right) */}
              {edges.map((edge, i) => {
                const childIdx = indexByHash.get(edge.fromHash);
                const parentIdx = indexByHash.get(edge.toHash);
                if (childIdx === undefined || parentIdx === undefined) return null;

                const parentX = commitCenterX(parentIdx) + CARD_WIDTH / 2;
                const parentY = laneCenterY(edge.toLane);
                const childX = commitCenterX(childIdx) - CARD_WIDTH / 2;
                const childY = laneCenterY(edge.fromLane);

                const edgeInTrace =
                  !isTracing || (ancestorSet.has(edge.fromHash) && ancestorSet.has(edge.toHash));

                // Same lane: solid horizontal line in that lane's exact color
                if (edge.fromLane === edge.toLane) {
                  const laneColor = allColumns[edge.fromLane]?.color ?? '#38bdf8';
                  return (
                    <line
                      key={`${edge.fromHash}-${edge.toHash}-${i}`}
                      x1={parentX}
                      y1={parentY}
                      x2={childX}
                      y2={childY}
                      stroke={laneColor}
                      strokeWidth={edgeInTrace && isTracing ? 3.2 : 2.5}
                      strokeOpacity={edgeInTrace ? 0.9 : 0.14}
                    />
                  );
                }

                // Cross-lane Fork or Merge: color matches the side-branch lane
                const isMergeEdge = edge.kind === 'merge';
                const branchLane = isMergeEdge ? edge.toLane : edge.fromLane;
                const branchColor = allColumns[branchLane]?.color ?? '#a78bfa';

                if (isMergeEdge) {
                  // Route merge arrow cleanly into the bottom/top edge of target card so it never collides with horizontal trunk line
                  const fromTop = parentY < childY;
                  const targetX = commitCenterX(childIdx);
                  const targetY = fromTop ? childY - cardHeight / 2 : childY + cardHeight / 2;
                  const ctrlX = targetX;
                  const ctrlY = parentY;
                  const d = `M ${parentX} ${parentY} Q ${ctrlX} ${ctrlY}, ${targetX} ${targetY}`;
                  // Exact midpoint of quadratic Bezier Q(P0, P1, P2) at t = 0.5
                  const labelX = 0.25 * parentX + 0.5 * ctrlX + 0.25 * targetX;
                  const labelY = 0.25 * parentY + 0.5 * ctrlY + 0.25 * targetY;

                  return (
                    <g key={`${edge.fromHash}-${edge.toHash}-${i}`}>
                      <path
                        d={d}
                        fill="none"
                        className={edgeInTrace && isTracing ? 'gitex-flow-anim' : undefined}
                        stroke={branchColor}
                        strokeWidth={edgeInTrace && isTracing ? 3.2 : 2.4}
                        strokeDasharray="6 3"
                        strokeOpacity={edgeInTrace ? 0.95 : 0.12}
                        markerEnd={edgeInTrace ? `url(#harrow-lane-${branchLane})` : undefined}
                      />
                      {edgeInTrace && (
                        <>
                          <rect
                            x={labelX - 22}
                            y={labelY - 8}
                            width={44}
                            height={16}
                            rx={8}
                            fill="#1e1e1e"
                            stroke={branchColor}
                            strokeWidth={1}
                          />
                          <text
                            x={labelX}
                            y={labelY + 3}
                            textAnchor="middle"
                            fill={branchColor}
                            fontSize="9"
                            fontWeight="700"
                          >
                            Merge
                          </text>
                        </>
                      )}
                    </g>
                  );
                }

                // Fork / Branch-off curve
                const midX = (parentX + childX) / 2;
                const d = `M ${parentX} ${parentY} C ${midX} ${parentY}, ${midX} ${childY}, ${childX} ${childY}`;
                const labelX = midX;
                const labelY = (parentY + childY) / 2;

                return (
                  <g key={`${edge.fromHash}-${edge.toHash}-${i}`}>
                    <path
                      d={d}
                      fill="none"
                      stroke={branchColor}
                      strokeWidth={edgeInTrace && isTracing ? 3.2 : 2.4}
                      strokeOpacity={edgeInTrace ? 0.92 : 0.12}
                    />
                    {edgeInTrace && (
                      <>
                        <rect
                          x={labelX - 24}
                          y={labelY - 8}
                          width={48}
                          height={16}
                          rx={8}
                          fill="#1e1e1e"
                          stroke={branchColor}
                          strokeWidth={1}
                        />
                        <text
                          x={labelX}
                          y={labelY + 3}
                          textAnchor="middle"
                          fill={branchColor}
                          fontSize="9"
                          fontWeight="700"
                        >
                          Branch
                        </text>
                      </>
                    )}
                  </g>
                );
              })}

              {/* Open PR Arrows on the Right Edge */}
              {openPrs.map((pr, idx) => {
                const srcLane =
                  laneByBranch.get(pr.sourceBranch) ?? Math.min(1, allColumns.length - 1);
                const dstLane = laneByBranch.get(pr.targetBranch) ?? 0;
                if (!visibleLaneSet.has(srcLane) || !visibleLaneSet.has(dstLane)) return null;
                const x = LEFT_PAD + orderedCommits.length * STEP_WIDTH + 30 + idx * 24;
                const y1 = laneCenterY(srcLane);
                const y2 = laneCenterY(dstLane);
                const midY = (y1 + y2) / 2;

                return (
                  <g
                    key={pr.id}
                    className="swimlane-pr-arrow-group"
                    onClick={() => onOpenExternal(pr.url)}
                    style={{ cursor: 'pointer' }}
                  >
                    <path
                      d={`M ${x} ${y1} Q ${x + 36} ${midY}, ${x} ${y2}`}
                      fill="none"
                      className="gitex-flow-anim"
                      stroke="#34d399"
                      strokeWidth={2.5}
                      strokeDasharray="6 4"
                      markerEnd="url(#harrow-pr)"
                    />
                    <rect
                      x={x + 12}
                      y={midY - 10}
                      width={96}
                      height={20}
                      rx={10}
                      fill="#064e3b"
                      stroke="#34d399"
                      strokeWidth={1}
                    />
                    <text
                      x={x + 60}
                      y={midY + 3}
                      textAnchor="middle"
                      fill="#6ee7b7"
                      fontSize="10"
                      fontWeight="700"
                    >
                      PR #{pr.number} · {pr.state.toUpperCase()}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Git Pet walking along the main branch rail */}
            {petEnabled && orderedCommits.length > 0 && (
              <GitPet
                species={petSpecies}
                trackY={laneCenterY(0)}
                maxX={canvasWidth}
                latestCommitHash={orderedCommits[orderedCommits.length - 1]?.hash ?? null}
                latestIsMerge={Boolean(orderedCommits[orderedCommits.length - 1]?.isMerge)}
              />
            )}

            {/* Horizontal Commit Cards */}
            {orderedCommits.map((commit, idx) => {
              const cx = commitCenterX(idx);
              const cy = laneCenterY(commit.lane);
              const colColor = allColumns[commit.lane]?.color ?? '#38bdf8';
              const isSelected = commit.hash === selectedHash;
              const isCompare = commit.hash === compareHash;
              const isDimmed = isTracing && !ancestorSet.has(commit.hash) && !isCompare;
              const linkedPrs = prsByCommit.get(commit.hash) ?? [];

              return (
                <div
                  key={commit.hash}
                  className={`lane-card ${commit.isMerge ? 'lane-card-merge' : ''} ${
                    isSelected ? 'lane-card-selected' : ''
                  } ${isCompare ? 'lane-card-compare' : ''} ${isDimmed ? 'lane-card-dimmed' : ''}`}
                  style={{
                    left: cx - CARD_WIDTH / 2,
                    top: cy - cardHeight / 2,
                    width: CARD_WIDTH,
                    height: cardHeight,
                  }}
                  onClick={(e) => onSelectCommit(commit, e.shiftKey)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setContextMenu({ x: e.clientX, y: e.clientY, commit });
                  }}
                >
                  <div className="lane-card-top">
                    <span className="swimlane-col-dot" style={{ background: colColor }} />
                    <code
                      className="lane-card-sha lane-card-sha-copy"
                      onClick={(e) => handleCopySha(e, commit)}
                      title="Click to copy full SHA"
                    >
                      {commit.shortHash}
                    </code>
                    {commit.isMerge && <span className="gitex-merge-tag">MERGE</span>}
                    {!commit.isMerge && /\(#\d+\)\s*$/.test(commit.subject) && (
                      <span
                        className="gitex-merge-tag"
                        style={{ background: 'rgba(250, 204, 21, 0.2)', color: '#fde047' }}
                      >
                        SQUASH
                      </span>
                    )}
                    {linkedPrs.slice(0, 1).map((pr) => (
                      <span
                        key={pr.id}
                        className={`gitex-pr-badge gitex-pr-state-${pr.state}`}
                      >
                        #{pr.number}
                      </span>
                    ))}
                    <span className="lane-card-time">{formatShortDate(commit.authorDate)}</span>
                  </div>
                  <div className="lane-card-subject" title={commit.subject}>
                    {commit.subject}
                  </div>
                  {!compact && (
                    <div className="lane-card-footer">
                      <span className="lane-card-author">{commit.authorName}</span>
                      <div className="lane-card-refs">
                        {commit.refs.branches.slice(0, 1).map((b) => (
                          <span
                            key={`${b.isRemote ? 'r' : 'l'}:${b.name}`}
                            className={`lane-ref-pill ${
                              b.isCurrent
                                ? 'lane-ref-head'
                                : b.isRemote
                                  ? 'lane-ref-remote'
                                  : 'lane-ref-local'
                            }`}
                            title={b.name}
                          >
                            {b.isCurrent ? `◎ ${b.name}` : b.isRemote ? `☁ ${b.name}` : `⎇ ${b.name}`}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            {/* Uncommitted Working Tree Card after latest commit */}
            {hasWorkingTree && orderedCommits.length > 0 && (
              <div
                className="lane-card lane-card-working"
                style={{
                  left: commitCenterX(orderedCommits.length) - CARD_WIDTH / 2,
                  top: laneCenterY(0) - cardHeight / 2,
                  width: CARD_WIDTH,
                  height: cardHeight,
                }}
                title={uncommittedFiles.map((f) => `${f.status} ${f.path}`).join('\n')}
              >
                <div className="lane-card-top">
                  <span className="swimlane-col-dot" style={{ background: '#facc15' }} />
                  <code className="lane-card-sha" style={{ color: '#fde047' }}>
                    WORKING TREE
                  </code>
                  <span className="lane-card-time">{uncommittedFiles.length} files</span>
                </div>
                <div className="lane-card-subject">
                  ✎ {uncommittedFiles.length} uncommitted change
                  {uncommittedFiles.length === 1 ? '' : 's'}
                </div>
                {!compact && (
                  <div className="lane-card-footer">
                    <span className="lane-card-author">
                      {uncommittedFiles.slice(0, 2).map((f) => f.path.split('/').pop()).join(', ')}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <BottomDock
        commits={orderedCommits}
        columns={allColumns}
        selectedHash={selectedHash}
        petEnabled={petEnabled}
        petSpecies={petSpecies}
        scrollFraction={scrollFrac}
        viewportFraction={viewportFrac}
        onScrubTo={handleScrubTo}
      />

      {contextMenu && (
        <div
          className="gitex-context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="gitex-ctx-header">{contextMenu.commit.shortHash}</div>
          <button
            type="button"
            className="gitex-ctx-item"
            onClick={() => {
              onCreateBranch(contextMenu.commit.hash);
              setContextMenu(null);
            }}
          >
            ⎇ Create Branch from here...
          </button>
          <button
            type="button"
            className="gitex-ctx-item"
            onClick={() => {
              onCherryPick(contextMenu.commit.hash);
              setContextMenu(null);
            }}
          >
            🍒 Cherry-Pick commit
          </button>
          <button
            type="button"
            className="gitex-ctx-item"
            onClick={() => {
              onRevertCommit(contextMenu.commit.hash);
              setContextMenu(null);
            }}
          >
            ↩ Revert commit
          </button>
          <button
            type="button"
            className="gitex-ctx-item"
            onClick={(e) => {
              handleCopySha(e, contextMenu.commit);
              setContextMenu(null);
            }}
          >
            📋 Copy Full SHA
          </button>
        </div>
      )}

      {toast && <div className="gitex-toast">{toast}</div>}
    </div>
  );
}
