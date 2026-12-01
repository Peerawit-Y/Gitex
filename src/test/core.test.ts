import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeGraphLayout } from '../git/graphLayout.ts';
import { parseRemoteUrl } from '../platforms/detector.ts';
import { correlatePullRequests } from '../core/correlator.ts';
import type { CommitNode, PullRequestNode } from '../../shared/protocol.ts';

describe('parseRemoteUrl', () => {
  it('parses GitHub HTTPS and SSH URLs', () => {
    const https = parseRemoteUrl('https://github.com/Peerawit-Y/Gitex.git');
    assert.deepEqual(https, {
      platform: 'github',
      host: 'github.com',
      owner: 'Peerawit-Y',
      repo: 'Gitex',
      remoteUrl: 'https://github.com/Peerawit-Y/Gitex.git',
    });

    const ssh = parseRemoteUrl('git@github.com:Peerawit-Y/Gitex.git');
    assert.equal(ssh?.platform, 'github');
    assert.equal(ssh?.owner, 'Peerawit-Y');
    assert.equal(ssh?.repo, 'Gitex');
  });

  it('parses GitLab nested group and Bitbucket URLs', () => {
    const gl = parseRemoteUrl('https://gitlab.com/org/team/gitex.git');
    assert.equal(gl?.platform, 'gitlab');
    assert.equal(gl?.owner, 'org/team');
    assert.equal(gl?.repo, 'gitex');

    const bb = parseRemoteUrl('git@bitbucket.org:myteam/myrepo.git');
    assert.equal(bb?.platform, 'bitbucket');
    assert.equal(bb?.owner, 'myteam');
    assert.equal(bb?.repo, 'myrepo');
  });
});

describe('computeGraphLayout', () => {
  it('assigns separate lanes for merge commits and connects both parents', () => {
    const { commits, edges } = computeGraphLayout([
      {
        hash: 'm1',
        shortHash: 'm1',
        parents: ['c1', 'b1'],
        subject: 'Merge feat/a into main',
        authorName: 'Dev',
        authorEmail: 'dev@example.com',
        authorDate: '2026-01-03T00:00:00Z',
        isMerge: true,
        refs: { branches: [], tags: [] },
      },
      {
        hash: 'b1',
        shortHash: 'b1',
        parents: ['c1'],
        subject: 'feat: work on branch',
        authorName: 'Dev',
        authorEmail: 'dev@example.com',
        authorDate: '2026-01-02T00:00:00Z',
        isMerge: false,
        refs: { branches: [], tags: [] },
      },
      {
        hash: 'c1',
        shortHash: 'c1',
        parents: [],
        subject: 'initial',
        authorName: 'Dev',
        authorEmail: 'dev@example.com',
        authorDate: '2026-01-01T00:00:00Z',
        isMerge: false,
        refs: { branches: [], tags: [] },
      },
    ]);

    assert.equal(commits[0].lane, 0);
    assert.equal(commits[1].lane, 1);
    assert.equal(commits[2].lane, 0);
    assert.ok(edges.some((e) => e.fromHash === 'm1' && e.toHash === 'b1' && e.kind === 'merge'));
  });
});

describe('correlatePullRequests', () => {
  it('links PRs via mergeCommitSha and squash-merge subject fallback', () => {
    const commits: CommitNode[] = [
      {
        hash: 'aaa111',
        shortHash: 'aaa111',
        parents: [],
        subject: 'feat: login (#42)',
        authorName: 'Dev',
        authorEmail: 'dev@example.com',
        authorDate: '2026-01-01T00:00:00Z',
        isMerge: false,
        lane: 0,
        colorIndex: 0,
        refs: { branches: [], tags: [] },
      },
    ];

    const prs: PullRequestNode[] = [
      {
        id: 'github:42',
        number: 42,
        title: 'Add login',
        url: 'https://github.com/org/repo/pull/42',
        platform: 'github',
        state: 'merged',
        sourceBranch: 'feat/login',
        targetBranch: 'main',
        headSha: 'oldsha',
        author: { name: 'dev' },
        reviewStatus: 'approved',
        ciStatus: 'success',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    ];

    const linked = correlatePullRequests(commits, prs);
    assert.equal(linked[0].linkedCommitHash, 'aaa111');
  });
});
