import type { CommitNode, GraphEdge, PullRequestNode, WorktreeInfo } from '../../../shared/protocol';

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
  worktreeFolder?: string;
  hasRealBranch: boolean;
  ahead?: number;
  behind?: number;
  conflictFiles?: string[];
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
  allCommits: CommitNode[],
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

  // 2. Infer from any merge commit whose merged parent is in this lane
  const laneHashSet = new Set(laneCommits.map((c) => c.hash));
  for (const mc of allCommits) {
    if (!mc.isMerge || mc.parents.length < 2) continue;
    if (mc.parents.slice(1).some((p) => laneHashSet.has(p))) {
      const integrate = mc.subject.match(/integrate\s+([^\s]+)\s+into/i);
      if (integrate) return integrate[1];
      const quoted = mc.subject.match(/Merge branch ['"]([^'"]+)['"]/i);
      if (quoted) return quoted[1];
      const prFrom = mc.subject.match(/from\s+[^/\s]+\/([^\s]+)/i);
      if (prFrom) return prFrom[1];
    }
  }

  // 3. Fallback: conventional commit scope e.g. "feat(pr-github): ..."
  for (const c of laneCommits) {
    const scope = c.subject.match(/^[a-z]+\(([^)]+)\):/i);
    if (scope) return scope[1];
  }

  if (lane === 0) return currentBranch ?? 'main';
  return `branch-${lane}`;
}

export function buildSwimlaneData(
  commits: CommitNode[],
  edges: GraphEdge[],
  pullRequests: PullRequestNode[],
  worktrees: WorktreeInfo[],
  currentBranch: string | null,
): SwimlaneData {
  const maxLane = commits.reduce((max, c) => Math.max(max, c.lane), 0);
  const commitsByLane = new Map<number, CommitNode[]>();
  const wtByBranch = new Map<string, WorktreeInfo>();
  for (const wt of worktrees) {
    if (wt.branch) wtByBranch.set(wt.branch, wt);
  }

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
    const name = inferLaneName(lane, laneCommits, commits, currentBranch);
    const hasRealBranch =
      laneCommits.some((c) => c.refs.branches.length > 0) ||
      (lane === 0 && Boolean(currentBranch));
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

    const wt = wtByBranch.get(name);
    const matchedLocalBranch = laneCommits
      .flatMap((c) => c.refs.branches)
      .find((b) => !b.isRemote && b.name === name);

    columns.push({
      lane,
      name,
      color: LANE_PALETTE[lane % LANE_PALETTE.length],
      isCurrent,
      commitCount: laneCommits.length,
      openPrCount,
      worktreeFolder: wt && !wt.isMain ? wt.folderName : undefined,
      hasRealBranch,
      ahead: matchedLocalBranch?.ahead,
      behind: matchedLocalBranch?.behind,
      conflictFiles: matchedLocalBranch?.conflictFiles,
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

export function computeAncestorSet(commits: CommitNode[], startHash: string | null): Set<string> {
  const result = new Set<string>();
  if (!startHash) return result;

  const byHash = new Map<string, CommitNode>();
  for (const c of commits) byHash.set(c.hash, c);

  const queue: string[] = [startHash];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (result.has(cur)) continue;
    result.add(cur);
    const node = byHash.get(cur);
    if (node) {
      for (const p of node.parents) {
        if (!result.has(p) && byHash.has(p)) {
          queue.push(p);
        }
      }
    }
  }
  return result;
}
