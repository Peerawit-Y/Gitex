import * as vscode from 'vscode';
import { GitexPanel } from './webview/GitexPanel.js';

export function activate(context: vscode.ExtensionContext) {
  const openGraphCmd = vscode.commands.registerCommand('gitex.openGraph', () => {
    GitexPanel.createOrShow(context.extensionUri);
  });

  context.subscriptions.push(openGraphCmd);
}

export function deactivate() {}
