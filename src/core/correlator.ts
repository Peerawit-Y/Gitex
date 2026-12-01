import type { CommitNode, PullRequestNode } from '../../shared/protocol.js';

/**
 * Links PullRequestNodes to their corresponding CommitNodes in the local Git graph.
 * Matching priority:
 * 1. Exact mergeCommitSha (for merged PRs)
 * 2. Exact headSha (for open/draft PRs)
 * 3. Branch ref name match (sourceBranch)
 * 4. Squash-merge fallback: (#<number>) in commit subject
 */
export function correlatePullRequests(
  commits: CommitNode[],
  pullRequests: PullRequestNode[],
): PullRequestNode[] {
  const commitByHash = new Map<string, CommitNode>();
  const commitByBranch = new Map<string, CommitNode>();

  for (const commit of commits) {
    commitByHash.set(commit.hash, commit);
    for (const branch of commit.refs.branches) {
      const shortName = branch.isRemote
        ? branch.name.replace(/^[^/]+\//, '')
        : branch.name;
      if (!commitByBranch.has(shortName)) {
        commitByBranch.set(shortName, commit);
      }
    }
  }

  return pullRequests.map((pr) => {
    // 1. Merge commit SHA
    if (pr.mergeCommitSha && commitByHash.has(pr.mergeCommitSha)) {
      return { ...pr, linkedCommitHash: pr.mergeCommitSha };
    }

    // 2. Head SHA
    if (pr.headSha && commitByHash.has(pr.headSha)) {
      return { ...pr, linkedCommitHash: pr.headSha };
    }

    // 3. Source branch name
    const byBranch = commitByBranch.get(pr.sourceBranch);
    if (byBranch) {
      return { ...pr, linkedCommitHash: byBranch.hash };
    }

    // 4. Squash-merge subject fallback e.g. "feat: login (#42)"
    const squashPattern = new RegExp(`\\(#${pr.number}\\)\\s*$`);
    const bySubject = commits.find((c) => squashPattern.test(c.subject));
    if (bySubject) {
      return { ...pr, linkedCommitHash: bySubject.hash };
    }

    return pr;
  });
}
