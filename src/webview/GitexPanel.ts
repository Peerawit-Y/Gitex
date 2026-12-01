import * as vscode from 'vscode';
import * as crypto from 'node:crypto';
import type {
  GitPlatform,
  HostToWebviewMessage,
  WebviewToHostMessage,
} from '../../shared/protocol.js';
import { GitService } from '../git/gitService.js';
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
      case 'pr:openExternal':
        void vscode.env.openExternal(vscode.Uri.parse(message.url));
        break;
    }
  }

  private async loadGraph(skip: number, interactiveAuth: boolean) {
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder) {
      this.postMessage({
        type: 'graph:error',
        message: 'No workspace folder is open. Open a Git repository to view its graph.',
      });
      return;
    }

    this.postMessage({ type: 'graph:loading', loading: true });

    try {
      const repoPath = await this.gitService.getRepoRoot(folder.uri.fsPath);
      this.currentRepoPath = repoPath;

      const [currentBranch, remoteUrl, branches, tags, logResult] = await Promise.all([
        this.gitService.getCurrentBranch(repoPath),
        this.gitService.getRemoteUrl(repoPath),
        this.gitService.getBranches(repoPath),
        this.gitService.getTags(repoPath),
        this.gitService.getCommits(repoPath, 200, skip),
      ]);

      const withRefs = this.gitService.attachRefs(logResult.commits, branches, tags);
      const { commits, edges } = computeGraphLayout(withRefs);

      const remoteInfo = remoteUrl ? parseRemoteUrl(remoteUrl) : null;
      const platform: GitPlatform | null = remoteInfo?.platform ?? null;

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

  public dispose() {
    GitexPanel.currentPanel = undefined;
    this.panel.dispose();
    while (this.disposables.length) {
      const disposable = this.disposables.pop();
      disposable?.dispose();
    }
  }
}
