import type { CommitNode, GraphEdge, PullRequestNode } from '../../../shared/protocol';

export const LANE_PALETTE = [
  '#38bdf8', // sky (main)
  '#a78bfa', // violet
  '#34d399', // emerald
  '#fb923c', // orange
  '#f472b6', // pink
  '#facc15', // yellow
  '#2dd4bf', // teal
  '#f87171', // red
];

export interface SwimlaneColumn {
  lane: number;
  name: string;
  color: string;
  isCurrent: boolean;
  commitCount: number;
  openPrCount: number;
}

export interface SwimlaneData {
  columns: SwimlaneColumn[];
  commits: CommitNode[];
  edges: GraphEdge[];
  openPrs: PullRequestNode[];
  laneByBranch: Map<string, number>;
}

function inferLaneName(
  lane: number,
  laneCommits: CommitNode[],
  currentBranch: string | null,
): string {
  // 1. Prefer local branch ref on any commit in this lane
  for (const c of laneCommits) {
    const current = c.refs.branches.find((b) => b.isCurrent);
    if (current) return current.name;
  }
  for (const c of laneCommits) {
    const local = c.refs.branches.find((b) => !b.isRemote);
    if (local) return local.name;
  }
  for (const c of laneCommits) {
    if (c.refs.branches[0]) {
      return c.refs.branches[0].name.replace(/^origin\//, '');
    }
  }

  // 2. Fallback: infer from merge subject if available
  for (const c of laneCommits) {
    const m = c.subject.match(/Merge branch ['"]([^'"]+)['"]/i);
    if (m) return m[1];
  }

  if (lane === 0) return currentBranch ?? 'main';
  return `branch-${lane}`;
}

export function buildSwimlaneData(
  commits: CommitNode[],
  edges: GraphEdge[],
  pullRequests: PullRequestNode[],
  currentBranch: string | null,
): SwimlaneData {
  const maxLane = commits.reduce((max, c) => Math.max(max, c.lane), 0);
  const commitsByLane = new Map<number, CommitNode[]>();

  for (let i = 0; i <= maxLane; i++) {
    commitsByLane.set(i, []);
  }
  for (const c of commits) {
    commitsByLane.get(c.lane)?.push(c);
  }

  const laneByBranch = new Map<string, number>();
  const columns: SwimlaneColumn[] = [];
  const openPrs = pullRequests.filter((pr) => pr.state === 'open' || pr.state === 'draft');

  for (let lane = 0; lane <= maxLane; lane++) {
    const laneCommits = commitsByLane.get(lane) ?? [];
    const name = inferLaneName(lane, laneCommits, currentBranch);
    const isCurrent =
      laneCommits.some((c) => c.refs.branches.some((b) => b.isCurrent)) ||
      (lane === 0 && Boolean(currentBranch) && name === currentBranch);

    laneByBranch.set(name, lane);
    for (const c of laneCommits) {
      for (const b of c.refs.branches) {
        const clean = b.isRemote ? b.name.replace(/^[^/]+\//, '') : b.name;
        if (!laneByBranch.has(clean)) {
          laneByBranch.set(clean, lane);
        }
      }
    }

    const openPrCount = openPrs.filter(
      (pr) => pr.sourceBranch === name || pr.targetBranch === name,
    ).length;

    columns.push({
      lane,
      name,
      color: LANE_PALETTE[lane % LANE_PALETTE.length],
      isCurrent,
      commitCount: laneCommits.length,
      openPrCount,
    });
  }

  return {
    columns,
    commits,
    edges,
    openPrs,
    laneByBranch,
  };
}
