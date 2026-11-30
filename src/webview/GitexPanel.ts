import * as vscode from 'vscode';
import * as crypto from 'node:crypto';
import type { HostToWebviewMessage, WebviewToHostMessage } from '../../shared/protocol.js';

export class GitexPanel {
  public static currentPanel: GitexPanel | undefined;
  private static readonly viewType = 'gitex.graphPanel';

  private readonly panel: vscode.WebviewPanel;
  private readonly extensionUri: vscode.Uri;
  private disposables: vscode.Disposable[] = [];

  public static createOrShow(extensionUri: vscode.Uri) {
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
        localResourceRoots: [vscode.Uri.joinPath(extensionUri, 'dist', 'webview')],
      },
    );

    GitexPanel.currentPanel = new GitexPanel(panel, extensionUri);
  }

  private constructor(panel: vscode.WebviewPanel, extensionUri: vscode.Uri) {
    this.panel = panel;
    this.extensionUri = extensionUri;
    this.panel.webview.html = this.getHtmlForWebview(this.panel.webview);

    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);
    this.panel.webview.onDidReceiveMessage(
      (message: WebviewToHostMessage) => this.handleMessage(message),
      null,
      this.disposables,
    );
  }

  private postMessage(message: HostToWebviewMessage) {
    void this.panel.webview.postMessage(message);
  }

  private handleMessage(message: WebviewToHostMessage) {
    switch (message.type) {
      case 'webview:ready':
      case 'graph:refresh': {
        const folder = vscode.workspace.workspaceFolders?.[0];
        this.postMessage({
          type: 'graph:data',
          payload: {
            repoName: folder?.name ?? 'No workspace open',
            repoPath: folder?.uri.fsPath ?? '',
            currentBranch: 'main',
            commits: [],
            edges: [],
            pullRequests: [],
            hasMore: false,
          },
        });
        break;
      }
      case 'pr:openExternal':
        void vscode.env.openExternal(vscode.Uri.parse(message.url));
        break;
      case 'graph:loadMore':
      case 'commit:select':
        break;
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
