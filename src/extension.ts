import * as vscode from 'vscode';
import { GitexPanel } from './webview/GitexPanel.js';
import { GITEX_GIT_SCHEME, GitContentProvider } from './git/gitContentProvider.js';
import { GitService } from './git/gitService.js';

export function activate(context: vscode.ExtensionContext) {
  const gitService = new GitService();

  const contentProvider = vscode.workspace.registerTextDocumentContentProvider(
    GITEX_GIT_SCHEME,
    new GitContentProvider(),
  );

  const openGraphCmd = vscode.commands.registerCommand('gitex.openGraph', () => {
    GitexPanel.createOrShow(context);
  });

  const statusBarItem = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Left,
    100,
  );
  statusBarItem.backgroundColor = new vscode.ThemeColor('statusBarItem.prominentBackground');
  statusBarItem.color = new vscode.ThemeColor('statusBarItem.prominentForeground');
  statusBarItem.command = 'gitex.openGraph';
  statusBarItem.text = '$(git-branch) Gitex';
  statusBarItem.show();

  const updateStatusBar = async () => {
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder) {
      statusBarItem.text = '$(git-branch) Gitex';
      statusBarItem.tooltip = 'Open Gitex 2D Visual Git & PR Flow (Cmd+Alt+G)';
      return;
    }

    try {
      const repoPath = await gitService.getRepoRoot(folder.uri.fsPath);
      const branch = await gitService.getCurrentBranch(repoPath);
      const repoName = gitService.getRepoDisplayName(repoPath);
      const label = branch ?? 'HEAD (detached)';

      statusBarItem.text = `$(git-branch) Gitex · ${label}`;
      statusBarItem.tooltip = new vscode.MarkdownString(
        `**Gitex — Visual Git & PR Flow**\n\nRepo: \`${repoName}\`  \nBranch: \`${label}\`\n\nClick to open 2D Swimlane Map (\`Cmd+Alt+G\`)`,
      );
    } catch {
      statusBarItem.text = '$(git-branch) Gitex';
      statusBarItem.tooltip = 'Open Gitex 2D Visual Git & PR Flow (Cmd+Alt+G)';
    }
  };

  void updateStatusBar();

  const headWatcher = vscode.workspace.createFileSystemWatcher('**/.git/HEAD');
  headWatcher.onDidChange(() => void updateStatusBar(), null, context.subscriptions);
  headWatcher.onDidCreate(() => void updateStatusBar(), null, context.subscriptions);
  headWatcher.onDidDelete(() => void updateStatusBar(), null, context.subscriptions);

  const folderSub = vscode.workspace.onDidChangeWorkspaceFolders(() => void updateStatusBar());

  context.subscriptions.push(
    contentProvider,
    openGraphCmd,
    statusBarItem,
    headWatcher,
    folderSub,
  );
}

export function deactivate() {}
