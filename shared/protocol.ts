export type GitPlatform = 'github' | 'gitlab' | 'bitbucket';

export interface BranchRef {
  name: string;
  isRemote: boolean;
  isCurrent: boolean;
  commitHash: string;
  upstream?: string;
}

export interface TagRef {
  name: string;
  commitHash: string;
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

export interface GraphSnapshot {
  repoName: string;
  repoPath: string;
  currentBranch: string | null;
  platform: GitPlatform | null;
  githubAuthRequired: boolean;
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
  | { type: 'pr:openExternal'; url: string }
  | { type: 'pr:connectGithub' };

export type HostToWebviewMessage =
  | { type: 'graph:data'; payload: GraphSnapshot; append?: boolean }
  | { type: 'commit:details'; payload: CommitDetails }
  | { type: 'graph:error'; message: string }
  | { type: 'graph:loading'; loading: boolean };
