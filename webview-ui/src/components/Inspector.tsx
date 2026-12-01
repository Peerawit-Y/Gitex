import type { CommitDetails, CommitNode, CompareResult, PullRequestNode } from '../../../shared/protocol';

interface InspectorProps {
  commit: CommitNode;
  details: CommitDetails | null;
  compareResult: CompareResult | null;
  onClearCompare: () => void;
  linkedPrs: PullRequestNode[];
  onClose: () => void;
  onJumpToCommit: (hash: string) => void;
  onOpenDiff: (leftRef: string, rightRef: string, filePath: string, oldPath?: string) => void;
  onOpenExternal: (url: string) => void;
}

const STATUS_LABEL: Record<string, string> = {
  A: 'Added',
  M: 'Modified',
  D: 'Deleted',
  R: 'Renamed',
  C: 'Copied',
};

export function Inspector({
  commit,
  details,
  compareResult,
  onClearCompare,
  linkedPrs,
  onClose,
  onJumpToCommit,
  onOpenDiff,
  onOpenExternal,
}: InspectorProps) {
  return (
    <aside className="gitex-inspector">
      <div className="gitex-inspector-header">
        <div>
          <code className="gitex-inspector-hash">{commit.shortHash}</code>
          {commit.isMerge && <span className="gitex-merge-tag">MERGE</span>}
        </div>
        <button type="button" className="gitex-close-btn" onClick={onClose} title="Close">
          ✕
        </button>
      </div>

      <div className="gitex-inspector-body">
        {compareResult && (
          <section className="gitex-section gitex-compare-box">
            <div className="gitex-compare-header">
              <h3>
                Compare {compareResult.fromHash.slice(0, 7)} ↔ {compareResult.toHash.slice(0, 7)} (
                {compareResult.files.length} files)
              </h3>
              <button type="button" className="gitex-close-btn" onClick={onClearCompare}>
                ✕
              </button>
            </div>
            {compareResult.files.length === 0 ? (
              <p className="gitex-muted">No file differences between these commits.</p>
            ) : (
              <ul className="gitex-file-list">
                {compareResult.files.map((f) => (
                  <li
                    key={`cmp-${f.status}-${f.path}`}
                    className="gitex-file-item gitex-file-clickable"
                    onClick={() =>
                      onOpenDiff(
                        f.status === 'A' ? 'EMPTY' : compareResult.fromHash,
                        f.status === 'D' ? 'EMPTY' : compareResult.toHash,
                        f.path,
                        f.oldPath,
                      )
                    }
                    title="Click to open Diff in VS Code"
                  >
                    <span
                      className={`gitex-file-status gitex-status-${f.status}`}
                      title={STATUS_LABEL[f.status] ?? f.status}
                    >
                      {f.status}
                    </span>
                    <span className="gitex-file-path" title={f.path}>
                      {f.oldPath ? `${f.oldPath} → ${f.path}` : f.path}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <h2 className="gitex-inspector-subject">{commit.subject}</h2>
        {details?.body && <pre className="gitex-commit-body">{details.body}</pre>}

        {linkedPrs.length > 0 && (
          <section className="gitex-section">
            <h3>Pull Request{linkedPrs.length > 1 ? 's' : ''}</h3>
            <div className="gitex-pr-inspector-list">
              {linkedPrs.map((pr) => (
                <div key={pr.id} className="gitex-pr-inspector-card">
                  <div className="gitex-pr-inspector-top">
                    <span className={`gitex-pr-badge gitex-pr-state-${pr.state}`}>
                      #{pr.number} · {pr.state.toUpperCase()}
                    </span>
                    <button
                      type="button"
                      className="gitex-btn"
                      onClick={() => onOpenExternal(pr.url)}
                    >
                      Open ↗
                    </button>
                  </div>
                  <div className="gitex-pr-inspector-title">{pr.title}</div>
                  <div className="gitex-pr-inspector-flow">
                    <code>{pr.sourceBranch}</code> → <code>{pr.targetBranch}</code>
                  </div>
                  <div className="gitex-muted">by @{pr.author.name}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="gitex-section">
          <h3>Metadata</h3>
          <div className="gitex-kv">
            <span>Author</span>
            <span>
              {commit.authorName} &lt;{commit.authorEmail}&gt;
            </span>
          </div>
          <div className="gitex-kv">
            <span>Date</span>
            <span>{new Date(commit.authorDate).toLocaleString()}</span>
          </div>
          <div className="gitex-kv">
            <span>Full SHA</span>
            <code className="gitex-sha-full">{commit.hash}</code>
          </div>
        </section>

        <section className="gitex-section">
          <h3>
            Connections ({commit.parents.length} parent{commit.parents.length === 1 ? '' : 's'})
          </h3>
          {commit.isMerge && (
            <p className="gitex-connection-hint">
              This is a <strong>Merge Commit</strong> combining {commit.parents.length} branch
              histories.
            </p>
          )}
          {commit.parents.length === 0 ? (
            <p className="gitex-muted">Root commit (no parents)</p>
          ) : (
            <div className="gitex-parent-list">
              {commit.parents.map((p, idx) => (
                <button
                  key={p}
                  type="button"
                  className="gitex-parent-btn"
                  onClick={() => onJumpToCommit(p)}
                >
                  <span>{idx === 0 ? 'First parent' : `Merged parent #${idx}`}</span>
                  <code>{p.slice(0, 7)}</code>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="gitex-section">
          <h3>Changed Files {details ? `(${details.files.length})` : ''}</h3>
          {!details ? (
            <p className="gitex-muted">Loading files...</p>
          ) : details.files.length === 0 ? (
            <p className="gitex-muted">No file changes recorded.</p>
          ) : (
            <ul className="gitex-file-list">
              {details.files.map((f) => {
                const parentRef = commit.parents[0] ?? 'EMPTY';
                return (
                  <li
                    key={`${f.status}-${f.path}`}
                    className="gitex-file-item gitex-file-clickable"
                    onClick={() =>
                      onOpenDiff(
                        f.status === 'A' ? 'EMPTY' : parentRef,
                        f.status === 'D' ? 'EMPTY' : commit.hash,
                        f.path,
                        f.oldPath,
                      )
                    }
                    title="Click to open Diff in VS Code"
                  >
                    <span
                      className={`gitex-file-status gitex-status-${f.status}`}
                      title={STATUS_LABEL[f.status] ?? f.status}
                    >
                      {f.status}
                    </span>
                    <span className="gitex-file-path" title={f.path}>
                      {f.oldPath ? `${f.oldPath} → ${f.path}` : f.path}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </aside>
  );
}
