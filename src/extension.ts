import * as vscode from 'vscode';
import { GitexPanel } from './webview/GitexPanel.js';
import { GITEX_GIT_SCHEME, GitContentProvider } from './git/gitContentProvider.js';

export function activate(context: vscode.ExtensionContext) {
  const contentProvider = vscode.workspace.registerTextDocumentContentProvider(
    GITEX_GIT_SCHEME,
    new GitContentProvider(),
  );

  const openGraphCmd = vscode.commands.registerCommand('gitex.openGraph', () => {
    GitexPanel.createOrShow(context);
  });

  const statusBarItem = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Left,
    90,
  );
  statusBarItem.text = '$(git-branch) Gitex';
  statusBarItem.tooltip = 'Open Gitex 2D Visual Git & PR Flow (Cmd+Alt+G)';
  statusBarItem.command = 'gitex.openGraph';
  statusBarItem.show();

  context.subscriptions.push(contentProvider, openGraphCmd, statusBarItem);
}

export function deactivate() {}
