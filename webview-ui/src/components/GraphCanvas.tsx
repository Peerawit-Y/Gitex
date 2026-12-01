import type { CommitNode, GraphEdge, PullRequestNode } from '../../../shared/protocol';

const LANE_COLORS = [
  '#38bdf8', // sky
  '#a78bfa', // violet
  '#34d399', // emerald
  '#fb923c', // orange
  '#f472b6', // pink
  '#facc15', // yellow
  '#2dd4bf', // teal
  '#f87171', // red
];

export const ROW_HEIGHT = 34;
const LANE_WIDTH = 18;
const LEFT_PAD = 14;

export function getLaneColor(colorIndex: number): string {
  return LANE_COLORS[Math.abs(colorIndex) % LANE_COLORS.length];
}

function formatRelativeDate(iso: string): string {
  if (!iso) return '';
  const diffSec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString();
}

interface GraphCanvasProps {
  commits: CommitNode[];
  edges: GraphEdge[];
  prsByCommit: Map<string, PullRequestNode[]>;
  selectedHash: string | null;
  onSelectCommit: (commit: CommitNode) => void;
  hasMore: boolean;
  onLoadMore: () => void;
}

export function GraphCanvas({
  commits,
  edges,
  prsByCommit,
  selectedHash,
  onSelectCommit,
  hasMore,
  onLoadMore,
}: GraphCanvasProps) {
  const indexByHash = new Map<string, number>();
  let maxLane = 0;
  commits.forEach((c, idx) => {
    indexByHash.set(c.hash, idx);
    if (c.lane > maxLane) maxLane = c.lane;
  });

  const graphWidth = LEFT_PAD * 2 + (maxLane + 1) * LANE_WIDTH;
  const totalHeight = commits.length * ROW_HEIGHT;

  return (
    <div className="gitex-graph-scroll">
      <div className="gitex-graph-container" style={{ minHeight: totalHeight }}>
        <svg
          className="gitex-svg"
          width={graphWidth}
          height={totalHeight}
          style={{ width: graphWidth, height: totalHeight }}
        >
          {edges.map((edge, i) => {
            const fromIdx = indexByHash.get(edge.fromHash);
            const toIdx = indexByHash.get(edge.toHash);
            if (fromIdx === undefined || toIdx === undefined) return null;

            const x1 = LEFT_PAD + edge.fromLane * LANE_WIDTH;
            const y1 = fromIdx * ROW_HEIGHT + ROW_HEIGHT / 2;
            const x2 = LEFT_PAD + edge.toLane * LANE_WIDTH;
            const y2 = toIdx * ROW_HEIGHT + ROW_HEIGHT / 2;
            const color = getLaneColor(edge.colorIndex);

            if (x1 === x2) {
              return (
                <line
                  key={`${edge.fromHash}-${edge.toHash}-${i}`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={color}
                  strokeWidth={2}
                  strokeOpacity={0.85}
                />
              );
            }

            const midY = y1 + Math.min(ROW_HEIGHT * 0.85, (y2 - y1) * 0.5);
            const d = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${y1}, ${x2} ${midY} L ${x2} ${y2}`;
            return (
              <path
                key={`${edge.fromHash}-${edge.toHash}-${i}`}
                d={d}
                fill="none"
                stroke={color}
                strokeWidth={2}
                strokeDasharray={edge.kind === 'merge' ? '4 2' : undefined}
                strokeOpacity={0.9}
              />
            );
          })}

          {commits.map((commit, idx) => {
            const cx = LEFT_PAD + commit.lane * LANE_WIDTH;
            const cy = idx * ROW_HEIGHT + ROW_HEIGHT / 2;
            const color = getLaneColor(commit.colorIndex);
            const isSelected = commit.hash === selectedHash;

            return (
              <g key={commit.hash}>
                {isSelected && (
                  <circle cx={cx} cy={cy} r={8} fill={color} fillOpacity={0.22} />
                )}
                {commit.isMerge ? (
                  <>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={5.5}
                      fill="var(--vscode-editor-background, #1e1e1e)"
                      stroke={color}
                      strokeWidth={2.2}
                    />
                    <circle cx={cx} cy={cy} r={2} fill={color} />
                  </>
                ) : (
                  <circle cx={cx} cy={cy} r={4.2} fill={color} />
                )}
              </g>
            );
          })}
        </svg>

        <div className="gitex-rows">
          {commits.map((commit) => {
            const isSelected = commit.hash === selectedHash;
            const color = getLaneColor(commit.colorIndex);
            const linkedPrs = prsByCommit.get(commit.hash) ?? [];

            return (
              <div
                key={commit.hash}
                className={`gitex-row ${isSelected ? 'gitex-row-selected' : ''}`}
                style={{ height: ROW_HEIGHT, paddingLeft: graphWidth + 8 }}
                onClick={() => onSelectCommit(commit)}
              >
                <div className="gitex-row-main">
                  {commit.refs.branches.map((b) => (
                    <span
                      key={`${b.isRemote ? 'r' : 'l'}:${b.name}`}
                      className={`gitex-ref ${
                        b.isCurrent
                          ? 'gitex-ref-head'
                          : b.isRemote
                            ? 'gitex-ref-remote'
                            : 'gitex-ref-local'
                      }`}
                      style={b.isCurrent ? { borderColor: color } : undefined}
                    >
                      {b.isCurrent ? `● ${b.name}` : b.name}
                    </span>
                  ))}
                  {commit.refs.tags.map((t) => (
                    <span key={t.name} className="gitex-ref gitex-ref-tag">
                      🏷 {t.name}
                    </span>
                  ))}
                  {linkedPrs.map((pr) => (
                    <span
                      key={pr.id}
                      className={`gitex-pr-badge gitex-pr-state-${pr.state}`}
                      title={`PR #${pr.number}: ${pr.sourceBranch} → ${pr.targetBranch} (${pr.state})`}
                    >
                      PR #{pr.number} · {pr.state.toUpperCase()}
                    </span>
                  ))}
                  {commit.isMerge && (
                    <span className="gitex-merge-tag" title="Merge commit">
                      MERGE
                    </span>
                  )}
                  <span className="gitex-subject" title={commit.subject}>
                    {commit.subject}
                  </span>
                </div>

                <div className="gitex-row-meta">
                  <span className="gitex-author">{commit.authorName}</span>
                  <span className="gitex-date">{formatRelativeDate(commit.authorDate)}</span>
                  <code className="gitex-hash">{commit.shortHash}</code>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {hasMore && (
        <div className="gitex-load-more">
          <button type="button" className="gitex-btn" onClick={onLoadMore}>
            Load more commits
          </button>
        </div>
      )}
    </div>
  );
}
