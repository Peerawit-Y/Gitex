import { useEffect, useMemo, useState } from 'react';
import type {
  CommitDetails,
  CommitNode,
  CompareResult,
  GitexUiSettings,
  GraphSnapshot,
  HostToWebviewMessage,
  PullRequestNode,
  WebviewToHostMessage,
} from '../../shared/protocol';
import { Toolbar } from './components/Toolbar';
import { SwimlaneMap } from './components/SwimlaneMap';
import { Inspector } from './components/Inspector';
import { buildSwimlaneData } from './utils/swimlaneBuilder';

declare global {
  interface Window {
    acquireVsCodeApi?: () => {
      postMessage: (msg: WebviewToHostMessage) => void;
    };
  }
}

const DEFAULT_UI_SETTINGS: GitexUiSettings = {
  petEnabled: true,
  petSpecies: 'cat',
  showXpCard: true,
  defaultZoom: 100,
  compact: false,
  namedBranchesOnly: false,
  pathTracer: true,
  showMinimap: true,
};

const vscode = window.acquireVsCodeApi?.();

export default function App() {
  const [snapshot, setSnapshot] = useState<GraphSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [mergesOnly, setMergesOnly] = useState(false);
  const [prsOnly, setPrsOnly] = useState(false);
  const [selectedHash, setSelectedHash] = useState<string | null>(null);
  const [compareHash, setCompareHash] = useState<string | null>(null);
  const [compareResult, setCompareResult] = useState<CompareResult | null>(null);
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
        case 'commits:compareResult':
          setCompareResult(msg.payload);
          break;
        case 'settings:ui':
          setSnapshot((prev) => (prev ? { ...prev, uiSettings: msg.payload } : prev));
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

  const filteredCommits = useMemo(() => {
    if (!snapshot) return [];
    const q = search.trim().toLowerCase();
    return snapshot.commits.filter((c) => {
      if (mergesOnly && !c.isMerge) return false;
      const linkedPrs = prsByCommit.get(c.hash) ?? [];
      if (prsOnly && linkedPrs.length === 0) return false;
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
  }, [snapshot, search, mergesOnly, prsOnly, prsByCommit]);

  const swimlaneData = useMemo(() => {
    return buildSwimlaneData(
      filteredCommits,
      snapshot?.edges ?? [],
      snapshot?.pullRequests ?? [],
      snapshot?.worktrees ?? [],
      snapshot?.currentBranch ?? null,
    );
  }, [filteredCommits, snapshot]);

  const selectedCommit = useMemo(
    () => snapshot?.commits.find((c) => c.hash === selectedHash) ?? null,
    [snapshot, selectedHash],
  );

  const handleSelectCommit = (commit: CommitNode, shiftKey = false) => {
    if (shiftKey && selectedHash && selectedHash !== commit.hash) {
      setCompareHash(commit.hash);
      setCompareResult(null);
      vscode?.postMessage({
        type: 'commits:compare',
        fromHash: commit.hash,
        toHash: selectedHash,
      });
      return;
    }

    setSelectedHash(commit.hash);
    setCompareHash(null);
    setCompareResult(null);
    if (!detailsMap[commit.hash]) {
      vscode?.postMessage({ type: 'commit:select', hash: commit.hash });
    }
  };

  const handleCheckoutBranch = (branch: string) => {
    vscode?.postMessage({ type: 'branch:checkout', branch });
  };

  const handlePullBranch = () => {
    vscode?.postMessage({ type: 'branch:pull' });
  };

  const handleMergeBranch = (branch: string) => {
    vscode?.postMessage({ type: 'branch:merge', branch });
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

  const handleOpenDiff = (
    leftRef: string,
    rightRef: string,
    filePath: string,
    oldPath?: string,
  ) => {
    vscode?.postMessage({ type: 'file:openDiff', leftRef, rightRef, filePath, oldPath });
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
          <div className="gitex-state">Loading 2D Swimlane Map...</div>
        ) : filteredCommits.length === 0 ? (
          <div className="gitex-state">No matching commits found.</div>
        ) : (
          <SwimlaneMap
            data={swimlaneData}
            prsByCommit={prsByCommit}
            uncommittedFiles={snapshot?.uncommittedFiles ?? []}
            uiSettings={snapshot?.uiSettings ?? DEFAULT_UI_SETTINGS}
            selectedHash={selectedHash}
            compareHash={compareHash}
            onSelectCommit={handleSelectCommit}
            onCreateBranch={(hash) => vscode?.postMessage({ type: 'commit:createBranch', hash })}
            onCherryPick={(hash) => vscode?.postMessage({ type: 'commit:cherryPick', hash })}
            onRevertCommit={(hash) => vscode?.postMessage({ type: 'commit:revert', hash })}
            onCheckoutBranch={handleCheckoutBranch}
            onPullBranch={handlePullBranch}
            onMergeBranch={handleMergeBranch}
            onOpenExternal={handleOpenExternal}
            hasMore={Boolean(snapshot?.hasMore) && !search && !mergesOnly && !prsOnly}
            onLoadMore={handleLoadMore}
          />
        )}

        {selectedCommit && (
          <Inspector
            commit={selectedCommit}
            details={detailsMap[selectedCommit.hash] ?? null}
            compareResult={compareResult}
            onClearCompare={() => {
              setCompareHash(null);
              setCompareResult(null);
            }}
            linkedPrs={prsByCommit.get(selectedCommit.hash) ?? []}
            onClose={() => {
              setSelectedHash(null);
              setCompareHash(null);
              setCompareResult(null);
            }}
            onJumpToCommit={handleJumpToCommit}
            onOpenDiff={handleOpenDiff}
            onOpenExternal={handleOpenExternal}
          />
        )}
      </div>
    </div>
  );
}
