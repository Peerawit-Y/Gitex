import * as vscode from 'vscode';
import { GitexPanel } from './webview/GitexPanel.js';
import { GitexSidebarProvider } from './webview/GitexSidebarProvider.js';
import { GITEX_GIT_SCHEME, GitContentProvider } from './git/gitContentProvider.js';
import { GitService } from './git/gitService.js';
import { InlineBlameController } from './editor/inlineBlameProvider.js';
import { FileCodeLensProvider } from './editor/fileCodeLensProvider.js';

export function activate(context: vscode.ExtensionContext) {
  const gitService = new GitService();

  const contentProvider = vscode.workspace.registerTextDocumentContentProvider(
    GITEX_GIT_SCHEME,
    new GitContentProvider(),
  );

  const openGraphCmd = vscode.commands.registerCommand('gitex.openGraph', () => {
    GitexPanel.createOrShow(context);
  });

  const bg = new vscode.ThemeColor('statusBarItem.warningBackground');
  const fg = new vscode.ThemeColor('statusBarItem.warningForeground');

  // Grouped Gitex Status Bar items (Right side, adjacent priorities 1001 & 1000)
  const brandItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 1001);
  brandItem.backgroundColor = bg;
  brandItem.color = fg;
  brandItem.command = 'gitex.openGraph';
  brandItem.text = '$(git-branch) Gitex';
  brandItem.tooltip = 'Open Gitex 2D Visual Git & PR Flow (Cmd+Alt+G)';
  brandItem.show();

  const branchItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 1000);
  branchItem.backgroundColor = bg;
  branchItem.color = fg;
  branchItem.command = 'gitex.openGraph';
  branchItem.text = '$(source-control) —';
  branchItem.show();

  const updateStatusBar = async () => {
    const enabled = vscode.workspace
      .getConfiguration('gitex')
      .get<boolean>('statusBar.enabled', true);
    if (!enabled) {
      brandItem.hide();
      branchItem.hide();
      return;
    }
    brandItem.show();

    const folders = vscode.workspace.workspaceFolders ?? [];
    if (folders.length === 0) {
      branchItem.hide();
      return;
    }

    try {
      const repoPath = await gitService.findFirstRepoRoot(folders.map((f) => f.uri.fsPath));
      if (!repoPath) {
        branchItem.hide();
        return;
      }
      const [branch, worktrees] = await Promise.all([
        gitService.getCurrentBranch(repoPath),
        gitService.getWorktrees(repoPath),
      ]);
      const repoName = gitService.getRepoDisplayName(repoPath);
      const label = branch ?? 'HEAD (detached)';
      const wtSuffix = worktrees.length > 1 ? ` · ${worktrees.length} wt` : '';

      branchItem.text = `$(source-control) ${label}${wtSuffix}`;
      branchItem.tooltip = new vscode.MarkdownString(
        `**Gitex Active Repository**\n\nRepo: \`${repoName}\`  \nBranch: \`${label}\`  \nWorktrees: \`${worktrees.length}\`\n\nClick to open 2D Swimlane Map (\`Cmd+Alt+G\`)`,
      );
      branchItem.show();
    } catch {
      branchItem.hide();
    }
  };

  void updateStatusBar();

  const headWatcher = vscode.workspace.createFileSystemWatcher('**/.git/HEAD');
  headWatcher.onDidChange(() => void updateStatusBar(), null, context.subscriptions);
  headWatcher.onDidCreate(() => void updateStatusBar(), null, context.subscriptions);
  headWatcher.onDidDelete(() => void updateStatusBar(), null, context.subscriptions);

  const folderSub = vscode.workspace.onDidChangeWorkspaceFolders(() => void updateStatusBar());
  const cfgSub = vscode.workspace.onDidChangeConfiguration((e) => {
    if (e.affectsConfiguration('gitex.statusBar.enabled')) {
      void updateStatusBar();
    }
  });

  const sidebarReg = vscode.window.registerWebviewViewProvider(
    GitexSidebarProvider.viewType,
    new GitexSidebarProvider(),
  );

  const inlineBlame = new InlineBlameController();
  const codeLensReg = vscode.languages.registerCodeLensProvider(
    { scheme: 'file' },
    new FileCodeLensProvider(),
  );

  context.subscriptions.push(
    contentProvider,
    openGraphCmd,
    brandItem,
    branchItem,
    headWatcher,
    folderSub,
    cfgSub,
    sidebarReg,
    inlineBlame,
    codeLensReg,
  );
}

export function deactivate() {}
