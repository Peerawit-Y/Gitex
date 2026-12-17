import { execFile } from 'node:child_process';
import * as path from 'node:path';
import { promisify } from 'node:util';
import type {
  BranchRef,
  CommitDetails,
  CommitFileChange,
  CommitNode,
  CompareResult,
  TagRef,
  WorktreeInfo,
} from '../../shared/protocol.js';

const execFileAsync = promisify(execFile);

const FIELD_SEP = '\x1f';
const RECORD_SEP = '\x1e';

export interface RawCommit {
  hash: string;
  shortHash: string;
  parents: string[];
  subject: string;
  authorName: string;
  authorEmail: string;
  authorDate: string;
}

async function runGit(cwd: string, args: string[]): Promise<string> {
  const { stdout } = await execFileAsync('git', args, {
    cwd,
    maxBuffer: 16 * 1024 * 1024,
  });
  return stdout;
}

export class GitService {
  async getRepoRoot(cwd: string): Promise<string> {
    const out = await runGit(cwd, ['rev-parse', '--show-toplevel']);
    return out.trim();
  }

  async findFirstRepoRoot(candidates: string[]): Promise<string | null> {
    for (const dir of candidates) {
      if (!dir) continue;
      try {
        return await this.getRepoRoot(dir);
      } catch {
        // Try next candidate folder
      }
    }
    return null;
  }

  async getCurrentBranch(repoPath: string): Promise<string | null> {
    try {
      const out = await runGit(repoPath, ['symbolic-ref', '--short', 'HEAD']);
      return out.trim() || null;
    } catch {
      return null; // Detached HEAD
    }
  }

  async getRemoteUrl(repoPath: string): Promise<string | null> {
    try {
      const out = await runGit(repoPath, ['remote', 'get-url', 'origin']);
      return out.trim() || null;
    } catch {
      return null;
    }
  }

  async getBranches(repoPath: string): Promise<BranchRef[]> {
    const format = [
      '%(refname:short)',
      '%(objectname)',
      '%(HEAD)',
      '%(upstream:short)',
      '%(refname)',
    ].join(FIELD_SEP);

    const out = await runGit(repoPath, [
      'for-each-ref',
      `--format=${format}`,
      'refs/heads',
      'refs/remotes',
    ]);

    const branches: BranchRef[] = [];
    for (const line of out.split('\n')) {
      if (!line.trim()) continue;
      const [name, commitHash, headMarker, upstream, fullRef] = line.split(FIELD_SEP);
      if (!name || !commitHash) continue;
      if (fullRef?.endsWith('/HEAD')) continue;

      branches.push({
        name,
        commitHash,
        isRemote: fullRef?.startsWith('refs/remotes/') ?? false,
        isCurrent: headMarker === '*',
        upstream: upstream || undefined,
      });
    }
    return branches;
  }

  async getTags(repoPath: string): Promise<TagRef[]> {
    const format = ['%(refname:short)', '%(*objectname)', '%(objectname)'].join(FIELD_SEP);
    const out = await runGit(repoPath, ['for-each-ref', `--format=${format}`, 'refs/tags']);

    const tags: TagRef[] = [];
    for (const line of out.split('\n')) {
      if (!line.trim()) continue;
      const [name, peeledHash, objHash] = line.split(FIELD_SEP);
      const commitHash = peeledHash || objHash;
      if (!name || !commitHash) continue;
      tags.push({ name, commitHash });
    }
    return tags;
  }

  async getCommits(
    repoPath: string,
    limit = 200,
    skip = 0,
  ): Promise<{ commits: RawCommit[]; hasMore: boolean }> {
    const format = ['%H', '%h', '%P', '%s', '%an', '%ae', '%aI'].join(FIELD_SEP) + RECORD_SEP;

    const out = await runGit(repoPath, [
      'log',
      '--all',
      '--topo-order',
      `--max-count=${limit + 1}`,
      `--skip=${skip}`,
      `--format=${format}`,
    ]);

    const rawRecords = out.split(RECORD_SEP).filter((r) => r.trim().length > 0);
    const hasMore = rawRecords.length > limit;
    const sliced = hasMore ? rawRecords.slice(0, limit) : rawRecords;

    const commits: RawCommit[] = sliced.map((record) => {
      const cleaned = record.replace(/^\r?\n/, '');
      const [hash, shortHash, parentStr, subject, authorName, authorEmail, authorDate] =
        cleaned.split(FIELD_SEP);
      return {
        hash,
        shortHash,
        parents: parentStr ? parentStr.split(' ').filter(Boolean) : [],
        subject: subject ?? '',
        authorName: authorName ?? '',
        authorEmail: authorEmail ?? '',
        authorDate: authorDate ?? '',
      };
    });

    return { commits, hasMore };
  }

  async getCommitDetails(repoPath: string, hash: string): Promise<CommitDetails> {
    const format = ['%H', '%h', '%P', '%s', '%b', '%an', '%ae', '%aI'].join(FIELD_SEP);
    const metaOut = await runGit(repoPath, ['show', '-s', `--format=${format}`, hash]);
    const [fullHash, shortHash, parentStr, subject, body, authorName, authorEmail, authorDate] =
      metaOut.trimEnd().split(FIELD_SEP);

    const filesOut = await runGit(repoPath, [
      'diff-tree',
      '--no-commit-id',
      '--name-status',
      '-r',
      '-m',
      '--first-parent',
      '--root',
      hash,
    ]);

    const files: CommitFileChange[] = [];
    for (const line of filesOut.split('\n')) {
      if (!line.trim()) continue;
      const parts = line.split('\t');
      const rawStatus = parts[0] ?? '?';
      const statusChar = rawStatus[0] as CommitFileChange['status'];

      if ((statusChar === 'R' || statusChar === 'C') && parts.length >= 3) {
        files.push({
          status: statusChar,
          oldPath: parts[1],
          path: parts[2],
        });
      } else if (parts.length >= 2) {
        files.push({
          status: ['A', 'M', 'D', 'R', 'C', 'T', 'U'].includes(statusChar) ? statusChar : '?',
          path: parts[1],
        });
      }
    }

    return {
      hash: fullHash || hash,
      shortHash: shortHash || hash.slice(0, 7),
      parents: parentStr ? parentStr.split(' ').filter(Boolean) : [],
      subject: subject ?? '',
      body: (body ?? '').trim(),
      authorName: authorName ?? '',
      authorEmail: authorEmail ?? '',
      authorDate: authorDate ?? '',
      files,
    };
  }

  attachRefs(
    commits: RawCommit[],
    branches: BranchRef[],
    tags: TagRef[],
  ): Omit<CommitNode, 'lane' | 'colorIndex'>[] {
    const branchMap = new Map<string, BranchRef[]>();
    for (const b of branches) {
      const list = branchMap.get(b.commitHash) ?? [];
      list.push(b);
      branchMap.set(b.commitHash, list);
    }

    const tagMap = new Map<string, TagRef[]>();
    for (const t of tags) {
      const list = tagMap.get(t.commitHash) ?? [];
      list.push(t);
      tagMap.set(t.commitHash, list);
    }

    return commits.map((c) => ({
      ...c,
      isMerge: c.parents.length > 1,
      refs: {
        branches: branchMap.get(c.hash) ?? [],
        tags: tagMap.get(c.hash) ?? [],
      },
    }));
  }

  getRepoDisplayName(repoPath: string): string {
    return path.basename(repoPath);
  }

  async getWorktrees(repoPath: string): Promise<WorktreeInfo[]> {
    try {
      const out = await runGit(repoPath, ['worktree', 'list', '--porcelain']);
      const blocks = out.trim().split(/\r?\n\r?\n/).filter(Boolean);
      const result: WorktreeInfo[] = [];

      blocks.forEach((block, index) => {
        let wtPath = '';
        let head = '';
        let branch: string | null = null;

        for (const line of block.split(/\r?\n/)) {
          if (line.startsWith('worktree ')) {
            wtPath = line.slice('worktree '.length).trim();
          } else if (line.startsWith('HEAD ')) {
            head = line.slice('HEAD '.length).trim();
          } else if (line.startsWith('branch ')) {
            branch = line.slice('branch '.length).trim().replace(/^refs\/heads\//, '');
          }
        }

        if (wtPath) {
          result.push({
            path: wtPath,
            folderName: path.basename(wtPath),
            branch,
            head,
            isMain: index === 0,
          });
        }
      });

      return result;
    } catch {
      return [];
    }
  }

  async compareCommits(repoPath: string, fromHash: string, toHash: string): Promise<CompareResult> {
    const out = await runGit(repoPath, ['diff', '--name-status', fromHash, toHash]);
    const files: CommitFileChange[] = [];

    for (const line of out.split('\n')) {
      if (!line.trim()) continue;
      const parts = line.split('\t');
      const rawStatus = parts[0] ?? '?';
      const statusChar = rawStatus[0] as CommitFileChange['status'];

      if ((statusChar === 'R' || statusChar === 'C') && parts.length >= 3) {
        files.push({ status: statusChar, oldPath: parts[1], path: parts[2] });
      } else if (parts.length >= 2) {
        files.push({
          status: ['A', 'M', 'D', 'R', 'C', 'T', 'U'].includes(statusChar) ? statusChar : '?',
          path: parts[1],
        });
      }
    }

    return { fromHash, toHash, files };
  }

  async checkoutBranch(repoPath: string, branch: string): Promise<void> {
    await runGit(repoPath, ['checkout', branch]);
  }

  async pullCurrentBranch(repoPath: string): Promise<void> {
    await runGit(repoPath, ['pull']);
  }

  async mergeBranch(repoPath: string, branch: string): Promise<void> {
    await runGit(repoPath, ['merge', branch]);
  }

  async createBranchAt(repoPath: string, branchName: string, hash: string): Promise<void> {
    await runGit(repoPath, ['checkout', '-b', branchName, hash]);
  }

  async cherryPickCommit(repoPath: string, hash: string): Promise<void> {
    await runGit(repoPath, ['cherry-pick', hash]);
  }

  async revertCommit(repoPath: string, hash: string): Promise<void> {
    await runGit(repoPath, ['revert', '--no-edit', hash]);
  }

  async getUncommittedFiles(repoPath: string): Promise<CommitFileChange[]> {
    try {
      const out = await runGit(repoPath, ['status', '--porcelain']);
      const files: CommitFileChange[] = [];
      for (const line of out.split(/\r?\n/)) {
        if (line.length < 4) continue;
        const code = line.slice(0, 2).trim();
        const filePath = line.slice(3).trim();
        let status: CommitFileChange['status'] = 'M';
        if (code.includes('?')) status = 'A';
        else if (code.includes('A')) status = 'A';
        else if (code.includes('D')) status = 'D';
        else if (code.includes('R')) status = 'R';
        files.push({ status, path: filePath });
      }
      return files;
    } catch {
      return [];
    }
  }

  async enrichBranchesAheadBehind(
    repoPath: string,
    branches: BranchRef[],
    checkConflicts = true,
  ): Promise<BranchRef[]> {
    const localBranches = branches.filter((b) => !b.isRemote);
    const baseBranch =
      localBranches.find((b) => b.name === 'main')?.name ??
      localBranches.find((b) => b.name === 'master')?.name ??
      localBranches.find((b) => b.isCurrent)?.name;

    if (!baseBranch) return branches;

    const counts = new Map<string, { ahead: number; behind: number; conflictFiles?: string[] }>();
    await Promise.all(
      localBranches.slice(0, 20).map(async (b) => {
        const target = b.name === baseBranch ? b.upstream : baseBranch;
        if (!target) return;
        try {
          const out = await runGit(repoPath, [
            'rev-list',
            '--left-right',
            '--count',
            `${target}...${b.name}`,
          ]);
          const [behindStr, aheadStr] = out.trim().split(/\s+/);
          const behind = Number(behindStr) || 0;
          const ahead = Number(aheadStr) || 0;

          let conflictFiles: string[] | undefined;
          // Dry-run merge conflict check only when branch has diverged from baseBranch
          if (checkConflicts && b.name !== baseBranch && ahead > 0 && behind > 0) {
            conflictFiles = await this.checkMergeConflicts(repoPath, target, b.name);
          }

          counts.set(b.name, { ahead, behind, conflictFiles });
        } catch {
          // Ignore branches with unrelated histories or missing upstream
        }
      }),
    );

    return branches.map((b) => {
      if (b.isRemote) return b;
      const c = counts.get(b.name);
      return c
        ? { ...b, ahead: c.ahead, behind: c.behind, conflictFiles: c.conflictFiles }
        : b;
    });
  }

  private async checkMergeConflicts(
    repoPath: string,
    baseRef: string,
    branchRef: string,
  ): Promise<string[] | undefined> {
    try {
      await runGit(repoPath, ['merge-tree', '--write-tree', '--name-only', baseRef, branchRef]);
      return undefined; // Clean merge, zero conflicts
    } catch (err) {
      const stdout = (err as { stdout?: string })?.stdout ?? '';
      const files: string[] = [];
      const lines = stdout.split(/\r?\n/);
      // Line 0 is the tree OID; subsequent non-empty lines until blank line are conflicted filenames
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) break;
        if (!line.startsWith('CONFLICT') && !line.startsWith('Auto-merging')) {
          files.push(line);
        }
      }
      return files.length > 0 ? files : undefined;
    }
  }
}
