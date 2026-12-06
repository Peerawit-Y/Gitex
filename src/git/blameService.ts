import { execFile } from 'node:child_process';
import * as path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface LineBlameInfo {
  hash: string;
  shortHash: string;
  author: string;
  authorTime: number;
  summary: string;
  isUncommitted: boolean;
}

export interface FileGitSummary {
  commitCount: number;
  lastAuthor: string;
  lastDate: string;
  lastSubject: string;
}

export function formatRelativeTime(epochSeconds: number): string {
  const diffSec = Math.max(0, Math.floor(Date.now() / 1000) - epochSeconds);
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  const diffMo = Math.floor(diffDay / 30);
  if (diffMo < 12) return `${diffMo}mo ago`;
  return `${Math.floor(diffMo / 12)}y ago`;
}

export async function getLineBlame(
  filePath: string,
  lineOneBased: number,
): Promise<LineBlameInfo | null> {
  const cwd = path.dirname(filePath);
  try {
    const { stdout } = await execFileAsync(
      'git',
      ['blame', '-L', `${lineOneBased},${lineOneBased}`, '--porcelain', '--', filePath],
      { cwd, maxBuffer: 2 * 1024 * 1024 },
    );

    const lines = stdout.split('\n');
    const first = lines[0]?.trim();
    if (!first) return null;

    const hash = first.split(' ')[0] ?? '';
    const isUncommitted = /^0+$/.test(hash);

    let author = 'You';
    let authorTime = Math.floor(Date.now() / 1000);
    let summary = 'Uncommitted changes';

    for (const line of lines) {
      if (line.startsWith('author ')) {
        author = line.slice('author '.length).trim();
      } else if (line.startsWith('author-time ')) {
        authorTime = Number(line.slice('author-time '.length).trim()) || authorTime;
      } else if (line.startsWith('summary ')) {
        summary = line.slice('summary '.length).trim();
      }
    }

    return {
      hash,
      shortHash: isUncommitted ? 'working' : hash.slice(0, 7),
      author: isUncommitted ? 'You' : author,
      authorTime,
      summary: isUncommitted ? 'Not committed yet' : summary,
      isUncommitted,
    };
  } catch {
    return null;
  }
}

export async function getFileSummary(filePath: string): Promise<FileGitSummary | null> {
  const cwd = path.dirname(filePath);
  try {
    const [countOut, logOut] = await Promise.all([
      execFileAsync('git', ['rev-list', '--count', 'HEAD', '--', filePath], { cwd }),
      execFileAsync('git', ['log', '-n', '1', '--format=%an\x1f%at\x1f%s', '--', filePath], { cwd }),
    ]);

    const commitCount = Number(countOut.stdout.trim()) || 0;
    if (commitCount === 0) return null;

    const [lastAuthor, epochStr, lastSubject] = logOut.stdout.trim().split('\x1f');
    const epoch = Number(epochStr) || Math.floor(Date.now() / 1000);

    return {
      commitCount,
      lastAuthor: lastAuthor ?? 'unknown',
      lastDate: formatRelativeTime(epoch),
      lastSubject: lastSubject ?? '',
    };
  } catch {
    return null;
  }
}
