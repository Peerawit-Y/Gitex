import { useMemo, useState } from 'react';
import type { CommitNode, PullRequestNode } from '../../../shared/protocol';
import { computeAncestorSet, type SwimlaneData } from '../utils/swimlaneBuilder';

const COL_WIDTH = 250;
const CARD_WIDTH = 216;
const CARD_HEIGHT = 64;
const ROW_HEIGHT = 86;
const TOP_PAD = 24;
const LEFT_PAD = 24;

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
  const { columns, commits, edges, openPrs, laneByBranch } = data;

  const ancestorSet = useMemo(
    () => (tracePath && selectedHash ? computeAncestorSet(commits, selectedHash) : new Set<string>()),
    [commits, selectedHash, tracePath],
  );
  const isTracing = tracePath && Boolean(selectedHash) && ancestorSet.size > 0;

  const indexByHash = new Map<string, number>();
  commits.forEach((c, idx) => indexByHash.set(c.hash, idx));

  const prBandHeight = openPrs.length > 0 ? 58 : 0;
  const totalWidth = Math.max(columns.length * COL_WIDTH + LEFT_PAD * 2, 600);
  const totalHeight = TOP_PAD + prBandHeight + commits.length * ROW_HEIGHT + 40;

  const colCenterX = (lane: number) => LEFT_PAD + lane * COL_WIDTH + COL_WIDTH / 2;
  const rowCenterY = (rowIdx: number) =>
    TOP_PAD + prBandHeight + rowIdx * ROW_HEIGHT + CARD_HEIGHT / 2;

  return (
    <div className="swimlane-wrapper">
      {/* Zoom & Legend Strip */}
      <div className="swimlane-controls">
        <div className="swimlane-legend">
          <span className="legend-chip legend-trunk">● Commit</span>
          <span className="legend-chip legend-merge">━▶ Merge</span>
          <span className="legend-chip legend-open">┄▶ Open PR</span>
          <span className="swimlane-hint">Tip: Shift+Click 2 cards to compare</span>
        </div>
        <div className="swimlane-zoom">
          <button
            type="button"
            className={`gitex-btn ${tracePath ? 'gitex-btn-active' : ''}`}
            onClick={() => setTracePath(!tracePath)}
            title="Highlight ancestor path of selected commit"
          >
            Path Tracer
          </button>
          {[0.75, 1, 1.15].map((z) => (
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

      {/* 2D Scrollable Canvas */}
      <div className="swimlane-scroll">
        <div
          className="swimlane-stage"
          style={{
            width: totalWidth,
            minHeight: totalHeight,
            transform: `scale(${zoom})`,
            transformOrigin: 'top left',
          }}
        >
          {/* Sticky Column Headers */}
          <div className="swimlane-headers" style={{ paddingLeft: LEFT_PAD }}>
            {columns.map((col) => (
              <div
                key={col.lane}
                className={`swimlane-col-header ${col.isCurrent ? 'swimlane-col-current' : ''}`}
                style={{ width: COL_WIDTH, borderTopColor: col.color }}
              >
                <div className="swimlane-col-title">
                  <span className="swimlane-col-dot" style={{ background: col.color }} />
                  <span className="swimlane-col-name" title={col.name}>
                    {col.name}
                  </span>
                  {col.isCurrent && <span className="swimlane-head-badge">HEAD</span>}
                </div>
                <div className="swimlane-col-stats">
                  <span>{col.commitCount} commits</span>
                  {col.openPrCount > 0 && (
                    <span className="swimlane-pr-count">{col.openPrCount} PR</span>
                  )}
                  {col.worktreeFolder && (
                    <span
                      className="swimlane-wt-badge"
                      title={`Checked out in worktree: ${col.worktreeFolder}`}
                    >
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
                        title={`git pull (${col.name})`}
                      >
                        ↓ Pull
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="swimlane-action-btn"
                          onClick={() => onCheckoutBranch(col.name)}
                          title={`git checkout ${col.name}`}
                        >
                          Checkout
                        </button>
                        <button
                          type="button"
                          className="swimlane-action-btn"
                          onClick={() => onMergeBranch(col.name)}
                          title={`git merge ${col.name} into current branch`}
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

          {/* 2D Graph Body */}
          <div className="swimlane-canvas" style={{ width: totalWidth, height: totalHeight }}>
            {/* Background Vertical Lane Tracks */}
            {columns.map((col) => (
              <div
                key={`track-${col.lane}`}
                className="swimlane-track"
                style={{
                  left: LEFT_PAD + col.lane * COL_WIDTH,
                  width: COL_WIDTH,
                  height: totalHeight,
                }}
              >
                <div
                  className="swimlane-track-line"
                  style={{ background: col.color }}
                />
              </div>
            ))}

            {/* SVG Connections Layer (Edges + Cross-Column Merge & PR Arrows) */}
            <svg className="swimlane-svg" width={totalWidth} height={totalHeight}>
              <defs>
                {columns.map((col) => (
                  <marker
                    key={`arrow-${col.lane}`}
                    id={`arrow-lane-${col.lane}`}
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill={col.color} />
                  </marker>
                ))}
                <marker
                  id="arrow-pr"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#34d399" />
                </marker>
              </defs>

              {/* Open PR Cross-Column Arrows at Top */}
              {openPrs.map((pr, idx) => {
                const srcLane = laneByBranch.get(pr.sourceBranch) ?? Math.min(1, columns.length - 1);
                const dstLane = laneByBranch.get(pr.targetBranch) ?? 0;
                const x1 = colCenterX(srcLane);
                const x2 = colCenterX(dstLane);
                const y = TOP_PAD + 18 + idx * 14;
                const midX = (x1 + x2) / 2;

                return (
                  <g
                    key={pr.id}
                    className="swimlane-pr-arrow-group"
                    onClick={() => onOpenExternal(pr.url)}
                    style={{ cursor: 'pointer' }}
                  >
                    <path
                      d={`M ${x1} ${y} Q ${midX} ${y - 16}, ${x2} ${y}`}
                      fill="none"
                      stroke="#34d399"
                      strokeWidth={2.5}
                      strokeDasharray="6 4"
                      markerEnd="url(#arrow-pr)"
                    />
                    <rect
                      x={midX - 68}
                      y={y - 22}
                      width={136}
                      height={18}
                      rx={9}
                      fill="#064e3b"
                      stroke="#34d399"
                      strokeWidth={1}
                    />
                    <text
                      x={midX}
                      y={y - 10}
                      textAnchor="middle"
                      fill="#6ee7b7"
                      fontSize="10"
                      fontWeight="700"
                    >
                      PR #{pr.number}
                      {pr.reviewStatus === 'approved'
                        ? ' · ✓'
                        : pr.reviewStatus === 'changes_requested'
                          ? ' · ✕'
                          : ''}
                      {pr.ciStatus === 'success'
                        ? ' CI✓'
                        : pr.ciStatus === 'failure'
                          ? ' CI✕'
                          : pr.ciStatus === 'running'
                            ? ' CI●'
                            : ''}
                    </text>
                  </g>
                );
              })}

              {/* Commit-to-Parent Edges */}
              {edges.map((edge, i) => {
                const fromIdx = indexByHash.get(edge.fromHash);
                const toIdx = indexByHash.get(edge.toHash);
                if (fromIdx === undefined || toIdx === undefined) return null;

                const x1 = colCenterX(edge.fromLane);
                const y1 = rowCenterY(fromIdx);
                const x2 = colCenterX(edge.toLane);
                const y2 = rowCenterY(toIdx);
                const colColor = columns[edge.toLane]?.color ?? '#38bdf8';

                const edgeInTrace =
                  !isTracing || (ancestorSet.has(edge.fromHash) && ancestorSet.has(edge.toHash));

                if (x1 === x2) {
                  return (
                    <line
                      key={`${edge.fromHash}-${edge.toHash}-${i}`}
                      x1={x1}
                      y1={y1 + CARD_HEIGHT / 2}
                      x2={x2}
                      y2={y2 - CARD_HEIGHT / 2}
                      stroke={colColor}
                      strokeWidth={edgeInTrace && isTracing ? 3 : 2.2}
                      strokeOpacity={edgeInTrace ? 0.85 : 0.14}
                    />
                  );
                }

                // Cross-column smooth Bezier curve (Fork or Merge!)
                // Use the side-branch's own lane color so Fork + Commit + Merge share one consistent color
                const isMergeEdge = edge.kind === 'merge';
                const branchLane = Math.max(edge.fromLane, edge.toLane);
                const branchColor = columns[branchLane]?.color ?? '#a78bfa';

                const goingRight = x2 > x1;
                const startX = goingRight ? x2 - CARD_WIDTH / 2 : x2 + CARD_WIDTH / 2;
                const endX = goingRight ? x1 + CARD_WIDTH / 2 : x1 - CARD_WIDTH / 2;
                const startY = y2;
                const endY = y1;
                const midX = (startX + endX) / 2;
                const d = `M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}`;

                return (
                  <path
                    key={`${edge.fromHash}-${edge.toHash}-${i}`}
                    d={d}
                    fill="none"
                    stroke={branchColor}
                    strokeWidth={edgeInTrace && isTracing ? 3 : 2.2}
                    strokeDasharray={isMergeEdge ? '5 3' : undefined}
                    strokeOpacity={edgeInTrace ? 0.92 : 0.12}
                    markerEnd={
                      isMergeEdge && edgeInTrace ? `url(#arrow-lane-${branchLane})` : undefined
                    }
                  />
                );
              })}
            </svg>

            {/* Positioned 2D Commit Cards */}
            {commits.map((commit, idx) => {
              const cx = colCenterX(commit.lane);
              const cy = rowCenterY(idx);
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
                      {commit.refs.branches.slice(0, 2).map((b) => (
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
                      {commit.refs.tags.slice(0, 1).map((t) => (
                        <span key={t.name} className="lane-ref-pill lane-ref-tag" title={t.name}>
                          🏷 {t.name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {hasMore && (
            <div className="gitex-load-more">
              <button type="button" className="gitex-btn" onClick={onLoadMore}>
                Load more commits
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
