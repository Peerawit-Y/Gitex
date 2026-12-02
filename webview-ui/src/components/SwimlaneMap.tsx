import { useEffect, useMemo, useRef, useState } from 'react';
import type { CommitNode, PullRequestNode } from '../../../shared/protocol';
import { computeAncestorSet, type SwimlaneData } from '../utils/swimlaneBuilder';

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
  selectedHash: string | null;
  compareHash: string | null;
  onSelectCommit: (commit: CommitNode, shiftKey: boolean) => void;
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
  selectedHash,
  compareHash,
  onSelectCommit,
  onCheckoutBranch,
  onPullBranch,
  onMergeBranch,
  onOpenExternal,
  hasMore,
  onLoadMore,
}: SwimlaneMapProps) {
  const [zoom, setZoom] = useState<number>(1);
  const [tracePath, setTracePath] = useState<boolean>(true);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const { columns, commits, edges, openPrs, laneByBranch } = data;

  // Order oldest -> newest from Left -> Right for natural horizontal reading
  const orderedCommits = useMemo(() => [...commits].reverse(), [commits]);

  const indexByHash = useMemo(() => {
    const map = new Map<string, number>();
    orderedCommits.forEach((c, idx) => map.set(c.hash, idx));
    return map;
  }, [orderedCommits]);

  const ancestorSet = useMemo(
    () => (tracePath && selectedHash ? computeAncestorSet(commits, selectedHash) : new Set<string>()),
    [commits, selectedHash, tracePath],
  );
  const isTracing = tracePath && Boolean(selectedHash) && ancestorSet.size > 0;

  const prExtraWidth = openPrs.length > 0 ? 180 : 40;
  const canvasWidth = Math.max(orderedCommits.length * STEP_WIDTH + LEFT_PAD * 2 + prExtraWidth, 720);
  const canvasHeight = Math.max(columns.length * LANE_HEIGHT + TOP_PAD * 2, 260);

  const commitCenterX = (idx: number) => LEFT_PAD + idx * STEP_WIDTH + CARD_WIDTH / 2;
  const laneCenterY = (lane: number) => TOP_PAD + lane * LANE_HEIGHT + LANE_HEIGHT / 2;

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
          <button
            type="button"
            className={`gitex-btn ${tracePath ? 'gitex-btn-active' : ''}`}
            onClick={() => setTracePath(!tracePath)}
            title="Highlight ancestor path of selected commit"
          >
            Path Tracer
          </button>
          {[0.8, 1, 1.15].map((z) => (
            <button
              key={z}
              type="button"
              className={`gitex-btn ${zoom === z ? 'gitex-btn-active' : ''}`}
              onClick={() => setZoom(z)}
            >
              {Math.round(z * 100)}%
            </button>
          ))}
        </div>
      </div>

      {/* Horizontal Scrollable 2D Swimlane */}
      <div className="hswim-scroll" ref={scrollRef}>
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
            {columns.map((col) => (
              <div
                key={col.lane}
                className={`hswim-lane-header ${col.isCurrent ? 'hswim-lane-current' : ''}`}
                style={{
                  top: TOP_PAD + col.lane * LANE_HEIGHT,
                  height: LANE_HEIGHT,
                }}
              >
                <div className="hswim-lane-title">
                  <span className="swimlane-col-dot" style={{ background: col.color }} />
                  <span className="swimlane-col-name" title={col.name}>
                    {col.name}
                  </span>
                  {col.isCurrent && <span className="swimlane-head-badge">HEAD</span>}
                </div>
                <div className="swimlane-col-stats">
                  <span>{col.commitCount} commits</span>
                  {col.worktreeFolder && (
                    <span className="swimlane-wt-badge" title={`Worktree: ${col.worktreeFolder}`}>
                      🌲 {col.worktreeFolder}
                    </span>
                  )}
                </div>
                {col.hasRealBranch && (
                  <div className="swimlane-col-actions">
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
            {columns.map((col) => (
              <div
                key={`hrail-${col.lane}`}
                className="hswim-track"
                style={{
                  top: TOP_PAD + col.lane * LANE_HEIGHT,
                  height: LANE_HEIGHT,
                  width: canvasWidth,
                }}
              >
                <div className="hswim-track-line" style={{ background: col.color }} />
              </div>
            ))}

            {/* SVG Edges & Arrows Layer */}
            <svg className="swimlane-svg" width={canvasWidth} height={canvasHeight}>
              <defs>
                {columns.map((col) => (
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
                  const laneColor = columns[edge.fromLane]?.color ?? '#38bdf8';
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
                const branchColor = columns[branchLane]?.color ?? '#a78bfa';

                if (isMergeEdge) {
                  // Route merge arrow cleanly into the bottom/top edge of target card so it never collides with horizontal trunk line
                  const fromTop = parentY < childY;
                  const targetX = commitCenterX(childIdx);
                  const targetY = fromTop ? childY - CARD_HEIGHT / 2 : childY + CARD_HEIGHT / 2;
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
                const srcLane = laneByBranch.get(pr.sourceBranch) ?? Math.min(1, columns.length - 1);
                const dstLane = laneByBranch.get(pr.targetBranch) ?? 0;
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

            {/* Horizontal Commit Cards */}
            {orderedCommits.map((commit, idx) => {
              const cx = commitCenterX(idx);
              const cy = laneCenterY(commit.lane);
              const colColor = columns[commit.lane]?.color ?? '#38bdf8';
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
                    top: cy - CARD_HEIGHT / 2,
                    width: CARD_WIDTH,
                    height: CARD_HEIGHT,
                  }}
                  onClick={(e) => onSelectCommit(commit, e.shiftKey)}
                >
                  <div className="lane-card-top">
                    <span className="swimlane-col-dot" style={{ background: colColor }} />
                    <code className="lane-card-sha">{commit.shortHash}</code>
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
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
