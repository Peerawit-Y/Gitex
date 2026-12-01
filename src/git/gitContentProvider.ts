import * as vscode from 'vscode';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export const GITEX_GIT_SCHEME = 'gitex-git';

export function buildGitFileUri(repoPath: string, ref: string, filePath: string): vscode.Uri {
  const query = new URLSearchParams({ repo: repoPath, ref, path: filePath }).toString();
  return vscode.Uri.from({
    scheme: GITEX_GIT_SCHEME,
    path: `/${filePath}`,
    query,
  });
}

export class GitContentProvider implements vscode.TextDocumentContentProvider {
  async provideTextDocumentContent(uri: vscode.Uri): Promise<string> {
    const params = new URLSearchParams(uri.query);
    const repoPath = params.get('repo');
    const ref = params.get('ref');
    const filePath = params.get('path');

    if (!repoPath || !ref || !filePath || ref === 'EMPTY') {
      return '';
    }

    try {
      const { stdout } = await execFileAsync('git', ['show', `${ref}:${filePath}`], {
        cwd: repoPath,
        maxBuffer: 16 * 1024 * 1024,
      });
      return stdout;
    } catch {
      return '';
    }
  }
}
