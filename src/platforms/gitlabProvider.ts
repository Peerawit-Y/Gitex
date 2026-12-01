import type { PullRequestNode } from '../../shared/protocol.js';
import type { AuthService } from '../core/authService.js';
import type { FetchPrResult, GitPlatformProvider, RemoteRepoInfo } from './types.js';

interface GitLabMrApiItem {
  id: number;
  iid: number;
  title: string;
  web_url: string;
  state: 'opened' | 'closed' | 'merged' | 'locked';
  draft?: boolean;
  work_in_progress?: boolean;
  source_branch: string;
  target_branch: string;
  sha?: string | null;
  merge_commit_sha?: string | null;
  squash_commit_sha?: string | null;
  updated_at: string;
  author?: { username?: string; name?: string; avatar_url?: string } | null;
}

export class GitLabProvider implements GitPlatformProvider {
  public readonly platform = 'gitlab' as const;

  constructor(private readonly authService: AuthService) {}

  public canHandle(info: RemoteRepoInfo): boolean {
    return info.platform === 'gitlab';
  }

  public async fetchPullRequests(
    info: RemoteRepoInfo,
    interactiveAuth = false,
  ): Promise<FetchPrResult> {
    let token = await this.authService.getToken('gitlab', info.host);
    if (!token && interactiveAuth) {
      token = await this.authService.promptAndStoreToken('gitlab', info.host);
    }

    const projectPath = encodeURIComponent(`${info.owner}/${info.repo}`);
    const url = `https://${info.host}/api/v4/projects/${projectPath}/merge_requests?state=all&order_by=updated_at&sort=desc&per_page=30`;

    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': 'Gitex-VSCode-Extension',
    };
    if (token) {
      headers['PRIVATE-TOKEN'] = token;
    }

    const res = await fetch(url, { headers });

    if (res.status === 401 || res.status === 403 || res.status === 404) {
      return {
        pullRequests: [],
        authRequired: !token,
      };
    }

    if (!res.ok) {
      throw new Error(`GitLab API error (${res.status}): ${res.statusText}`);
    }

    const items = (await res.json()) as GitLabMrApiItem[];
    const pullRequests: PullRequestNode[] = items.map((mr) => {
      let state: PullRequestNode['state'] = 'open';
      if (mr.state === 'merged') {
        state = 'merged';
      } else if (mr.state === 'closed' || mr.state === 'locked') {
        state = 'closed';
      } else if (mr.draft || mr.work_in_progress) {
        state = 'draft';
      }

      return {
        id: `gitlab:${mr.id}`,
        number: mr.iid,
        title: mr.title,
        url: mr.web_url,
        platform: 'gitlab',
        state,
        sourceBranch: mr.source_branch,
        targetBranch: mr.target_branch,
        headSha: mr.sha ?? '',
        mergeCommitSha: mr.merge_commit_sha ?? mr.squash_commit_sha ?? undefined,
        author: {
          name: mr.author?.username ?? mr.author?.name ?? 'unknown',
          avatarUrl: mr.author?.avatar_url,
        },
        reviewStatus: 'pending',
        ciStatus: 'unknown',
        updatedAt: mr.updated_at,
      };
    });

    return {
      pullRequests,
      authRequired: false,
    };
  }
}
