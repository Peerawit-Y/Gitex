import { useState } from 'react';
import type { CommitNode } from '../../../shared/protocol';
import type { BranchFlowEdge, StoryItem } from '../utils/storyBuilder';
import { BranchOverviewMap } from './BranchOverviewMap';

interface FlowMapProps {
  stories: StoryItem[];
  branchFlows: BranchFlowEdge[];
  trunkName: string;
  selectedHash: string | null;
  onSelectCommit: (commit: CommitNode) => void;
  onSelectBranch: (branchName: string) => void;
  onOpenExternal: (url: string) => void;
  hasMore: boolean;
  onLoadMore: () => void;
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

export function FlowMap({
  stories,
  branchFlows,
  trunkName,
  selectedHash,
  onSelectCommit,
  onSelectBranch,
  onOpenExternal,
  hasMore,
  onLoadMore,
}: FlowMapProps) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="flow-scroll">
      <BranchOverviewMap
        flows={branchFlows}
        currentBranch={trunkName}
        onSelectBranch={onSelectBranch}
      />

      <div className="flow-header-strip">
        <div className="flow-trunk-badge">
          <span className="flow-trunk-dot" />
          <span>Main Trunk: <strong>{trunkName}</strong></span>
        </div>
        <span className="flow-legend">
          <span className="legend-chip legend-open">● Open PR</span>
          <span className="legend-chip legend-merge">● Merged Branch</span>
          <span className="legend-chip legend-trunk">● Direct Commit</span>
        </span>
      </div>

      <div className="flow-timeline">
        <div className="flow-rail" aria-hidden="true" />

        {stories.map((item) => {
          if (item.kind === 'open-pr') {
            const { pr, linkedCommit } = item;
            return (
              <div key={item.id} className="flow-step flow-step-open-pr">
                <div className="flow-node-col">
                  <div className="flow-node flow-node-open" title="Incoming Open PR" />
                </div>
                <div className="flow-connector flow-connector-dashed" aria-hidden="true">
                  <span className="flow-arrow-label">PR #{pr.number} → {pr.targetBranch}</span>
                </div>
                <div
                  className="story-card story-card-open"
                  onClick={() => {
                    if (linkedCommit) onSelectCommit(linkedCommit);
                    else onOpenExternal(pr.url);
                  }}
                >
                  <div className="story-card-top">
                    <span className={`gitex-pr-badge gitex-pr-state-${pr.state}`}>
                      {pr.state.toUpperCase()} PR #{pr.number}
                    </span>
                    <span className="story-route">
                      <code>{pr.sourceBranch}</code> ➔ <code>{pr.targetBranch}</code>
                    </span>
                    <button
                      type="button"
                      className="gitex-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenExternal(pr.url);
                      }}
                    >
                      Open ↗
                    </button>
                  </div>
                  <div className="story-title">{pr.title}</div>
                  <div className="story-meta">
                    <span>by @{pr.author.name}</span>
                    <span>{formatRelativeDate(pr.updatedAt)}</span>
                  </div>
                </div>
              </div>
            );
          }

          if (item.kind === 'merge-story') {
            const { mergeCommit, branchLabel, targetLabel, branchCommits, linkedPrs } = item;
            const isExpanded = Boolean(expandedIds[item.id]);
            const isSelected = mergeCommit.hash === selectedHash;

            return (
              <div key={item.id} className="flow-step flow-step-merge">
                <div className="flow-node-col">
                  <div
                    className={`flow-node flow-node-merge ${isSelected ? 'flow-node-selected' : ''}`}
                    title="Merged into trunk"
                  />
                </div>
                <div className="flow-connector flow-connector-solid" aria-hidden="true">
                  <span className="flow-arrow-label">merged ➔ {targetLabel}</span>
                </div>
                <div
                  className={`story-card story-card-merge ${isSelected ? 'story-card-selected' : ''}`}
                  onClick={() => onSelectCommit(mergeCommit)}
                >
                  <div className="story-card-top">
                    <span className="story-branch-pill">⎇ {branchLabel}</span>
                    <span className="story-status-merged">MERGED</span>
                    {linkedPrs.map((pr) => (
                      <span
                        key={pr.id}
                        className={`gitex-pr-badge gitex-pr-state-${pr.state}`}
                      >
                        PR #{pr.number}
                      </span>
                    ))}
                    <span className="story-spacer" />
                    {branchCommits.length > 0 && (
                      <button
                        type="button"
                        className="story-expand-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleExpand(item.id);
                        }}
                      >
                        {isExpanded ? '▾' : '▸'} {branchCommits.length} commit
                        {branchCommits.length === 1 ? '' : 's'}
                      </button>
                    )}
                  </div>

                  <div className="story-title">
                    {branchCommits[0]?.subject ?? mergeCommit.subject}
                  </div>

                  <div className="story-meta">
                    <span>{mergeCommit.authorName}</span>
                    <span>{formatRelativeDate(mergeCommit.authorDate)}</span>
                    <code>{mergeCommit.shortHash}</code>
                  </div>

                  {isExpanded && branchCommits.length > 0 && (
                    <div className="story-subcommits">
                      {branchCommits.map((bc) => (
                        <div
                          key={bc.hash}
                          className={`story-subcommit ${bc.hash === selectedHash ? 'story-subcommit-selected' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectCommit(bc);
                          }}
                        >
                          <span className="story-subdot" />
                          <span className="story-subsubject">{bc.subject}</span>
                          <code className="gitex-hash">{bc.shortHash}</code>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          }

          // Direct trunk commit
          const { commit, linkedPrs } = item;
          const isSelected = commit.hash === selectedHash;

          return (
            <div key={item.id} className="flow-step flow-step-trunk">
              <div className="flow-node-col">
                <div
                  className={`flow-node flow-node-trunk ${isSelected ? 'flow-node-selected' : ''}`}
                  title="Direct commit on trunk"
                />
              </div>
              <div
                className={`trunk-card ${isSelected ? 'story-card-selected' : ''}`}
                onClick={() => onSelectCommit(commit)}
              >
                <div className="trunk-card-left">
                  {commit.refs.branches.map((b) => (
                    <span
                      key={`${b.isRemote ? 'r' : 'l'}:${b.name}`}
                      className={`gitex-ref ${b.isCurrent ? 'gitex-ref-head' : 'gitex-ref-local'}`}
                    >
                      {b.isCurrent ? `● ${b.name}` : b.name}
                    </span>
                  ))}
                  {linkedPrs.map((pr) => (
                    <span
                      key={pr.id}
                      className={`gitex-pr-badge gitex-pr-state-${pr.state}`}
                    >
                      PR #{pr.number}
                    </span>
                  ))}
                  <span className="trunk-subject">{commit.subject}</span>
                </div>
                <div className="trunk-card-right">
                  <span>{commit.authorName}</span>
                  <span>{formatRelativeDate(commit.authorDate)}</span>
                  <code>{commit.shortHash}</code>
                </div>
              </div>
            </div>
          );
        })}

        {hasMore && (
          <div className="gitex-load-more">
            <button type="button" className="gitex-btn" onClick={onLoadMore}>
              Load earlier history
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
