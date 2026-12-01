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

  context.subscriptions.push(contentProvider, openGraphCmd);
}

export function deactivate() {}
