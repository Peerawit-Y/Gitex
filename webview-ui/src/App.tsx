import { useEffect, useMemo, useState } from 'react';
import type {
  CommitDetails,
  CommitNode,
  GraphSnapshot,
  HostToWebviewMessage,
  PullRequestNode,
  WebviewToHostMessage,
} from '../../shared/protocol';
import { Toolbar } from './components/Toolbar';
import { FlowMap } from './components/FlowMap';
import { Inspector } from './components/Inspector';
import { buildFlowStories, extractBranchFlows } from './utils/storyBuilder';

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
  const [prsOnly, setPrsOnly] = useState(false);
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
                pullRequests: prev.pullRequests,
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

  const prsByCommit = useMemo(() => {
    const map = new Map<string, PullRequestNode[]>();
    if (!snapshot) return map;
    for (const pr of snapshot.pullRequests) {
      if (!pr.linkedCommitHash) continue;
      const list = map.get(pr.linkedCommitHash) ?? [];
      list.push(pr);
      map.set(pr.linkedCommitHash, list);
    }
    return map;
  }, [snapshot]);

  const allStories = useMemo(() => {
    if (!snapshot) return [];
    return buildFlowStories(snapshot.commits, snapshot.pullRequests, snapshot.currentBranch);
  }, [snapshot]);

  const branchFlows = useMemo(() => extractBranchFlows(allStories), [allStories]);

  const stories = useMemo(() => {
    const q = search.trim().toLowerCase();

    return allStories.filter((item) => {
      if (mergesOnly && item.kind !== 'merge-story') return false;
      if (prsOnly) {
        if (item.kind === 'trunk-commit' && item.linkedPrs.length === 0) return false;
        if (item.kind === 'merge-story' && item.linkedPrs.length === 0) return false;
      }
      if (!q) return true;

      if (item.kind === 'open-pr') {
        return (
          item.pr.title.toLowerCase().includes(q) ||
          item.pr.sourceBranch.toLowerCase().includes(q) ||
          item.pr.targetBranch.toLowerCase().includes(q) ||
          `#${item.pr.number}`.includes(q)
        );
      }
      if (item.kind === 'merge-story') {
        return (
          item.branchLabel.toLowerCase().includes(q) ||
          item.targetLabel.toLowerCase().includes(q) ||
          item.mergeCommit.subject.toLowerCase().includes(q) ||
          item.branchCommits.some((c) => c.subject.toLowerCase().includes(q))
        );
      }
      return (
        item.commit.subject.toLowerCase().includes(q) ||
        item.commit.authorName.toLowerCase().includes(q) ||
        item.commit.hash.toLowerCase().startsWith(q)
      );
    });
  }, [allStories, search, mergesOnly, prsOnly]);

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
    if (target) handleSelectCommit(target);
  };

  const handleRefresh = () => {
    setDetailsMap({});
    vscode?.postMessage({ type: 'graph:refresh' });
  };

  const handleConnectPlatform = () => {
    vscode?.postMessage({ type: 'pr:connectPlatform' });
  };

  const handleOpenExternal = (url: string) => {
    vscode?.postMessage({ type: 'pr:openExternal', url });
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
        commitCount={snapshot?.commits.length ?? 0}
        prCount={snapshot?.pullRequests.length ?? 0}
        platform={snapshot?.platform ?? null}
        authRequired={Boolean(snapshot?.authRequired)}
        onConnectPlatform={handleConnectPlatform}
        search={search}
        onSearchChange={setSearch}
        mergesOnly={mergesOnly}
        onMergesOnlyChange={setMergesOnly}
        prsOnly={prsOnly}
        onPrsOnlyChange={setPrsOnly}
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
          <div className="gitex-state">Loading Git Flow Map...</div>
        ) : stories.length === 0 ? (
          <div className="gitex-state">No matching flows found.</div>
        ) : (
          <FlowMap
            stories={stories}
            branchFlows={branchFlows}
            trunkName={snapshot?.currentBranch ?? 'main'}
            selectedHash={selectedHash}
            onSelectCommit={handleSelectCommit}
            onSelectBranch={(branch) => setSearch((prev) => (prev === branch ? '' : branch))}
            onOpenExternal={handleOpenExternal}
            hasMore={Boolean(snapshot?.hasMore) && !search && !mergesOnly && !prsOnly}
            onLoadMore={handleLoadMore}
          />
        )}

        {selectedCommit && (
          <Inspector
            commit={selectedCommit}
            details={detailsMap[selectedCommit.hash] ?? null}
            linkedPrs={prsByCommit.get(selectedCommit.hash) ?? []}
            onClose={() => setSelectedHash(null)}
            onJumpToCommit={handleJumpToCommit}
            onOpenExternal={handleOpenExternal}
          />
        )}
      </div>
    </div>
  );
}
