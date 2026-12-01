import * as vscode from 'vscode';
import type { PullRequestNode } from '../../shared/protocol.js';
import type { FetchPrResult, GitPlatformProvider, RemoteRepoInfo } from './types.js';

interface GitHubPrApiItem {
  id: number;
  number: number;
  title: string;
  html_url: string;
  state: 'open' | 'closed';
  draft?: boolean;
  merged_at?: string | null;
  merge_commit_sha?: string | null;
  updated_at: string;
  head: { ref: string; sha: string };
  base: { ref: string };
  user?: { login: string; avatar_url?: string } | null;
}

export class GitHubProvider implements GitPlatformProvider {
  public readonly platform = 'github' as const;

  public canHandle(info: RemoteRepoInfo): boolean {
    return info.platform === 'github';
  }

  public async fetchPullRequests(
    info: RemoteRepoInfo,
    interactiveAuth = false,
  ): Promise<FetchPrResult> {
    let token: string | undefined;
    try {
      const session = await vscode.authentication.getSession('github', ['repo'], {
        createIfNone: interactiveAuth,
      });
      token = session?.accessToken;
    } catch {
      token = undefined;
    }

    const apiBase =
      info.host.toLowerCase() === 'github.com'
        ? 'https://api.github.com'
        : `https://${info.host}/api/v3`;

    const url = `${apiBase}/repos/${info.owner}/${info.repo}/pulls?state=all&sort=updated&direction=desc&per_page=30`;
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'Gitex-VSCode-Extension',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(5000),
    });

    if (res.status === 401 || res.status === 403 || res.status === 404) {
      // Private repo without auth returns 404 on GitHub API
      return {
        pullRequests: [],
        authRequired: !token,
      };
    }

    if (!res.ok) {
      throw new Error(`GitHub API error (${res.status}): ${res.statusText}`);
    }

    const items = (await res.json()) as GitHubPrApiItem[];
    const pullRequests: PullRequestNode[] = await Promise.all(
      items.map(async (pr) => {
        let state: PullRequestNode['state'] = 'open';
        if (pr.merged_at) {
          state = 'merged';
        } else if (pr.state === 'closed') {
          state = 'closed';
        } else if (pr.draft) {
          state = 'draft';
        }

        let reviewStatus: PullRequestNode['reviewStatus'] = 'pending';
        let ciStatus: PullRequestNode['ciStatus'] = 'unknown';

        // Enrich open/draft PRs with real Review & CI status (best-effort)
        if (state === 'open' || state === 'draft') {
          const [revRes, statusRes] = await Promise.allSettled([
            fetch(`${apiBase}/repos/${info.owner}/${info.repo}/pulls/${pr.number}/reviews`, {
              headers,
              signal: AbortSignal.timeout(4000),
            }),
            fetch(`${apiBase}/repos/${info.owner}/${info.repo}/commits/${pr.head.sha}/status`, {
              headers,
              signal: AbortSignal.timeout(4000),
            }),
          ]);

          if (revRes.status === 'fulfilled' && revRes.value.ok) {
            const reviews = (await revRes.value.json()) as Array<{ state?: string }>;
            const states = reviews.map((r) => r.state);
            if (states.includes('CHANGES_REQUESTED')) {
              reviewStatus = 'changes_requested';
            } else if (states.includes('APPROVED')) {
              reviewStatus = 'approved';
            }
          }

          if (statusRes.status === 'fulfilled' && statusRes.value.ok) {
            const combined = (await statusRes.value.json()) as { state?: string };
            if (combined.state === 'success') ciStatus = 'success';
            else if (combined.state === 'failure' || combined.state === 'error') ciStatus = 'failure';
            else if (combined.state === 'pending') ciStatus = 'running';
          }
        }

        return {
          id: `github:${pr.id}`,
          number: pr.number,
          title: pr.title,
          url: pr.html_url,
          platform: 'github',
          state,
          sourceBranch: pr.head.ref,
          targetBranch: pr.base.ref,
          headSha: pr.head.sha,
          mergeCommitSha: pr.merge_commit_sha ?? undefined,
          author: {
            name: pr.user?.login ?? 'unknown',
            avatarUrl: pr.user?.avatar_url,
          },
          reviewStatus,
          ciStatus,
          updatedAt: pr.updated_at,
        };
      }),
    );

    return {
      pullRequests,
      authRequired: false,
    };
  }
}
