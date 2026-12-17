import * as vscode from 'vscode';
import * as crypto from 'node:crypto';
import * as path from 'node:path';
import type {
  GitexUiSettings,
  GitPlatform,
  HostToWebviewMessage,
  WebviewToHostMessage,
} from '../../shared/protocol.js';
import { GitService } from '../git/gitService.js';
import { buildGitFileUri } from '../git/gitContentProvider.js';
import { computeGraphLayout } from '../git/graphLayout.js';
import { parseRemoteUrl } from '../platforms/detector.js';
import { GitHubProvider } from '../platforms/githubProvider.js';
import { GitLabProvider } from '../platforms/gitlabProvider.js';
import { BitbucketProvider } from '../platforms/bitbucketProvider.js';
import type { GitPlatformProvider } from '../platforms/types.js';
import { AuthService } from '../core/authService.js';
import { correlatePullRequests } from '../core/correlator.js';

export class GitexPanel {
  public static currentPanel: GitexPanel | undefined;
  private static readonly viewType = 'gitex.graphPanel';

  private readonly panel: vscode.WebviewPanel;
  private readonly extensionUri: vscode.Uri;
  private readonly gitService = new GitService();
  private readonly providers: GitPlatformProvider[];
  private disposables: vscode.Disposable[] = [];
  private currentRepoPath: string | null = null;
  private gitWatcher: vscode.FileSystemWatcher | undefined;
  private refreshTimer: ReturnType<typeof setTimeout> | undefined;

  public static createOrShow(context: vscode.ExtensionContext) {
    const column = vscode.window.activeTextEditor?.viewColumn ?? vscode.ViewColumn.One;

    if (GitexPanel.currentPanel) {
      GitexPanel.currentPanel.panel.reveal(column);
      return;
    }

    const panel = vscode.window.createWebviewPanel(
      GitexPanel.viewType,
      'Gitex Graph',
      column,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'dist', 'webview')],
      },
    );

    GitexPanel.currentPanel = new GitexPanel(panel, context);
  }

  private constructor(panel: vscode.WebviewPanel, context: vscode.ExtensionContext) {
    this.panel = panel;
    this.extensionUri = context.extensionUri;

    const authService = new AuthService(context.secrets);
    this.providers = [
      new GitHubProvider(),
      new GitLabProvider(authService),
      new BitbucketProvider(authService),
    ];

    this.panel.webview.html = this.getHtmlForWebview(this.panel.webview);

    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);
    this.panel.webview.onDidReceiveMessage(
      (message: WebviewToHostMessage) => void this.handleMessage(message),
      null,
      this.disposables,
    );
    vscode.workspace.onDidChangeConfiguration(
      (e) => {
        if (e.affectsConfiguration('gitex.pet') || e.affectsConfiguration('gitex.graph')) {
          this.postMessage({ type: 'settings:ui', payload: this.readUiSettings() });
        }
      },
      null,
      this.disposables,
    );
  }

  private readUiSettings(): GitexUiSettings {
    const cfg = vscode.workspace.getConfiguration('gitex');
    return {
      petEnabled: cfg.get<boolean>('pet.enabled', true),
      petSpecies: cfg.get<'cat' | 'dog' | 'fox'>('pet.species', 'cat'),
      showXpCard: cfg.get<boolean>('pet.showXpCard', true),
      defaultZoom: cfg.get<number>('graph.defaultZoom', 100),
      compact: cfg.get<boolean>('graph.compact', false),
      namedBranchesOnly: cfg.get<boolean>('graph.namedBranchesOnly', false),
      pathTracer: cfg.get<boolean>('graph.pathTracer', true),
      showMinimap: cfg.get<boolean>('graph.showMinimap', true),
    };
  }

  private postMessage(message: HostToWebviewMessage) {
    void this.panel.webview.postMessage(message);
  }

  private async handleMessage(message: WebviewToHostMessage) {
    switch (message.type) {
      case 'webview:ready':
      case 'graph:refresh':
        await this.loadGraph(0, false);
        break;
      case 'pr:connectPlatform':
        await this.loadGraph(0, true);
        break;
      case 'graph:loadMore':
        await this.loadGraph(message.skip, false);
        break;
      case 'commit:select':
        await this.loadCommitDetails(message.hash);
        break;
      case 'commit:createBranch': {
        const name = await vscode.window.showInputBox({
          title: `Create Branch from ${message.hash.slice(0, 7)}`,
          prompt: 'Enter new branch name',
          placeHolder: 'feat/my-branch',
        });
        if (name?.trim()) {
          await this.runBranchAction(`Create branch ${name.trim()}`, async (repo) => {
            await this.gitService.createBranchAt(repo, name.trim(), message.hash);
          });
        }
        break;
      }
      case 'commit:cherryPick': {
        const ok = await vscode.window.showWarningMessage(
          `Cherry-pick commit ${message.hash.slice(0, 7)} onto current branch?`,
          { modal: true },
          'Cherry-Pick',
        );
        if (ok === 'Cherry-Pick') {
          await this.runBranchAction(`Cherry-pick ${message.hash.slice(0, 7)}`, async (repo) => {
            await this.gitService.cherryPickCommit(repo, message.hash);
          });
        }
        break;
      }
      case 'commit:revert': {
        const ok = await vscode.window.showWarningMessage(
          `Revert commit ${message.hash.slice(0, 7)}?`,
          { modal: true },
          'Revert',
        );
        if (ok === 'Revert') {
          await this.runBranchAction(`Revert ${message.hash.slice(0, 7)}`, async (repo) => {
            await this.gitService.revertCommit(repo, message.hash);
          });
        }
        break;
      }
      case 'commits:compare':
        await this.compareCommits(message.fromHash, message.toHash);
        break;
      case 'file:openDiff':
        await this.openFileDiff(
          message.leftRef,
          message.rightRef,
          message.filePath,
          message.oldPath,
        );
        break;
      case 'branch:checkout':
        await this.runBranchAction(`Checkout ${message.branch}`, async (repo) => {
          await this.gitService.checkoutBranch(repo, message.branch);
        });
        break;
      case 'branch:pull':
        await this.runBranchAction('Pull current branch', async (repo) => {
          await this.gitService.pullCurrentBranch(repo);
        });
        break;
      case 'branch:merge': {
        const confirm = await vscode.window.showWarningMessage(
          `Merge branch "${message.branch}" into current branch?`,
          { modal: true },
          'Merge',
        );
        if (confirm === 'Merge') {
          await this.runBranchAction(`Merge ${message.branch}`, async (repo) => {
            await this.gitService.mergeBranch(repo, message.branch);
          });
        }
        break;
      }
      case 'pr:openExternal':
        void vscode.env.openExternal(vscode.Uri.parse(message.url));
        break;
    }
  }

  private async loadGraph(skip: number, interactiveAuth: boolean) {
    const folders = vscode.workspace.workspaceFolders ?? [];
    if (folders.length === 0) {
      this.postMessage({
        type: 'graph:error',
        message: 'No workspace folder is open. Open a Git repository to view its graph.',
      });
      return;
    }

    this.postMessage({ type: 'graph:loading', loading: true });

    try {
      const activeFile = vscode.window.activeTextEditor?.document.uri;
      const candidates: string[] = [];
      if (activeFile?.scheme === 'file') {
        candidates.push(path.dirname(activeFile.fsPath));
      }
      for (const f of folders) {
        candidates.push(f.uri.fsPath);
      }

      const repoPath = await this.gitService.findFirstRepoRoot(candidates);
      if (!repoPath) {
        this.postMessage({
          type: 'graph:error',
          message: 'No Git repository found in the open workspace folders.',
        });
        return;
      }
      this.currentRepoPath = repoPath;
      this.ensureGitWatcher(repoPath);

      const cfg = vscode.workspace.getConfiguration('gitex');
      const maxCommits = cfg.get<number>('graph.maxCommits', 200);
      const conflictRadar = cfg.get<boolean>('graph.conflictRadar', true);

      const [currentBranch, remoteUrl, worktrees, uncommittedFiles, branches, tags, logResult] =
        await Promise.all([
          this.gitService.getCurrentBranch(repoPath),
          this.gitService.getRemoteUrl(repoPath),
          this.gitService.getWorktrees(repoPath),
          this.gitService.getUncommittedFiles(repoPath),
          this.gitService.getBranches(repoPath),
          this.gitService.getTags(repoPath),
          this.gitService.getCommits(repoPath, maxCommits, skip),
        ]);

      const enrichedBranches = await this.gitService.enrichBranchesAheadBehind(
        repoPath,
        branches,
        conflictRadar,
      );
      const withRefs = this.gitService.attachRefs(logResult.commits, enrichedBranches, tags);
      const { commits, edges } = computeGraphLayout(withRefs);

      const remoteInfo = remoteUrl ? parseRemoteUrl(remoteUrl) : null;
      const platform: GitPlatform | null = remoteInfo?.platform ?? null;
      const uiSettings = this.readUiSettings();

      // 1. Send local Git graph immediately so UI renders in milliseconds
      this.postMessage({
        type: 'graph:data',
        append: skip > 0,
        payload: {
          repoName: this.gitService.getRepoDisplayName(repoPath),
          repoPath,
          currentBranch,
          platform,
          authRequired: false,
          worktrees,
          uncommittedFiles,
          uiSettings,
          commits,
          edges,
          pullRequests: [],
          hasMore: logResult.hasMore,
        },
      });
      this.postMessage({ type: 'graph:loading', loading: false });

      // 2. Fetch remote PRs in the background and overlay when ready
      if (remoteInfo && skip === 0) {
        const provider = this.providers.find((p) => p.canHandle(remoteInfo));
        if (provider) {
          void provider
            .fetchPullRequests(remoteInfo, interactiveAuth)
            .then((prResult) => {
              const pullRequests = correlatePullRequests(commits, prResult.pullRequests);
              this.postMessage({
                type: 'graph:data',
                append: false,
                payload: {
                  repoName: this.gitService.getRepoDisplayName(repoPath),
                  repoPath,
                  currentBranch,
                  platform,
                  authRequired: prResult.authRequired,
                  worktrees,
                  uncommittedFiles,
                  uiSettings: this.readUiSettings(),
                  commits,
                  edges,
                  pullRequests,
                  hasMore: logResult.hasMore,
                },
              });
            })
            .catch(() => {
              // Keep local Git graph working even if remote PR fetch fails/times out
            });
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.postMessage({
        type: 'graph:error',
        message: `Failed to read Git repository: ${msg}`,
      });
    } finally {
      this.postMessage({ type: 'graph:loading', loading: false });
    }
  }

  private async loadCommitDetails(hash: string) {
    if (!this.currentRepoPath) return;
    try {
      const details = await this.gitService.getCommitDetails(this.currentRepoPath, hash);
      this.postMessage({ type: 'commit:details', payload: details });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.postMessage({ type: 'graph:error', message: `Failed to load commit details: ${msg}` });
    }
  }

  private async compareCommits(fromHash: string, toHash: string) {
    if (!this.currentRepoPath) return;
    try {
      const result = await this.gitService.compareCommits(this.currentRepoPath, fromHash, toHash);
      this.postMessage({ type: 'commits:compareResult', payload: result });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      void vscode.window.showErrorMessage(`Gitex Compare failed: ${msg}`);
    }
  }

  private async runBranchAction(label: string, fn: (repoPath: string) => Promise<void>) {
    if (!this.currentRepoPath) return;
    try {
      await fn(this.currentRepoPath);
      void vscode.window.showInformationMessage(`Gitex: ${label} succeeded.`);
      await this.loadGraph(0, false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      void vscode.window.showErrorMessage(`Gitex: ${label} failed — ${msg}`);
    }
  }

  private getHtmlForWebview(webview: vscode.Webview): string {
    const webviewDist = vscode.Uri.joinPath(this.extensionUri, 'dist', 'webview');
    const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(webviewDist, 'assets', 'index.js'));
    const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(webviewDist, 'assets', 'index.css'));
    const nonce = crypto.randomBytes(16).toString('hex');

    return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}'; img-src ${webview.cspSource} https: data:;"
    />
    <link rel="stylesheet" href="${styleUri}" />
    <title>Gitex Graph</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" nonce="${nonce}" src="${scriptUri}"></script>
  </body>
</html>`;
  }

  private ensureGitWatcher(repoPath: string) {
    if (this.gitWatcher) return;
    const pattern = new vscode.RelativePattern(repoPath, '.git/{HEAD,refs/**}');
    this.gitWatcher = vscode.workspace.createFileSystemWatcher(pattern);
    const scheduleRefresh = () => {
      const autoRefresh = vscode.workspace
        .getConfiguration('gitex')
        .get<boolean>('graph.autoRefresh', true);
      if (!autoRefresh) return;
      if (this.refreshTimer) clearTimeout(this.refreshTimer);
      this.refreshTimer = setTimeout(() => {
        void this.loadGraph(0, false);
      }, 350);
    };
    this.gitWatcher.onDidChange(scheduleRefresh, null, this.disposables);
    this.gitWatcher.onDidCreate(scheduleRefresh, null, this.disposables);
    this.gitWatcher.onDidDelete(scheduleRefresh, null, this.disposables);
    this.disposables.push(this.gitWatcher);
  }

  private async openFileDiff(
    leftRef: string,
    rightRef: string,
    filePath: string,
    oldPath?: string,
  ) {
    if (!this.currentRepoPath) return;
    const leftUri = buildGitFileUri(this.currentRepoPath, leftRef, oldPath ?? filePath);
    const rightUri = buildGitFileUri(this.currentRepoPath, rightRef, filePath);
    const title = `${filePath} (${leftRef === 'EMPTY' ? 'new' : leftRef.slice(0, 7)} ↔ ${
      rightRef === 'EMPTY' ? 'deleted' : rightRef.slice(0, 7)
    })`;
    await vscode.commands.executeCommand('vscode.diff', leftUri, rightUri, title);
  }

  public dispose() {
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    GitexPanel.currentPanel = undefined;
    this.panel.dispose();
    while (this.disposables.length) {
      const disposable = this.disposables.pop();
      disposable?.dispose();
    }
  }
}
