import type { PullRequestNode } from '../../shared/protocol.js';
import type { AuthService } from '../core/authService.js';
import type { FetchPrResult, GitPlatformProvider, RemoteRepoInfo } from './types.js';

interface BitbucketPrApiItem {
  id: number;
  title: string;
  state: 'OPEN' | 'MERGED' | 'DECLINED' | 'SUPERSEDED';
  draft?: boolean;
  updated_on: string;
  links?: { html?: { href?: string } };
  source?: {
    branch?: { name?: string };
    commit?: { hash?: string };
  };
  destination?: {
    branch?: { name?: string };
  };
  merge_commit?: { hash?: string } | null;
  author?: {
    display_name?: string;
    nickname?: string;
    links?: { avatar?: { href?: string } };
  };
}

interface BitbucketPrListResponse {
  values?: BitbucketPrApiItem[];
}

export class BitbucketProvider implements GitPlatformProvider {
  public readonly platform = 'bitbucket' as const;

  constructor(private readonly authService: AuthService) {}

  public canHandle(info: RemoteRepoInfo): boolean {
    return info.platform === 'bitbucket';
  }

  public async fetchPullRequests(
    info: RemoteRepoInfo,
    interactiveAuth = false,
  ): Promise<FetchPrResult> {
    let token = await this.authService.getToken('bitbucket', info.host);
    if (!token && interactiveAuth) {
      token = await this.authService.promptAndStoreToken('bitbucket', info.host);
    }

    const url = `https://api.bitbucket.org/2.0/repositories/${info.owner}/${info.repo}/pullrequests?state=OPEN&state=MERGED&state=DECLINED&pagelen=30`;
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': 'Gitex-VSCode-Extension',
    };

    if (token) {
      if (token.includes(':')) {
        headers.Authorization = `Basic ${Buffer.from(token).toString('base64')}`;
      } else {
        headers.Authorization = `Bearer ${token}`;
      }
    }

    const res = await fetch(url, { headers });

    if (res.status === 401 || res.status === 403 || res.status === 404) {
      return {
        pullRequests: [],
        authRequired: !token,
      };
    }

    if (!res.ok) {
      throw new Error(`Bitbucket API error (${res.status}): ${res.statusText}`);
    }

    const data = (await res.json()) as BitbucketPrListResponse;
    const items = data.values ?? [];

    const pullRequests: PullRequestNode[] = items.map((pr) => {
      let state: PullRequestNode['state'] = 'open';
      if (pr.state === 'MERGED') {
        state = 'merged';
      } else if (pr.state === 'DECLINED' || pr.state === 'SUPERSEDED') {
        state = 'closed';
      } else if (pr.draft) {
        state = 'draft';
      }

      return {
        id: `bitbucket:${pr.id}`,
        number: pr.id,
        title: pr.title,
        url: pr.links?.html?.href ?? `https://${info.host}/${info.owner}/${info.repo}/pull-requests/${pr.id}`,
        platform: 'bitbucket',
        state,
        sourceBranch: pr.source?.branch?.name ?? '',
        targetBranch: pr.destination?.branch?.name ?? '',
        headSha: pr.source?.commit?.hash ?? '',
        mergeCommitSha: pr.merge_commit?.hash ?? undefined,
        author: {
          name: pr.author?.nickname ?? pr.author?.display_name ?? 'unknown',
          avatarUrl: pr.author?.links?.avatar?.href,
        },
        reviewStatus: 'pending',
        ciStatus: 'unknown',
        updatedAt: pr.updated_on,
      };
    });

    return {
      pullRequests,
      authRequired: false,
    };
  }
}
