import type { PullRequestNode } from '../../../shared/protocol';

interface PrFlowBarProps {
  pullRequests: PullRequestNode[];
  onSelectCommitHash: (hash: string) => void;
  onOpenExternal: (url: string) => void;
}

export function PrFlowBar({
  pullRequests,
  onSelectCommitHash,
  onOpenExternal,
}: PrFlowBarProps) {
  const activePrs = pullRequests.filter((pr) => pr.state === 'open' || pr.state === 'draft');
  if (activePrs.length === 0) return null;

  return (
    <div className="gitex-pr-bar">
      <span className="gitex-pr-bar-label">Open PR Flows ({activePrs.length})</span>
      <div className="gitex-pr-cards">
        {activePrs.map((pr) => (
          <div
            key={pr.id}
            className={`gitex-pr-card gitex-pr-state-${pr.state}`}
            onClick={() => {
              if (pr.linkedCommitHash) {
                onSelectCommitHash(pr.linkedCommitHash);
              } else {
                onOpenExternal(pr.url);
              }
            }}
            title={`${pr.title} (${pr.sourceBranch} → ${pr.targetBranch})`}
          >
            <span className="gitex-pr-num">#{pr.number}</span>
            <span className="gitex-pr-flow">
              <strong>{pr.sourceBranch}</strong> → <strong>{pr.targetBranch}</strong>
            </span>
            <button
              type="button"
              className="gitex-pr-ext"
              onClick={(e) => {
                e.stopPropagation();
                onOpenExternal(pr.url);
              }}
              title="Open PR in browser"
            >
              ↗
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
