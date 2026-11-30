import { useEffect, useMemo, useState } from 'react';
import type {
  CommitDetails,
  CommitNode,
  GraphSnapshot,
  HostToWebviewMessage,
  WebviewToHostMessage,
} from '../../shared/protocol';
import { Toolbar } from './components/Toolbar';
import { GraphCanvas } from './components/GraphCanvas';
import { Inspector } from './components/Inspector';

declare global {
  interface Window {
    acquireVsCodeApi?: () => {
      postMessage: (msg: WebviewToHostMessage) => void;
    };
  }
}

const vscode = window.acquireVsCodeApi?.();

export default function App() {
  const [snapshot, setSnapshot] = useState<GraphSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [mergesOnly, setMergesOnly] = useState(false);
  const [selectedHash, setSelectedHash] = useState<string | null>(null);
  const [detailsMap, setDetailsMap] = useState<Record<string, CommitDetails>>({});

  useEffect(() => {
    const onMessage = (event: MessageEvent<HostToWebviewMessage>) => {
      const msg = event.data;
      switch (msg.type) {
        case 'graph:data':
          setSnapshot((prev) => {
            if (msg.append && prev) {
              return {
                ...msg.payload,
                commits: [...prev.commits, ...msg.payload.commits],
                edges: [...prev.edges, ...msg.payload.edges],
              };
            }
            return msg.payload;
          });
          setError(null);
          break;
        case 'commit:details':
          setDetailsMap((prev) => ({ ...prev, [msg.payload.hash]: msg.payload }));
          break;
        case 'graph:error':
          setError(msg.message);
          break;
        case 'graph:loading':
          setLoading(msg.loading);
          break;
      }
    };

    window.addEventListener('message', onMessage);
    vscode?.postMessage({ type: 'webview:ready' });
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const filteredCommits = useMemo(() => {
    if (!snapshot) return [];
    const q = search.trim().toLowerCase();
    return snapshot.commits.filter((c) => {
      if (mergesOnly && !c.isMerge) return false;
      if (!q) return true;
      const inRefs =
        c.refs.branches.some((b) => b.name.toLowerCase().includes(q)) ||
        c.refs.tags.some((t) => t.name.toLowerCase().includes(q));
      return (
        c.subject.toLowerCase().includes(q) ||
        c.authorName.toLowerCase().includes(q) ||
        c.hash.toLowerCase().startsWith(q) ||
        inRefs
      );
    });
  }, [snapshot, search, mergesOnly]);

  const selectedCommit = useMemo(
    () => snapshot?.commits.find((c) => c.hash === selectedHash) ?? null,
    [snapshot, selectedHash],
  );

  const handleSelectCommit = (commit: CommitNode) => {
    setSelectedHash(commit.hash);
    if (!detailsMap[commit.hash]) {
      vscode?.postMessage({ type: 'commit:select', hash: commit.hash });
    }
  };

  const handleJumpToCommit = (hash: string) => {
    const target = snapshot?.commits.find((c) => c.hash === hash);
    if (target) {
      handleSelectCommit(target);
    }
  };

  const handleRefresh = () => {
    setDetailsMap({});
    vscode?.postMessage({ type: 'graph:refresh' });
  };

  const handleLoadMore = () => {
    if (!snapshot) return;
    vscode?.postMessage({ type: 'graph:loadMore', skip: snapshot.commits.length });
  };

  return (
    <div className="gitex-root">
      <Toolbar
        repoName={snapshot?.repoName ?? 'Gitex'}
        currentBranch={snapshot?.currentBranch ?? null}
        commitCount={filteredCommits.length}
        search={search}
        onSearchChange={setSearch}
        mergesOnly={mergesOnly}
        onMergesOnlyChange={setMergesOnly}
        loading={loading}
        onRefresh={handleRefresh}
      />

      <div className="gitex-workspace">
        {error ? (
          <div className="gitex-state">
            <p className="gitex-error">{error}</p>
            <button type="button" className="gitex-btn" onClick={handleRefresh}>
              Try again
            </button>
          </div>
        ) : !snapshot && loading ? (
          <div className="gitex-state">Loading Git graph...</div>
        ) : filteredCommits.length === 0 ? (
          <div className="gitex-state">No matching commits found.</div>
        ) : (
          <GraphCanvas
            commits={filteredCommits}
            edges={snapshot?.edges ?? []}
            selectedHash={selectedHash}
            onSelectCommit={handleSelectCommit}
            hasMore={Boolean(snapshot?.hasMore) && !search && !mergesOnly}
            onLoadMore={handleLoadMore}
          />
        )}

        {selectedCommit && (
          <Inspector
            commit={selectedCommit}
            details={detailsMap[selectedCommit.hash] ?? null}
            onClose={() => setSelectedHash(null)}
            onJumpToCommit={handleJumpToCommit}
          />
        )}
      </div>
    </div>
  );
}
