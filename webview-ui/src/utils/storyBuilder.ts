import type { CommitNode, PullRequestNode } from '../../../shared/protocol';

export interface OpenPrStory {
  kind: 'open-pr';
  id: string;
  pr: PullRequestNode;
  linkedCommit?: CommitNode;
}

export interface MergeStory {
  kind: 'merge-story';
  id: string;
  mergeCommit: CommitNode;
  branchLabel: string;
  targetLabel: string;
  branchCommits: CommitNode[];
  linkedPrs: PullRequestNode[];
}

export interface TrunkCommitStory {
  kind: 'trunk-commit';
  id: string;
  commit: CommitNode;
  linkedPrs: PullRequestNode[];
}

export type StoryItem = OpenPrStory | MergeStory | TrunkCommitStory;

function inferBranchName(
  mergeCommit: CommitNode,
  branchCommits: CommitNode[],
  linkedPrs: PullRequestNode[],
): string {
  if (linkedPrs[0]?.sourceBranch) {
    return linkedPrs[0].sourceBranch;
  }

  for (const c of branchCommits) {
    const localRef = c.refs.branches.find((b) => !b.isRemote);
    if (localRef) return localRef.name;
    if (c.refs.branches[0]) return c.refs.branches[0].name;
  }

  // Parse common merge commit messages:
  // "merge: integrate feat/pr-github into main"
  // "Merge pull request #42 from owner/feat-login"
  // "Merge branch 'feat/foo' into main"
  const integrateMatch = mergeCommit.subject.match(/integrate\s+([^\s]+)\s+into/i);
  if (integrateMatch) return integrateMatch[1];

  const branchQuoteMatch = mergeCommit.subject.match(/Merge branch ['"]([^'"]+)['"]/i);
  if (branchQuoteMatch) return branchQuoteMatch[1];

  const prFromMatch = mergeCommit.subject.match(/from\s+[^/\s]+\/([^\s]+)/i);
  if (prFromMatch) return prFromMatch[1];

  return `branch-${mergeCommit.shortHash}`;
}

function inferTargetBranch(
  mergeCommit: CommitNode,
  linkedPrs: PullRequestNode[],
  fallback: string,
): string {
  if (linkedPrs[0]?.targetBranch) {
    return linkedPrs[0].targetBranch;
  }

  // "Merge branch 'dev' into main" / "merge: integrate feat/x into main"
  const intoMatch = mergeCommit.subject.match(/\binto\s+['"]?([^\s'"]+)['"]?/i);
  if (intoMatch) return intoMatch[1];

  // If the merge commit itself has a local branch ref, prefer it
  const localRef = mergeCommit.refs.branches.find((b) => !b.isRemote);
  if (localRef) return localRef.name;

  return fallback;
}

export interface BranchFlowEdge {
  source: string;
  target: string;
  mergeCount: number;
  openPrCount: number;
}

export function extractBranchFlows(stories: StoryItem[]): BranchFlowEdge[] {
  const map = new Map<string, BranchFlowEdge>();

  for (const item of stories) {
    if (item.kind === 'open-pr') {
      const key = `${item.pr.sourceBranch}→${item.pr.targetBranch}`;
      const existing = map.get(key) ?? {
        source: item.pr.sourceBranch,
        target: item.pr.targetBranch,
        mergeCount: 0,
        openPrCount: 0,
      };
      existing.openPrCount += 1;
      map.set(key, existing);
    } else if (item.kind === 'merge-story') {
      if (item.branchLabel === item.targetLabel) continue;
      const key = `${item.branchLabel}→${item.targetLabel}`;
      const existing = map.get(key) ?? {
        source: item.branchLabel,
        target: item.targetLabel,
        mergeCount: 0,
        openPrCount: 0,
      };
      existing.mergeCount += 1;
      map.set(key, existing);
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => b.openPrCount - a.openPrCount || b.mergeCount - a.mergeCount,
  );
}

/**
 * Groups raw Git commits & PRs into human-readable Flow Map stories:
 * - Active Open/Draft PRs at the top
 * - Merge Stories (grouping side-branch commits into one expandable card)
 * - Direct Trunk Commits on the main line
 */
export function buildFlowStories(
  commits: CommitNode[],
  pullRequests: PullRequestNode[],
  currentBranch: string | null,
): StoryItem[] {
  const commitByHash = new Map<string, CommitNode>();
  for (const c of commits) {
    commitByHash.set(c.hash, c);
  }

  const prsByCommit = new Map<string, PullRequestNode[]>();
  for (const pr of pullRequests) {
    if (!pr.linkedCommitHash) continue;
    const list = prsByCommit.get(pr.linkedCommitHash) ?? [];
    list.push(pr);
    prsByCommit.set(pr.linkedCommitHash, list);
  }

  const stories: StoryItem[] = [];
  const targetDefault = currentBranch ?? 'main';

  // 1. Open / Draft PRs at the top as live incoming flows
  for (const pr of pullRequests) {
    if (pr.state === 'open' || pr.state === 'draft') {
      stories.push({
        kind: 'open-pr',
        id: `open-pr:${pr.id}`,
        pr,
        linkedCommit: pr.linkedCommitHash ? commitByHash.get(pr.linkedCommitHash) : undefined,
      });
    }
  }

  // 2. Walk commits and group side-branch commits under their merge commit
  const consumed = new Set<string>();

  for (const commit of commits) {
    if (consumed.has(commit.hash)) continue;

    if (commit.isMerge && commit.parents.length >= 2) {
      const firstParentHash = commit.parents[0];
      const mergedParentHash = commit.parents[1];

      // Collect commits belonging to the merged side-branch (up to 12 hops)
      const branchCommits: CommitNode[] = [];
      let cursor = commitByHash.get(mergedParentHash);
      let steps = 0;
      while (cursor && cursor.hash !== firstParentHash && !consumed.has(cursor.hash) && steps < 12) {
        // Stop if we hit a commit that is also on lane 0 (trunk) and has no unique side-branch feel
        if (cursor.lane === 0 && commit.lane === 0 && cursor.parents.length <= 1 && steps > 0) {
          break;
        }
        branchCommits.push(cursor);
        consumed.add(cursor.hash);
        const nextHash = cursor.parents[0];
        if (!nextHash || nextHash === firstParentHash) break;
        cursor = commitByHash.get(nextHash);
        steps++;
      }

      const linkedPrs = [
        ...(prsByCommit.get(commit.hash) ?? []),
        ...branchCommits.flatMap((bc) => prsByCommit.get(bc.hash) ?? []),
      ];

      stories.push({
        kind: 'merge-story',
        id: `merge:${commit.hash}`,
        mergeCommit: commit,
        branchLabel: inferBranchName(commit, branchCommits, linkedPrs),
        targetLabel: inferTargetBranch(commit, linkedPrs, targetDefault),
        branchCommits,
        linkedPrs,
      });
    } else {
      stories.push({
        kind: 'trunk-commit',
        id: `trunk:${commit.hash}`,
        commit,
        linkedPrs: prsByCommit.get(commit.hash) ?? [],
      });
    }
  }

  return stories;
}
