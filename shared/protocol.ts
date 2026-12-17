export type GitPlatform = 'github' | 'gitlab' | 'bitbucket';

export interface BranchRef {
  name: string;
  isRemote: boolean;
  isCurrent: boolean;
  commitHash: string;
  upstream?: string;
  ahead?: number;
  behind?: number;
  conflictFiles?: string[];
}

export interface TagRef {
  name: string;
  commitHash: string;
}

export interface WorktreeInfo {
  path: string;
  folderName: string;
  branch: string | null;
  head: string;
  isMain: boolean;
}

export interface CommitNode {
  hash: string;
  shortHash: string;
  parents: string[];
  subject: string;
  body?: string;
  authorName: string;
  authorEmail: string;
  authorDate: string;
  isMerge: boolean;
  lane: number;
  colorIndex: number;
  refs: {
    branches: BranchRef[];
    tags: TagRef[];
  };
}

export interface GraphEdge {
  fromHash: string;
  toHash: string;
  fromLane: number;
  toLane: number;
  colorIndex: number;
  kind: 'normal' | 'merge';
}

export interface CommitFileChange {
  status: 'A' | 'M' | 'D' | 'R' | 'C' | 'T' | 'U' | '?';
  path: string;
  oldPath?: string;
}

export interface CommitDetails {
  hash: string;
  shortHash: string;
  parents: string[];
  subject: string;
  body: string;
  authorName: string;
  authorEmail: string;
  authorDate: string;
  files: CommitFileChange[];
}

export interface CompareResult {
  fromHash: string;
  toHash: string;
  files: CommitFileChange[];
}

export interface PullRequestNode {
  id: string;
  number: number;
  title: string;
  url: string;
  platform: GitPlatform;
  state: 'open' | 'draft' | 'merged' | 'closed';
  sourceBranch: string;
  targetBranch: string;
  headSha: string;
  mergeCommitSha?: string;
  linkedCommitHash?: string;
  author: {
    name: string;
    avatarUrl?: string;
  };
  reviewStatus: 'approved' | 'changes_requested' | 'pending';
  ciStatus: 'success' | 'failure' | 'running' | 'unknown';
  updatedAt: string;
}

export interface GitexUiSettings {
  petEnabled: boolean;
  petSpecies: 'cat' | 'dog' | 'fox';
  showXpCard: boolean;
  defaultZoom: number;
  compact: boolean;
  namedBranchesOnly: boolean;
  pathTracer: boolean;
  showMinimap: boolean;
}

export interface GraphSnapshot {
  repoName: string;
  repoPath: string;
  currentBranch: string | null;
  platform: GitPlatform | null;
  authRequired: boolean;
  worktrees: WorktreeInfo[];
  uncommittedFiles: CommitFileChange[];
  uiSettings: GitexUiSettings;
  commits: CommitNode[];
  edges: GraphEdge[];
  pullRequests: PullRequestNode[];
  hasMore: boolean;
}

export type WebviewToHostMessage =
  | { type: 'webview:ready' }
  | { type: 'graph:refresh' }
  | { type: 'graph:loadMore'; skip: number }
  | { type: 'commit:select'; hash: string }
  | { type: 'commit:createBranch'; hash: string }
  | { type: 'commit:cherryPick'; hash: string }
  | { type: 'commit:revert'; hash: string }
  | { type: 'commits:compare'; fromHash: string; toHash: string }
  | { type: 'file:openDiff'; leftRef: string; rightRef: string; filePath: string; oldPath?: string }
  | { type: 'branch:checkout'; branch: string }
  | { type: 'branch:pull' }
  | { type: 'branch:merge'; branch: string }
  | { type: 'pr:openExternal'; url: string }
  | { type: 'pr:connectPlatform' };

export type HostToWebviewMessage =
  | { type: 'graph:data'; payload: GraphSnapshot; append?: boolean }
  | { type: 'commit:details'; payload: CommitDetails }
  | { type: 'commits:compareResult'; payload: CompareResult }
  | { type: 'settings:ui'; payload: GitexUiSettings }
  | { type: 'graph:error'; message: string }
  | { type: 'graph:loading'; loading: boolean };
