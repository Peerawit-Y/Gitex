import type { GitPlatform, PullRequestNode } from '../../shared/protocol.js';

export interface RemoteRepoInfo {
  platform: GitPlatform;
  host: string;
  owner: string;
  repo: string;
  remoteUrl: string;
}

export interface FetchPrResult {
  pullRequests: PullRequestNode[];
  authRequired: boolean;
}

export interface GitPlatformProvider {
  readonly platform: GitPlatform;
  canHandle(info: RemoteRepoInfo): boolean;
  fetchPullRequests(info: RemoteRepoInfo, interactiveAuth?: boolean): Promise<FetchPrResult>;
}
